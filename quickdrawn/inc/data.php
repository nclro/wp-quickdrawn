<?php
/**
 * The walls the extension shows. A site can have several, each with a name and an id (grand-mur), chosen
 * when the wall is created. Both can change; the blocks, the shortcodes, the addresses and the folder of
 * its images use the id, so those with an old id no longer find the wall.
 *
 * - The setting quickdrawn_walls lists them: id => array( name, file, date, by ), by name; file is the name
 *   of the file last sent, by the user whose name is by.
 * - The setting quickdrawn_wall_<id> keeps what a wall shows, not loaded on every page: the text of
 *   plan.json, that of routes.json as it was sent (null for a wall without routes), and the name of its
 *   image.
 * - The image is in uploads/quickdrawn/<id>/, named after its content (plan-<hash>.webp): a new image
 *   has a new address, which no cache can mistake for the old one.
 *
 * @package Quickdrawn
 */

defined( 'ABSPATH' ) || exit;

/** The id of a wall: small letters, figures and single hyphens (a pattern of PHP and of HTML), 40 characters at most. */
define( 'QUICKDRAWN_ID_PATTERN', '[a-z0-9]+(-[a-z0-9]+)*' );
define( 'QUICKDRAWN_ID_LENGTH', 40 );

/** The walls, by name: id => array( 'name', 'file', 'date', 'by' ). */
function quickdrawn_walls() {
	$walls = (array) get_option( 'quickdrawn_walls', array() );
	uasort(
		$walls,
		function ( $one, $other ) {
			return strnatcasecmp( remove_accents( $one['name'] ), remove_accents( $other['name'] ) );
		}
	);
	return $walls;
}

/** What a wall shows: array( 'plan', 'routes', 'image' ); null for a wall that does not exist. */
function quickdrawn_wall_data( $id ) {
	return get_option( 'quickdrawn_wall_' . $id, null );
}

/** The folder of the images of the walls, or of one of them: array( 'dir' => path, 'url' => address ). */
function quickdrawn_folder( $id = '' ) {
	$uploads = wp_upload_dir( null, false );
	$sub     = '/quickdrawn' . ( '' === $id ? '' : '/' . $id );
	return array(
		'dir' => $uploads['basedir'] . $sub,
		'url' => $uploads['baseurl'] . $sub,
	);
}

/** Whether a text can be the id of a wall. */
function quickdrawn_is_wall_id( $id ) {
	return is_string( $id ) && strlen( $id ) <= QUICKDRAWN_ID_LENGTH && 1 === preg_match( '/^' . QUICKDRAWN_ID_PATTERN . '$/D', $id );
}

/** The id proposed for a new wall, from its name: "Grand mur" gives grand-mur, or grand-mur-2 when it is taken. */
function quickdrawn_free_wall_id( $name ) {
	$base = trim( preg_replace( '/-+/', '-', preg_replace( '/[^a-z0-9-]/', '', sanitize_title( $name ) ) ), '-' );
	$base = '' === $base ? 'wall' : trim( substr( $base, 0, 36 ), '-' );
	$id   = $base;
	for ( $number = 2; isset( quickdrawn_walls()[ $id ] ); ++$number ) {
		$id = $base . '-' . $number;
	}
	return $id;
}

/**
 * The file system of WordPress, ready to use; null when the site does not let it write files. The files go
 * in the uploads: written directly where PHP can write there, like the media library, even on a site whose
 * own files are written by FTP, which would not see the files PHP receives.
 */
function quickdrawn_filesystem() {
	global $wp_filesystem;
	require_once ABSPATH . 'wp-admin/includes/file.php';
	// wp_upload_dir() makes the folder of the uploads, missing on a new site: WP_Filesystem() tries to write there.
	return WP_Filesystem( false, wp_upload_dir()['basedir'], true ) ? $wp_filesystem : null;
}

