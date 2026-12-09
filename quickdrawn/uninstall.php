<?php
/**
 * Deleting the extension (Plugins > Delete) deletes the walls: their settings and their images.
 * Deactivating it deletes nothing.
 *
 * @package Quickdrawn
 */

defined( 'WP_UNINSTALL_PLUGIN' ) || exit;
require_once __DIR__ . '/inc/data.php';

global $wpdb;
// Every wall, listed or not, and the checks waiting to be saved (transients of an hour).
$quickdrawn_like = array(
	$wpdb->esc_like( 'quickdrawn_wall_' ) . '%',
	$wpdb->esc_like( '_transient_quickdrawn_check_' ) . '%',
	$wpdb->esc_like( '_transient_timeout_quickdrawn_check_' ) . '%',
);
$wpdb->query( $wpdb->prepare( "DELETE FROM {$wpdb->options} WHERE option_name LIKE %s OR option_name LIKE %s OR option_name LIKE %s", $quickdrawn_like ) ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery -- no API deletes options by a part of their name
delete_option( 'quickdrawn_walls' );
delete_option( 'quickdrawn_version' );
$quickdrawn_filesystem = quickdrawn_filesystem();
if ( $quickdrawn_filesystem ) {
	$quickdrawn_filesystem->delete( quickdrawn_folder()['dir'], true );
}
