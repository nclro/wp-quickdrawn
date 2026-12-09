<?php
/**
 * The shortcodes, for a text that changes with the walls: [quickdrawn lines] and [quickdrawn routes], how
 * many lines and routes a wall has. wall="…" gives its identifier, which a site with one wall can leave
 * out: "There are [quickdrawn routes wall="big-wall"] routes on the big wall."
 *
 * @package Quickdrawn
 */

defined( 'ABSPATH' ) || exit;

add_shortcode( 'quickdrawn', 'quickdrawn_shortcode' );

/**
 * What [quickdrawn …] shows: a number. A shortcode written wrong, or with a wall that does not exist,
 * shows nothing to visitors, and how to write it to those who can change the walls.
 */
function quickdrawn_shortcode( $attributes ) {
	$attributes = (array) $attributes;
	$what       = strtolower( (string) ( $attributes[0] ?? '' ) );
	$wall       = quickdrawn_block_wall( $attributes );
	$shortcodes = quickdrawn_shortcodes();
	if ( '' === $wall || ! isset( $shortcodes[ $what ] ) ) {
		if ( ! current_user_can( QUICKDRAWN_CAPABILITY ) ) {
			return '';
		}
		$names = array_map(
			function ( $name ) {
				return "[quickdrawn $name]";
			},
			array_keys( $shortcodes )
		);
		/* translators: %s: the shortcodes, such as "[quickdrawn lines], [quickdrawn routes]". */
		return esc_html( sprintf( __( '[Quickdrawn: write one of the shortcodes %s, with wall="…" and the identifier of a wall of the Quickdrawn menu.]', 'quickdrawn' ), implode( wp_get_list_item_separator(), $names ) ) );
	}
	$data = quickdrawn_wall_data( $wall );
	return esc_html( number_format_i18n( $shortcodes[ $what ]['count']( quickdrawn_json( $data['plan'] ), $data['routes'] ) ) );
}

/**
 * The shortcodes [quickdrawn …]: for each, what it gives, and how it counts it from the plan and the
 * routes.json of a wall. The page of a wall lists them (inc/admin.php), and so does the guide
 * (docs/guide.md, docs/guide.fr.md, by tools/docs.php), with what they show for the example wall.
 */
function quickdrawn_shortcodes() {
	return array(
		'lines'  => array(
			'gives' => __( 'the number of lines of the wall', 'quickdrawn' ),
			'count' => function ( $plan ) {
				return count( $plan->lines );
			},
		),
		'routes' => array(
			'gives' => __( 'the number of routes of the wall, counted as a climber does: a multi-pitch route counts once', 'quickdrawn' ),
			'count' => function ( $plan, $routes ) {
				return quickdrawn_route_count( $routes, $plan );
			},
		),
	);
}