/**
 * Saves a wall, new or not: its plan, its routes (null for none) and, unless $image_path is null, its
 * image, a checked WebP file that is moved into the folder of the wall. Returns false when the image
 * cannot be written: nothing is changed then.
 */
function quickdrawn_save_wall( $id, $name, $file, $plan_text, $routes_text, $image_path ) {
	$folder = quickdrawn_folder( $id )['dir'];
	if ( null !== $image_path ) {
		$filesystem = quickdrawn_filesystem();
		$image      = 'plan-' . substr( md5_file( $image_path ), 0, 12 ) . '.webp';
		if ( ! $filesystem || ! wp_mkdir_p( $folder ) || ! $filesystem->move( $image_path, $folder . '/' . $image, true ) ) {
			return false;
		}
	} else {
		$image = quickdrawn_wall_data( $id )['image'];
	}
	update_option(
		'quickdrawn_wall_' . $id,
		array(
			'plan'   => $plan_text,
			'routes' => $routes_text,
			'image'  => $image,
		),
		false
	);
	// Only once the wall shows the new image: a stop before leaves an old image, not a wall without one.
	foreach ( glob( $folder . '/plan-*.webp' ) ?: array() as $old ) {
		if ( basename( $old ) !== $image ) {
			wp_delete_file( $old );
		}
	}
	$walls        = quickdrawn_walls();
	$walls[ $id ] = array(
		'name' => $name,
		'file' => $file,
		'date' => time(),
		'by'   => wp_get_current_user()->display_name,
	);
	update_option( 'quickdrawn_walls', $walls );
	quickdrawn_changed( $id );
	return true;
}

/** Gives a wall another name. */
function quickdrawn_rename_wall( $id, $name ) {
	$walls                = quickdrawn_walls();
	$walls[ $id ]['name'] = $name;
	update_option( 'quickdrawn_walls', $walls );
	quickdrawn_changed( $id );
}

/**
 * Gives a wall another id, which no wall has: its settings and its folder of images move. Returns false
 * when the folder cannot be moved: nothing is changed then. The blocks, shortcodes and addresses with the
 * old id no longer find it. A stop on the way leaves the list with settings for each wall.
 */
function quickdrawn_change_wall_id( $id, $new_id ) {
	$filesystem = quickdrawn_filesystem();
	$folder     = quickdrawn_folder( $id )['dir'];
	// A folder already there belongs to no wall: what a save that failed left.
	if ( ! $filesystem || ( $filesystem->exists( $folder ) && ! $filesystem->move( $folder, quickdrawn_folder( $new_id )['dir'], true ) ) ) {
		return false;
	}
	update_option( 'quickdrawn_wall_' . $new_id, quickdrawn_wall_data( $id ), false );
	$walls            = quickdrawn_walls();
	$walls[ $new_id ] = $walls[ $id ];
	unset( $walls[ $id ] );
	update_option( 'quickdrawn_walls', $walls );
	delete_option( 'quickdrawn_wall_' . $id );
	quickdrawn_changed( $id );
	quickdrawn_changed( $new_id );
	return true;
}

/** Deletes a wall, with its images. */
function quickdrawn_delete_wall( $id ) {
	$walls = quickdrawn_walls();
	unset( $walls[ $id ] );
	update_option( 'quickdrawn_walls', $walls );
	delete_option( 'quickdrawn_wall_' . $id );
	$filesystem = quickdrawn_filesystem();
	if ( $filesystem ) {
		$filesystem->delete( quickdrawn_folder( $id )['dir'], true );
	}
	quickdrawn_changed( $id );
}

/**
 * Tells that a wall changed ('' for all of them): the pages that show it are to be made again. The cache
 * of WP Fastest Cache is emptied (nothing happens without it); another cache can do the same on the
 * action quickdrawn_updated.
 */
function quickdrawn_changed( $id ) {
	do_action( 'wpfc_clear_all_cache' ); // phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedHooknameFound -- the action of WP Fastest Cache
	do_action( 'quickdrawn_updated', $id );
}
