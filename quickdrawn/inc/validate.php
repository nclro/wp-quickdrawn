<?php
/**
 * Reading and checking the files that Quickdrawn exports: plan.json, plan.webp and routes.json. Their
 * formats are described by Quickdrawn, in docs/format-plan.md and docs/format-voies.md
 * (https://github.com/nclro/quickdrawn): this file applies their rules, as Quickdrawn does in
 * src/engine/routes/routeFile.ts and wallRoutes.ts.
 *
 * A problem is an array: its level ('error' keeps the files from being saved, 'warning' does not), its
 * code, and the values its message needs (quickdrawn_problem_message() in admin.php writes it). A place
 * in a file is written as in JavaScript, with ranks counted from 1: pitches[3].date is the date of the
 * third route.
 *
 * Nothing here calls WordPress but remove_accents(), so that tests/validate.php runs without it.
 *
 * @package Quickdrawn
 */

defined( 'ABSPATH' ) || exit;

define( 'QUICKDRAWN_PLAN_FORMAT', 'quickdrawn-plan' );
define( 'QUICKDRAWN_ROUTES_FORMAT', 'quickdrawn-routes' );
/** The versions of the formats this extension reads: a file of a newer version is refused. */
define( 'QUICKDRAWN_PLAN_VERSION', 1 );
define( 'QUICKDRAWN_ROUTES_VERSION', 1 );
/** The fields of routes.json, at the top of the file, in a line of `lines` and in a route of `pitches`. */
define( 'QUICKDRAWN_ROUTES_FIELDS', array( 'format', 'version', 'wall', 'colors', 'lines', 'pitches' ) );
define( 'QUICKDRAWN_LINE_FIELDS', array( 'grade', 'instructions' ) );
define( 'QUICKDRAWN_ROUTE_FIELDS', array( 'pitch', 'color', 'grade', 'name', 'setter', 'date', 'instructions' ) );
/**
 * How the data of a wall is written in a page (blocks.php, tools/preview.php): JSON_HEX_TAG, so that no text
 * closes its script element.
 */
define( 'QUICKDRAWN_PAGE_JSON', JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG );

/** A problem found in a file. */
function quickdrawn_problem( $level, $code, $args = array() ) {
	return array(
		'level' => $level,
		'code'  => $code,
		'args'  => $args,
	);
}

/** Whether some of the problems keep the files from being saved. */
function quickdrawn_has_error( $problems ) {
	return in_array( 'error', array_column( $problems, 'level' ), true );
}

/** Records that the value at a place of a file is missing or wrong, unless $is_right; returns $is_right. */
function quickdrawn_expect( $is_right, $file, $place, &$problems ) {
	if ( ! $is_right ) {
		$problems[] = quickdrawn_problem(
			'error',
			'value',
			array(
				'file'  => $file,
				'place' => $place,
			)
		);
	}
	return $is_right;
}

/** The content of a JSON text, as objects (null for null); a byte order mark, which some editors write first, is not JSON. */
function quickdrawn_json( $text ) {
	return json_decode( preg_replace( '/^\xEF\xBB\xBF/', '', (string) $text ), false );
}

/**
 * The content of a JSON file of Quickdrawn, as objects, once its format and its version are checked;
 * null, with a problem, for a file that is not JSON, not of this format, or of a newer version.
 */
function quickdrawn_decode( $text, $file, $format, $version, &$problems ) {
	$value = quickdrawn_json( $text );
	if ( JSON_ERROR_NONE !== json_last_error() ) {
		$problems[] = quickdrawn_problem(
			'error',
			'json',
			array(
				'file'   => $file,
				'reason' => json_last_error_msg(),
			)
		);
		return null;
	}
	if ( ! is_object( $value ) || ( $value->format ?? null ) !== $format ) {
		$problems[] = quickdrawn_problem(
			'error',
			'not_format',
			array(
				'file'   => $file,
				'format' => $format,
			)
		);
		return null;
	}
	$written = quickdrawn_whole( $value->version ?? null );
	if ( ! quickdrawn_expect( null !== $written && $written >= 1, $file, 'version', $problems ) ) {
		return null;
	}
	if ( $written > $version ) {
		$problems[] = quickdrawn_problem(
			'error',
			'newer_version',
			array(
				'file'      => $file,
				'version'   => $written,
				'supported' => $version,
			)
		);
		return null;
	}
	return $value;
}

