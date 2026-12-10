<?php
/**
 * Makes the preview of the extension, without WordPress, in _site/ or in the folder given: the pages of
 * preview/, filled with the example wall (example/) as a site writes it in its pages and with the choice of the
 * theme they share (preview/theme-choice.html), then what they load:
 * blocks/view.js, blocks/view.css, the image, and the other files of preview/. The routes are placed by the
 * PHP of the extension (quickdrawn_page_routes), as on a site; an example with a problem stops it.
 * Run: sh tools/preview.sh (by PHP, or by Docker without it).
 *
 * @package Quickdrawn
 */

define( 'ABSPATH', __DIR__ );

/** What validate.php and shortcodes.php need of WordPress: the example writes each name alike everywhere. */
function remove_accents( $text ) {
	return $text;
}
function add_shortcode() {
}
function __( $text ) {
	return $text;
}

// A file that cannot be read or written stops it.
set_error_handler(
	function ( $level, $message ) {
		fwrite( STDERR, "preview: $message\n" );
		exit( 1 );
	}
);

$root = dirname( __DIR__ );
require $root . '/quickdrawn/inc/validate.php';
require $root . '/quickdrawn/inc/shortcodes.php';

$site        = $argv[1] ?? $root . '/_site';
$plan_text   = file_get_contents( $root . '/example/plan.json' );
$routes_text = file_get_contents( $root . '/example/routes.json' );
$read        = quickdrawn_read_plan( $plan_text );
$plan        = $read['plan'];
$routes      = $plan ? quickdrawn_read_routes( $routes_text, $plan ) : null;
// The image and the routes are checked with the plan, when it passes.
$problems    = $plan ? array_merge( $read['problems'], quickdrawn_check_image( $root . '/example/plan.webp', $plan ), $routes['problems'] ) : $read['problems'];
if ( $problems ) {
	fwrite( STDERR, 'preview: the example has problems: ' . json_encode( $problems ) . "\n" );
	exit( 1 );
}

// As the footer of a page of a site (blocks.php).
$script = function ( $attribute, $value ) {
	return "<script type=\"application/json\" $attribute>" . json_encode( $value, QUICKDRAWN_PAGE_JSON | JSON_THROW_ON_ERROR ) . '</script>';
};
$data   = array(
	'name'   => $routes['routes']->wall ?? '',
	'image'  => 'plan.webp',
	'plan'   => $plan,
	'routes' => quickdrawn_page_routes( $routes_text, $plan ),
);
$theme_choice = "$root/preview/theme-choice.html";
// The French of blocks/view.js, in the file WordPress gives it from (named by the md5 of its path).
$french = json_decode( file_get_contents( $root . '/quickdrawn/languages/quickdrawn-fr_FR-' . md5( 'blocks/view.js' ) . '.json' ) );
$fill   = array(
	'{{data}}'        => $script( 'data-quickdrawn-data="example"', $data ),
	'{{translation}}' => $script( 'id="quickdrawn-fr"', $french->locale_data->messages ),
	'{{theme}}'       => rtrim( file_get_contents( $theme_choice ) ),
);
// What the shortcodes show, {{lines}} and {{routes}}.
foreach ( quickdrawn_shortcodes() as $name => $shortcode ) {
	$fill[ '{{' . $name . '}}' ] = $shortcode['count']( $plan, $routes_text );
}

is_dir( $site ) || mkdir( $site, 0777, true );
$files = array_merge( array( "$root/quickdrawn/blocks/view.js", "$root/quickdrawn/blocks/view.css", "$root/example/plan.webp" ), array_diff( glob( "$root/preview/*" ), array( $theme_choice ) ) );
foreach ( $files as $file ) {
	$target = $site . '/' . basename( $file );
	if ( '.html' === substr( $file, -5 ) ) {
		file_put_contents( $target, strtr( file_get_contents( $file ), $fill ) );
	} else {
		copy( $file, $target );
	}
}
echo "preview: made in $site\n";
