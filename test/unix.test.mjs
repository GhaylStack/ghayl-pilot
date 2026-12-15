import assert from 'node:assert/strict';
import test from 'node:test';
import childProcess from 'node:child_process';
import os from 'node:os';
import { EventEmitter } from 'node:events';
import { runInNewContext } from 'node:vm';
import { captureUnixTarget, executeUnix } from '../src/unix.mjs';

function fakeDesktop(t, platform, { missing = [], execError, active = () => '77', pointer = () => 'WINDOW=77',
  pid = () => 41, win = () => 68, pressed = [] } = {}) {
  const calls = [];
  const env = ['XDG_SESSION_TYPE', 'WAYLAND_DISPLAY', 'DISPLAY'].map(k => [k, process.env[k]]);
  t.after(() => {
    for (const [k, v] of env) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  });
  process.env.DISPLAY = ':1';
  process.env.XDG_SESSION_TYPE = 'x11';
  delete process.env.WAYLAND_DISPLAY;
  t.mock.method(os, 'platform', () => platform);
  t.mock.method(os, 'homedir', () => '/home/Test User');
  t.mock.method(childProcess, 'execFile', (file, args, opts, cb) => {
    assert.equal(opts.shell, false);
    assert.ok(opts.timeout > 0);
    calls.push([file, ...args]);
    let stdout = '';
    if (!execError) {
      if (args[0] === 'getactivewindow') stdout = active() + '\n';
      if (args[0] === 'getmouselocation') stdout = 'X=42\nY=30\nSCREEN=0\n' + pointer() + '\n';
      if (file === '/usr/bin/osascript') {
        assert.deepEqual(args.slice(0, 3), ['-l', 'JavaScript', '-e']);
        // Execute the adapter's own fixed JXA against synthetic OS APIs.
        const context = {
          ObjC: { import() {}, deepUnwrap: x => x },
          $: {
            NSWorkspace: { sharedWorkspace: { frontmostApplication: { processIdentifier: pid() } } },
            CGWindowListCopyWindowInfo: () => [
              {kCGWindowOwnerPID: 41, kCGWindowLayer: 1, kCGWindowAlpha: 1, kCGWindowNumber: 123},
              {kCGWindowOwnerPID: 41, kCGWindowLayer: 0, kCGWindowAlpha: 1, kCGWindowNumber: win()},
            ],
          },
          Application: () => ({ keyCode(code, {using}) { pressed.push([code, ...using]); } }),
          argv: args.slice(4),
        };
        stdout = runInNewContext(args[3] + (args.length === 5 ? '\nrun(argv)' : ''), context, {timeout: 500});
      }
    }
    queueMicrotask(() => cb(execError, stdout));
  });
  t.mock.method(childProcess, 'spawn', (file, args, opts) => {
    assert.equal(opts.shell, false);
    assert.equal(opts.detached, true);
    assert.equal(opts.stdio, 'ignore');
    calls.push([file, ...args]);
    const child = new EventEmitter();
    child.unref = () => {};
    queueMicrotask(() => missing.includes(file)
      ? child.emit('error', Object.assign(new Error('missing'), { code: 'ENOENT' }))
      : child.emit('spawn'));
    return child;
  });
  return calls;
}

test('Linux checks focus and sends only window-targeted X11 events', async t => {
  const calls = fakeDesktop(t, 'linux');
  const target = await captureUnixTarget();
  assert.equal(target, 'x11:77');
  await executeUnix({ type: 'scroll', direction: 'up', amount: 1 }, {target});
  await executeUnix({ type: 'scroll', direction: 'down', amount: 10 }, {target});
  for (const [type, direction] of [['tab', 'next'], ['tab', 'previous'], ['zoom', 'in'], ['zoom', 'out']])
    await executeUnix({ type, direction }, {target});
  const x = '/usr/bin/xdotool';
  assert.deepEqual(calls, [
    [x, 'getactivewindow'],
    ...['4', ...Array(10).fill('5')].flatMap(button => [
      [x, 'getmouselocation', '--shell'], [x, 'getactivewindow'],
      [x, 'click', '--window', '77', '--clearmodifiers', button],
    ]),
    ...['ctrl+Tab', 'ctrl+shift+Tab', 'ctrl+equal', 'ctrl+minus'].flatMap(k =>
      [[x, 'getactivewindow'], [x, 'key', '--window', '77', '--clearmodifiers', k]]),
  ]);
});

test('Linux rejects a changed window or an invalid active window ID before key input', async t => {
  let id = '77';
  const calls = fakeDesktop(t, 'linux', {active: () => id});
  const target = await captureUnixTarget();
  id = '78';
  await assert.rejects(executeUnix({type: 'zoom', direction: 'in'}, {target}), /changed/);
  for (id of ['0', '-2', '77\n78', '4294967296', 'bad', '']) await assert.rejects(captureUnixTarget(), /changed/);
  assert.ok(calls.every(([, op]) => op === 'getactivewindow'));
});

test('Linux stops scrolling after the pointer leaves the target', async t => {
  let count = 0;
  const calls = fakeDesktop(t, 'linux', {pointer: () => ++count === 1 ? 'WINDOW=77' : 'WINDOW=88'});
  const target = await captureUnixTarget();
  await assert.rejects(executeUnix({type: 'scroll', direction: 'up', amount: 3}, {target}), /Pointer/);
  assert.equal(calls.filter(([, op]) => op === 'click').length, 1);
});