/** Whether a value is a list of texts. */
function quickdrawn_is_texts( $value ) {
	return is_array( $value ) && count( array_filter( $value, 'is_string' ) ) === count( $value );
}

/** Whether a value is a whole number from 1. */
function quickdrawn_is_rank( $value ) {
	return is_int( $value ) && $value >= 1;
}

/** A whole number written 24 or 24.0, the same number for JavaScript, as an integer; null for any other value. */
function quickdrawn_whole( $value ) {
	return is_int( $value ) || ( is_float( $value ) && floor( $value ) === $value ) ? (int) $value : null;
}

/** Whether a field that can be left out is absent, or passes $is_right: null is not absent, for Quickdrawn. */
function quickdrawn_is_absent_or( $object, $field, $is_right ) {
	return ! property_exists( $object, $field ) || $is_right( $object->$field );
}

/** A text without the spaces around it, no-break spaces included, as JavaScript trims it: trim() keeps them. */
function quickdrawn_trim( $text ) {
	return (string) preg_replace( '/^[\s\x{FEFF}]+|[\s\x{FEFF}]+$/u', '', (string) $text );
}

/**
 * Reads plan.json: returns the plan, as objects, and its problems; the plan is null when the file has
 * an error. The plan comes from Quickdrawn, which checks it: an error means a damaged file, so it is
 * told by its place in the file only.
 */
