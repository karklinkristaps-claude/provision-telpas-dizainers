// Renderēšana: PBR ar apkārtnes atspīdumiem, mīkstām ēnām, maigu "bloom", kameras pārejas, sienu slēpšana, adaptīva kvalitāte.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { kelvin } from './styles.js';

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export class Viewer {
  constructor(host, { mobile }) {
    this.host = host; this.mobile = mobile;
    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true }));
    this.maxDpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 2); this.dpr = this.maxDpr; r.setPixelRatio(this.dpr);
    r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.AgXToneMapping; r.toneMappingExposure = 1.0;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.VSMShadowMap;
    host.prepend(r.domElement);
    RectAreaLightUniformsLib.init();
    const scene = (this.scene = new THREE.Scene()); scene.background = new THREE.Color('#15171a');
    const pm = new THREE.PMREMGenerator(r); this.envTex = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environment = this.envTex; pm.dispose();
    this.camera = new THREE.PerspectiveCamera(40, 1, 0.05, 400);
    const c = (this.controls = new OrbitControls(this.camera, r.domElement));
    c.enableDamping = true; c.dampingFactor = 0.08; c.maxPolarAngle = Math.PI * 0.495; c.minDistance = 0.4; c.maxDistance = 90; c.screenSpacePanning = true;
    c.addEventListener('change', () => this.kick());
    c.addEventListener('start', () => { this.interacting = true; this.cancelTween(); });
    c.addEventListener('end', () => { this.interacting = false; this.kick(); });
    // gaismas
    this.hemi = new THREE.HemisphereLight('#ffffff', '#4a4038', 0.4); scene.add(this.hemi);
    const sun = (this.sun = new THREE.DirectionalLight('#fff4e5', 2)); sun.castShadow = true;
    sun.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048); sun.shadow.radius = 6; sun.shadow.blurSamples = 16; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
    scene.add(sun, sun.target);
    this.fill = new THREE.DirectionalLight('#ffffff', 0.4); this.fill.position.set(10, 8, 10); scene.add(this.fill);
    // pēcapstrāde
    const comp = (this.composer = new EffectComposer(r, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: mobile ? 0 : 4 })));
    comp.addPass(new RenderPass(scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.12, 0.08, 1.35); if (!mobile) comp.addPass(this.bloom);
    comp.addPass(new OutputPass());
    this.anims = new Set(); this.tween = null; this.frames = 0; this.loop = this.loop.bind(this); this.dirty = true; this.wallMode = 'auto'; this.wallOverride = {};
    new ResizeObserver(() => this.resize()).observe(host); this.resize();
    this.lastT = performance.now(); this.slow = 0; requestAnimationFrame(this.loop);
  }
  resize() { const w = this.host.clientWidth, h = this.host.clientHeight; if (!w || !h) return; this.renderer.setSize(w, h, false); this.composer.setSize(w, h); this.composer.setPixelRatio(this.dpr); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.kick(); }
  kick(n = 2) { this.dirty = Math.max(this.dirty | 0, n); }
  setLighting(L, room) {
    const { k, env, sun, amb, exp } = L, { L: len, W, H } = room;
    this.scene.environmentIntensity = env * 0.9; this.hemi.intensity = amb * 0.9; this.renderer.toneMappingExposure = exp * 0.88;
    this.sun.intensity = sun; this.sun.color.copy(kelvin(5600));
    this.sun.position.set(len * 0.35, H + 6, -W / 2 - 7); this.sun.target.position.set(len * 0.55, 0, W * 0.15);
    const span = Math.max(len, W) * 0.85 + 2, sc = this.sun.shadow.camera; sc.left = -span; sc.right = span; sc.top = span; sc.bottom = -span; sc.near = 1; sc.far = 40; sc.updateProjectionMatrix();
    this.fill.color.copy(kelvin(k)); this.fill.intensity = amb * 0.8;
    this.kick();
  }
  // --- kameras pārejas ---
  flyTo(pos, target, ms = 1100) {
    this.cancelTween(); const p0 = this.camera.position.clone(), t0 = this.controls.target.clone();
    this.tween = { p0, t0, p1: pos.clone(), t1: target.clone(), start: performance.now(), ms };
  }
  cancelTween() { this.tween = null; }
  animate(fn, ms) { const a = { fn, start: performance.now(), ms }; this.anims.add(a); this.kick(); return a; }
  // --- sienas ---
  setWalls(walls) { this.walls = walls; this.updateWalls(); }
  updateWalls() {
    if (!this.walls) return; const cam = this.camera.position;
    for (const [name, g] of Object.entries(this.walls)) {
      let vis;
      if (this.wallOverride[name] === false) vis = false;
      else if (this.wallMode === 'all') vis = true;
      else { const d = new THREE.Vector3().subVectors(cam, g.userData.center).dot(g.userData.normal); vis = name === 'ceiling' ? d < 0 : d < 0.05; }
      if (g.visible !== vis) { g.visible = vis; }
    }
  }
  loop(t) {
    requestAnimationFrame(this.loop);
    const dt = t - this.lastT; this.lastT = t;
    let busy = false;
    if (this.tween) { const k = Math.min(1, (t - this.tween.start) / this.tween.ms), e = ease(k);
      this.camera.position.lerpVectors(this.tween.p0, this.tween.p1, e); this.controls.target.lerpVectors(this.tween.t0, this.tween.t1, e); if (k >= 1) this.tween = null; busy = true; }
    for (const a of this.anims) { const k = Math.min(1, (t - a.start) / a.ms); a.fn(k); if (k >= 1) this.anims.delete(a); busy = true; }
    const moved = this.controls.update();
    if (!busy && !moved && !this.dirty) return;
    if (this.dirty) this.dirty--;
    this.updateWalls();
    this.composer.render();
    // adaptīva kvalitāte: ja kadrs lēns kustības laikā, samazinām izšķirtspēju
    if ((busy || this.interacting) && dt > 0 && dt < 500) { if (dt > 45) this.slow++; else this.slow = Math.max(0, this.slow - 1);
      if (this.slow > 12 && this.dpr > 0.75) { this.dpr = Math.max(0.75, this.dpr - 0.25); this.composer.setPixelRatio(this.dpr); this.renderer.setPixelRatio(this.dpr); this.slow = 0; } }
  }
  snapshot() { this.composer.render(); return this.renderer.domElement.toDataURL('image/jpeg', 0.92); }
}
