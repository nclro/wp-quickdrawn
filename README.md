# Quickdrawn for WordPress

**English** | [Français](README.fr.md)

A WordPress plugin that shows on a site the topo of one or more climbing walls: the plan to click, the
filters and the table of the routes. It reads the archive exported by
[Quickdrawn](https://nclro.github.io/quickdrawn/) ([its repository](https://github.com/nclro/quickdrawn)),
which finds the quickdraws and the anchors on the picture of a wall.

**[See the preview](https://nclro.github.io/wp-quickdrawn/)**: the topo of an example wall, as a page of
the site shows it, and [what each CSS variable colours](https://nclro.github.io/wp-quickdrawn/variables.html).

**[Read the guide](docs/guide.md)**: sending a wall, then showing it in a page with the blocks and the
shortcodes, with screenshots.

## What it does

- **Three blocks**, to place anywhere in a page:
  - **Plan of a wall**: the picture of the wall, with its lines and their routes. A line is chosen with a
    click, or by the address of the page (`#ligne-12`), so that it can be given as a link or a QR code;
  - **Route filters**: a search, the line, a slider for the grades, and the profile of the routes;
  - **Route table**: a row per route, sortable, as cards on a phone.
- **Two shortcodes**, for the numbers of the wall in a text: `[quickdrawn lines]` and
  `[quickdrawn routes]`.
- **Several walls** per site, each with its blocks.
- **The Quickdrawn menu** of the administration: the archive of Quickdrawn is sent there, or `routes.json`
  alone when only the routes change. Everything is checked and shown before it is saved.
- **In English and in French**, in the language of the site, and readable on a phone.

## Install

1. Download `quickdrawn.zip` from [the last version](https://github.com/nclro/wp-quickdrawn/releases/latest).
2. In WordPress: Plugins > Add New Plugin > Upload Plugin, choose the file, then activate the plugin.
3. In the Quickdrawn menu, send the archive exported by Quickdrawn.
4. In a page, add the blocks of the wall.

It needs WordPress 6.8 and PHP 7.4, at least. The next versions are offered by WordPress, as those of the
other plugins: when WordPress looks for updates, the site asks GitHub for the number of the last version.

## Documentation

- [`docs/guide.md`](docs/guide.md): the guide of the plugin, with screenshots: the Quickdrawn menu,
  the blocks and their parameters, the shortcodes.

In French:

- `docs/variables-css.md`: giving the blocks the colours of the theme of the site;
- `docs/contribuer.md`: working on the plugin (trials, checks, writing the code, versions, what is never
  published);
- `docs/bonnes-pratiques.md`: the rules of WordPress for a plugin, and how they apply here;
- `docs/a-faire.md`: what is left to do.

## License

GNU GPL, version 3 or any later version: the text of version 3 is in `LICENSE`.
