<?php
/**
 * Tests of quickdrawn/inc/validate.php, without WordPress: the example of Quickdrawn (example/) must be
 * read without a problem, and each broken file must give the problem expected.
 * Run: php tests/validate.php (tools/check.sh runs it under PHP 7.4 and the latest PHP).
 *
 * @package Quickdrawn
 */

define( 'ABSPATH', __DIR__ );

/** What validate.php needs of WordPress: remove_accents(), for the accents of these tests. */
function remove_accents( $text ) {
	return strtr( $text, array( 'é' => 'e', 'è' => 'e', 'ê' => 'e', 'É' => 'E', 'à' => 'a', 'ç' => 'c', 'ô' => 'o' ) );
}

require __DIR__ . '/../quickdrawn/inc/validate.php';

$passed = 0;
$failed = 0;

/** Counts a test, and tells it when it fails. */
function check( $label, $is_right, $found = null ) {
	global $passed, $failed;
	if ( $is_right ) {
		++$passed;
		return;
	}
	++$failed;
	echo "FAILED $label" . ( null === $found ? '' : ': ' . json_encode( $found, JSON_UNESCAPED_UNICODE ) ) . "\n";
}

/** The codes of some problems, in their order. */
function codes( $problems ) {
	return array_column( $problems, 'code' );
}

/** A file of the example, as text. */
function example( $name ) {
	return file_get_contents( __DIR__ . '/../example/' . $name );
}

/** The text of a file of the example, changed by $change, which gets its content as objects. */
function changed( $name, $change ) {
	$content = json_decode( example( $name ) );
	$change( $content );
	return json_encode( $content, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES );
}

/** Checks that a changed routes.json gives these problems, in this order, with the plan of the example. */
function check_routes( $label, $change, $expected ) {
	global $plan;
	$problems = quickdrawn_read_routes( changed( 'routes.json', $change ), $plan )['problems'];
	check( $label, codes( $problems ) === $expected, $problems );
}

/** Checks that a changed plan.json gives these problems, in this order. */
function check_plan( $label, $change, $expected ) {
	$problems = quickdrawn_read_plan( changed( 'plan.json', $change ) )['problems'];
	check( $label, codes( $problems ) === $expected, $problems );
}

// The example: read without a problem.
$read = quickdrawn_read_plan( example( 'plan.json' ) );
$plan = $read['plan'];
check( 'example plan', null !== $plan && array() === $read['problems'], $read['problems'] );
check( 'example plan: 22 lines', 22 === count( $plan->lines ) );
$problems = quickdrawn_check_image( __DIR__ . '/../example/plan.webp', $plan );
check( 'example image', array() === $problems, $problems );
$read = quickdrawn_read_routes( example( 'routes.json' ), $plan );
check( 'example routes', null !== $read['routes'] && array() === $read['problems'], $read['problems'] );
// As tests/view.test.js counts them in the page.
$count = quickdrawn_route_count( example( 'routes.json' ), $plan );
check( 'example routes: 59 routes, as blocks/view.js counts them (wallRoutes)', 59 === $count, $count );
// A multi-pitch route told by its colour on a pitch, and by its code on the next, is one route.
$count = quickdrawn_route_count(
	changed(
		'routes.json',
		function ( $routes ) {
			foreach ( $routes->pitches as $route ) {
				if ( '5.2' === $route->pitch ) {
					$route->color = $routes->colors->{$route->color};
				}
			}
		}
	),
	$plan
);
check( 'a colour by its name, then by its code: one route', 59 === $count, $count );
$read = quickdrawn_read_routes( "\xEF\xBB\xBF" . example( 'routes.json' ), $plan );
check( 'a byte order mark first', array() === $read['problems'], $read['problems'] );

// The image.
$smaller = json_decode( example( 'plan.json' ) );
--$smaller->image->width;
check( 'image of another size', array( 'image_size' ) === codes( quickdrawn_check_image( __DIR__ . '/../example/plan.webp', $smaller ) ) );
check( 'image that is not WebP', array( 'image_not_webp' ) === codes( quickdrawn_check_image( __DIR__ . '/../example/routes.json', $plan ) ) );