function quickdrawn_read_plan( $text ) {
	$problems = array();
	$file     = 'plan.json';
	$plan     = quickdrawn_decode( $text, $file, QUICKDRAWN_PLAN_FORMAT, QUICKDRAWN_PLAN_VERSION, $problems );
	if ( null === $plan ) {
		return array(
			'plan'     => null,
			'problems' => $problems,
		);
	}

	$image    = $plan->image ?? null;
	$is_image = quickdrawn_expect(
		is_object( $image ) && 'plan.webp' === ( $image->file ?? null ) && quickdrawn_is_rank( $image->width ?? null ) && quickdrawn_is_rank( $image->height ?? null ),
		$file,
		'image',
		$problems
	);

	$profiles = $plan->profiles ?? null;
	if ( quickdrawn_expect( is_array( $profiles ), $file, 'profiles', $problems ) ) {
		foreach ( $profiles as $index => $profile ) {
			$angle = $profile->angle ?? null;
			quickdrawn_expect(
				is_object( $profile ) && ( $profile->id ?? null ) === $index + 1 && is_string( $profile->label ?? null ) && ( is_int( $angle ) || is_float( $angle ) ),
				$file,
				'profiles[' . ( $index + 1 ) . ']',
				$problems
			);
		}
	}

	// What a part of the plan cites of another is kept even when a field of it is wrong, so that a
	// mistake is told once, at its place, and not again by each part that cites it.

	// The kind of each point, by its id: the ids go from 1, in the order of the list.
	$kinds  = array();
	$points = $plan->points ?? null;
	if ( quickdrawn_expect( is_array( $points ), $file, 'points', $problems ) ) {
		foreach ( $points as $index => $point ) {
			$at   = $point->at ?? null;
			$kind = $point->kind ?? null;
			$is_point = is_object( $point )
				&& ( $point->id ?? null ) === $index + 1
				&& in_array( $kind, array( 'disc', 'quickdraw', 'waypoint', 'anchor' ), true )
				&& ( 'anchor' !== $kind || ( is_string( $point->name ?? null ) && '' !== $point->name ) )
				&& is_array( $at ) && 2 === count( $at ) && is_int( $at[0] ?? null ) && is_int( $at[1] ?? null )
				&& ( ! $is_image || ( $at[0] >= 0 && $at[0] <= $image->width && $at[1] >= 0 && $at[1] <= $image->height ) )
				&& ( ! isset( $point->comment ) || is_string( $point->comment ) );
			quickdrawn_expect( $is_point, $file, 'points[' . ( $index + 1 ) . ']', $problems );
			$kinds[ $index + 1 ] = $kind;
		}
	}

	// The pitches, by their id: each goes from its first point up to its anchor, and each of its stretches
	// has a profile, or null.
	$pitch_ids = array();
	$pitches   = $plan->pitches ?? null;
	if ( quickdrawn_expect( is_array( $pitches ), $file, 'pitches', $problems ) ) {
		foreach ( $pitches as $index => $pitch ) {
			$id             = $pitch->id ?? null;
			$pitch_points   = $pitch->points ?? null;
			$pitch_profiles = $pitch->profiles ?? null;
			$is_named       = is_string( $id ) && '' !== quickdrawn_trim( $id ) && ! isset( $pitch_ids[ quickdrawn_plain_name( $id ) ] );
			if ( $is_named ) {
				$pitch_ids[ quickdrawn_plain_name( $id ) ] = $id;
			}
			$is_pitch = $is_named && is_array( $pitch_points ) && count( $pitch_points ) >= 1
				&& is_array( $pitch_profiles ) && count( $pitch_profiles ) === count( $pitch_points ) - 1;
			if ( $is_pitch ) {
				foreach ( $pitch_points as $point_id ) {
					$is_pitch = $is_pitch && is_int( $point_id ) && in_array( $kinds[ $point_id ] ?? null, array( 'quickdraw', 'waypoint', 'anchor' ), true );
				}
				$is_pitch = $is_pitch && 'anchor' === $kinds[ end( $pitch_points ) ];
				foreach ( $pitch_profiles as $profile_id ) {
					$is_pitch = $is_pitch && ( null === $profile_id || ( is_int( $profile_id ) && $profile_id >= 1 && $profile_id <= count( (array) $profiles ) ) );
				}
			}
			quickdrawn_expect( $is_pitch, $file, 'pitches[' . ( $index + 1 ) . ']', $problems );
		}
	}

	// The lines: each has its disc and its pitches, and each pitch is on a line.
	$line_ids = array();
	$on_line  = array();
	$lines    = $plan->lines ?? null;
	if ( quickdrawn_expect( is_array( $lines ), $file, 'lines', $problems ) ) {
		foreach ( $lines as $index => $line ) {
			$id           = $line->id ?? null;
			$disc         = $line->disc ?? null;
			$line_pitches = $line->pitches ?? null;
			$is_line      = quickdrawn_is_rank( $id ) && ! isset( $line_ids[ $id ] )
				&& is_int( $disc ) && 'disc' === ( $kinds[ $disc ] ?? null )
				&& quickdrawn_is_texts( $line_pitches ) && count( $line_pitches ) >= 1
				&& ( ! isset( $line->comment ) || is_string( $line->comment ) );
			if ( quickdrawn_is_texts( $line_pitches ) ) {
				foreach ( $line_pitches as $pitch_id ) {
					$is_line              = $is_line && in_array( $pitch_id, $pitch_ids, true );
					$on_line[ $pitch_id ] = true;
				}
			}
			quickdrawn_expect( $is_line, $file, 'lines[' . ( $index + 1 ) . ']', $problems );
			if ( quickdrawn_is_rank( $id ) ) {
				$line_ids[ $id ] = true;
			}
		}
	}
	foreach ( $pitch_ids as $pitch_id ) {
		if ( ! isset( $on_line[ $pitch_id ] ) ) {
			$problems[] = quickdrawn_problem( 'error', 'pitch_without_line', array( 'pitch' => $pitch_id ) );
		}
	}

	return array(
		'plan'     => quickdrawn_has_error( $problems ) ? null : $plan,
		'problems' => $problems,
	);
}

/** Checks that plan.webp is a WebP image of the size the plan gives. */
function quickdrawn_check_image( $path, $plan ) {
	$size = is_readable( $path ) ? getimagesize( $path ) : false;
	if ( false === $size || IMAGETYPE_WEBP !== $size[2] ) {
		return array( quickdrawn_problem( 'error', 'image_not_webp' ) );
	}
	if ( $size[0] !== $plan->image->width || $size[1] !== $plan->image->height ) {
		return array(
			quickdrawn_problem(
				'error',
				'image_size',
				array(
					'width'       => $size[0],
					'height'      => $size[1],
					'plan_width'  => $plan->image->width,
					'plan_height' => $plan->image->height,
				)
			),
		);
	}
	return array();
}

/**
 * A name as Quickdrawn compares it: without capitals, accents, nor spaces around or doubled, so that
 * "Gris foncé" and "gris fonce" are the same colour, and "24B" the same pitch as "24b".
 */
function quickdrawn_plain_name( $name ) {
	$name = remove_accents( (string) $name );
	// shortcut: without mbstring, only the capitals of a-z are lowered; enough for the Latin alphabet.
	$name = function_exists( 'mb_strtolower' ) ? mb_strtolower( $name, 'UTF-8' ) : strtolower( $name );
	return preg_replace( '/\s+/u', ' ', quickdrawn_trim( $name ) );
}

