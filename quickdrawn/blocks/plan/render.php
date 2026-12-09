<?php
/**
 * The plan of a wall on the site: the place where blocks/view.js draws it, its data being written once
 * at the end of the page (inc/blocks.php). Called by WordPress with $attributes.
 *
 * @package Quickdrawn
 */

defined( 'ABSPATH' ) || exit;

$quickdrawn_wall = quickdrawn_block_wall( $attributes );
if ( '' === $quickdrawn_wall ) {
	// Visitors see nothing; those who can change the walls, what to do.
	if ( current_user_can( QUICKDRAWN_CAPABILITY ) ) {
		$quickdrawn_message = empty( $attributes['wall'] )
			? __( 'Plan of a wall: choose a wall in the settings of the block.', 'quickdrawn' )
			: __( 'Plan of a wall: this wall does not exist any more. Choose another in the settings of the block.', 'quickdrawn' );
		echo '<p ' . get_block_wrapper_attributes() . '>' . esc_html( $quickdrawn_message ) . '</p>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- the attributes are escaped by WordPress
	}
	return;
}
quickdrawn_page_walls( $quickdrawn_wall );
?>
<div <?php echo get_block_wrapper_attributes( array( 'data-quickdrawn-plan' => $quickdrawn_wall ) ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- the attributes are escaped by WordPress ?>></div>
