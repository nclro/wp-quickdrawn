<?php
/**
 * The blocks, the plan, the filters and the table of a wall: their scripts and their style, the list of
 * the walls for the editor, what each shows on the site, and the data of the walls of a page, written once
 * at its end for blocks/view.js.
 *
 * @package Quickdrawn
 */

defined( 'ABSPATH' ) || exit;

add_action(
	'init',
	function () {
		// Registered here, to load their translations from languages/ of the extension: from block.json
		// alone, WordPress would look for them only in its own folder of translations.
		wp_register_script( 'quickdrawn-view', plugins_url( 'blocks/view.js', __DIR__ ), array( 'wp-i18n' ), QUICKDRAWN_VERSION, array( 'in_footer' => true ) );
		wp_register_style( 'quickdrawn-view', plugins_url( 'blocks/view.css', __DIR__ ), array(), QUICKDRAWN_VERSION );
		wp_register_script( 'quickdrawn-editor', plugins_url( 'blocks/editor.js', __DIR__ ), array( 'wp-blocks', 'wp-element', 'wp-block-editor', 'wp-components', 'wp-i18n' ), QUICKDRAWN_VERSION, array( 'in_footer' => true ) );
		wp_set_script_translations( 'quickdrawn-view', 'quickdrawn', dirname( __DIR__ ) . '/languages' );
		wp_set_script_translations( 'quickdrawn-editor', 'quickdrawn', dirname( __DIR__ ) . '/languages' );
		foreach ( array( 'plan', 'filters', 'table' ) as $part ) {
			register_block_type( dirname( __DIR__ ) . '/blocks/' . $part, array( 'render_callback' => 'quickdrawn_render_block' ) );
		}
	}
);

// The walls the editor offers, by name.
add_action(
	'enqueue_block_editor_assets',
	function () {
		$walls = array();
		foreach ( quickdrawn_walls() as $id => $wall ) {
			$walls[] = array(
				'id'   => (string) $id,
				'name' => $wall['name'],
			);
		}
		wp_add_inline_script( 'quickdrawn-editor', 'window.quickdrawnWalls = ' . wp_json_encode( $walls ) . ';', 'before' );
	}
);

// The data of the walls the blocks of the page show, at its end: once for each wall, whatever its blocks.
// Written out of the content of the page: no shortcode is looked for there, and a route named "The [audio]"
// stays as it is.
add_action(
	'wp_footer',
	function () {
		foreach ( quickdrawn_page_walls() as $id ) {
			wp_print_inline_script_tag(
				wp_json_encode( quickdrawn_page_data( $id ), QUICKDRAWN_PAGE_JSON ),
				array(
					'type'                 => 'application/json',
					'data-quickdrawn-data' => $id,
				)
			);
		}
	},
	5
);

// After an update of the extension, the pages a cache keeps are to be made again once: they hold its data
// and the version of its scripts. At the first request a cache does not serve, however the update was
// made: after an automatic one, WordPress loads the home page itself, with the new code, to see that it
// does not fail.
add_action(
	'init',
	function () {
		if ( get_option( 'quickdrawn_version' ) !== QUICKDRAWN_VERSION ) {
			update_option( 'quickdrawn_version', QUICKDRAWN_VERSION );
			quickdrawn_changed( '' );
		}
	}
);

/**
 * A block on the site: the place where blocks/view.js shows its part of its wall. A block without a wall
 * shows nothing to visitors, and what to do to those who can change the walls.
 */
function quickdrawn_render_block( $attributes, $content, $block ) {
	$part = substr( $block->name, strlen( 'quickdrawn/' ) );
	$wall = quickdrawn_block_wall( $attributes );
	if ( '' !== $wall ) {
		quickdrawn_page_walls( $wall );
		return '<div ' . get_block_wrapper_attributes(
			array(
				'data-quickdrawn-wall' => $wall,
				'data-quickdrawn-part' => $part,
			)
		) . '></div>';
	}
	if ( ! current_user_can( QUICKDRAWN_CAPABILITY ) ) {
		return '';
	}
	$message = empty( $attributes['wall'] )
		/* translators: %s: the title of a block, such as "Plan of a wall". */
		? __( '%s: choose a wall in the settings of the block.', 'quickdrawn' )
		/* translators: %s: the title of a block, such as "Plan of a wall". */
		: __( '%s: this wall does not exist any more. Choose another in the settings of the block.', 'quickdrawn' );
	return '<p ' . get_block_wrapper_attributes() . '>' . esc_html( sprintf( $message, $block->block_type->title ) ) . '</p>';
}

/**
 * The wall of a block, or of a shortcode: the one chosen, or, on a site with one wall, that one; '' when it does not exist.
 * A wall is saved with its data before it is listed: the test of its plan is only a safety net, for
 * data damaged in the database.
 */
function quickdrawn_block_wall( $attributes ) {
	$walls = quickdrawn_walls();
	$id    = (string) ( $attributes['wall'] ?? '' );
	if ( '' === $id && 1 === count( $walls ) ) {
		$id = (string) array_key_first( $walls );
	}
	return isset( $walls[ $id ] ) && is_object( quickdrawn_json( quickdrawn_wall_data( $id )['plan'] ?? null ) ) ? $id : '';
}

/** The walls the page shows; $id adds one. */
function quickdrawn_page_walls( $id = null ) {
	static $walls = array();
	if ( null !== $id ) {
		$walls[ $id ] = true;
	}
	return array_keys( $walls );
}

/**
 * What blocks/view.js draws a wall from: its name, the address of its image, its plan.json, and its routes
 * (quickdrawn_page_routes). tools/preview.php writes the same for the example, without WordPress.
 */
function quickdrawn_page_data( $id ) {
	$data = quickdrawn_wall_data( $id );
	$plan = quickdrawn_json( $data['plan'] );
	return array(
		'name'   => quickdrawn_walls()[ $id ]['name'],
		'image'  => quickdrawn_folder( $id )['url'] . '/' . $data['image'],
		'plan'   => $plan,
		'routes' => quickdrawn_page_routes( $data['routes'], $plan ),
	);
}