/** A colour code as #rrggbb in small letters, from #rgb or #rrggbb; null for a text that is not one. */
function quickdrawn_hex_code( $text ) {
	if ( ! is_string( $text ) || ! preg_match( '/^#([0-9a-f]{3}|[0-9a-f]{6})$/iD', quickdrawn_trim( $text ), $match ) ) {
		return null;
	}
	$figures = strtolower( $match[1] );
	if ( 3 === strlen( $figures ) ) {
		$figures = $figures[0] . $figures[0] . $figures[1] . $figures[1] . $figures[2] . $figures[2];
	}
	return '#' . $figures;
}

/** The name of a pitch as a route writes it: a text, or the number of a line of one pitch; null otherwise. */
function quickdrawn_pitch_name( $value ) {
	$number = quickdrawn_whole( $value );
	if ( null !== $number ) {
		return $number >= 1 ? (string) $number : null;
	}
	return is_string( $value ) && '' !== quickdrawn_trim( $value ) ? quickdrawn_trim( $value ) : null;
}

/** The colours of a route as written: one, or two for a two-coloured route; null otherwise. */
function quickdrawn_written_colours( $value ) {
	if ( is_string( $value ) ) {
		return array( $value );
	}
	return quickdrawn_is_texts( $value ) && 2 === count( $value ) ? $value : null;
}

/** The palette of routes.json, by plain name: array( 'name' => as written, 'hex' => #rrggbb ). */
function quickdrawn_palette( $routes ) {
	$palette = array();
	foreach ( get_object_vars( $routes->colors ) as $name => $code ) {
		$palette[ quickdrawn_plain_name( $name ) ] = array(
			'name' => (string) $name,
			'hex'  => quickdrawn_hex_code( $code ),
		);
	}
	return $palette;
}

/**
 * The colours of a route: a name of the palette, or a code, with the name the palette gives it (null if
 * none). A text that is neither has a null code.
 */
function quickdrawn_route_colours( $written, $palette ) {
	$colours = array();
	foreach ( $written as $text ) {
		$colour = $palette[ quickdrawn_plain_name( $text ) ] ?? null;
		if ( null === $colour ) {
			$hex = quickdrawn_hex_code( $text );
			$colour = array(
				'name' => null === $hex ? $text : null,
				'hex'  => $hex,
			);
			foreach ( $palette as $named ) {
				if ( null !== $hex && $named['hex'] === $hex ) {
					$colour['name'] = $named['name'];
					break;
				}
			}
		}
		$colours[] = $colour;
	}
	return $colours;
}

/** Whether a text is an example of the file template left in place: one between brackets, "[Name of the route]". */
function quickdrawn_is_example( $text ) {
	$text = quickdrawn_trim( $text );
	return strlen( $text ) >= 2 && '[' === $text[0] && ']' === substr( $text, -1 );
}

/**
 * Reads routes.json, written by hand, against the plan it goes with: returns the routes, as objects, the
 * same placed on the plan (placed: each route as an array, with the id of its pitch in the plan and its
 * colours as quickdrawn_route_colours() gives them), and their problems; the routes and the placed
 * routes are null when there is an error.
 */
