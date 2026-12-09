<?php
/**
 * Tests of quickdrawn_release_update() (quickdrawn/inc/updates.php), without WordPress: the update a release
 * of GitHub offers. The releases are written as the API of GitHub gives them, cut down to what is read:
 * https://docs.github.com/rest/releases/releases#get-the-latest-release
 * Run: php tests/updates.php (tools/check.sh runs it under PHP 7.4 and the latest PHP).
 *
 * @package Quickdrawn
 */

define( 'ABSPATH', __DIR__ );

/** What updates.php needs of WordPress, here to do nothing: its hooks are tried in a WordPress. */
function add_filter() {}
function add_action() {}

require __DIR__ . '/../quickdrawn/inc/updates.php';

$zip     = array(
	'name'                 => 'quickdrawn.zip',
	'browser_download_url' => 'https://github.com/nclro/wp-quickdrawn/releases/download/v0.2.0/quickdrawn.zip',
);
$release = array(
	'tag_name' => 'v0.2.0',
	'html_url' => 'https://github.com/nclro/wp-quickdrawn/releases/tag/v0.2.0',
	'body'     => "* Some change.\r\n\r\nRequires at least: 6.8\r\nRequires PHP: 8.1\r\n",
	'assets'   => array( array( 'name' => 'notes.txt' ), $zip ),
);
$update  = array(
	'slug'         => 'quickdrawn',
	'version'      => '0.2.0',
	'url'          => $release['html_url'],
	'package'      => $zip['browser_download_url'],
	'requires'     => '6.8',
	'requires_php' => '8.1',
);
$no_requirements = array_merge( $update, array( 'requires' => '', 'requires_php' => '' ) );
$cases           = array(
	'a release with its zip'      => array( $release, $update ),
	'notes without requirements'  => array( array( 'body' => '* Some change.' ) + $release, $no_requirements ),
	'requirements not numbers'    => array( array( 'body' => "Requires at least: next\nRequires PHP: >=8.1" ) + $release, $no_requirements ),
	'a release without its zip'   => array( array( 'assets' => array( array( 'name' => 'notes.txt' ) ) ) + $release, null ),
	'a tag that is not a version' => array( array( 'tag_name' => 'v0.2' ) + $release, null ),
	'no answer from GitHub'       => array( array(), null ),
	'an answer that is not JSON'  => array( null, null ),
);

$failed = 0;
foreach ( $cases as $label => list( $given, $expected ) ) {
	$found = quickdrawn_release_update( $given );
	if ( $expected !== $found ) {
		++$failed;
		echo "FAILED $label: " . json_encode( $found ) . "\n";
	}
}
echo ( count( $cases ) - $failed ) . " passed, $failed failed\n";
exit( $failed ? 1 : 0 );
