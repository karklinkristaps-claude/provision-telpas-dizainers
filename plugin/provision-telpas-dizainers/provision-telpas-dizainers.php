<?php
/**
 * Plugin Name: ProVision 3D telpas dizainers
 * Description: Interaktīvs 3D konferenču telpas dizainers ar AV iekārtu ieteikumiem un pieprasījumu caur Gravity Forms. Īskods: [provision_telpas_dizainers form="ID"]
 * Version: 2.7.1
 * Author: ProVision Baltic
 * Text Domain: provision-telpas-dizainers
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

define( 'PVRD_VER', '2.7.1' );

/**
 * Automātiska atjaunināšana no GitHub: spraudnis pārbauda update.json repozitorijā un WordPress pats uzstāda jauno versiju.
 */
define( 'PVRD_REPO', 'karklinkristaps-claude/provision-telpas-dizainers' );
define( 'PVRD_BASENAME', plugin_basename( __FILE__ ) );

function pvrd_remote_info( $force = false ) {
	$info = $force ? false : get_site_transient( 'pvrd_remote_info' );
	if ( false === $info ) {
		$res  = wp_remote_get( 'https://raw.githubusercontent.com/' . PVRD_REPO . '/main/update.json?t=' . time(), array( 'timeout' => 10 ) );
		$info = ( ! is_wp_error( $res ) && 200 === wp_remote_retrieve_response_code( $res ) ) ? json_decode( wp_remote_retrieve_body( $res ), true ) : array();
		set_site_transient( 'pvrd_remote_info', $info, 15 * MINUTE_IN_SECONDS );
	}
	return is_array( $info ) ? $info : array();
}

add_filter( 'pre_set_site_transient_update_plugins', function ( $tr ) {
	if ( ! is_object( $tr ) ) {
		return $tr;
	}
	$info = pvrd_remote_info();
	if ( ! empty( $info['version'] ) && ! empty( $info['package'] ) && version_compare( $info['version'], PVRD_VER, '>' ) ) {
		$tr->response[ PVRD_BASENAME ] = (object) array(
			'slug'        => 'provision-telpas-dizainers',
			'plugin'      => PVRD_BASENAME,
			'new_version' => $info['version'],
			'package'     => $info['package'],
			'url'         => 'https://github.com/' . PVRD_REPO,
		);
	} else {
		unset( $tr->response[ PVRD_BASENAME ] );
	}
	return $tr;
} );

add_filter( 'plugins_api', function ( $res, $action, $args ) {
	if ( 'plugin_information' !== $action || empty( $args->slug ) || 'provision-telpas-dizainers' !== $args->slug ) {
		return $res;
	}
	$info = pvrd_remote_info();
	return (object) array(
		'name'          => 'ProVision 3D telpas dizainers',
		'slug'          => 'provision-telpas-dizainers',
		'version'       => isset( $info['version'] ) ? $info['version'] : PVRD_VER,
		'download_link' => isset( $info['package'] ) ? $info['package'] : '',
		'sections'      => array( 'changelog' => isset( $info['changelog'] ) ? wp_kses_post( $info['changelog'] ) : '' ),
	);
}, 10, 3 );

// Šim spraudnim automātiskie atjauninājumi vienmēr ieslēgti.
add_filter( 'auto_update_plugin', function ( $update, $item ) {
	return ( isset( $item->plugin ) && PVRD_BASENAME === $item->plugin ) ? true : $update;
}, 20, 2 );

// Pārbauda reizi stundā (nevis divreiz dienā), lai jaunā versija mājaslapā parādās ātri.
add_action( 'pvrd_hourly_update', function () {
	$info = pvrd_remote_info( true );
	if ( ! empty( $info['version'] ) && version_compare( $info['version'], PVRD_VER, '>' ) ) {
		delete_site_transient( 'update_plugins' );
		wp_update_plugins();
		if ( function_exists( 'wp_maybe_auto_update' ) ) {
			wp_maybe_auto_update();
		}
	}
} );
add_action( 'init', function () {
	if ( ! wp_next_scheduled( 'pvrd_hourly_update' ) ) {
		wp_schedule_event( time() + 300, 'hourly', 'pvrd_hourly_update' );
	}
} );
register_deactivation_hook( __FILE__, function () {
	wp_clear_scheduled_hook( 'pvrd_hourly_update' );
} );

