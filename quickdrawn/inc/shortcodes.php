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
	if ( '' === $wall || ! in_array( $what, array( 'lines', 'routes' ), true ) ) {
		return current_user_can( QUICKDRAWN_CAPABILITY )
			? esc_html__( '[Quickdrawn: write [quickdrawn lines] or [quickdrawn routes], with wall="…" and the identifier of a wall of the Quickdrawn menu.]', 'quickdrawn' )
			: '';
	}
	$data = quickdrawn_wall_data( $wall );
	$plan = quickdrawn_json( $data['plan'] );
	return esc_html( number_format_i18n( 'lines' === $what ? count( $plan->lines ) : quickdrawn_route_count( $data['routes'], $plan ) ) );
}
