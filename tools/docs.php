<?php
/**
 * Writes the tables of the guide, docs/guide.md in English and docs/guide.fr.md in French, between their
 * marks <!-- tools/docs.php: blocks --> (or shortcodes) and <!-- /tools/docs.php -->: the blocks, from
 * their block.json, and the shortcodes, from quickdrawn_shortcodes (inc/shortcodes.php), with what they
 * show for the example wall; in French, from the translation of the extension. A parameter of the blocks
 * that a guide does not explain below stops it. With --check, it writes nothing, and fails when a guide is
 * not up to date (tools/check.sh).
 * Run: sh tools/preview.sh, which runs it after the preview.
 *
 * @package Quickdrawn
 */

define( 'ABSPATH', __DIR__ );

/** What the files of the extension need of WordPress here. */
function remove_accents( $text ) {
	return $text;
}
function add_shortcode() {
}
function __( $text ) {
	return $text;
}

/** Stops with a message. */
function quickdrawn_docs_fail( $message ) {
	fwrite( STDERR, "docs: $message\n" );
	exit( 1 );
}

// The words of each guide around the tables, and what the parameters of the blocks do.
const QUICKDRAWN_DOCS_GUIDES = array(
	'guide.fr.md' => array(
		'blocks'     => "| Bloc | Dans le code | Ce qu'il montre |",
		'parameters' => "| Paramètre | Ce qu'il règle | Blocs |",
		'all'        => 'tous',
		'code'       => "Dans l'éditeur de code, pour le mur `grand-mur` :",
		'shortcodes' => "| Code court | Ce qu'il donne | Pour le mur d'exemple |",
		'parameter'  => array(
			'wall'      => "le mur montré, par son identifiant, écrit dans le menu Quickdrawn (`grand-mur`). Sur un site qui n'a qu'un mur, il peut manquer.",
			'align'     => "la largeur du bloc, choisie dans sa barre d'outils : « Grande largeur » (`wide`) ou « Pleine largeur » (`full`). Sans lui, le bloc prend la largeur du texte.",
			'className' => 'des classes CSS en plus, pour un style propre au site : Avancé > « Classe(s) CSS additionnelle(s) », dans les réglages du bloc.',
		),
	),
	'guide.md'    => array(
		'blocks'     => '| Block | In the code | What it shows |',
		'parameters' => '| Parameter | What it sets | Blocks |',
		'all'        => 'all',
		'code'       => 'In the code editor, for the wall `grand-mur`:',
		'shortcodes' => '| Shortcode | What it gives | For the example wall |',
		'parameter'  => array(
			'wall'      => 'the wall shown, by its identifier, written in the Quickdrawn menu (`grand-mur`). On a site with one wall, it can be left out.',
			'align'     => 'the width of the block, chosen in its toolbar: “Wide width” (`wide`) or “Full width” (`full`). Without it, the block takes the width of the text.',
			'className' => 'more CSS classes, for a style of the site: Advanced > “Additional CSS class(es)”, in the settings of the block.',
		),
	),
);

$root = dirname( __DIR__ );
require $root . '/quickdrawn/inc/validate.php';
require $root . '/quickdrawn/inc/shortcodes.php';
$french = ( require $root . '/quickdrawn/languages/quickdrawn-fr_FR.l10n.php' )['messages'];
$plan   = quickdrawn_read_plan( file_get_contents( "$root/example/plan.json" ) )['plan'];
$routes = file_get_contents( "$root/example/routes.json" );
$blocks = array_map(
	function ( $file ) {
		return json_decode( file_get_contents( $file ) );
	},
	glob( "$root/quickdrawn/blocks/*/block.json" )
);
$check  = in_array( '--check', $argv, true );

foreach ( QUICKDRAWN_DOCS_GUIDES as $guide => $words ) {
	// The English of the extension, or its French for the French guide; $context: that of the translation.
	$translate = function ( $text, $context = '' ) use ( $guide, $french ) {
		if ( 'guide.fr.md' !== $guide ) {
			return $text;
		}
		return $french[ ( '' === $context ? '' : "$context\4" ) . $text ] ?? quickdrawn_docs_fail( "no French for \"$text\": translate it (sh tools/translations.sh)." );
	};

	// The blocks, and the parameters each has: its attributes, then those WordPress adds by its supports.
	$table     = $words['blocks'] . "\n|---|---|---|\n";
	$code      = '';
	$blocks_of = array();
	foreach ( $blocks as $block ) {
		$title  = $translate( $block->title, 'block title' );
		$table .= "| **$title** | `$block->name` | " . $translate( $block->description, 'block description' ) . " |\n";
		$code  .= "<!-- wp:$block->name {\"wall\":\"grand-mur\"} /-->\n";
		$names  = array_keys( (array) $block->attributes );
		// html only hides "Edit as HTML"; customClassName, true by default, gives the parameter className.
		foreach ( (array) $block->supports as $support => $value ) {
			if ( ! in_array( $support, array( 'html', 'customClassName' ), true ) && false !== $value ) {
				$names[] = $support;
			}
		}
		if ( false !== ( $block->supports->customClassName ?? true ) ) {
			$names[] = 'className';
		}
		foreach ( $names as $name ) {
			$blocks_of[ $name ][] = $title;
		}
	}
	$table .= "\n" . $words['parameters'] . "\n|---|---|---|\n";
	foreach ( $blocks_of as $name => $titles ) {
		$on        = count( $titles ) === count( $blocks ) ? $words['all'] : implode( ', ', $titles );
		$explained = $words['parameter'][ $name ] ?? quickdrawn_docs_fail( "the parameter $name is not explained in $guide: add it in tools/docs.php." );
		$table    .= "| `$name` | $explained | $on |\n";
	}
	$tables = array( 'blocks' => $table . "\n" . $words['code'] . "\n\n```html\n$code```\n" );

	// The shortcodes, and what each shows for the example wall.
	$tables['shortcodes'] = $words['shortcodes'] . "\n|---|---|---|\n";
	foreach ( quickdrawn_shortcodes() as $name => $shortcode ) {
		$tables['shortcodes'] .= "| `[quickdrawn $name wall=\"grand-mur\"]` | " . $translate( $shortcode['gives'] ) . ' | ' . $shortcode['count']( $plan, $routes ) . " |\n";
	}

	$file    = "$root/docs/$guide";
	// A clone on Windows may have CRLF ends of lines: the tables are made with LF.
	$written = str_replace( "\r\n", "\n", file_get_contents( $file ) );
	$made    = $written;
	foreach ( $tables as $name => $table ) {
		$made = preg_replace_callback(
			"#(<!-- tools/docs\\.php: $name -->\n).*?(<!-- /tools/docs\\.php -->)#s",
			function ( $mark ) use ( $table ) {
				return "$mark[1]\n$table\n$mark[2]";
			},
			$made,
			1,
			$found
		);
		$found || quickdrawn_docs_fail( "no mark for $name in docs/$guide." );
	}
	if ( $check ) {
		$made === $written || quickdrawn_docs_fail( "docs/$guide is not up to date: run sh tools/preview.sh." );
	} elseif ( $made !== $written ) {
		false === file_put_contents( $file, $made ) && quickdrawn_docs_fail( "docs/$guide could not be written." );
		echo "docs: docs/$guide written\n";
	}
}
