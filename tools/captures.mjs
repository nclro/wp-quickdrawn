/**
 * Takes the screenshots of the guide (docs/guide.md, docs/guide.fr.md) in a new WordPress for trials
 * (tools/playground.sh: French, two walls made from example/), in French then in English: the list of the
 * walls, the check of a routes.json, the page of a wall, and a block in the editor. Firefox takes them,
 * headless, driven by WebDriver BiDi, which it understands without any other program. The CI publishes
 * them on GitHub Pages, with the preview.
 * Needs Node.js and Firefox. Usage: node tools/captures.mjs [folder, _site/captures by default], which gets
 * a folder for each language.
 */
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';

const root = path.join(import.meta.dirname, '..');
const folder = path.resolve(process.argv[2] ?? path.join(root, '_site', 'captures'));
const port = 9403;
const site = `http://127.0.0.1:${port}`;

/** Calls check until it returns something, or fails after the given time. */
async function waitFor(what, seconds, check) {
  const end = Date.now() + seconds * 1000;
  let problem = '';
  for (;;) {
    const result = await check().catch((error) => { problem = ` (${error.message})`; });
    if (result) return result;
    if (Date.now() > end) throw new Error(`captures: still waiting for ${what} after ${seconds} s${problem}.`);
    await pause(500);
  }
}

/**
 * Starts a program, and waits for a line it writes: the match of pattern, or a failure if it stops first,
 * or if the line does not come within the given seconds.
 */
function start(name, command, args, pattern, seconds, options = {}) {
  const program = spawn(command, args, { ...options, stdio: ['ignore', 'pipe', 'pipe'] });
  program.stopped = new Promise((resolve) => {
    program.on('exit', resolve);
    program.on('error', resolve);
  });
  program.ready = new Promise((resolve, reject) => {
    let output = '';
    const read = (chunk) => {
      output += chunk;
      const found = output.match(pattern);
      if (found) resolve(found);
    };
    program.stdout.on('data', read);
    program.stderr.on('data', read);
    program.on('exit', () => reject(new Error(`captures: ${name} stopped.\n${output}`)));
    program.on('error', (error) => reject(new Error(`captures: ${name} did not start: ${error.message}.`)));
    setTimeout(() => reject(new Error(`captures: still waiting for ${name} after ${seconds} s.`)), seconds * 1000).unref();
  });
  program.ready.catch(() => {}); // Told when awaited: a program that stops before must not end this one.
  return program;
}

// Detached, to stop it with npx and the programs it starts. Ready once its blueprint has run.
const wordpress = start('WordPress', 'sh', [path.join(root, 'tools', 'playground.sh'), `--port=${port}`], /Ready!/, 300, { detached: true });
const profile = mkdtempSync(path.join(tmpdir(), 'quickdrawn-captures-'));
const firefox = start('Firefox', 'firefox', ['--headless', '--no-remote', '--profile', profile, '--remote-debugging-port=0'], /WebDriver BiDi listening on (ws:\/\/\S+)\s/, 30);
let socket;

/** Stops WordPress: detached, it is not stopped with this script. */
function stopWordPress() {
  try {
    process.kill(-wordpress.pid);
  } catch {
    // Already stopped.
  }
}
// shortcut: stopped this way, the script leaves the profile of Firefox in the temporary folder, which the
// system empties.
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => {
    stopWordPress();
    firefox.kill();
    process.exit(1);
  });
}

