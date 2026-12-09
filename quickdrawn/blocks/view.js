/**
 * The plan of a wall, drawn from the files Quickdrawn exports. Each element [data-quickdrawn-plan="<id>"]
 * of the page gets the plan of its wall, from the data the extension writes once in the page,
 * script[data-quickdrawn-data="<id>"]: the name of the wall, the address of its image, its plan.json, and
 * its routes, placed on their pitches by the extension (quickdrawn_page_data).
 *
 * Each line has its disc, ringed with the colours of its routes from the foot. A line chosen (a click,
 * the keyboard, or the address: #ligne-12 for the first plan of the page, #<id>-ligne-12 for the plan of
 * a wall) shows the traits of its routes, and their cards under the plan.
 *
 * The routes are drawn side by side, pitch by pitch, as in Quickdrawn: routedStretches, offsetOn,
 * offsetPolyline, routeSizes and lineSpacing are ported from its src/engine/routes/sideBySide.ts, and the
 * order of the routes from placedRoutes in src/engine/routes/wallRoutes.ts. The first part of this file
 * reads the files without the page: tests/view.test.js tries it with Node.
 */
(function () {
  'use strict';

  /* ---------- What the files say ---------- */

  /**
   * A wall: its lines, each with its disc, its pitches and its routes, and the routes placed on the
   * pitches, from the left of the wall, by their disc, then, on a line, in the order of the file. Each
   * route gives its pitch as the plan names it, and its colours as { name, hex } (name null for a code the
   * palette has not): the extension found them when it read the file.
   */
  function wallOf(plan, routes) {
    const points = new Map(plan.points.map((point) => [point.id, point]));
    const at = (id) => ({ x: points.get(id).at[0], y: points.get(id).at[1] });
    const pitchesById = new Map(plan.pitches.map((pitch) => [pitch.id, pitch]));
    const profiles = new Map(plan.profiles.map((profile) => [profile.id, profile]));
    const lines = plan.lines.map(({ id, disc, pitches }) => {
      const line = { number: id, disc: at(disc), pitches: [], routes: [], notes: routes?.lines?.[id] ?? {} };
      const ofLine = pitches.map((name) => pitchesById.get(name));
      line.pitches = ofLine.map((pitch) => ({
        name: pitch.id,
        line,
        points: pitch.points,
        profiles: pitch.profiles.map((profileId) => profiles.get(profileId)),
        // A pitch follows another of its line when it starts at its anchor; the others start from the foot.
        isFromFoot: !ofLine.some((other) => other !== pitch && other.points[other.points.length - 1] === pitch.points[0]),
        // Through no quickdraw: its routes are climbed top-rope, and drawn dashed.
        isTopRope: pitch.points.every((point) => points.get(point).kind !== 'quickdraw'),
      }));
      return line;
    });
    const pitchOfName = new Map(lines.flatMap((line) => line.pitches.map((pitch) => [pitch.name, pitch])));
    const placed = (routes?.pitches ?? []).flatMap((written) => {
      const pitch = pitchOfName.get(written.pitch);
      return pitch ? [{ written, pitch, line: pitch.line, colours: written.colours }] : [];
    });
    // A sort keeps the order of what it finds equal: that of the file, on a line.
    placed.sort((first, second) => first.line.disc.x - second.line.disc.x || first.line.number - second.line.number);
    placed.forEach((route) => route.line.routes.push(route));
    return { lines, placed, at };
  }

  /**
   * The parts of the trait of a route: the string from the disc of its line up to the first point of its
   * pitch, for a pitch from the foot, then each stretch of the pitch, by a key that two routes on the same
   * stretch share.
   */
  function traitParts({ pitch }) {
    const path = pitch.points;
    const stretches = path.slice(1).map((top, index) => ({ key: path[index] + '-' + top, below: path[index], top }));
    return pitch.isFromFoot ? [{ key: 'disc' + pitch.line.number + '-' + path[0], below: null, top: path[0] }].concat(stretches) : stretches;
  }

  /** The strings from the discs and the stretches the routes go over, by their keys, with their routes in the order they come, from the left. */
  function routedStretches(wall) {
    const stretches = new Map();
    for (const route of wall.placed) {
      for (const part of traitParts(route)) {
        const known = stretches.get(part.key);
        if (known) known.routes.push(route);
        else stretches.set(part.key, { ...part, from: part.below === null ? route.line.disc : wall.at(part.below), to: wall.at(part.top), routes: [route] });
      }
    }
    return stretches;
  }

  /** How far across a route is drawn on a stretch, from its middle: to the right when positive. */
  const offsetOn = (stretch, route, spacing) => (stretch.routes.indexOf(route) - (stretch.routes.length - 1) / 2) * spacing;

  /** The trait of a route: its places, from its disc or from the anchor its pitch starts at, up to its anchor. */
  function routeTrait(route, stretches, spacing) {
    const along = traitParts(route).map(({ key }) => stretches.get(key));
    return along.length === 0 ? [] : offsetPolyline(along.map(({ from, to }) => [from, to]), along.map((stretch) => offsetOn(stretch, route, spacing)));
  }

  /** Two stretches with offsets meet in a sharp corner only up to this many offsets from their point; past it, the trait steps across there. */
  const MITER_LIMIT = 2;
  /** Below this, two stretches are taken as parallel: they do not meet. */
  const PARALLEL_SINE = 1e-6;

  /**
   * A broken line moved across, each of its segments by its own offset: where two segments meet, the
   * trait turns at the meeting of their moved sides, or, if that is far, steps across at the point.
   */
  function offsetPolyline(segments, offsets) {
    const moved = segments.map(([from, to], index) => {
      const across = normalOf(from, to);
      return { from: shifted(from, across, offsets[index]), to: shifted(to, across, offsets[index]), offset: offsets[index] };
    });
    const places = [moved[0].from];
    for (let index = 1; index < moved.length; index++) {
      const before = moved[index - 1];
      const after = moved[index];
      const point = segments[index][0];
      const corner = meeting(before.from, before.to, after.from, after.to);
      const limit = MITER_LIMIT * Math.max(Math.abs(before.offset), Math.abs(after.offset));
      if (corner !== null && distance(corner, point) <= limit) places.push(corner);
      else places.push(before.to, after.from);
    }
    places.push(moved[moved.length - 1].to);
    return places;
  }

  const distance = (first, second) => Math.hypot(second.x - first.x, second.y - first.y);

  /** The unit vector across a segment, to its right as it goes up the wall. */
  function normalOf(from, to) {
    const length = distance(from, to) || 1;
    return { x: -(to.y - from.y) / length, y: (to.x - from.x) / length };
  }

  const shifted = (place, direction, length) => ({ x: place.x + direction.x * length, y: place.y + direction.y * length });

  /** Where the lines through two segments meet; null if they are parallel. */
  function meeting(firstFrom, firstTo, secondFrom, secondTo) {
    const first = { x: firstTo.x - firstFrom.x, y: firstTo.y - firstFrom.y };
    const second = { x: secondTo.x - secondFrom.x, y: secondTo.y - secondFrom.y };
    const cross = first.x * second.y - first.y * second.x;
    if (Math.abs(cross) <= PARALLEL_SINE * Math.hypot(first.x, first.y) * Math.hypot(second.x, second.y)) {
      return distance(firstTo, secondFrom) === 0 ? firstTo : null;
    }
    const share = ((secondFrom.x - firstFrom.x) * second.y - (secondFrom.y - firstFrom.y) * second.x) / cross;
    return { x: firstFrom.x + share * first.x, y: firstFrom.y + share * first.y };
  }

  /** The sizes the routes are drawn at, in pixels of the image, on a plan whose lines are SITE_LINE_SPACING apart. */
  const SITE_SIZES = { discRadius: 19, centreRadius: 12.5, discEdge: 1.5, numberSize: 16, traitWidth: 3.5, edgeWidth: 3.5 + 2 * 0.9, traitSpacing: 3.5 + 2 * 0.9 + 2 };
  const SITE_LINE_SPACING = 52;

  function median(values) {
    if (values.length === 0) return null;
    const sorted = [...values].sort((first, second) => first - second);
    const middle = Math.floor(sorted.length / 2);
    return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
  }

  /** The usual distance between the discs of two lines next to each other, from the left; null with less than two discs. */
  function lineSpacing(discs) {
    const fromLeft = [...discs].sort((first, second) => first.x - second.x);
    return median(fromLeft.slice(1).map((disc, index) => distance(fromLeft[index], disc)));
  }

  /**
   * The sizes for a wall: those of the site of the club, where Quickdrawn chose them, scaled by the
   * spacing between its lines; on a wall of one line, by that between the points of its pitches.
   */
  function routeSizes(wall) {
    const pointSpacing = () => median(wall.lines.flatMap((line) => line.pitches.flatMap(({ points }) => points.slice(1).map((point, index) => distance(wall.at(points[index]), wall.at(point))))));
    const scale = (lineSpacing(wall.lines.map(({ disc }) => disc)) ?? pointSpacing() ?? SITE_LINE_SPACING) / SITE_LINE_SPACING;
    return Object.fromEntries(Object.entries(SITE_SIZES).map(([name, size]) => [name, size * scale]).concat([['scale', scale]]));
  }

  /**
   * The routes of a line as a climber counts them: a multi-pitch route is on each of its pitches, all of
   * one colour, so a route is told by its colours on its line (wallRoutes.ts, routeCount).
   */
  function routesOfLine(line) {
    const byColours = new Map();
    for (const route of line.routes) {
      const key = route.colours.map(({ hex }) => hex).join('+');
      if (!byColours.has(key)) byColours.set(key, []);
      byColours.get(key).push(route);
    }
    return [...byColours.values()].map((pitches) => ({
      colours: pitches[0].colours,
      pitches,
      // A multi-pitch route has the grade of its line, the grade of each pitch beside.
      grade: (pitches.length > 1 ? line.notes.grade : pitches[0].written.grade) ?? null,
      name: pitches.map(({ written }) => written.name).find(Boolean) ?? null,
      setter: pitches.map(({ written }) => written.setter).find(Boolean) ?? null,
      date: pitches.map(({ written }) => written.date).find(Boolean) ?? null,
      instructions: [...new Set(pitches.flatMap(({ written }) => written.instructions ?? []))],
      // The stretches one after the other of the same profile make one part of it: "vertical → overhang".
      profiles: pitches.flatMap(({ pitch }) => pitch.profiles).filter(Boolean).filter((profile, index, all) => profile !== all[index - 1]),
    }));
  }

  if (typeof module !== 'undefined') {
    module.exports = { wallOf, routedStretches, routeTrait, offsetPolyline, lineSpacing, routeSizes, routesOfLine };
  }
  if (typeof document === 'undefined') return;

  /* ---------- The page ---------- */

  const { __, sprintf } = window.wp.i18n;
  const SVG = 'http://www.w3.org/2000/svg';
  /** The smallest a disc is on the screen, in pixels: wide enough to touch, or to point at with a mouse and read its number. */
  const SMALLEST_DISC = { touch: 36, mouse: 24 };
  /** A dash of a top-rope route, and the gap after it, in widths of its trait (as in Quickdrawn). */
  const DASH_WIDTHS = 3;
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const scrolling = () => (calm || document.readyState !== 'complete' ? 'auto' : 'smooth');

  /** An element: its attributes (text: its text), then its children; those null or false are left out. */
  function element(tag, attributes = {}, children = [], namespace = null) {
    const made = namespace ? document.createElementNS(namespace, tag) : document.createElement(tag);
    for (const [name, value] of Object.entries(attributes)) {
      if (value === null || value === undefined || value === false) continue;
      if (name === 'text') made.textContent = value;
      else made.setAttribute(name, value);
    }
    made.append(...[].concat(children).filter((child) => child !== null && child !== undefined && child !== false));
    return made;
  }
  const svgElement = (tag, attributes, children) => element(tag, attributes, children, SVG);
  const placesText = (places) => places.map(({ x, y }) => +x.toFixed(1) + ',' + +y.toFixed(1)).join(' ');
  const coloursText = (colours) => colours.map(({ name, hex }) => name ?? hex).join(' / ');
  /** The colours of a route as a background: one, or two halves. */
  const coloursBackground = (colours) => (colours.length === 1 ? colours[0].hex : `linear-gradient(135deg, ${colours[0].hex} 50%, ${colours[1].hex} 50%)`);
  const gradeText = (group) => group.grade ?? '?';
  const notGraded = __('not yet graded', 'quickdrawn');

  /** A month as the language of the page writes it, or, for a language the browser does not know (pt-PT-ao90), as its own. */
  const monthFormat = (() => {
    const options = { month: 'long', year: 'numeric', timeZone: 'UTC' };
    try {
      return new Intl.DateTimeFormat(document.documentElement.lang || undefined, options);
    } catch {
      return new Intl.DateTimeFormat(undefined, options);
    }
  })();

  /** A date of routes.json, 2026-08, as the language of the page writes it: "August 2026". */
  function dateText(date) {
    const [year, month] = String(date).split('-').map(Number);
    return monthFormat.format(Date.UTC(year, month - 1, 1));
  }

  /** A part of the ring of a disc, between two angles in degrees, from its top, clockwise. */
  function ringPart(centre, sizes, start, end) {
    const place = (radius, angle) => [centre.x + radius * Math.sin((angle * Math.PI) / 180), centre.y - radius * Math.cos((angle * Math.PI) / 180)].map((value) => +value.toFixed(2));
    const large = end - start > 180 ? 1 : 0;
    const outer = sizes.discRadius;
    const inner = sizes.centreRadius;
    return `M${place(outer, start)}A${outer} ${outer} 0 ${large} 1 ${place(outer, end)}L${place(inner, end)}A${inner} ${inner} 0 ${large} 0 ${place(inner, start)}Z`;
  }

  /** The disc of a line: white, ringed with a part for each route from its foot (two halves for two colours), its number in its centre. */
  function discOf(line, sizes) {
    const { x, y } = line.disc;
    const ringed = line.routes.filter(({ pitch }) => pitch.isFromFoot);
    const part = 360 / Math.max(1, ringed.length);
    const parts = ringed.flatMap(({ colours }, index) =>
      colours.map(({ hex }, half) => {
        const share = part / colours.length;
        const start = index * part + half * share;
        return share >= 360
          ? svgElement('circle', { cx: x, cy: y, r: (sizes.discRadius + sizes.centreRadius) / 2, fill: 'none', stroke: hex, 'stroke-width': sizes.discRadius - sizes.centreRadius })
          : svgElement('path', { d: ringPart(line.disc, sizes, start, start + share), fill: hex });
      }),
    );
    return svgElement('g', { class: 'quickdrawn-disc' }, [
      svgElement('circle', { class: 'quickdrawn-disc__back', cx: x, cy: y, r: sizes.discRadius + sizes.discEdge }),
      ...parts,
      svgElement('circle', { class: 'quickdrawn-disc__centre', cx: x, cy: y, r: sizes.centreRadius }),
      svgElement('text', { class: 'quickdrawn-disc__number', x, y, 'font-size': sizes.numberSize, text: line.number }),
      svgElement('circle', { class: 'quickdrawn-disc__ring', cx: x, cy: y, r: sizes.discRadius + 2 * sizes.discEdge + 2 * sizes.scale }),
    ]);
  }

  /** The trait of a route: a dark edge, then its colours, one whole or two in dashes that take turns; dashed with gaps when top-rope. */
  function traitOf(route, places, sizes) {
    const points = placesText(places);
    const dash = DASH_WIDTHS * sizes.traitWidth;
    const isTopRope = route.pitch.isTopRope;
    const step = isTopRope ? 2 * dash : dash;
    const period = step * route.colours.length;
    const edge = svgElement('polyline', { class: 'quickdrawn-trait__edge', points, 'stroke-width': sizes.edgeWidth, 'stroke-dasharray': isTopRope ? `${dash} ${dash}` : null });
    const colours = route.colours.map(({ hex }, index) =>
      svgElement('polyline', {
        class: 'quickdrawn-trait__colour',
        points,
        stroke: hex,
        'stroke-width': sizes.traitWidth,
        'stroke-dasharray': route.colours.length === 1 && !isTopRope ? null : `${dash} ${period - dash}`,
        'stroke-dashoffset': index === 0 ? null : -index * step,
      }),
    );
    return { edge, colours };
  }

  /** A small drawing of a profile, seen from the side, from the bottom up: the wall to the left, each part leaning by its angle. */
  function profileDrawing(profiles) {
    const step = 24 / Math.max(1, profiles.length);
    const places = [[0, 0]];
    for (const { angle } of profiles) {
      const [x, y] = places[places.length - 1];
      places.push([x + step * Math.sin((angle * Math.PI) / 180), y - step * Math.cos((angle * Math.PI) / 180)]);
    }
    const xs = places.map(([x]) => x);
    const ys = places.map(([, y]) => y);
    const left = Math.min(...xs, -2) - 2;
    const top = Math.min(...ys) - 2;
    const box = [left, top, Math.max(...xs, 6) + 2 - left, 3 - top].map((value) => +value.toFixed(2));
    return svgElement('svg', { class: 'quickdrawn-profile__drawing', viewBox: box.join(' '), 'aria-hidden': 'true' }, [
      svgElement('line', { class: 'quickdrawn-profile__ground', x1: -2, y1: 1, x2: 6, y2: 1 }),
      svgElement('polyline', { points: places.map((place) => place.map((value) => +value.toFixed(2)).join(',')).join(' ') }),
    ]);
  }

  /** The profile of a route: its drawing, its text read by screen readers, and shown on hovering. */
  function profileOf(group) {
    if (group.profiles.length === 0) return null;
    const text = group.profiles.map(({ label }) => label).join(' → ');
    /* translators: %s: the profiles of a route, from the bottom up, such as "vertical → overhang". */
    const title = sprintf(__('Profile, from the bottom up: %s', 'quickdrawn'), text);
    return element('span', { class: 'quickdrawn-profile', title }, [profileDrawing(group.profiles), element('span', { class: 'quickdrawn-hidden', text: title })]);
  }

  /** The card of a route: its grade, its colours, then what the file says of it. */
  function cardOf(group) {
    const pitches =
      group.pitches.length > 1
        ? element('span', { class: 'quickdrawn-card__pitches', text: group.pitches.map(({ pitch, written }) => pitchGrade(pitch.name, written.grade ?? '?')).join(' · ') })
        : null;
    const details = [coloursText(group.colours), group.date ? dateText(group.date) : null].filter(Boolean).join(', ');
    return element('div', { class: 'quickdrawn-card', style: `--quickdrawn-route: ${group.colours[0].hex}` }, [
      element('div', { class: 'quickdrawn-card__grade', text: gradeText(group), title: group.grade === null ? notGraded : null }),
      element('div', { class: 'quickdrawn-card__colours', style: `background: ${coloursBackground(group.colours)}`, title: coloursText(group.colours) }),
      element('div', { class: 'quickdrawn-card__text' }, [
        instructionsOf(group.instructions),
        group.name ? element('i', { text: group.name }) : null,
        group.setter ? element('span', { text: group.setter + ' · ' }) : null,
        element('small', { text: details }),
        pitches,
      ]),
      profileOf(group),
    ]);
  }

  /* translators: 1: the name of a pitch, such as 5.2, 2: its grade, such as 6a. */
  const pitchGrade = (name, grade) => sprintf(__('%1$s: %2$s', 'quickdrawn'), name, grade);

  const instructionsOf = (instructions) =>
    instructions.length === 0 ? null : element('div', { class: 'quickdrawn-instructions' }, instructions.map((text) => element('span', { class: 'quickdrawn-instruction', text })));

  /* translators: %s: the number of a line of a wall, such as 12. */
  const lineTitle = (line) => sprintf(__('Line %s', 'quickdrawn'), line.number);

  /** What a line is for a screen reader: its number, then its routes. */
  function lineLabel(line, groups) {
    if (groups.length === 0) {
      /* translators: %s: the number of a line of a wall, such as 12. */
      return sprintf(__('Line %s: no routes', 'quickdrawn'), line.number);
    }
    const routes = groups.map((group) => (group.grade ?? notGraded) + ' ' + coloursText(group.colours)).join(', ');
    /* translators: 1: the number of a line of a wall, such as 12, 2: its routes, such as "5c yellow, 6a blue". */
    return sprintf(__('Line %1$s: %2$s', 'quickdrawn'), line.number, routes);
  }

  /** Draws the plan of its wall in a container, and makes its lines answer; followsAddress: how its address starts, 'ligne-' or '<id>-ligne-'. */
  function mount(container, followsAddress) {
    const id = container.dataset.quickdrawnPlan;
    const source = [...document.querySelectorAll('script[data-quickdrawn-data]')].find((script) => script.dataset.quickdrawnData === id);
    if (!source) return null;
    const data = JSON.parse(source.textContent);
    const wall = wallOf(data.plan, data.routes);
    const sizes = routeSizes(wall);
    const stretches = routedStretches(wall);
    const groupsOf = new Map(wall.lines.map((line) => [line.number, routesOfLine(line)]));
    const { width, height } = data.plan.image;
    let chosen = null;

    /* translators: %s: the name of a wall. */
    const svg = svgElement('svg', { class: 'quickdrawn-plan__drawing', viewBox: `0 0 ${width} ${height}`, role: 'group', 'aria-label': sprintf(__('Plan of the wall “%s”: choose a line to see its routes.', 'quickdrawn'), data.name), style: `--quickdrawn-scale: ${sizes.scale}` }, svgElement('image', { href: data.image, width, height }));
    const tip = element('div', { class: 'quickdrawn-tip', hidden: '' });
    // The widths of the plan with discs of SMALLEST_DISC: view.css keeps one as the least, by the pointer.
    const widthFor = (disc) => Math.round((width * disc) / (2 * (sizes.discRadius + sizes.discEdge))) + 'px';
    const inner = element('div', { class: 'quickdrawn-plan__inner', style: `--quickdrawn-touch-width: ${widthFor(SMALLEST_DISC.touch)}; --quickdrawn-mouse-width: ${widthFor(SMALLEST_DISC.mouse)}` }, [svg, tip]);
    const frame = element('div', { class: 'quickdrawn-plan__frame' }, inner);
    const sheetTitle = element('h3', { class: 'quickdrawn-sheet__title' });
    const sheetCards = element('div', { class: 'quickdrawn-sheet__cards' });
    const wholeWall = element('button', { type: 'button', class: 'quickdrawn-button', text: __('Show the whole wall', 'quickdrawn') });
    wholeWall.addEventListener('click', () => choose(null));
    const sheet = element('section', { class: 'quickdrawn-sheet', hidden: '', 'aria-live': 'polite' }, [sheetTitle, sheetCards]);
    container.replaceChildren(element('figure', { class: 'quickdrawn-plan' }, frame), sheet);

    const groupOfLine = new Map();
    for (const line of [...wall.lines].sort((first, second) => first.disc.x - second.disc.x)) {
      const paths = line.pitches.map((pitch) => ({
        points: placesText((pitch.isFromFoot ? [line.disc] : []).concat(pitch.points.map(wall.at))),
        modifiers: [pitch.isTopRope && 'top-rope', line.routes.some((route) => route.pitch === pitch) && 'routed'].filter(Boolean),
      }));
      const traits = line.routes.map((route) => traitOf(route, routeTrait(route, stretches, sizes.traitSpacing), sizes));
      const group = svgElement('g', { class: 'quickdrawn-line', 'data-line': line.number, tabindex: '0', role: 'button', 'aria-pressed': 'false', 'aria-label': lineLabel(line, groupsOf.get(line.number)) }, [
        ...paths.map(({ points }) => svgElement('polyline', { class: 'quickdrawn-line__hit', points })),
        ...paths.map(({ points, modifiers }) => svgElement('polyline', { class: ['quickdrawn-line__path', ...modifiers.map((modifier) => 'quickdrawn-line__path--' + modifier)].join(' '), points })),
        // The edges first, under all the colours.
        svgElement('g', { class: 'quickdrawn-line__routes' }, traits.map(({ edge }) => edge).concat(traits.flatMap(({ colours }) => colours))),
        discOf(line, sizes),
      ]);
      svg.append(group);
      groupOfLine.set(line.number, group);
      const toggle = () => choose(chosen === line.number ? null : line.number);
      group.addEventListener('click', toggle);
      group.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          toggle();
        }
      });
      group.addEventListener('mouseenter', () => showTip(line, group));
      group.addEventListener('focus', () => showTip(line, group));
      group.addEventListener('mouseleave', hideTip);
      group.addEventListener('blur', hideTip);
    }

    /** The routes of a line in a box over the plan, above its disc, or under it near the top. */
    function showTip(line, group) {
      tip.replaceChildren(
        ...[element('b', { text: lineTitle(line) }), instructionsOf(line.notes.instructions ?? [])].filter(Boolean),
        element('ul', {}, groupsOf.get(line.number).map((route) =>
          element('li', {}, [
            element('span', { class: 'quickdrawn-swatch', style: `background: ${coloursBackground(route.colours)}`, 'aria-hidden': 'true' }),
            element('strong', { text: gradeText(route) }),
            /* translators: %s: the name of a route. */
            element('span', { text: route.name ? sprintf(__('“%s”', 'quickdrawn'), route.name) : coloursText(route.colours) }),
          ]))),
      );
      tip.hidden = false;
      const zone = inner.getBoundingClientRect();
      const disc = group.querySelector('.quickdrawn-disc').getBoundingClientRect();
      const left = Math.max(6, Math.min(disc.left - zone.left + disc.width / 2 - tip.offsetWidth / 2, zone.width - tip.offsetWidth - 6));
      const above = disc.top - zone.top - tip.offsetHeight - 10;
      tip.style.left = left + 'px';
      tip.style.top = (above < 6 ? disc.bottom - zone.top + 10 : above) + 'px';
    }
    function hideTip() {
      tip.hidden = true;
    }

    /** On a narrow screen, the plan scrolls across to show the disc of a line. */
    function bringLine(number) {
      const disc = groupOfLine.get(number).querySelector('.quickdrawn-disc').getBoundingClientRect();
      const seen = frame.getBoundingClientRect();
      if (disc.left < seen.left || disc.right > seen.right) {
        frame.scrollTo({ left: frame.scrollLeft + disc.left - seen.left - (seen.width - disc.width) / 2, behavior: scrolling() });
      }
    }

    /** Chooses a line (null: none): its traits on the plan, its cards under it, and the address. */
    function choose(number) {
      hideTip();
      const addresses = (line) => ['#' + followsAddress + line, '#' + id + '-ligne-' + line];
      if (number !== null) history.replaceState(null, '', addresses(number)[0]);
      else if (addresses(chosen).includes(location.hash)) history.replaceState(null, '', location.pathname + location.search);
      chosen = number;
      groupOfLine.forEach((group, lineNumber) => {
        group.classList.toggle('quickdrawn-line--chosen', lineNumber === number);
        group.setAttribute('aria-pressed', String(lineNumber === number));
      });
      svg.classList.toggle('quickdrawn-plan__drawing--chosen', number !== null);
      sheet.hidden = number === null;
      if (number === null) return;
      const line = wall.lines.find((one) => one.number === number);
      const groups = groupsOf.get(number);
      const notes = line.notes.instructions ?? [];
      sheetTitle.textContent = lineTitle(line) + (notes.length ? ' — ' + notes.join(' · ') : '');
      sheetCards.replaceChildren(
        ...(groups.length ? groups.map(cardOf) : [element('p', { text: __('No routes on this line yet.', 'quickdrawn') })]),
        wholeWall,
      );
      bringLine(number);
    }

    /** Shows a line of the address: chosen, and the plan brought on the screen. */
    function showLine(number) {
      if (!groupOfLine.has(number)) return;
      choose(number);
      svg.scrollIntoView({ behavior: scrolling(), block: 'center' });
      bringLine(number);
    }

    return { id, showLine };
  }

  /**
   * Draws every plan of the page. #ligne-12 is for the first plan, #<id>-ligne-12 for the first plan of
   * the wall <id>: links and QR codes lead to a line, when the page opens and when the address changes.
   */
  function start() {
    const plans = [];
    document.querySelectorAll('[data-quickdrawn-plan]').forEach((container, index) => {
      // A wall that cannot be drawn (its data damaged) leaves the others.
      try {
        const plan = mount(container, index === 0 ? 'ligne-' : container.dataset.quickdrawnPlan + '-ligne-');
        if (plan) plans.push(plan);
      } catch (error) {
        console.error('Quickdrawn: the plan of the wall ' + container.dataset.quickdrawnPlan + ' cannot be drawn.', error);
      }
    });
    const followAddress = () => {
      const match = /^#(?:(.+)-)?ligne-(\d+)$/.exec(location.hash);
      const plan = match && (match[1] === undefined ? plans[0] : plans.find(({ id }) => id === match[1]));
      if (plan) plan.showLine(Number(match[2]));
    };
    window.addEventListener('hashchange', followAddress);
    followAddress();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
