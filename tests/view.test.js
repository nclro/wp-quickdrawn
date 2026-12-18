// Tests of what blocks/view.js reads in the files, without a page: node --test tests/
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const view = require('../quickdrawn/blocks/view.js');

const example = (file) => JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'example', file), 'utf8'));
/**
 * The routes of the example as the extension gives them to the page (quickdrawn_page_routes, tried in
 * tests/validate.php): the example writes the pitches and the colours exactly as the plan and the palette;
 * a colour given by its code has no name here.
 */
function placedRoutes({ lines, colors, pitches }) {
  const colour = (written) => (written in colors ? { name: written, hex: colors[written] } : { name: null, hex: written });
  return { lines, pitches: pitches.map((route) => ({ ...route, pitch: String(route.pitch), colours: [].concat(route.color).map(colour) })) };
}
const wall = view.wallOf(example('plan.json'), placedRoutes(example('routes.json')));
const lineOf = (number) => wall.lines.find((line) => line.number === number);
const pitchOf = (name) => wall.lines.flatMap((line) => line.pitches).find((pitch) => pitch.name === name);
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} is not ${expected}`);
const nearPlace = (actual, [x, y]) => {
  near(actual.x, x);
  near(actual.y, y);
};

test('the example: every route on its pitch, from the left of the wall', () => {
  assert.equal(wall.lines.length, 22);
  assert.equal(wall.placed.length, example('routes.json').pitches.length);
  const discs = wall.placed.map(({ line }) => line.disc.x);
  assert.deepEqual(discs, [...discs].sort((first, second) => first - second));
});

test('where a pitch starts, and the top ropes', () => {
  assert.equal(pitchOf('5.1').isFromFoot, true);
  assert.equal(pitchOf('5.2').isFromFoot, false);
  assert.equal(pitchOf('5.3').isFromFoot, false);
  assert.equal(pitchOf('6b.2').isFromFoot, false);
  assert.equal(pitchOf('22').isTopRope, true);
  assert.equal(pitchOf('5.1').isTopRope, false);
});

test('the routes of a line: a multi-pitch route once, with the grade of its line', () => {
  const [route] = view.routesOfLine(lineOf(5));
  assert.deepEqual(route.pitches.map(({ pitch }) => pitch.name), ['5.1', '5.2', '5.3']);
  assert.equal(route.grade, '6a');
  // Two routes share the first pitch of line 6, then part at its anchor; a third stops there.
  assert.deepEqual(view.routesOfLine(lineOf(6)).map(({ pitches }) => pitches.map(({ pitch }) => pitch.name)), [['6.1', '6.2'], ['6.1', '6b.2'], ['6.1']]);
  assert.deepEqual(view.routesOfLine(lineOf(16)).find(({ colours }) => colours.length === 2).colours.map(({ name }) => name), ['noir', 'blanc']);
  assert.equal(view.routesOfLine(lineOf(22)).find(({ colours }) => colours.length === 2).grade, '5a');
  // Without a grade for its line, a multi-pitch route has those of its pitches, and its hardest to sort.
  const [straight] = view.wallRoutes(wall).filter(({ line }) => line.number === 6);
  assert.equal(straight.grade, '5c → 6b+');
  assert.equal(straight.value, view.gradeValue('6b+'));
});

test('the profile of a route: one part for the stretches of a profile one after the other', () => {
  const profiles = view.routesOfLine(lineOf(1))[0].profiles;
  assert.ok(profiles.length > 1);
  assert.ok(profiles.every((profile, index) => profile !== profiles[index - 1]));
  // A line vertical all along: one part, not one for each of its stretches.
  assert.deepEqual(view.routesOfLine(lineOf(19))[0].profiles.map(({ label }) => label), ['vertical']);
});

test('the stretches: shared by the routes that go over them, in their order', () => {
  const stretches = view.routedStretches(wall);
  const string = stretches.get('disc1-2');
  assert.deepEqual(string.routes, lineOf(1).routes);
  assert.equal(string.from, lineOf(1).disc);
  // A pitch after an anchor has no string from the disc.
  const second = pitchOf('5.2');
  assert.ok(![...stretches.keys()].includes('disc5-' + second.points[0]));
  assert.ok(stretches.has(second.points[0] + '-' + second.points[1]));
});

test('offsetPolyline: moved across, turning at the meeting of the moved sides', () => {
  // Up the wall (y goes down): the right is +x.
  const up = [[{ x: 0, y: 10 }, { x: 0, y: 0 }]];
  const moved = view.offsetPolyline(up, [2]);
  nearPlace(moved[0], [2, 10]);
  nearPlace(moved[1], [2, 0]);
  // A square corner: the moved sides meet 2 across and 2 back.
  const corner = view.offsetPolyline([[{ x: 0, y: 10 }, { x: 0, y: 0 }], [{ x: 0, y: 0 }, { x: -10, y: 0 }]], [2, 2]);
  assert.equal(corner.length, 3);
  nearPlace(corner[1], [2, -2]);
  // Straight on, with offsets that change: the trait steps across at the point.
  const step = view.offsetPolyline([[{ x: 0, y: 10 }, { x: 0, y: 5 }], [{ x: 0, y: 5 }, { x: 0, y: 0 }]], [-1, 1]);
  assert.equal(step.length, 4);
  nearPlace(step[1], [-1, 5]);
  nearPlace(step[2], [1, 5]);
});

test('the sizes follow the spacing of the lines', () => {
  assert.equal(view.lineSpacing([{ x: 100, y: 0 }, { x: 0, y: 0 }, { x: 52, y: 0 }]), 50);
  assert.equal(view.lineSpacing([{ x: 0, y: 0 }]), null);
  const sizes = view.routeSizes(wall);
  near(sizes.scale, view.lineSpacing(wall.lines.map(({ disc }) => disc)) / 52);
  near(sizes.discRadius, 19 * sizes.scale);
});

test('the traits are as far apart as the theme sets, never closer than the width of a trait', () => {
  const { traitWidth, edgeWidth, scale, traitSpacing } = view.routeSizes(wall);
  near(traitSpacing, edgeWidth + 2 * scale);
  near(view.routeSizes(wall, NaN).traitSpacing, traitSpacing);
  near(view.routeSizes(wall, 0).traitSpacing, edgeWidth);
  near(view.routeSizes(wall, -5).traitSpacing, traitWidth);
});

test('the traits are as wide as the theme sets, 4.5 without it: their edge stays, their spacing follows', () => {
  const { traitWidth, edgeWidth, scale } = view.routeSizes(wall);
  near(traitWidth, 4.5 * scale);
  const wider = view.routeSizes(wall, NaN, 6);
  near(wider.traitWidth, 6 * scale);
  near(wider.edgeWidth - wider.traitWidth, edgeWidth - traitWidth);
  near(wider.traitSpacing, wider.edgeWidth + 2 * scale);
  for (const refused of [NaN, 0, -1, Infinity]) near(view.routeSizes(wall, NaN, refused).traitWidth, traitWidth);
});

test('a trait goes from the disc, over its stretches, to its anchor, where the traits side by side meet', () => {
  const stretches = view.routedStretches(wall);
  const [route, other] = lineOf(22).routes;
  const trait = view.routeTrait(route, stretches, 7.3);
  assert.equal(trait.length, route.pitch.points.length + 2);
  const anchor = wall.at(route.pitch.points[route.pitch.points.length - 1]);
  assert.deepEqual(trait.at(-1), anchor);
  assert.deepEqual(view.routeTrait(other, stretches, 7.3).pop(), anchor);
  // Side by side up to 4 offsets below the anchor: 7.3 / 2 to its side.
  const meeting = trait.at(-2);
  near(Math.hypot(meeting.x - anchor.x, meeting.y - anchor.y), Math.hypot(4 * 3.65, 3.65));
});

test('at an anchor, the traits side by side meet in a fan, and leave it so for the next pitch', () => {
  // One line straight up: a pitch from the foot to the anchor 3, another from there, four routes on each.
  const plan = {
    profiles: [],
    points: [[1, 'disc', 500], [2, 'quickdraw', 400], [3, 'anchor', 300], [4, 'quickdraw', 200], [5, 'anchor', 100]].map(([id, kind, y]) => ({ id, kind, at: [100, y] })),
    pitches: [{ id: 'a', points: [2, 3], profiles: [] }, { id: 'b', points: [3, 4, 5], profiles: [] }],
    lines: [{ id: 1, disc: 1, pitches: ['a', 'b'] }],
  };
  const tall = view.wallOf(plan, { pitches: ['a', 'a', 'a', 'a', 'b', 'b', 'b', 'b'].map((pitch) => ({ pitch, colours: [] })) });
  const stretches = view.routedStretches(tall);
  const traits = tall.placed.map((route) => view.routeTrait(route, stretches, 7));
  const below = traits.slice(0, 4);
  const above = traits.slice(4);
  const anchor = { x: 100, y: 300 };
  // The outermost 1.5 × 7 across: all leave the others 4 × that from the anchor, each from its own place.
  for (const trait of below) {
    assert.deepEqual(trait.at(-1), anchor);
    near(trait.at(-2).y, 342);
  }
  assert.equal(new Set(below.map((trait) => trait.at(-2).x)).size, 4);
  for (const trait of above) {
    assert.deepEqual(trait[0], anchor);
    near(trait[1].y, 258);
  }
});

test('a plan without routes: its lines, and no route', () => {
  const bare = view.wallOf(example('plan.json'), null);
  assert.equal(bare.lines.length, 22);
  assert.equal(bare.placed.length, 0);
  assert.deepEqual(view.routesOfLine(bare.lines[0]), []);
});

test('the routes of the table: 59 in the example, as the extension counts them (tests/validate.php)', () => {
  const routes = view.wallRoutes(wall);
  assert.equal(routes.length, 59);
  assert.equal(new Set(routes.map(({ key }) => key)).size, 59);
  // A multi-pitch route told by its colour on a pitch, and by its code on the next, is one route.
  const written = example('routes.json');
  const byCode = { ...written, pitches: written.pitches.map((route) => (route.pitch === '5.2' ? { ...route, color: written.colors[route.color] } : route)) };
  assert.equal(view.wallRoutes(view.wallOf(example('plan.json'), placedRoutes(byCode))).length, 59);
});

test('the steepest profile of a route, and the value of its grade', () => {
  const [route] = view.wallRoutes(wall).filter(({ line }) => line.number === 1);
  assert.equal(route.steepest, route.profiles.reduce((steepest, profile) => (profile.id > steepest.id ? profile : steepest)));
  assert.equal(route.value, view.gradeValue(route.grade));
  assert.ok(view.gradeValue('4c') < view.gradeValue('5a') && view.gradeValue('5a') < view.gradeValue('5a+') && view.gradeValue('5a+') < view.gradeValue('5b'));
  assert.equal(view.gradeValue('6A+'), view.gradeValue('6a+'));
  assert.equal(view.gradeValue(null), null);
  assert.equal(view.gradeValue('6a/b'), null);
  // A grade without a letter, as those of easy routes, and a grade with spaces around it.
  assert.equal(view.gradeValue('4'), view.gradeValue('4a'));
  assert.equal(view.gradeValue('4+'), view.gradeValue('4c'));
  assert.equal(view.gradeValue(' 5c '), view.gradeValue('5c'));
  assert.equal(view.gradeOfValue(view.gradeValue('5c+')), '5c+');
});

test('a search: its text, plain, and the grades it allows', () => {
  const grades = (typed) => {
    const { text, min, max } = view.readSearch(typed);
    return [text, Number.isFinite(min) ? view.gradeOfValue(min) : null, Number.isFinite(max) ? view.gradeOfValue(max) : null];
  };
  assert.deepEqual(grades('Émile'), ['emile', null, null]);
  assert.deepEqual(grades('> 5c'), ['', '5c+', null]);
  assert.deepEqual(grades('>= 5c'), ['', '5c', null]);
  assert.deepEqual(grades('5c-6b'), ['', '5c', '6b']);
  assert.deepEqual(grades('5c to 6b'), ['', '5c', '6b']);
  assert.deepEqual(grades('Dalle 5c < 6b'), ['dalle', '5c+', '6a+']);
  assert.deepEqual(grades('5c <= toutes <= 6b'), ['', '5c', '6b']);
  assert.deepEqual(grades('> 5c < 6b'), ['', '5c+', '6a+']);
  // A sign alone is not a word to look for; the words keep one space between them.
  assert.deepEqual(grades('Emile - Pro'), ['emile pro', null, null]);
  assert.deepEqual(grades('Jean-Pierre'), ['jean-pierre', null, null]);
  assert.deepEqual(grades('>'), ['', null, null]);
  assert.deepEqual(grades('La > 5c bascule'), ['la bascule', '5c+', null]);
  // A route has all the words searched, in any order, side by side or not.
  const searched = 'plat du jour morgan 5c rouge dalle';
  assert.ok(view.hasWords(searched, view.readSearch('Morgan dalle').text));
  assert.ok(view.hasWords(searched, view.readSearch('').text));
  assert.ok(!view.hasWords(searched, view.readSearch('Morgan 6a').text));
});
