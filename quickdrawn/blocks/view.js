/**
 * The plan, the filters and the table of the routes of a wall, from the files Quickdrawn exports. Each
 * block of the page, [data-quickdrawn-wall="<id>"][data-quickdrawn-part="plan|filters|table"], shows its
 * part of its wall, from the data the extension writes once in the page, script[data-quickdrawn-data="<id>"]:
 * the name of the wall, the address of its image, its plan.json, and its routes, placed on their pitches
 * by the extension (quickdrawn_page_data). The blocks of a wall share what the visitor chooses; those of
 * another wall do not move.
 *
 * Each line of the plan has its disc, ringed with the colours of its routes from the foot. A line chosen
 * (a click, the keyboard, the filters, the table, or the address: #ligne-12 for the first wall of the
 * page, #<id>-ligne-12 for a wall) shows the traits of its routes, and their cards under the plan; the
 * routes selected in the table show their traits, and the filters fade the lines they keep nothing of.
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

  /** The traits side by side on a stretch meet at its anchor over this many times the offset of the outermost, at most half the stretch. */
  const MEETING_OFFSETS = 4;

  /**
   * Where a trait, from its place at an anchor, leaves the others side by side on its stretch, towards
   * away: all of them at the same distance, to meet at the anchor in a fan.
   */
  function meetingPlace(place, away, stretch, spacing) {
    const outermost = offsetOn(stretch, stretch.routes[stretch.routes.length - 1], spacing);
    const share = Math.min(0.5, (MEETING_OFFSETS * outermost) / (distance(place, away) || 1));
    return { x: place.x + (away.x - place.x) * share, y: place.y + (away.y - place.y) * share };
  }

  /**
   * The trait of a route: its places, from its disc or from the anchor its pitch starts at, up to its
   * anchor. At an anchor, the traits side by side meet at the anchor itself.
   */
  function routeTrait(route, stretches, spacing) {
    const along = traitParts(route).map(({ key }) => stretches.get(key));
    if (along.length === 0) return [];
    const places = offsetPolyline(along.map(({ from, to }) => [from, to]), along.map((stretch) => offsetOn(stretch, route, spacing)));
    const first = along[0];
    const last = along[along.length - 1];
    const bottom = route.pitch.isFromFoot ? [places[0]] : [first.from, meetingPlace(places[0], places[1], first, spacing)];
    const top = [meetingPlace(places[places.length - 1], places[places.length - 2], last, spacing), last.to];
    return [...bottom, ...places.slice(1, -1), ...top];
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

  /** The sizes of the discs, in pixels of the image, on a plan whose lines are SITE_LINE_SPACING apart. */
  const SITE_SIZES = { discRadius: 19, centreRadius: 12.5, discEdge: 1.5, numberSize: 16 };
  /** The width of the colour of a trait, at these sizes, unless the theme sets --quickdrawn-trait-width; its dark edge is TRAIT_EDGE wide on each side. */
  const TRAIT_WIDTH = 4.5;
  const TRAIT_EDGE = 0.9;
  /** The gap between the edges of two traits side by side, at these sizes, unless the theme sets --quickdrawn-trait-gap. */
  const TRAIT_GAP = 2;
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
   * spacing between its lines; on a wall of one line, by that between the points of its pitches. The
   * traits are width wide (TRAIT_WIDTH if it is not a number above 0) and gap apart (TRAIT_GAP if it is
   * not a number), never closer than the width of a trait: each colour stays whole, and the routes in
   * their order.
   */
  function routeSizes(wall, gap, width) {
    const pointSpacing = () => median(wall.lines.flatMap((line) => line.pitches.flatMap(({ points }) => points.slice(1).map((point, index) => distance(wall.at(points[index]), wall.at(point))))));
    const scale = (lineSpacing(wall.lines.map(({ disc }) => disc)) ?? pointSpacing() ?? SITE_LINE_SPACING) / SITE_LINE_SPACING;
    const traitWidth = Number.isFinite(width) && width > 0 ? width : TRAIT_WIDTH;
    const edgeWidth = traitWidth + 2 * TRAIT_EDGE;
    const traitSpacing = Math.max(traitWidth, edgeWidth + (Number.isFinite(gap) ? gap : TRAIT_GAP));
    return Object.fromEntries(Object.entries({ ...SITE_SIZES, traitWidth, edgeWidth, traitSpacing }).map(([name, size]) => [name, size * scale]).concat([['scale', scale]]));
  }

  /**
   * The routes of a line as a climber counts them: a multi-pitch route is on each of its pitches, all of
   * one colour, so a route is told by the codes of its colours on its line, as quickdrawn_route_count
   * counts them in inc/validate.php ("noir" on a pitch and "#231f20" on the next make one route).
   */
  function routesOfLine(line) {
    const byColours = new Map();
    for (const route of line.routes) {
      const key = route.colours.map(({ hex }) => hex).join('+');
      if (!byColours.has(key)) byColours.set(key, []);
      byColours.get(key).push(route);
    }
    return [...byColours].map(([colours, pitches]) => ({
      key: line.number + ' ' + colours,
      line,
      colours: pitches[0].colours,
      pitches,
      // A multi-pitch route has the grade of its line, or, without one, those of its pitches from the bottom: "5c → 6b+".
      grade: (pitches.length > 1 ? line.notes.grade ?? pitchesGrades(pitches) : pitches[0].written.grade) ?? null,
      name: pitches.map(({ written }) => written.name).find(Boolean) ?? null,
      setter: pitches.map(({ written }) => written.setter).find(Boolean) ?? null,
      date: pitches.map(({ written }) => written.date).find(Boolean) ?? null,
      instructions: [...new Set(pitches.flatMap(({ written }) => written.instructions ?? []))],
      // The stretches one after the other of the same profile make one part of it: "vertical → overhang".
      profiles: pitches.flatMap(({ pitch }) => pitch.profiles).filter(Boolean).filter((profile, index, all) => profile !== all[index - 1]),
    }));
  }

  /** The grades of the pitches of a route, from the bottom, "5c → 6b+" ("?" for a pitch not graded); null when none is. */
  const pitchesGrades = (pitches) => (pitches.some(({ written }) => written.grade) ? pitches.map(({ written }) => written.grade ?? '?').join(' → ') : null);

  /**
   * The routes of a wall, line by line, as a climber counts them (routesOfLine), each with what the
   * filters and the order of the table need: the value of its grade, its steepest profile. The extension
   * counts them as well (quickdrawn_route_count).
   */
  function wallRoutes(wall) {
    return wall.lines.flatMap((line) =>
      routesOfLine(line).map((route) => ({
        ...route,
        // A multi-pitch route graded by its pitches only: its hardest pitch, to filter and to sort.
        value: gradeValue(route.grade) ?? hardest(route.pitches.map(({ written }) => gradeValue(written.grade))),
        // The profiles of plan.json go from the least steep to the steepest, their ids in this order.
        steepest: route.profiles.reduce((steepest, profile) => (steepest === null || profile.id > steepest.id ? profile : steepest), null),
      })),
    );
  }

  const hardest = (values) => (values.some((value) => value !== null) ? Math.max(...values.filter((value) => value !== null)) : null);

  /**
   * A French grade as a number, to compare: 4c < 5a < 5a+ < 5b…; a grade without a letter, as those of easy
   * routes often are, with the first of its letters: 4 as 4a, 4+ as 4c. null for no grade, or a grade
   * written otherwise.
   */
  function gradeValue(grade) {
    const match = /^([1-9])([abc]?)(\+?)$/i.exec((grade ?? '').trim());
    if (!match) return null;
    if (!match[2]) return Number(match[1]) * 6 + (match[3] ? 4 : 0);
    return Number(match[1]) * 6 + 'abc'.indexOf(match[2].toLowerCase()) * 2 + (match[3] ? 1 : 0);
  }

  /** The grade of a value of gradeValue: 35 is 5c+. */
  const gradeOfValue = (value) => Math.floor(value / 6) + 'abc'[Math.floor((value % 6) / 2)] + (value % 2 ? '+' : '');

  /** A text to compare without its accents or its capitals. */
  const plainText = (text) => (text ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

  /** Whether a text has all the words of a search (its text from readSearch), in any order. */
  const hasWords = (searched, text) => text.split(' ').every((word) => searched.includes(word));

  const GRADE = '([1-9][abc]\\+?)';
  /**
   * The ranges of grades a search can give, read from the left; at each place, the first form that fits:
   * "5c < … < 6b" (between the two, without them; "<=": with them), "5c-6b" or "5c to 6b" (from one to
   * the other), "> 5c", ">= 5c", "< 6b", "<= 6b" (and ≥, ≤; "> 5c < 6b" gives both), "5c < 6b" (between
   * the two, without them).
   */
  const RANGE = new RegExp(
    [
      GRADE + '\\s*(<=|≤|<)[^<≤>≥]*?(<=|≤|<)\\s*' + GRADE,
      GRADE + '(?:\\s*(?:-|–|\\.\\.)\\s*|\\s+(?:to|à|a)\\s+)' + GRADE,
      '(>=|≥|>|<=|≤|<)\\s*' + GRADE,
      GRADE + '\\s*(<=|≤|<)\\s*' + GRADE,
    ].join('|'),
    'gi',
  );
  /** A sign typed alone, ">", ".." or "-": not a word to look for. */
  const LONE_SIGNS = /(^|\s)(?:[<>≤≥=]+|\.\.|[-–])(?=\s|$)/g;

  /**
   * What a search asks: the words to look for, plain, one space between two (a route has them all, in any
   * order), and the values of the grades it allows (-Infinity, Infinity: no limit).
   */
  function readSearch(typed) {
    let min = -Infinity;
    let max = Infinity;
    const above = (grade, strictly) => (min = Math.max(min, gradeValue(grade) + (strictly ? 1 : 0)));
    const below = (grade, strictly) => (max = Math.min(max, gradeValue(grade) - (strictly ? 1 : 0)));
    const text = (' ' + typed + ' ')
      .replace(RANGE, (match, low1, sign1, sign2, high1, low2, high2, sign3, grade3, low4, sign4, high4) => {
        if (low1) {
          above(low1, sign1 === '<');
          below(high1, sign2 === '<');
        } else if (low2) {
          above(low2, false);
          below(high2, false);
        } else if (sign3) {
          if (sign3[0] === '>' || sign3 === '≥') above(grade3, sign3 === '>');
          else below(grade3, sign3 === '<');
        } else {
          above(low4, sign4 === '<');
          below(high4, sign4 === '<');
        }
        return ' ';
      })
      .replace(LONE_SIGNS, ' ');
    return { text: plainText(text).trim().replace(/\s+/g, ' '), min, max };
  }

  if (typeof module !== 'undefined') {
    module.exports = { wallOf, routedStretches, routeTrait, offsetPolyline, lineSpacing, routeSizes, routesOfLine, wallRoutes, gradeValue, gradeOfValue, readSearch, hasWords };
  }
  if (typeof document === 'undefined') return;

  /* ---------- The page ---------- */

  const { __, _n, sprintf } = window.wp.i18n;
  const SVG = 'http://www.w3.org/2000/svg';
  /** The smallest a disc is on the screen, in pixels: wide enough to touch, or to point at with a mouse and read its number. */
  const SMALLEST_DISC = { touch: 36, mouse: 24 };
  /** A dash of a top-rope route, and the gap after it, in widths of its trait (as in Quickdrawn). */
  const DASH_WIDTHS = 3;
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const scrolling = () => (calm || document.readyState !== 'complete' ? 'auto' : 'smooth');
  let made = 0;
  /** An id for an element, unique in the page, whatever the blocks in it. */
  const uniqueId = (name) => 'quickdrawn-' + ++made + '-' + name;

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

  /** The language of the page, for the dates, the lists and the order of the names; for one the browser does not know (pt-PT-ao90), its own. */
  const locale = (() => {
    try {
      return Intl.getCanonicalLocales(document.documentElement.lang || [])[0];
    } catch {
      return undefined;
    }
  })();
  const monthFormat = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const nameOrder = new Intl.Collator(locale, { sensitivity: 'base' });
  const eitherOf = new Intl.ListFormat(locale, { type: 'disjunction' });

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
    const isDashed = route.colours.length > 1 || isTopRope;
    // Dashed colours: the whole trait, its edge too, has square ends (view.css).
    const dashed = isDashed ? ' quickdrawn-trait--dashed' : '';
    const edge = svgElement('polyline', { class: 'quickdrawn-trait__edge' + dashed, points, 'stroke-width': sizes.edgeWidth, 'stroke-dasharray': isTopRope ? `${dash} ${dash}` : null });
    const colours = route.colours.map(({ hex }, index) =>
      svgElement('polyline', {
        class: 'quickdrawn-trait__colour' + dashed,
        points,
        stroke: hex,
        'stroke-width': sizes.traitWidth,
        'stroke-dasharray': isDashed ? `${dash} ${period - dash}` : null,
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
    const pitchesLine = pitchesText(group);
    const pitches = pitchesLine && element('span', { class: 'quickdrawn-card__pitches', text: pitchesLine });
    const details = [coloursText(group.colours), group.date ? dateText(group.date) : null].filter(Boolean).join(', ');
    return element('div', { class: 'quickdrawn-card', style: `--quickdrawn-route: ${group.colours[0].hex}` }, [
      element('div', { class: 'quickdrawn-card__grade', text: gradeText(group), title: group.grade === null ? notGraded : null }),
      element('div', { class: 'quickdrawn-swatch quickdrawn-card__colours', style: `background: ${coloursBackground(group.colours)}`, title: coloursText(group.colours) }),
      element('div', { class: 'quickdrawn-card__text' }, [
        instructionsOf(group.instructions),
        group.name ? element('span', { class: 'quickdrawn-name', text: group.name }) : null,
        group.setter ? element('span', { text: group.setter + ' · ' }) : null,
        element('small', { text: details }),
        pitches,
      ]),
      profileOf(group),
    ]);
  }

  /* translators: 1: the rank of a pitch in its route, from the bottom, such as 2, 2: its grade, such as 6a. */
  const pitchGrade = (rank, grade) => sprintf(__('P%1$s %2$s', 'quickdrawn'), rank, grade);

  /**
   * The pitches of a multi-pitch route graded as a whole, with their grades: "P1 5c → P2 5b → P3 6a"; null
   * for a route of one pitch, and for one whose grade gives those of its pitches already.
   */
  const pitchesText = (route) => (route.pitches.length > 1 && route.line.notes.grade ? route.pitches.map(({ written }, index) => pitchGrade(index + 1, written.grade ?? '?')).join(' → ') : null);

  /** A range of grades, from their values: "from 5c to 6b", or "5c" when both are the same. */
  /* translators: 1: a grade, such as 5c, 2: a higher grade, such as 6b. */
  const rangeText = (low, high) => (low === high ? gradeOfValue(low) : sprintf(__('from %1$s to %2$s', 'quickdrawn'), gradeOfValue(low), gradeOfValue(high)));

  /** The instructions of a route, then those of its line, which a theme can style apart; null when there are none. */
  const instructionsOf = (instructions, lineInstructions = []) =>
    instructions.length + lineInstructions.length === 0 ? null : element('div', { class: 'quickdrawn-instructions' }, [
      ...instructions.map((text) => element('span', { class: 'quickdrawn-instruction', text })),
      ...lineInstructions.map((text) => element('span', { class: 'quickdrawn-instruction quickdrawn-instruction--line', text })),
    ]);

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


  /**
   * What the blocks of a wall share in the page: its routes, and what the visitor chooses there: a line,
   * the filters, the order of the table, the routes selected. After a change, every block of the wall
   * shows it again (views); the blocks of another wall do not move.
   */
  function topoOf(id, data) {
    const wall = wallOf(data.plan, data.routes);
    const routes = wallRoutes(wall);
    for (const route of routes) {
      route.searched = plainText([route.name, route.setter, route.grade ?? notGraded, coloursText(route.colours), ...route.profiles.map(({ label }) => label)].join(' '));
    }
    // The grades of the wall, from the lowest: the steps of the slider of the filters.
    const grades = [...new Set(routes.map(({ value }) => value).filter((value) => value !== null))].sort((first, second) => first - second);
    const state = { line: null, search: '', range: [0, grades.length - 1], profiles: new Set(), sort: 'line', direction: 1, selection: new Set() };
    const sortKeys = {
      line: (route) => route.line.number,
      grade: (route) => route.value ?? '',
      profile: (route) => route.steepest?.id ?? '',
      name: (route) => route.name ?? '',
      setter: (route) => route.setter ?? '',
      date: (route) => route.date ?? '',
    };
    const topo = {
      data,
      wall,
      routes,
      grades,
      state,
      routesOf: new Map(wall.lines.map((line) => [line.number, routes.filter((route) => route.line === line)])),
      /** How the address of a line starts: ligne- for the first wall of the page (start), <id>-ligne- for the others. */
      address: id + '-ligne-',
      plans: [],
      views: [],
      result: null,
      change,
      chooseLine,
      showLine,
      hover: (number) => topo.plans.forEach((plan) => plan.hover(number)),
      sortBy: (column) => change({ sort: column, direction: state.sort === column ? -state.direction : 1 }),
    };
    return topo;

    /** Changes what is chosen, then every block of the wall shows it. */
    function change(changes = {}) {
      Object.assign(state, changes);
      topo.result = filter();
      topo.views.forEach((view) => view());
    }

    /**
     * What the filters keep: the grades they allow (min, max), the routes shown (of the line chosen, in the
     * order of the table), the same whatever their profile (anyProfile: the numbers of the buttons of the
     * profiles), and the lines with a route kept, whatever the line chosen (kept; null when no filter is on).
     */
    function filter() {
      const typed = readSearch(state.search);
      const [lowest, highest] = state.range;
      const min = Math.max(lowest > 0 ? grades[lowest] : -Infinity, typed.min);
      const max = Math.min(highest < grades.length - 1 ? grades[highest] : Infinity, typed.max);
      const byGrade = min > -Infinity || max < Infinity;
      // A route not graded is kept only when no grade is asked.
      const passes = (route) => (route.value === null ? !byGrade : route.value >= min && route.value <= max) && hasWords(route.searched, typed.text);
      const ofProfile = (route) => state.profiles.size === 0 || state.profiles.has(route.steepest?.id);
      const anyProfile = routes.filter((route) => passes(route) && (state.line === null || route.line.number === state.line));
      const isFiltering = byGrade || typed.text !== '' || state.profiles.size > 0;
      return {
        min,
        max,
        anyProfile,
        shown: anyProfile.filter(ofProfile).sort(compare),
        kept: isFiltering ? new Set(routes.filter((route) => passes(route) && ofProfile(route)).map((route) => route.line.number)) : null,
      };
    }

    /** Two routes in the order chosen, those without its value (no name, no date…) always last; else in the order of the wall. */
    function compare(first, second) {
      const [one, other] = [first, second].map(sortKeys[state.sort]);
      if (one === '' || other === '') return (one === '') - (other === '');
      return state.direction * (typeof one === 'string' ? nameOrder.compare(one, other) : one - other);
    }

    /** Chooses a line, or none (null), with other changes; the address keeps the line. */
    function chooseLine(number, changes = {}) {
      const addresses = (line) => ['#' + topo.address + line, '#' + id + '-ligne-' + line];
      if (number !== null) history.replaceState(null, '', addresses(number)[0]);
      else if (state.line !== null && addresses(state.line).includes(location.hash)) history.replaceState(null, '', location.pathname + location.search);
      change({ ...changes, line: number });
    }

    /** Chooses a line (null: keeps the choice), and brings on the screen the first plan of the wall, on it or on the routes selected. */
    function showLine(number) {
      if (number !== null) chooseLine(number);
      topo.plans[0]?.bring(state.line ?? routes.find(({ key }) => state.selection.has(key))?.line.number ?? null);
    }
  }

  /** Draws the plan of a wall in a container: its lines answer, and it shows what the blocks of the wall choose. */
  function mountPlan(container, topo) {
    const { wall, data } = topo;
    // shortcut: read once, when the plan is drawn; a sheet loaded later or a media query is not seen, redraw the traits if themes need it.
    const style = getComputedStyle(container);
    const sizes = routeSizes(wall, parseFloat(style.getPropertyValue('--quickdrawn-trait-gap')), parseFloat(style.getPropertyValue('--quickdrawn-trait-width')));
    const stretches = routedStretches(wall);
    const { width, height } = data.plan.image;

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
    wholeWall.addEventListener('click', () => topo.chooseLine(null));
    const sheet = element('section', { class: 'quickdrawn-sheet', hidden: '', 'aria-live': 'polite' }, [sheetTitle, sheetCards]);
    container.replaceChildren(element('figure', { class: 'quickdrawn-plan' }, frame), sheet);

    const groupOfLine = new Map();
    // The polylines of the trait of each route on a pitch: those of the routes selected show alone.
    const traitsOf = new Map();
    for (const line of [...wall.lines].sort((first, second) => first.disc.x - second.disc.x)) {
      const paths = line.pitches.map((pitch) => ({
        points: placesText((pitch.isFromFoot ? [line.disc] : []).concat(pitch.points.map(wall.at))),
        modifiers: [pitch.isTopRope && 'top-rope', line.routes.some((route) => route.pitch === pitch) && 'routed'].filter(Boolean),
      }));
      const traits = line.routes.map((route) => traitOf(route, routeTrait(route, stretches, sizes.traitSpacing), sizes));
      line.routes.forEach((route, index) => traitsOf.set(route, [traits[index].edge, ...traits[index].colours]));
      const group = svgElement('g', { class: 'quickdrawn-line', 'data-line': line.number, tabindex: '0', role: 'button', 'aria-pressed': 'false', 'aria-label': lineLabel(line, topo.routesOf.get(line.number)) }, [
        ...paths.map(({ points }) => svgElement('polyline', { class: 'quickdrawn-line__hit', points })),
        ...paths.map(({ points, modifiers }) => svgElement('polyline', { class: ['quickdrawn-line__path', ...modifiers.map((modifier) => 'quickdrawn-line__path--' + modifier)].join(' '), points })),
        // The edges first, under all the colours.
        svgElement('g', { class: 'quickdrawn-line__routes' }, traits.map(({ edge }) => edge).concat(traits.flatMap(({ colours }) => colours))),
        discOf(line, sizes),
      ]);
      svg.append(group);
      groupOfLine.set(line.number, group);
      const toggle = () => {
        hideTip();
        topo.chooseLine(topo.state.line === line.number ? null : line.number);
      };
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
        ...[element('b', { text: lineTitle(line) }), instructionsOf([], line.notes.instructions ?? [])].filter(Boolean),
        element('ul', {}, topo.routesOf.get(line.number).map((route) =>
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

    let sheetLine = null;
    /** Shows what is chosen: the traits of the line chosen and of the routes selected, the lines the filters keep, the cards of the line chosen. */
    topo.views.push(() => {
      const { line: chosen, selection } = topo.state;
      const selected = topo.routes.filter(({ key }) => selection.has(key));
      const selectedPitches = new Set(selected.flatMap(({ pitches }) => pitches));
      const selectedLines = new Set(selected.map(({ line }) => line.number));
      const { kept } = topo.result;
      traitsOf.forEach((polylines, route) => polylines.forEach((polyline) => polyline.classList.toggle('quickdrawn-trait--selected', selectedPitches.has(route))));
      groupOfLine.forEach((group, number) => {
        group.classList.toggle('quickdrawn-line--chosen', number === chosen);
        group.setAttribute('aria-pressed', String(number === chosen));
        group.classList.toggle('quickdrawn-line--selected', selectedLines.has(number));
        group.classList.toggle('quickdrawn-line--filtered-out', kept !== null && !kept.has(number));
      });
      svg.classList.toggle('quickdrawn-plan__drawing--chosen', chosen !== null || selection.size > 0);
      if (chosen === sheetLine) return;
      sheetLine = chosen;
      sheet.hidden = chosen === null;
      if (chosen === null) return;
      const line = wall.lines.find(({ number }) => number === chosen);
      const routes = topo.routesOf.get(chosen);
      sheetTitle.textContent = lineTitle(line);
      // The instructions of the line under its title, as those of its routes.
      sheet.replaceChildren(...[sheetTitle, instructionsOf([], line.notes.instructions ?? []), sheetCards].filter(Boolean));
      sheetCards.replaceChildren(...(routes.length ? routes.map(cardOf) : [element('p', { text: __('No routes on this line yet.', 'quickdrawn') })]), wholeWall);
      bringLine(chosen);
    });
    topo.plans.push({
      /** Brings the plan on the screen, and, on a narrow screen, the disc of a line (null: none). */
      bring(number) {
        svg.scrollIntoView({ behavior: scrolling(), block: 'center' });
        if (number !== null) bringLine(number);
      },
      /** A line hovered in the table: drawn as when the mouse is on it. */
      hover: (number) => groupOfLine.forEach((group, lineNumber) => group.classList.toggle('quickdrawn-line--hovered', lineNumber === number)),
    });
  }

  /** The filters of the routes of a wall: a search, a line, a range of grades, the steepest profiles; then how many routes they keep. */
  function mountFilters(container, topo) {
    const { state } = topo;
    const search = element('input', { type: 'search', id: uniqueId('search'), placeholder: __('Name, setter, > 5c…', 'quickdrawn'), title: __('A name, a setter… or a range of grades: > 5c, < 6b, 5c-6b, 5c < 6b', 'quickdrawn') });
    search.addEventListener('input', () => topo.change({ search: search.value }));
    const numbers = [...topo.routesOf.keys()].sort((first, second) => first - second);
    const lineChoice = element('select', { id: uniqueId('line') }, [element('option', { value: '', text: __('All lines', 'quickdrawn') })].concat(numbers.map((number) => element('option', { value: number, text: lineTitle({ number }) }))));
    lineChoice.addEventListener('change', () => topo.chooseLine(lineChoice.value === '' ? null : Number(lineChoice.value)));
    const slider = topo.grades.length > 1 ? gradeSlider(topo) : null;
    const profiles = topo.routes.some(({ steepest }) => steepest !== null) ? profileButtons(topo) : null;
    const clear = element('button', { type: 'button', class: 'quickdrawn-button', text: __('Clear all', 'quickdrawn') });
    clear.addEventListener('click', () => topo.chooseLine(null, { search: '', range: [0, topo.grades.length - 1], profiles: new Set(), selection: new Set() }));
    const count = element('p', { class: 'quickdrawn-count', 'aria-live': 'polite' });
    container.replaceChildren(
      element('div', { class: 'quickdrawn-filters' }, [
        element('div', { class: 'quickdrawn-filter' }, [element('label', { class: 'quickdrawn-filter__label', for: search.id, text: __('Search', 'quickdrawn') }), search]),
        element('div', { class: 'quickdrawn-filter' }, [element('label', { class: 'quickdrawn-filter__label', for: lineChoice.id, text: __('Line', 'quickdrawn') }), lineChoice]),
        slider?.block,
        profiles?.block,
        element('div', { class: 'quickdrawn-filter' }, clear),
      ]),
      count,
    );
    topo.views.push(() => {
      // Changed elsewhere: by "Clear all", or by other filters of the wall.
      if (search.value !== state.search) search.value = state.search;
      lineChoice.value = state.line ?? '';
      slider?.update();
      profiles?.update();
      count.textContent = countText(topo);
    });
  }

  /**
   * A slider of two handles over the grades of the wall, from the lowest to the highest, both kept: "from
   * 5c to 6b" keeps the 5c and the 6b. The handles can cross: the one on the left gives the lowest.
   */
  function gradeSlider(topo) {
    const { grades, state } = topo;
    const last = grades.length - 1;
    const share = (index) => index / last;
    const handles = [0, last].map((value) => element('input', { type: 'range', min: 0, max: last, step: 1, value }));
    const range = () => handles.map((handle) => Number(handle.value)).sort((first, second) => first - second);
    handles.forEach((handle) => handle.addEventListener('input', () => topo.change({ range: range() })));
    // Under the slider, a mark for each grade, with the name of those "a": 5a, 6a, 7a…
    const isNamed = (value) => value % 6 === 0;
    const marks = element('div', { class: 'quickdrawn-slider__marks', 'aria-hidden': 'true' }, grades.map((value, index) =>
      element('span', { class: 'quickdrawn-slider__mark' + (isNamed(value) ? ' quickdrawn-slider__mark--named' : ''), style: `--quickdrawn-at: ${share(index)}`, text: isNamed(value) ? gradeOfValue(value) : null })));
    const box = element('div', { class: 'quickdrawn-slider' }, [element('div', { class: 'quickdrawn-slider__track' }), marks, ...handles]);
    const shown = element('span', { class: 'quickdrawn-filter__value' });
    const titleId = uniqueId('grade');
    return {
      block: element('div', { class: 'quickdrawn-filter quickdrawn-filter--grade' }, [
        element('span', { class: 'quickdrawn-filter__label', id: titleId }, [__('Grade:', 'quickdrawn') + ' ', shown]),
        element('div', { role: 'group', 'aria-labelledby': titleId }, box),
      ]),
      update() {
        const [low, high] = state.range;
        // Changed elsewhere: by "Clear all", or by other filters of the wall.
        if (range().join() !== state.range.join()) [handles[0].value, handles[1].value] = state.range;
        box.style.setProperty('--quickdrawn-low', share(low));
        box.style.setProperty('--quickdrawn-high', share(high));
        const lower = Number(handles[0].value) <= Number(handles[1].value) ? 0 : 1;
        handles.forEach((handle, index) => {
          handle.setAttribute('aria-label', index === lower ? __('Lowest grade', 'quickdrawn') : __('Highest grade', 'quickdrawn'));
          handle.setAttribute('aria-valuetext', gradeOfValue(grades[Number(handle.value)]));
        });
        /* translators: what the slider of the grades keeps: all the grades. */
        const all = __('all', 'quickdrawn');
        shown.textContent = low === 0 && high === last ? all : rangeText(grades[low], grades[high]);
      },
    };
  }

  /**
   * A button for each profile of the wall, on or off: a route is kept when its steepest part has a profile
   * on (none on: all of them). Each says how many routes it would keep with the other filters; without
   * any, it is greyed.
   */
  function profileButtons(topo) {
    const { state } = topo;
    const titleId = uniqueId('profile');
    const buttons = topo.data.plan.profiles.map((profile) => {
      const count = element('span', { class: 'quickdrawn-chip__count' });
      const button = element('button', { type: 'button', class: 'quickdrawn-button quickdrawn-chip', 'aria-pressed': 'false' }, [profileDrawing([profile]), profile.label, count]);
      button.addEventListener('click', () => {
        // Greyed, it does nothing, but keeps the focus, which "disabled" would take away.
        if (button.getAttribute('aria-disabled') === 'true') return;
        if (state.profiles.has(profile.id)) state.profiles.delete(profile.id);
        else state.profiles.add(profile.id);
        topo.change();
      });
      return { profile, button, count };
    });
    return {
      block: element('div', { class: 'quickdrawn-filter' }, [
        element('span', { class: 'quickdrawn-filter__label', id: titleId, text: __('Steepest profile', 'quickdrawn'), title: __('The steepest part of the route', 'quickdrawn') }),
        element('div', { class: 'quickdrawn-chips', role: 'group', 'aria-labelledby': titleId }, buttons.map(({ button }) => button)),
      ]),
      update() {
        for (const { profile, button, count } of buttons) {
          const number = topo.result.anyProfile.filter(({ steepest }) => steepest?.id === profile.id).length;
          const isOn = state.profiles.has(profile.id);
          count.textContent = number;
          button.setAttribute('aria-pressed', String(isOn));
          button.setAttribute('aria-disabled', String(number === 0 && !isOn));
        }
      },
    };
  }

  /** How many routes the filters keep, and what they keep: "12 routes out of 59 (line 12, from 5c to 6b)". */
  function countText(topo) {
    const { state, result } = topo;
    const total = topo.routes.length;
    const number = result.shown.length;
    /* translators: %s: a number of routes. */
    let text = sprintf(_n('%s route', '%s routes', total, 'quickdrawn'), total);
    if (number < total) {
      /* translators: 1: a number of routes, 2: the number of routes of the wall. */
      text = sprintf(_n('%1$s route out of %2$s', '%1$s routes out of %2$s', number, 'quickdrawn'), number, total);
    }
    const { min, max } = result;
    let grades = null;
    if (min > max) grades = __('no grade possible', 'quickdrawn');
    else if (min > -Infinity && max < Infinity) grades = rangeText(min, max);
    else if (min > -Infinity) {
      /* translators: %s: a grade, such as 6a. */
      grades = sprintf(__('%s and up', 'quickdrawn'), gradeOfValue(min));
    } else if (max < Infinity) {
      /* translators: %s: a grade, such as 6a. */
      grades = sprintf(__('up to %s', 'quickdrawn'), gradeOfValue(max));
    }
    const profiles = topo.data.plan.profiles.filter(({ id }) => state.profiles.has(id)).map(({ label }) => label);
    const recap = [
      /* translators: %s: the number of a line of a wall, such as 12. */
      state.line === null ? null : sprintf(__('line %s', 'quickdrawn'), state.line),
      grades,
      /* translators: %s: profiles, such as "slab or vertical". */
      profiles.length === 0 ? null : sprintf(__('steepest profile: %s', 'quickdrawn'), eitherOf.format(profiles)),
    ].filter(Boolean);
    return recap.length ? text + ' (' + recap.join(', ') + ')' : text;
  }

  /** The table of the routes of a wall: a row for each, with a box to select it, sorted by a click on a title; on a narrow screen, a card for each. */
  function mountTable(container, topo) {
    const { state } = topo;
    const titles = { line: __('Line', 'quickdrawn'), grade: __('Grade', 'quickdrawn'), profile: __('Profile', 'quickdrawn'), name: __('Name', 'quickdrawn'), setter: __('Setter', 'quickdrawn'), date: __('Date', 'quickdrawn') };
    const columns = Object.keys(titles).filter((column) => column !== 'profile' || topo.routes.some(({ steepest }) => steepest !== null));
    const rows = new Map(topo.routes.map((route) => [route, rowOf(route, columns, topo)]));
    const allBoxes = [];
    /** A box that selects all the routes shown, or none when they all are. */
    const allBox = () => {
      const box = element('input', { type: 'checkbox', class: 'quickdrawn-check', 'aria-label': __('Tick all the routes of the table', 'quickdrawn') });
      box.addEventListener('change', () => {
        topo.result.shown.forEach(({ key }) => (box.checked ? state.selection.add(key) : state.selection.delete(key)));
        topo.change();
      });
      allBoxes.push(box);
      return box;
    };
    const heads = new Map(columns.map((column) => {
      const button = element('button', { type: 'button', text: titles[column] });
      button.addEventListener('click', () => topo.sortBy(column));
      return [column, element('th', { class: 'quickdrawn-table__' + column, scope: 'col' }, button)];
    }));
    const body = element('tbody');
    body.addEventListener('mouseleave', () => topo.hover(null));
    const nothing = element('tr', {}, element('td', { class: 'quickdrawn-table__nothing', colspan: columns.length + 1, text: __('No routes match these choices.', 'quickdrawn') }));

    const selectedText = element('span');
    const goToPlan = topo.plans.length ? element('button', { type: 'button', class: 'quickdrawn-button', text: __('Go to the plan', 'quickdrawn') }) : null;
    goToPlan?.addEventListener('click', () => topo.showLine(null));
    const unselect = element('button', { type: 'button', class: 'quickdrawn-button', text: __('Untick all', 'quickdrawn') });
    unselect.addEventListener('click', () => topo.change({ selection: new Set() }));
    const bar = element('div', { class: 'quickdrawn-selection', hidden: '' }, [selectedText, goToPlan, unselect]);
    // On a narrow screen, the titles of the table are hidden: the box for all and the order go over the cards.
    const sortChoice = element('select', {}, columns.map((column) => element('option', { value: column, text: titles[column] })));
    sortChoice.addEventListener('change', () => topo.sortBy(sortChoice.value));
    const direction = element('button', { type: 'button', class: 'quickdrawn-button' });
    direction.addEventListener('click', () => topo.sortBy(state.sort));
    const tools = element('div', { class: 'quickdrawn-tools' }, [
      element('label', {}, [allBox(), __('Tick all', 'quickdrawn')]),
      element('span', { class: 'quickdrawn-tools__sort' }, [element('label', {}, [__('Sort by', 'quickdrawn') + ' ', sortChoice]), direction]),
    ]);
    const head = element('thead', {}, element('tr', {}, [element('th', { class: 'quickdrawn-table__check' }, element('label', {}, allBox())), ...heads.values()]));
    container.replaceChildren(bar, tools, element('table', { class: 'quickdrawn-table' }, [head, body]));

    let listed = [];
    topo.views.push(() => {
      const { shown } = topo.result;
      // The rows move only when the list changes: a box just checked keeps the focus.
      if (shown.length !== listed.length || shown.some((route, index) => route !== listed[index])) {
        body.replaceChildren(...(shown.length ? shown.map((route) => rows.get(route).row) : [nothing]));
        listed = shown;
      }
      rows.forEach(({ box }, route) => (box.checked = state.selection.has(route.key)));
      const selectedShown = shown.filter(({ key }) => state.selection.has(key)).length;
      for (const box of allBoxes) {
        box.checked = selectedShown > 0 && selectedShown === shown.length;
        box.indeterminate = selectedShown > 0 && selectedShown < shown.length;
      }
      heads.forEach((th, column) => (column === state.sort ? th.setAttribute('aria-sort', state.direction > 0 ? 'ascending' : 'descending') : th.removeAttribute('aria-sort')));
      sortChoice.value = state.sort;
      direction.textContent = state.direction > 0 ? '↑' : '↓';
      direction.setAttribute('aria-label', state.direction > 0 ? __('Ascending order (reverse it)', 'quickdrawn') : __('Descending order (reverse it)', 'quickdrawn'));
      const selected = state.selection.size;
      bar.hidden = selected === 0;
      selectedText.textContent = sprintf(
        goToPlan
          ? /* translators: %s: a number of routes. */ _n('%s route shown on the plan', '%s routes shown on the plan', selected, 'quickdrawn')
          : /* translators: %s: a number of routes. */ _n('%s route ticked', '%s routes ticked', selected, 'quickdrawn'),
        selected,
      );
    });
  }

  /** The row of a route in the table: its box, its line, its grade on its colours, its profile, its name with its instructions, its setter, its date. */
  function rowOf(route, columns, topo) {
    const { state } = topo;
    const { number } = route.line;
    const colourNames = coloursText(route.colours);
    const colours = colourNames + (route.grade === null ? ', ' + notGraded : '');
    /* translators: 1: a grade, such as 6a, 2: colours, such as yellow, 3: the number of a line. */
    const box = element('input', { type: 'checkbox', class: 'quickdrawn-check', 'aria-label': sprintf(__('Tick the route %1$s %2$s of line %3$s', 'quickdrawn'), route.grade ?? notGraded, colourNames, number) });
    box.addEventListener('change', () => {
      if (box.checked) state.selection.add(route.key);
      else state.selection.delete(route.key);
      topo.change();
    });
    /* translators: %s: the number of a line of a wall, such as 12. */
    const lineButton = element('button', { type: 'button', text: number, title: topo.plans.length ? sprintf(__('See line %s on the plan', 'quickdrawn'), number) : null });
    lineButton.addEventListener('click', () => topo.showLine(number));
    /* translators: %s: an instruction for all the routes of a line. */
    const lineInstructions = (route.line.notes.instructions ?? []).map((text) => sprintf(__('Line: %s', 'quickdrawn'), text));
    const pitches = pitchesText(route);
    const cells = {
      line: lineButton,
      grade: [
        element('span', { class: 'quickdrawn-grade', style: `--quickdrawn-route: ${route.colours[0].hex}` }, [
          element('span', { class: 'quickdrawn-swatch quickdrawn-grade__colours', style: `background: ${coloursBackground(route.colours)}` }),
          gradeText(route),
        ]),
        // The colours are written too: not everyone tells them apart.
        element('small', { text: colours }),
      ],
      profile: profileOf(route),
      name: [route.name ? element('span', { class: 'quickdrawn-name', text: route.name }) : null, pitches && element('small', { text: pitches }), instructionsOf(route.instructions, lineInstructions)],
      setter: route.setter || null,
      date: route.date ? dateText(route.date) : null,
    };
    // The box in a label as wide as its cell: easy to touch.
    const row = element('tr', {}, [element('td', { class: 'quickdrawn-table__check' }, element('label', {}, box))].concat(columns.map((column) => element('td', { class: 'quickdrawn-table__' + column }, cells[column]))));
    // A finger on a row would leave its line lit on the plan: a mouse only.
    row.addEventListener('pointerenter', (event) => event.pointerType === 'mouse' && topo.hover(number));
    return { row, box };
  }

  /** The topo of a wall, from its data written in the page; null if they are not there. */
  function topoFrom(id) {
    const source = [...document.querySelectorAll('script[data-quickdrawn-data]')].find((script) => script.dataset.quickdrawnData === id);
    return source ? topoOf(id, JSON.parse(source.textContent)) : null;
  }

  const MOUNTS = { plan: mountPlan, filters: mountFilters, table: mountTable };

  /**
   * Mounts every block of the page, those of a wall sharing its topo. #ligne-12 is for the first wall of
   * the page, #<id>-ligne-12 for the wall <id>: links and QR codes lead to a line, when the page opens and
   * when the address changes.
   */
  function start() {
    const containers = [...document.querySelectorAll('[data-quickdrawn-wall]')];
    const topos = new Map();
    // A wall that cannot be shown (its data damaged) leaves the others.
    const safely = (id, run) => {
      try {
        run();
      } catch (error) {
        console.error('Quickdrawn: the wall ' + id + ' cannot be shown.', error);
      }
    };
    // The plans first: the filters and the table know then whether their wall has one.
    const parts = Object.keys(MOUNTS);
    for (const container of [...containers].sort((first, second) => parts.indexOf(first.dataset.quickdrawnPart) - parts.indexOf(second.dataset.quickdrawnPart))) {
      const id = container.dataset.quickdrawnWall;
      safely(id, () => {
        if (!topos.has(id)) {
          topos.set(id, null);
          topos.set(id, topoFrom(id));
        }
        if (topos.get(id)) MOUNTS[container.dataset.quickdrawnPart](container, topos.get(id));
      });
    }
    topos.forEach((topo, id) => topo && safely(id, () => topo.change()));
    const first = topos.get(containers[0]?.dataset.quickdrawnWall);
    if (first) first.address = 'ligne-';
    const followAddress = () => {
      const match = /^#(?:(.+)-)?ligne-(\d+)$/.exec(location.hash);
      const topo = match && (match[1] === undefined ? first : topos.get(match[1]));
      if (topo?.routesOf.has(Number(match[2]))) topo.showLine(Number(match[2]));
    };
    window.addEventListener('hashchange', followAddress);
    followAddress();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
