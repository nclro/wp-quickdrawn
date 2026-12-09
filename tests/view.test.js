// Tests of what blocks/view.js reads in the files, without a page: node --test tests/
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const view = require('../quickdrawn/blocks/view.js');

const example = (file) => JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'example', file), 'utf8'));
/**
 * The routes of the example as the extension gives them to the page (quickdrawn_page_data, tried in
 * tests/validate.php): the example writes the pitches and the colours exactly as the plan and the palette.
 */
function placedRoutes({ lines, colors, pitches }) {
  return { lines, pitches: pitches.map((route) => ({ ...route, pitch: String(route.pitch), colours: [].concat(route.color).map((name) => ({ name, hex: colors[name] })) })) };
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

test('a trait goes from the disc, over its stretches, to its anchor', () => {
  const stretches = view.routedStretches(wall);
  const route = lineOf(22).routes[0];
  const trait = view.routeTrait(route, stretches, 7.3);
  assert.equal(trait.length, route.pitch.points.length + 1);
  const anchor = wall.at(route.pitch.points[route.pitch.points.length - 1]);
  assert.ok(Math.abs(trait[trait.length - 1].y - anchor.y) < 8);
});

test('a plan without routes: its lines, and no route', () => {
  const bare = view.wallOf(example('plan.json'), null);
  assert.equal(bare.lines.length, 22);
  assert.equal(bare.placed.length, 0);
  assert.deepEqual(view.routesOfLine(bare.lines[0]), []);
});
