/**
 * The blocks of the extension in the editor, the plan, the filters and the table of a wall: a box with
 * the name of their wall, chosen in the panel on the right; what they show is on the site only. The walls
 * come from inc/blocks.php (window.quickdrawnWalls, by name). Written without a build step: no JSX.
 */
(function (blocks, element, blockEditor, components, i18n) {
  'use strict';
  const el = element.createElement;
  const { __, sprintf } = i18n;
  const walls = window.quickdrawnWalls || [];

  /** What each block shows on the site, for the name of its wall. */
  const shows = {
    /* translators: %s: the name of a wall. */
    'quickdrawn/plan': (name) => sprintf(__('The plan of the wall “%s” shows here on the site.', 'quickdrawn'), name),
    /* translators: %s: the name of a wall. */
    'quickdrawn/filters': (name) => sprintf(__('The filters of the routes of the wall “%s” show here on the site.', 'quickdrawn'), name),
    /* translators: %s: the name of a wall. */
    'quickdrawn/table': (name) => sprintf(__('The table of the routes of the wall “%s” shows here on the site.', 'quickdrawn'), name),
  };

  /** What the box of a block says: its wall, or what to do. */
  function message(block, wallId) {
    const wall = walls.find(({ id }) => id === wallId);
    if (wall) return shows[block](wall.name);
    if (walls.length === 0) return __('No wall yet: send one in the Quickdrawn menu.', 'quickdrawn');
    if (wallId) {
      /* translators: %s: the identifier of a wall, such as big-wall. */
      return sprintf(__('The wall %s does not exist any more (deleted, or its identifier changed): choose another on the right. Visitors see nothing here.', 'quickdrawn'), wallId);
    }
    return __('Choose a wall on the right.', 'quickdrawn');
  }

  Object.keys(shows).forEach((block) => blocks.registerBlockType(block, {
    edit({ attributes, setAttributes }) {
      // A site with one wall: it is chosen at once, and stays the wall of the block when others come.
      element.useEffect(() => {
        if (!attributes.wall && walls.length === 1) setAttributes({ wall: walls[0].id });
      }, []);
      return el(
        element.Fragment,
        {},
        el(
          blockEditor.InspectorControls,
          {},
          el(
            components.PanelBody,
            { title: __('Wall', 'quickdrawn') },
            el(components.SelectControl, {
              label: __('Wall', 'quickdrawn'),
              // The panel says it already; screen readers still read it.
              hideLabelFromVision: true,
              value: attributes.wall,
              options: [{ value: '', label: __('Choose a wall', 'quickdrawn') }].concat(walls.map(({ id, name }) => ({ value: id, label: name }))),
              onChange: (wall) => setAttributes({ wall }),
              __nextHasNoMarginBottom: true,
              __next40pxDefaultSize: true,
            }),
          ),
        ),
        el('div', blockEditor.useBlockProps(), el(components.Placeholder, { label: blocks.getBlockType(block).title, instructions: message(block, attributes.wall) })),
      );
    },
    // Shown by quickdrawn_render_block (inc/blocks.php): nothing is saved in the page but the wall.
    save: () => null,
  }));
})(window.wp.blocks, window.wp.element, window.wp.blockEditor, window.wp.components, window.wp.i18n);