add_action( 'wp_enqueue_scripts', function () {
	wp_register_style( 'pvrd', plugins_url( 'assets/planner.css', __FILE__ ), array(), PVRD_VER );
	wp_register_script( 'pvrd', plugins_url( 'assets/planner.js', __FILE__ ), array(), PVRD_VER, true );
} );

/**
 * Mājaslapas produkti (CPT "produkti"), lai rīks tos ieteiktu automātiski.
 * Jauns produkts parādās rīkā, tiklīdz tas publicēts un tam piešķirta kategorija. Kešs 1 h, notīrās, saglabājot produktu.
 */
function pvrd_products( $lang ) {
	$key = 'pvrd_products_' . sanitize_key( $lang ? $lang : 'x' );
	$out = get_transient( $key );
	if ( false !== $out ) {
		return $out;
	}
	$out = array();
	if ( post_type_exists( 'produkti' ) ) {
		$args = array(
			'post_type'      => 'produkti',
			'post_status'    => 'publish',
			'posts_per_page' => 300,
			'no_found_rows'  => true,
		);
		if ( function_exists( 'pll_current_language' ) && $lang ) {
			$args['lang'] = $lang;
		}
		foreach ( get_posts( $args ) as $p ) {
			$terms = get_the_terms( $p, 'produktu-kategorija' );
			$cats  = array();
			if ( is_array( $terms ) ) {
				foreach ( $terms as $t ) {
					$cats[] = $t->slug;
					$cats[] = $t->name;
				}
			}
			$out[] = array(
				'id'    => $p->ID,
				'title' => html_entity_decode( get_the_title( $p ), ENT_QUOTES, 'UTF-8' ),
				'url'   => get_permalink( $p ),
				'cats'  => $cats,
			);
		}
	}
	set_transient( $key, $out, HOUR_IN_SECONDS );
	return $out;
}
add_action( 'save_post_produkti', function () {
	foreach ( array( 'lv', 'en', 'x' ) as $l ) {
		delete_transient( 'pvrd_products_' . $l );
	}
} );

/**
 * [provision_telpas_dizainers form="3" email="provision@provision.lv"]
 * form  – Gravity Forms formas ID (forma tiek ievietota slēpta; rīks to aizpilda un nosūta).
 * email – rezerves e-pasts, ja forma nav pieejama (atver e-pasta programmu).
 */
add_shortcode( 'provision_telpas_dizainers', function ( $atts ) {
	$a = shortcode_atts( array(
		'form'  => '',
		'email' => 'provision@provision.lv',
	), $atts, 'provision_telpas_dizainers' );

	$lang = function_exists( 'pll_current_language' ) ? pll_current_language( 'slug' ) : substr( get_locale(), 0, 2 );
	$form_id = absint( $a['form'] );

	$config = array(
		'mount' => 'pvrd',
		'email' => sanitize_email( $a['email'] ),
		'lang'  => ( 'en' === $lang ) ? 'en' : 'lv',
	);
	$config['products'] = pvrd_products( $lang );
	if ( $form_id ) {
		$config['formSelector'] = '#gform_' . $form_id;
	}

	wp_enqueue_style( 'pvrd' );
	wp_enqueue_script( 'pvrd' );
	wp_add_inline_script( 'pvrd', 'window.PVRP_CONFIG=' . wp_json_encode( $config ) . ';', 'before' );

	$html = '<div id="pvrd" class="pvrd-host"></div>';

	if ( $form_id && function_exists( 'gravity_form' ) ) {
		// Forma ir lapā (lai darbotos Gravity Forms, reCAPTCHA un paziņojumi), bet apmeklētājs to neredz.
		$html .= '<div class="pvrd-gf" aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden">';
		$html .= gravity_form( $form_id, false, false, false, null, true, 0, false );
		$html .= '</div>';
	}
	return $html;
} );