function quickdrawn_read_routes( $text, $plan ) {
	$problems = array();
	$file     = 'routes.json';
	$routes   = quickdrawn_decode( $text, $file, QUICKDRAWN_ROUTES_FORMAT, QUICKDRAWN_ROUTES_VERSION, $problems );
	if ( null === $routes ) {
		return array(
			'routes'   => null,
			'placed'   => null,
			'problems' => $problems,
		);
	}

	// The form of the file: only the fields of the format, each with a value of the right kind.
	quickdrawn_only_fields( $routes, QUICKDRAWN_ROUTES_FIELDS, '', $problems );
	quickdrawn_expect( quickdrawn_is_absent_or( $routes, 'wall', 'is_string' ), $file, 'wall', $problems );
	$colors = $routes->colors ?? null;
	if ( quickdrawn_expect( is_object( $colors ), $file, 'colors', $problems ) ) {
		$plain_names = array();
		foreach ( get_object_vars( $colors ) as $name => $code ) {
			$plain = quickdrawn_plain_name( $name );
			quickdrawn_expect( '' !== $plain && ! isset( $plain_names[ $plain ] ) && null !== quickdrawn_hex_code( $code ), $file, 'colors.' . $name, $problems );
			$plain_names[ $plain ] = true;
		}
	}
	$lines = $routes->lines ?? null;
	if ( property_exists( $routes, 'lines' ) && quickdrawn_expect( is_object( $lines ), $file, 'lines', $problems ) ) {
		foreach ( get_object_vars( $lines ) as $number => $line ) {
			$place = 'lines.' . $number;
			if ( quickdrawn_expect( 1 === preg_match( '/^[1-9]\d*$/D', (string) $number ) && is_object( $line ), $file, $place, $problems ) ) {
				quickdrawn_only_fields( $line, QUICKDRAWN_LINE_FIELDS, $place, $problems );
				quickdrawn_expect( quickdrawn_is_absent_or( $line, 'grade', 'is_string' ), $file, $place . '.grade', $problems );
				quickdrawn_expect( quickdrawn_is_absent_or( $line, 'instructions', 'quickdrawn_is_texts' ), $file, $place . '.instructions', $problems );
			}
		}
	}
	$written = $routes->pitches ?? null;
	$is_date = function ( $date ) {
		return is_string( $date ) && 1 === preg_match( '/^\d{4}-(0[1-9]|1[0-2])$/D', $date );
	};
	if ( quickdrawn_expect( is_array( $written ), $file, 'pitches', $problems ) ) {
		foreach ( $written as $index => $route ) {
			$place = 'pitches[' . ( $index + 1 ) . ']';
			if ( ! quickdrawn_expect( is_object( $route ), $file, $place, $problems ) ) {
				continue;
			}
			quickdrawn_only_fields( $route, QUICKDRAWN_ROUTE_FIELDS, $place, $problems );
			quickdrawn_expect( null !== quickdrawn_pitch_name( $route->pitch ?? null ), $file, $place . '.pitch', $problems );
			quickdrawn_expect( null !== quickdrawn_written_colours( $route->color ?? null ), $file, $place . '.color', $problems );
			foreach ( array( 'grade', 'name', 'setter' ) as $field ) {
				quickdrawn_expect( quickdrawn_is_absent_or( $route, $field, 'is_string' ), $file, $place . '.' . $field, $problems );
			}
			quickdrawn_expect( quickdrawn_is_absent_or( $route, 'date', $is_date ), $file, $place . '.date', $problems );
			quickdrawn_expect( quickdrawn_is_absent_or( $route, 'instructions', 'quickdrawn_is_texts' ), $file, $place . '.instructions', $problems );
		}
	}
	if ( quickdrawn_has_error( $problems ) ) {
		return array(
			'routes'   => null,
			'placed'   => null,
			'problems' => $problems,
		);
	}

	// The routes on the pitches of the plan, as Quickdrawn places them (wallRoutes.ts, placedRoutes).
	$pitch_of_name = array();
	foreach ( $plan->pitches as $pitch ) {
		$pitch_of_name[ quickdrawn_plain_name( $pitch->id ) ] = $pitch->id;
	}
	$palette  = quickdrawn_palette( $routes );
	$named    = array();
	$by_pitch = array();
	$placed   = array();
	$unnamed  = array();
	$examples = array();
	foreach ( (array) $lines as $number => $line ) {
		foreach ( array_merge( array( $line->grade ?? null ), $line->instructions ?? array() ) as $text ) {
			$examples[] = array(
				'line' => (int) $number,
				'text' => $text,
			);
		}
	}
	foreach ( $written as $index => $route ) {
		$rank    = $index + 1;
		$written_pitch = quickdrawn_pitch_name( $route->pitch );
		$named[ quickdrawn_plain_name( $written_pitch ) ] = true;
		$pitch   = $pitch_of_name[ quickdrawn_plain_name( $written_pitch ) ] ?? null;
		$about   = array(
			'route' => $rank,
			'pitch' => $written_pitch,
		);
		if ( null === $pitch ) {
			$problems[] = quickdrawn_problem( 'error', 'no_pitch', $about );
		}
		$colours = quickdrawn_route_colours( quickdrawn_written_colours( $route->color ), $palette );
		$codes   = array();
		foreach ( $colours as $colour ) {
			if ( null === $colour['hex'] ) {
				$problems[] = '' === quickdrawn_plain_name( $colour['name'] )
					? quickdrawn_problem( 'error', 'colour_to_choose', $about )
					: quickdrawn_problem( 'error', 'unknown_colour', $about + array( 'colour' => $colour['name'] ) );
			} elseif ( null === $colour['name'] ) {
				$unnamed[ $colour['hex'] ] = true;
			}
			$codes[] = $colour['hex'];
		}
		if ( null !== $pitch && ! in_array( null, $codes, true ) ) {
			$by_pitch[ $pitch ][ implode( '+', $codes ) ][] = $rank;
		}
		$placed[] = array(
			'pitch'   => $pitch,
			'colours' => $colours,
		) + get_object_vars( $route );
		foreach ( array_merge( array( $route->grade ?? null, $route->name ?? null, $route->setter ?? null ), $route->instructions ?? array() ) as $text ) {
			$examples[] = $about + array( 'text' => $text );
		}
	}
	foreach ( $examples as $example ) {
		if ( null !== $example['text'] && quickdrawn_is_example( $example['text'] ) ) {
			$problems[] = quickdrawn_problem( 'error', 'example_text', $example );
		}
	}
	foreach ( $by_pitch as $pitch => $by_colours ) {
		foreach ( $by_colours as $ranks ) {
			if ( count( $ranks ) > 1 ) {
				$problems[] = quickdrawn_problem(
					'error',
					'same_colour',
					array(
						'pitch'  => (string) $pitch,
						'routes' => implode( ', ', $ranks ),
					)
				);
			}
		}
	}
	foreach ( array_keys( $unnamed ) as $hex ) {
		$problems[] = quickdrawn_problem( 'warning', 'unnamed_colour', array( 'colour' => $hex ) );
	}
	foreach ( $plan->pitches as $pitch ) {
		if ( ! isset( $named[ quickdrawn_plain_name( $pitch->id ) ] ) ) {
			$problems[] = quickdrawn_problem( 'warning', 'pitch_without_route', array( 'pitch' => $pitch->id ) );
		}
	}

	$is_wrong = quickdrawn_has_error( $problems );
	return array(
		'routes'   => $is_wrong ? null : $routes,
		'placed'   => $is_wrong ? null : $placed,
		'problems' => $problems,
	);
}

