# The guide of the plugin

**English** | [Français](guide.fr.md)

This guide is for the person who looks after the site. It shows how to send a wall in the Quickdrawn menu,
then how to show it in a page, with the blocks and the shortcodes.

The screenshots come from a WordPress for trials, with the administration in English, and two example
walls (“Grand mur” and “Mur au toit”). They are taken again at each change of the plugin on GitHub. The
tables of the blocks and of the shortcodes are written from the code of the plugin, and always kept up to
date.

## The Quickdrawn menu

It is in the left column of the administration. Editors and administrators of the site can use it.

### The list of the walls

![The list of the walls of the Quickdrawn menu](https://nclro.github.io/wp-quickdrawn/captures/en/walls.png)

- **Send files of Quickdrawn**: choose the file there, then “Check the file”. Send:
  - the archive exported by Quickdrawn (`.zip`), for a new wall or to replace a wall;
  - or `routes.json` alone, when only the routes of a wall change: then choose this wall in the list
    “For”.
- **The walls**: for each, its number of lines and routes, and the last sending. “Edit” opens its page;
  “Download the routes” gives the `routes.json` sent, to take up again in Quickdrawn.

### The check, before saving

![The check of a file of routes](https://nclro.github.io/wp-quickdrawn/captures/en/check.png)

Nothing changes on the site until “Save” is clicked. The page shows what will be saved: the number of
lines and routes, the list of the routes, and the plan when an archive is sent.

- **In red, the errors**: nothing can be saved. Correct the file, then send it again.
- **In yellow, what to look at**: a colour out of the palette, a pitch without a route. Saving is still
  possible.
- **For a new wall**, give it its name and its identifier. The identifier (`grand-mur`) is made of small
  letters, figures and hyphens: the blocks, the shortcodes and the addresses of the wall use it.

### The page of a wall

![The page of a wall](https://nclro.github.io/wp-quickdrawn/captures/en/wall.png)

It gives the shortcodes of the wall, ready to copy, and the download of its routes. It also lets you:

- **rename it**: its name changes without breaking anything;
- **change its identifier**: the blocks and the shortcodes that give the old one show nothing any more.
  The wall must then be chosen again in each of them;
- **delete it**, with its image and its routes.

## The blocks

In the editor of a page, the “+” button offers the blocks of the plugin, in the “Widgets” category; “topo” or
“quickdrawn” finds them. The wall of each block is chosen in the “Wall” panel, on the right. On a site with
one wall, it is chosen at once.

![A block in the editor, with the “Wall” panel](https://nclro.github.io/wp-quickdrawn/captures/en/editor.png)

In the editor, a block is only a box that tells what it will show: the plan, the filters and the table are
seen on the site only. The blocks of a wall work together, in any order: a line chosen on the plan, or a
filter, changes the table.

<!-- tools/docs.php: blocks -->

| Block | In the code | What it shows |
|---|---|---|
| **Route filters** | `quickdrawn/filters` | The filters of the routes of a wall sent in the Quickdrawn menu: a search, a line, grades, profiles. They work with the plan and the table of the same wall. |
| **Plan of a wall** | `quickdrawn/plan` | The plan of a wall sent in the Quickdrawn menu: a click on a line shows its routes. |
| **Route table** | `quickdrawn/table` | The table of the routes of a wall sent in the Quickdrawn menu: a row for each route, sorted by a click on a title. |

| Parameter | What it sets | Blocks |
|---|---|---|
| `wall` | the wall shown, by its identifier, written in the Quickdrawn menu (`grand-mur`). On a site with one wall, it can be left out. | all |
| `align` | the width of the block, chosen in its toolbar: “Wide width” (`wide`) or “Full width” (`full`). Without it, the block takes the width of the text. | all |
| `className` | more CSS classes, for a style of the site: Advanced > “Additional CSS class(es)”, in the settings of the block. | all |

In the code editor, for the wall `grand-mur`:

```html
<!-- wp:quickdrawn/filters {"wall":"grand-mur"} /-->
<!-- wp:quickdrawn/plan {"wall":"grand-mur"} /-->
<!-- wp:quickdrawn/table {"wall":"grand-mur"} /-->
```

<!-- /tools/docs.php -->

## The shortcodes

A shortcode goes in a text, in a paragraph for example. It gives a number, which changes with the wall:
“The big wall has `[quickdrawn routes wall="grand-mur"]` routes.”

<!-- tools/docs.php: shortcodes -->

| Shortcode | What it gives | For the example wall |
|---|---|---|
| `[quickdrawn lines wall="grand-mur"]` | the number of lines of the wall | 22 |
| `[quickdrawn routes wall="grand-mur"]` | the number of routes of the wall, counted as a climber does: a multi-pitch route counts once | 59 |

<!-- /tools/docs.php -->

`wall="…"` gives the identifier of the wall. On a site with one wall, it can be left out:
`[quickdrawn routes]`.

## What visitors see when a wall is missing

A block or a shortcode whose wall does not exist (deleted, or its identifier changed) shows nothing to
visitors. Editors and administrators who are logged in see a message instead, which tells what to do.

## A site with a page cache

A cache plugin (WP Fastest Cache, WP Super Cache, WP Rocket…) keeps ready-made copies of the pages, and
sometimes minified CSS and JavaScript files. After each change of a wall (sent, renamed, its identifier
changed, deleted) and each update of the plugin, these copies are old: until the cache is emptied, the plan
may not change, or may no longer work.

The plugin empties no cache itself, because each cache plugin has its own command. It announces each change
by the action `quickdrawn_updated`, on which the site hooks that command. The safest is a small PHP file in
the `wp-content/mu-plugins/` folder, for example `quickdrawn-cache.php`: WordPress loads it by itself,
without activation, and it does not depend on the theme. For example with WP Fastest Cache, where `true`
also empties its minified CSS and JavaScript files:

```php
<?php
add_action(
	'quickdrawn_updated',
	function () {
		do_action( 'wpfc_clear_all_cache', true );
	}
);
```

For another cache plugin, its documentation gives the command that empties all of its cache. Without this
file, the cache has to be emptied by hand after each of these changes.
