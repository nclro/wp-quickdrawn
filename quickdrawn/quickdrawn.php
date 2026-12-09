<?php
/**
 * Plugin Name:       Quickdrawn
 * Plugin URI:        https://github.com/nclro/wp-quickdrawn
 * Description:       Shows the topo of climbing walls drawn with Quickdrawn: send the archive it exports in the Quickdrawn menu.
 * Version:           0.1.0
 * Requires at least: 6.7
 * Requires PHP:      7.4
 * Author:            nclro
 * Author URI:        https://github.com/nclro
 * License:           GPL-3.0-or-later
 * License URI:       https://www.gnu.org/licenses/gpl-3.0.html
 * Text Domain:       quickdrawn
 * Domain Path:       /languages
 * Update URI:        https://github.com/nclro/wp-quickdrawn
 *
 * @package Quickdrawn
 */

defined( 'ABSPATH' ) || exit;

/** The version of the extension, the same as in the header above. */
define( 'QUICKDRAWN_VERSION', '0.1.0' );
/** Who can send, rename and delete the walls: the editors and the administrators. */
define( 'QUICKDRAWN_CAPABILITY', 'edit_pages' );

// Before the blocks: their titles are translated when they are registered, on init too.
add_action(
	'init',
	function () {
		load_plugin_textdomain( 'quickdrawn', false, dirname( plugin_basename( __FILE__ ) ) . '/languages' );
	}
);

require_once __DIR__ . '/inc/validate.php';
require_once __DIR__ . '/inc/data.php';
require_once __DIR__ . '/inc/blocks.php';
require_once __DIR__ . '/inc/shortcodes.php';
if ( is_admin() ) {
	require_once __DIR__ . '/inc/admin.php';
}