/** Records each field of an object of routes.json that is not one of the format there: misspelt, most likely. */
function quickdrawn_only_fields( $value, $known, $place, &$problems ) {
	foreach ( array_keys( get_object_vars( $value ) ) as $field ) {
		if ( ! in_array( (string) $field, $known, true ) ) {
			$problems[] = quickdrawn_problem(
				'error',
				'unknown_field',
				array(
					'place' => $place,
					'field' => (string) $field,
					'known' => implode( ', ', $known ),
				)
			);
		}
	}
}

/**
 * The routes of a wall as blocks/view.js draws them: what routes.json says of the lines, and its routes
 * placed on their pitches; null for none. The page compares no names: the routes are placed here, as when
 * the file was checked, so that a route accepted is a route drawn. $routes: the text of routes.json, or null.
 */
function quickdrawn_page_routes( $routes, $plan ) {
	if ( null === $routes ) {
		return null;
	}
	$read = quickdrawn_read_routes( $routes, $plan );
	return null === $read['placed'] ? null : array(
		'lines'   => $read['routes']->lines ?? new stdClass(),
		'pitches' => $read['placed'],
	);
}

/**
 * How many routes a wall has, as a climber counts them, and as blocks/view.js lists them (wallRoutes): a
 * multi-pitch route has an entry on each of its pitches, so a route is told by its line and the codes of
 * its colours ("noir" on a pitch and "#231f20" on the next make one route). $routes: the text of
 * routes.json, or null.
 */
function quickdrawn_route_count( $routes, $plan ) {
	$line_of = array();
	foreach ( $plan->lines as $line ) {
		foreach ( $line->pitches as $pitch ) {
			$line_of[ $pitch ] = $line->id;
		}
	}
	$routes_seen = array();
	foreach ( null === $routes ? array() : (array) quickdrawn_read_routes( $routes, $plan )['placed'] as $route ) {
		if ( isset( $line_of[ $route['pitch'] ] ) ) {
			$routes_seen[ $line_of[ $route['pitch'] ] . ' ' . implode( '+', array_column( $route['colours'], 'hex' ) ) ] = true;
		}
	}
	return count( $routes_seen );
}