try {
  const address = (await firefox.ready)[1];
  socket = new WebSocket(`${address}/session`);
  await new Promise((resolve, reject) => {
    socket.onopen = resolve;
    socket.onerror = () => reject(new Error('captures: no connection to Firefox.'));
  });
  let lastId = 0;
  const waiting = new Map();
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    const answer = waiting.get(message.id);
    if (!answer) return;
    waiting.delete(message.id);
    if (message.type === 'error') answer.reject(new Error(`captures: ${message.error}: ${message.message}`));
    else answer.resolve(message.result);
  };
  socket.onclose = () => waiting.forEach(({ reject }) => reject(new Error('captures: Firefox closed the connection.')));
  const send = (method, params) => new Promise((resolve, reject) => {
    lastId += 1;
    waiting.set(lastId, { resolve, reject });
    socket.send(JSON.stringify({ id: lastId, method, params }));
  });

  await send('session.new', { capabilities: {} });
  const context = (await send('browsingContext.getTree', {})).contexts[0].context;
  const open = (address) => send('browsingContext.navigate', { context, url: new URL(address, site).href, wait: 'complete' });
  /** The value of a JavaScript expression in the page, awaited when it is a promise. */
  const evaluate = async (expression) => {
    const result = await send('script.evaluate', { expression, target: { context }, awaitPromise: true });
    if (result.type === 'exception') throw new Error(`captures: ${result.exceptionDetails.text}`);
    return result.result.value;
  };
  const capture = async (name, height) => {
    if (await evaluate('document.body.id') === 'error-page') throw new Error(`captures: ${name}: WordPress shows an error.`);
    await send('browsingContext.setViewport', { context, viewport: { width: 1280, height } });
    await pause(500);
    const { data } = await send('browsingContext.captureScreenshot', { context });
    writeFileSync(path.join(folder, `${name}.png`), Buffer.from(data, 'base64'));
    console.log(`captures: ${name}.png`);
  };

  // The first page opened logs in as admin (--login of tools/playground.sh).
  await wordpress.ready;
  // In French, the language of the site, then in English, the language the account takes after.
  for (const language of ['fr', 'en']) {
    mkdirSync(path.join(folder, language), { recursive: true });
    await open('/wp-admin/admin.php?page=quickdrawn');
    await capture(`${language}/walls`, 800);

    // The check of the routes of the example, sent for the big wall by the form of the page.
    const checked = await evaluate(`(async () => {
      const form = document.querySelector('input[name="quickdrawn_file"]').form;
      const data = new FormData(form);
      data.set('wall', 'grand-mur');
      data.set('quickdrawn_file', new Blob([${JSON.stringify(readFileSync(path.join(root, 'example', 'routes.json'), 'utf8'))}]), 'routes.json');
      // form.action would be its field named action.
      return (await fetch(form.getAttribute('action'), { method: 'POST', body: data })).url;
    })()`);
    if (!checked.includes('step=check')) throw new Error(`captures: the check went to ${checked}.`);
    await open(checked);
    await capture(`${language}/check`, 1000);

    await open('/wp-admin/admin.php?page=quickdrawn&wall=grand-mur');
    await capture(`${language}/wall`, 1100);

    // The page of the topo in the editor, its first plan chosen, without the welcome guide.
    await open('/?pagename=topo');
    const page = await evaluate('document.body.className.match(/page-id-(\\d+)/)?.[1] ?? location.href');
    if (!/^\d+$/.test(page)) throw new Error(`captures: the page of the topo is not at ${page}.`);
    await open(`/wp-admin/post.php?post=${page}&action=edit`);
    await waitFor('the editor', 60, () => evaluate(`(() => {
      const block = window.wp?.data?.select('core/block-editor').getBlocks().find(({ name }) => name === 'quickdrawn/plan');
      if (!block) return false;
      wp.data.dispatch('core/preferences').set('core/edit-post', 'welcomeGuide', false);
      wp.data.dispatch('core/block-editor').selectBlock(block.clientId);
      return !!document.querySelector('iframe[name="editor-canvas"]')?.contentDocument.querySelector('.wp-block-quickdrawn-plan');
    })()`));
    await pause(1500);
    await capture(`${language}/editor`, 800);
    await evaluate(`wp.apiFetch({ path: '/wp/v2/users/me', method: 'POST', data: { locale: 'en_US' } }).then(() => true)`);
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  socket?.close();
  stopWordPress();
  firefox.kill();
  await firefox.stopped; // It writes in its profile until then.
  rmSync(profile, { recursive: true, force: true, maxRetries: 3 });
}