// A broken plan.
check( 'plan that is not JSON', array( 'json' ) === codes( quickdrawn_read_plan( '{"format": ' )['problems'] ) );
check( 'routes sent as the plan', array( 'not_format' ) === codes( quickdrawn_read_plan( example( 'routes.json' ) )['problems'] ) );
check_plan( 'plan of a newer version', function ( $plan ) { $plan->version = 2; }, array( 'newer_version' ) );
check_plan( 'version written as a text', function ( $plan ) { $plan->version = '1'; }, array( 'value' ) );
check_plan( 'disc written as a list', function ( $plan ) { $plan->lines[0]->disc = array( 1 ); }, array( 'value' ) );
check_plan( 'disc that is not a disc', function ( $plan ) { $plan->lines[0]->disc = 2; }, array( 'value' ) );
check_plan( 'point outside the image', function ( $plan ) { $plan->points[1]->at = array( 5000, 10 ); }, array( 'value' ) );
check_plan( 'pitch that ends on a quickdraw', function ( $plan ) { array_pop( $plan->pitches[0]->points ); array_pop( $plan->pitches[0]->profiles ); }, array( 'value' ) );
check_plan( 'unknown profile', function ( $plan ) { $plan->pitches[0]->profiles[0] = 9; }, array( 'value' ) );
check_plan(
	'pitch on no line',
	function ( $plan ) {
		array_shift( $plan->lines );
	},
	array( 'pitch_without_line' )
);
check_plan( 'line with an unknown pitch', function ( $plan ) { $plan->lines[0]->pitches[] = '99'; }, array( 'value' ) );
check_plan( 'two lines of the same number', function ( $plan ) { $plan->lines[1]->id = 1; }, array( 'value' ) );

// Broken routes: each mistake is told.
check( 'routes that are not JSON', array( 'json' ) === codes( quickdrawn_read_routes( '{"format": "quickdrawn-routes",}', $plan )['problems'] ) );
check_routes( 'routes of a newer version', function ( $routes ) { $routes->version = 2; }, array( 'newer_version' ) );
check_routes( 'misspelt field at the top', function ( $routes ) { $routes->colour = 'x'; }, array( 'unknown_field' ) );
check_routes( 'misspelt field in a route', function ( $routes ) { $routes->pitches[0]->colour = 'jaune'; }, array( 'unknown_field' ) );
check_routes( 'misspelt field in a line', function ( $routes ) { $routes->lines->{'2'}->grades = '6a'; }, array( 'unknown_field' ) );
check_routes( 'date written day/month', function ( $routes ) { $routes->pitches[0]->date = '11/2026'; }, array( 'value' ) );
check_routes( 'three colours', function ( $routes ) { $routes->pitches[0]->color = array( 'noir', 'blanc', 'vert' ); }, array( 'value' ) );
check_routes( 'line that is not a number', function ( $routes ) { $routes->lines->x = new stdClass(); }, array( 'value' ) );
check_routes( 'same colour twice in the palette', function ( $routes ) { $routes->colors->{'Vért'} = '#00ff00'; }, array( 'value' ) );
check_routes( 'wrong colour code', function ( $routes ) { $routes->colors->rouge = 'red'; }, array( 'value' ) );
check_routes( 'pitch not on the plan', function ( $routes ) { $routes->pitches[0]->pitch = '99'; }, array( 'no_pitch' ) );
check_routes( 'colour still to choose', function ( $routes ) { $routes->pitches[0]->color = ''; }, array( 'colour_to_choose' ) );
check_routes( 'unknown colour', function ( $routes ) { $routes->pitches[0]->color = 'fuchsia'; }, array( 'unknown_colour' ) );
check_routes( 'two routes of a colour on a pitch, whatever its capitals', function ( $routes ) { $routes->pitches[1]->color = 'Jaune'; }, array( 'same_colour' ) );
check_routes( 'example left in a route', function ( $routes ) { $routes->pitches[0]->name = ' [Nom de la voie] '; }, array( 'example_text' ) );
check_routes( 'example left in a line', function ( $routes ) { $routes->lines->{'2'}->grade = '[5c]'; }, array( 'example_text' ) );
check_routes( 'code that the palette does not name', function ( $routes ) { $routes->pitches[0]->color = '#123456'; }, array( 'unnamed_colour' ) );
check_routes(
	'pitch without a route',
	function ( $routes ) {
		$routes->pitches = array_values( array_filter( $routes->pitches, function ( $route ) { return '3' !== $route->pitch; } ) );
	},
	array( 'pitch_without_route' )
);

// What is the same, written otherwise.
check_routes( 'pitch written as a number, colour with capitals and accents', function ( $routes ) { $routes->pitches[0]->pitch = 1; $routes->pitches[0]->color = ' JAUNE '; }, array() );
check_routes( 'pitch name with capitals', function ( $routes ) { $routes->pitches[17]->pitch = '6B.2'; }, array() );
check_routes( 'colour given by its code, as the palette has it', function ( $routes ) { $routes->pitches[0]->color = '#FBC02D'; }, array() );
check( 'short colour code', '#aabbcc' === quickdrawn_hex_code( '#ABC' ) );
check_routes( 'version written 1.0', function ( $routes ) { $routes->version = 1.0; }, array() );
check_routes( 'pitch written 1.0', function ( $routes ) { $routes->pitches[0]->pitch = 1.0; }, array() );
check_routes(
	'no-break spaces around a colour and a pitch, as JavaScript trims them',
	function ( $routes ) {
		$routes->pitches[0]->color = "jaune\u{00A0}";
		$routes->pitches[0]->pitch = "\u{00A0}1\u{FEFF}";
	},
	array()
);
check_routes( 'example between no-break spaces', function ( $routes ) { $routes->pitches[0]->name = "\u{00A0}[Nom de la voie]\u{00A0}"; }, array( 'example_text' ) );

