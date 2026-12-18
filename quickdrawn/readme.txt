=== Quickdrawn ===
Contributors: nclro
Tags: climbing, climbing wall, topo, routes, map
Requires at least: 6.8
Tested up to: 7.2
Requires PHP: 7.4
Stable tag: 1.3.0
License: GPL-3.0-or-later
License URI: https://www.gnu.org/licenses/gpl-3.0.html

Shows the topo of a climbing wall drawn with Quickdrawn: the plan to click, the filters and the table of its routes.

== Description ==

[Quickdrawn](https://nclro.github.io/quickdrawn/) marks the quickdraws and the anchors on a picture of a
climbing wall, then exports a `.zip` archive. This plugin reads the archive and shows the topo of the
wall on the site, in three blocks to put anywhere in a page:

* **Plan of a wall**: the picture of the wall, with its lines and their routes. A line is chosen by a click,
  or by the address of the page (`#ligne-12`).
* **Route filters**: a search, the line, a slider of the grades and the profile of the routes.
* **Route table**: a row for each route, sorted by any column, shown as cards on a phone.

Two shortcodes give the numbers of a wall in a text: `[quickdrawn lines]` lines and `[quickdrawn routes]`
routes.

A site can have several walls. The colours follow the theme of the site, and can be set by CSS variables.

See the preview: [the topo of an example wall](https://nclro.github.io/wp-quickdrawn/).

The plugin is in English and in French.

== Installation ==

1. Download `quickdrawn.zip` from [the last release](https://github.com/nclro/wp-quickdrawn/releases/latest).
2. In WordPress, go to Plugins > Add New Plugin > Upload Plugin, choose the file, then activate the
   plugin.
3. In the Quickdrawn menu, send the archive exported by Quickdrawn.
4. In a page, add the blocks of the wall.

The next versions are installed as those of other plugins, from Dashboard > Updates.

== External services ==

To offer its updates, the plugin asks GitHub (api.github.com) for the number of its last version when
WordPress looks for updates: twice a day, and when the Plugins or Updates pages are opened. The request
holds no data of the site; GitHub only sees, as for any connection, the address of the server. See the
[terms of service](https://docs.github.com/site-policy/github-terms/github-terms-of-service) and the
[privacy statement](https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement)
of GitHub.

== Changelog ==

= 1.3.0 =
* On the plan, the traits of the routes are wider (4.5 instead of 3.5) and less see-through (95% instead of
  85%): they show better on a dark wall.
* A theme can set the width of the traits, with the CSS variable --quickdrawn-trait-width.

= 1.2.1 =
* Clearer texts for the ticked routes: over the table, "3 routes shown on the plan" ("3 routes ticked"
  without a plan block), "Go to the plan" and "Untick all". The boxes speak of ticking routes rather than
  selecting them, also for screen readers.

= 1.2.0 =
* The plugin no longer empties the cache of WP Fastest Cache itself. It announces each change of a wall
  and each update by its action quickdrawn_updated, on which a site with a page cache hooks the command of
  its cache, for example in a file of wp-content/mu-plugins/: see "A site with a page cache" in the guide
  (https://github.com/nclro/wp-quickdrawn/blob/main/docs/guide.md). Until then, empty the cache by hand
  after each change.

= 1.1.0 =
* On the plan, the traits of the routes end at their anchor: the traits drawn side by side meet there,
  and those of the next pitch leave it the same way. Solid traits have round ends, dashed ones square ends.

= 1.0.0 =
* First stable version.
* A theme can set the gap between the traits of the routes drawn side by side on the plan, with the CSS
  variable --quickdrawn-trait-gap.

= 0.1.0 =
* First version: the plan, the filters and the table of the routes of one or several walls, the shortcodes
  and the Quickdrawn menu.
