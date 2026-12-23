#!/bin/bash
# Lietošana: ./release.sh 2.7.1 "Kas mainījās"
# Uzbūvē planner.js, ieliek spraudnī, sazipo dist/ un atjauno update.json. Pēc push mājaslapa atjaunojas stundas laikā.
set -e
V="$1"; NOTE="$2"; [ -z "$V" ] && { echo "Norādi versiju"; exit 1; }
B="${BUILD_DIR:-$HOME/build}"
NODE_PATH="$B/node_modules" "$B/node_modules/.bin/esbuild" src/app.js --bundle --minify --format=iife --target=es2020 --legal-comments=none --outfile=plugin/provision-telpas-dizainers/assets/planner.js
cp src/planner.css plugin/provision-telpas-dizainers/assets/planner.css
sed -i -E "s/^( \* Version: ).*/\1$V/; s/define\( 'PVRD_VER', '[^']*' \);/define( 'PVRD_VER', '$V' );/" plugin/provision-telpas-dizainers/provision-telpas-dizainers.php
(cd plugin && rm -f ../dist/provision-telpas-dizainers.zip && zip -qr ../dist/provision-telpas-dizainers.zip provision-telpas-dizainers)
python3 - "$V" "$NOTE" <<'PY'
import json,sys
json.dump({"version":sys.argv[1],"package":"https://github.com/karklinkristaps-claude/provision-telpas-dizainers/raw/main/dist/provision-telpas-dizainers.zip","changelog":sys.argv[2]},open('update.json','w'),ensure_ascii=False,indent=1)
PY
echo "Gatavs $V"