// What Quickdrawn refuses: null for a field that can only be left out, a line break after a value.
check_routes( 'grade null', function ( $routes ) { $routes->pitches[0]->grade = null; }, array( 'value' ) );
check_routes( 'wall null', function ( $routes ) { $routes->wall = null; }, array( 'value' ) );
check_routes( 'lines null', function ( $routes ) { $routes->lines = null; }, array( 'value' ) );
check_routes( 'instructions of a line null', function ( $routes ) { $routes->lines->{'2'}->instructions = null; }, array( 'value' ) );
check_routes( 'date followed by a line break', function ( $routes ) { $routes->pitches[0]->date = "2026-11\n"; }, array( 'value' ) );
check_routes( 'pitch 0', function ( $routes ) { $routes->pitches[0]->pitch = 0; }, array( 'value' ) );
check_routes( 'pitch 1.5', function ( $routes ) { $routes->pitches[0]->pitch = 1.5; }, array( 'value' ) );
check_routes( 'fields left out', function ( $routes ) { unset( $routes->wall, $routes->lines, $routes->pitches[0]->grade, $routes->pitches[0]->date ); }, array() );

// A code that two names of the palette have: the first name, as palette.find() gives it.
$routes                 = json_decode( example( 'routes.json' ) );
$routes->colors->dorado = $routes->colors->jaune;
$colours                = quickdrawn_route_colours( array( $routes->colors->jaune ), quickdrawn_palette( $routes ) );
check( 'code of two names: the first', 'jaune' === $colours[0]['name'], $colours );

// Two routes of a colour on a pitch whose name has a space: the problem names the whole pitch.
$spaced   = quickdrawn_read_plan( changed( 'plan.json', function ( $plan ) { $plan->pitches[0]->id = '1 bis'; $plan->lines[0]->pitches = array( '1 bis' ); } ) )['plan'];
$problems = quickdrawn_read_routes(
	changed(
		'routes.json',
		function ( $routes ) {
			foreach ( $routes->pitches as $route ) {
				$route->pitch = '1' === $route->pitch ? '1 bis' : $route->pitch;
			}
			$routes->pitches[1]->color = 'jaune';
		}
	),
	$spaced
)['problems'];
check( 'same colour on a pitch named with a space', array( 'same_colour' ) === codes( $problems ) && '1 bis' === $problems[0]['args']['pitch'], $problems );

// The routes placed for the page: the pitch as the plan names it, the colours found in the palette.
$placed = quickdrawn_read_routes(
	changed(
		'routes.json',
		function ( $routes ) {
			$routes->pitches[0]->pitch = 1;
			$routes->pitches[0]->color = 'JAUNE';
		}
	),
	$plan
)['placed'];
check(
	'routes placed with the id of their pitch and their colours',
	'1' === $placed[0]['pitch'] && array( array( 'name' => 'jaune', 'hex' => '#fbc02d' ) ) === $placed[0]['colours'] && '4c' === $placed[0]['grade'],
	$placed[0]
);
// A wall without routes has none to count.
check( 'no routes: 0 routes', 0 === quickdrawn_route_count( null, $plan ) );
// Routes stored that no longer pass the checks: 0, without a warning.
$warnings = array();
set_error_handler( function ( $level, $message ) use ( &$warnings ) {
	$warnings[] = $message;
	return true;
} );
$count = quickdrawn_route_count( 'not JSON', $plan );
restore_error_handler();
check( 'routes that do not pass: 0 routes, no warning', 0 === $count && array() === $warnings, $warnings );

// The routes the page gets (quickdrawn_page_routes): none without routes.json, nor from a file that does not pass.
check( 'routes for the page: none without routes.json', null === quickdrawn_page_routes( null, $plan ) );
check( 'routes for the page: none from routes that do not pass', null === quickdrawn_page_routes( '{"format": "quickdrawn-routes",}', $plan ) );
$page_routes = quickdrawn_page_routes( example( 'routes.json' ), $plan );
check(
	'routes for the page: the lines of the example and its 65 routes placed',
	json_decode( example( 'routes.json' ) )->lines == $page_routes['lines'] && 65 === count( $page_routes['pitches'] ),
	$page_routes
);
// Without lines, an object all the same: written {} in the page, as blocks/view.js reads them.
$page_routes = quickdrawn_page_routes(
	changed(
		'routes.json',
		function ( $routes ) {
			unset( $routes->lines );
		}
	),
	$plan
);
check( 'routes for the page: lines {} without lines', '{}' === json_encode( $page_routes['lines'] ) );

echo "$passed passed, $failed failed\n";
exit( $failed > 0 ? 1 : 0 );