test('Linux application fallback occurs only for missing binaries', async t => {
  const calls = fakeDesktop(t, 'linux', { missing: ['/usr/bin/gnome-calculator'] });
  for (const target of ['browser', 'calculator', 'files', 'downloads'])
    await executeUnix({ type: 'open', target });
  assert.deepEqual(calls, [
    ['/usr/bin/x-www-browser'], ['/usr/bin/gnome-calculator'], ['/usr/bin/kcalc'],
    ['/usr/bin/xdg-open', '/home/Test User'], ['/usr/bin/xdg-open', '/home/Test User/Downloads'],
  ]);
});

test('macOS checks the visible window and sends fixed shortcuts', async t => {
  const pressed = [];
  const calls = fakeDesktop(t, 'darwin', {pressed});
  for (const target of ['browser', 'calculator', 'files', 'downloads'])
    await executeUnix({ type: 'open', target });
  assert.deepEqual(calls, [
    ['/usr/bin/open', '-b', 'com.apple.Safari'], ['/usr/bin/open', '-b', 'com.apple.calculator'],
    ['/usr/bin/open', '/home/Test User'], ['/usr/bin/open', '/home/Test User/Downloads'],
  ]);
  const target = await captureUnixTarget();
  assert.equal(target, 'mac:41:68');
  for (const [type, direction] of [['tab', 'next'], ['tab', 'previous'], ['zoom', 'in'], ['zoom', 'out']])
    await executeUnix({ type, direction }, {target});
  await assert.rejects(executeUnix({ type: 'scroll', direction: 'up', amount: 1 }, {target}), /unavailable/);
  assert.deepEqual(pressed, [[48, 'control down'], [48, 'control down', 'shift down'],
    [24, 'command down'], [27, 'command down']]);
});

test('macOS rejects another window in the same app or an app without a visible standard window', async t => {
  const pressed = [];
  let windowId = 68, processId = 41;
  fakeDesktop(t, 'darwin', {pressed, win: () => windowId, pid: () => processId});
  const target = await captureUnixTarget();
  const op = {type: 'tab', direction: 'next'};
  windowId = 69;
  await assert.rejects(executeUnix(op, {target}), /changed/);
  processId = 20;
  await assert.rejects(executeUnix(op, {target}), /changed/);
  await assert.rejects(captureUnixTarget(), /changed/);
  assert.deepEqual(pressed, []);
});

for (const platform of ['linux', 'darwin']) {
  test(platform + ' requires a validated target before any native input', async t => {
    const calls = fakeDesktop(t, platform);
    for (const target of [undefined, null, 77, '77', 'x11:0', 'mac:41:68;run', 'x11:77 --help']) {
      await assert.rejects(executeUnix({type: 'tab', direction: 'next'}, {target}), /changed/);
    }
    await assert.rejects(captureUnixTarget({signal: AbortSignal.abort()}), {name: 'AbortError'});
    assert.deepEqual(calls, []);
  });
}

test('Wayland, XWayland and headless sessions fail closed for input', async t => {
  const calls = fakeDesktop(t, 'linux');
  const op = { type: 'tab', direction: 'next' };
  process.env.XDG_SESSION_TYPE = 'wayland';
  await assert.rejects(executeUnix(op), /X11/);
  delete process.env.XDG_SESSION_TYPE;
  process.env.WAYLAND_DISPLAY = 'wayland-0';
  await assert.rejects(executeUnix(op), /X11/);
  delete process.env.WAYLAND_DISPLAY;
  delete process.env.DISPLAY;
  await assert.rejects(executeUnix(op), /X11/);
  await assert.rejects(executeUnix({ type: 'open', target: 'files' }), /graphical/);
  assert.deepEqual(calls, []);
});

test('untrusted data and nonstandard objects never launch anything', async t => {
  const calls = fakeDesktop(t, 'darwin');
  for (const action of [
    null, 'open', [], { type: 'type', text: 'test' }, { type: 'help' }, { type: 'stop' },
    { type: 'tab', direction: 'out' }, { type: 'zoom', direction: 'in', extra: true },
    { type: 'open', target: 'constructor' }, { type: 'open', target: 'browser; open /' },
    { type: 'open', get target() { throw new Error('getter should not run'); } },
    Object.create({ type: 'open', target: 'browser' }),
    ...[0, 11, -1, 1.5, '2', NaN, Infinity].map(amount => ({ type: 'scroll', direction: 'up', amount })),
  ]) await assert.rejects(executeUnix(action), TypeError);
  assert.deepEqual(calls, []);
});

test('cancellation and permission errors propagate without retry', async t => {
  const calls = fakeDesktop(t, 'darwin', { execError: new Error('raw OS output') });
  const op = { type: 'zoom', direction: 'in' };
  await assert.rejects(executeUnix(op, { signal: AbortSignal.abort() }), { name: 'AbortError' });
  assert.equal(calls.length, 0);
  await assert.rejects(executeUnix(op, {target: 'mac:41:68'}), /Accessibility/);
  assert.equal(calls.length, 1);
});
