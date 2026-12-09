<?php
/**
 * The updates of the extension, from the releases of its GitHub repository, the Update URI of its header:
 * WordPress shows them in Plugins and in Dashboard > Updates, and installs them as any other. The last
 * release is asked of GitHub when WordPress looks for updates, which keeps the answer: twice a day, and when
 * Plugins or Dashboard > Updates is opened. If GitHub does not answer, no update is offered.
 *
 * @package Quickdrawn
 */

defined( 'ABSPATH' ) || exit;

/** The repository of the extension (the Update URI of its header), and its last release in the API of GitHub. */
define( 'QUICKDRAWN_REPOSITORY', 'https://github.com/nclro/wp-quickdrawn' );
define( 'QUICKDRAWN_LAST_RELEASE', 'https://api.github.com/repos/nclro/wp-quickdrawn/releases/latest' );

/**
 * The update a release of GitHub offers, from its JSON decoded as arrays: the version of its tag (v1.2.0
 * gives 1.2.0), the quickdrawn.zip it carries, and the versions of WordPress and PHP it needs, written in
 * its notes by the CI. Null for anything else: no answer, another tag, no zip.
 */
function quickdrawn_release_update( $release ) {
	if ( ! is_array( $release ) || ! preg_match( '/^v(\d+\.\d+\.\d+)$/', $release['tag_name'] ?? '', $version ) ) {
		return null;
	}
	$notes = (string) ( $release['body'] ?? '' );
	preg_match( '/^Requires at least: *([\d.]+)/m', $notes, $wordpress );
	preg_match( '/^Requires PHP: *([\d.]+)/m', $notes, $php );
	foreach ( $release['assets'] ?? array() as $asset ) {
		if ( 'quickdrawn.zip' === ( $asset['name'] ?? '' ) ) {
			return array(
				// The folder of the extension: WordPress needs it to put the old version back after a failed update.
				'slug'         => 'quickdrawn',
				'version'      => $version[1],
				'url'          => $release['html_url'] ?? QUICKDRAWN_REPOSITORY,
				'package'      => $asset['browser_download_url'] ?? '',
				'requires'     => $wordpress[1] ?? '',
				'requires_php' => $php[1] ?? '',
			);
		}
	}
	return null;
}

/** The last release of the extension, as GitHub gives it; an empty array if GitHub does not answer. */
function quickdrawn_last_release() {
	// A user agent of its own: the one of WordPress would give GitHub the address of the site.
	$answer = wp_remote_get( QUICKDRAWN_LAST_RELEASE, array( 'user-agent' => 'Quickdrawn' ) );
	return 200 === wp_remote_retrieve_response_code( $answer ) ? json_decode( wp_remote_retrieve_body( $answer ), true ) : array();
}

add_filter(
	'update_plugins_github.com',
	function ( $update, $plugin_data ) {
		if ( QUICKDRAWN_REPOSITORY !== $plugin_data['UpdateURI'] ) {
			return $update;
		}
		return quickdrawn_release_update( quickdrawn_last_release() ) ?? $update;
	},
	10,
	2
);

// The details of the extension, from Plugins or Dashboard > Updates: those of its last release, not those of
// WordPress.org, where it is not.
add_filter(
	'plugins_api',
	function ( $result, $action, $args ) {
		if ( 'plugin_information' !== $action || 'quickdrawn' !== ( $args->slug ?? '' ) ) {
			return $result;
		}
		$release = quickdrawn_last_release();
		$update  = quickdrawn_release_update( $release );
		if ( ! $update ) {
			return $result;
		}
		return (object) array(
			'name'          => 'Quickdrawn',
			'slug'          => 'quickdrawn',
			'external'      => true, // No link to a page of WordPress.org.
			'version'       => $update['version'],
			'homepage'      => QUICKDRAWN_REPOSITORY,
			'download_link' => $update['package'],
			'requires'      => $update['requires'],
			'requires_php'  => $update['requires_php'],
			'sections'      => array( 'changelog' => nl2br( esc_html( $release['body'] ?? '' ) ) ),
		);
	},
	10,
	3
);
