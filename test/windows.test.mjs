import assert from 'node:assert/strict';
import childProcess from 'node:child_process';
import { readFile } from 'node:fs/promises';
import os from 'node:os';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
import { captureWindowsTarget, executeWindows, watchWindowsStop } from '../src/windows.mjs';

const target = '9007199254740993:5040';
const helper = fileURLToPath(new URL('../src/windows.ps1', import.meta.url));
const examples = [
  ...['files', 'browser', 'calculator', 'downloads'].map(target => [{ type: 'open', target }, [target]]),
  [{ type: 'scroll', direction: 'down', amount: 1 }, ['scroll-down', '1']],
  [{ type: 'scroll', direction: 'up', amount: 10 }, ['scroll-up', '10']],
  [{ type: 'tab', direction: 'next' }, ['tab-next']],
  [{ type: 'tab', direction: 'previous' }, ['tab-previous']],
  [{ type: 'zoom', direction: 'in' }, ['zoom-in']],
  [{ type: 'zoom', direction: 'out' }, ['zoom-out']],
];

function fakeWindows(t, callback) {
  const previousRoot = process.env.SystemRoot;
  process.env.SystemRoot = 'C:\\Windows';
  t.after(() => {
    if (previousRoot === undefined) delete process.env.SystemRoot;
    else process.env.SystemRoot = previousRoot;
  });
  t.mock.method(os, 'platform', () => 'win32');
  return t.mock.method(childProcess, 'execFile', callback);
}

test('the Windows adapter passes only allowlisted arguments to a fixed file, without a shell', async t => {
  const ps = await readFile(helper, 'utf8');
  const signal = new AbortController().signal;
  const execute = fakeWindows(t, (_exe, _args, _options, done) => done(null));
  for (const [action, expected] of examples) {
    await executeWindows(action, { signal, target });
    const [exe, args, options] = execute.mock.calls.at(-1).arguments;
    assert.equal(exe, 'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe');
    const binding = action.type === 'open' ? [] : ['-Target', target];
    assert.deepEqual(args, ['-NoLogo', '-NoProfile', '-NonInteractive', '-File', helper, ...expected, ...binding]);
    assert.equal(options.shell, false);
    assert.equal(options.windowsHide, true);
    assert.equal(options.signal, signal);
    assert.ok(options.timeout > 0);
    assert.ok(ps.includes("'" + expected[0] + "'"));
  }
  assert.equal(execute.mock.callCount(), examples.length);
});

test('selection returns the exact handle and PID and never requests a title', async t => {
  const execute = fakeWindows(t, (_exe, _args, _options, done) => done(null, target + '\r\n'));
  const selected = await captureWindowsTarget();
  assert.equal(selected, target);
  assert.deepEqual(execute.mock.calls[0].arguments[1].slice(-2), [helper, 'capture']);
  const ps = await readFile(helper, 'utf8');
  assert.doesNotMatch(ps, /GetWindowText|MainWindowTitle/i);
  assert.match(ps, /GetWindowThreadProcessId/);
  assert.match(ps, /GetAncestor\(hit,/);
});

test('empty, malformed or mixed capture output is rejected', async t => {
  let output;
  fakeWindows(t, (_exe, _args, _options, done) => done(null, output));
  for (output of [undefined, '', '0:456', '123:0', '1:2\n3:4', 'Private title\n' + target, target + '\n\n']) {
    await assert.rejects(captureWindowsTarget(), /No valid Windows target/);
  }
});

test('all keyboard and wheel actions require a valid binding before spawning', async t => {
  const execute = fakeWindows(t, () => assert.fail('unexpected execution'));
  for (const [action] of examples.filter(([item]) => item.type !== 'open')) {
    for (const invalid of [null, undefined, false, 1, {}, [target], '0:2', '1:0', '1:02',
      '1:4294967296', '9223372036854775808:2', '1:2\n', '-Target', '1:2; calc.exe']) {
      await assert.rejects(executeWindows(action, { target: invalid }), /captured Windows target/);
    }
  }
  assert.equal(execute.mock.callCount(), 0);
});

test('changed focus and misplaced pointer stop dispatch with no retry', async t => {
  let code = 23;
  const execute = fakeWindows(t, (_exe, _args, _opts, done) => {
    done(Object.assign(new Error('private subprocess output'), { code }));
  });
  await assert.rejects(captureWindowsTarget(), /lost focus/);
  await assert.rejects(executeWindows(examples[6][0], { target }), /lost focus/);
  code = 24;
  await assert.rejects(executeWindows(examples[4][0], { target }), /pointer over/);
  assert.equal(execute.mock.callCount(), 3);
});

test('malformed, unapproved and executable-text payloads never reach Windows', async t => {
  const execute = fakeWindows(t, () => assert.fail('unexpected execution'));
  for (const action of [
    null, [], undefined, 'browser', 7, {}, { type: 'stop' }, { type: 'help' },
    { type: 'type', text: 'hello' }, { type: 'open', target: 'browser;calc' },
    { type: 'open', target: ['files'] }, { type: 'open', target: 'files', args: '/tmp' },
    { type: 'tab', direction: 'down' }, { type: 'zoom', direction: 'next' },
    { type: 'scroll', direction: 'left', amount: 1 },
    { type: 'open', get target() { throw new Error('getter was invoked'); } },
    Object.create({ type: 'open', target: 'files' }),
    ...[0, -1, 11, 2.5, '1', Infinity, undefined, NaN].map(amount => ({ type: 'scroll', direction: 'up', amount })),
  ]) {
    await assert.rejects(executeWindows(action), /Unsupported Windows action/);
  }
  assert.equal(execute.mock.callCount(), 0);
});

test('pre-cancelled requests cannot start a child process', async t => {
  const execute = fakeWindows(t, () => assert.fail('unexpected execution'));
  await assert.rejects(captureWindowsTarget({ signal: AbortSignal.abort() }), { name: 'AbortError' });
  await assert.rejects(executeWindows(examples[0][0], { signal: AbortSignal.abort() }), { name: 'AbortError' });
  assert.equal(execute.mock.callCount(), 0);
});

test('an in-flight cancellation propagates as an AbortError', async t => {
  const controller = new AbortController();
  fakeWindows(t, (_exe, _args, { signal }, done) => {
    signal.addEventListener('abort', () => done(signal.reason), { once: true });
  });
  const task = executeWindows(examples[0][0], { signal: controller.signal });
  controller.abort();
  await assert.rejects(task, { name: 'AbortError' });
});

test('Windows failures never retry input or echo sensitive subprocess output', async t => {
  const execute = fakeWindows(t, (_exe, _args, _opts, done) => {
    done(Object.assign(new Error('private data'), { code: 21 }));
  });
  await assert.rejects(executeWindows(examples[4][0], { target }), err =>
    /did not accept/.test(err.message) && !/private data/.test(err.message));
  assert.equal(execute.mock.callCount(), 1);
});

test('other operating systems fail closed', async t => {
  t.mock.method(os, 'platform', () => 'linux');
  t.mock.method(childProcess, 'execFile', () => assert.fail('unexpected execution'));
  await assert.rejects(captureWindowsTarget(), /requires Windows/);
  await assert.rejects(executeWindows(examples[0][0]), /requires Windows/);
});

// Windows CI can verify syntax and interop compilation without ever running
// the adapter, opening an app or posting an event to the desktop.
if (os.platform() === 'win32') {
  test('the PowerShell helper parses and its native declarations compile', () => {
    const verify = [
      "$ErrorActionPreference = 'Stop'",
      '$tokens = $null',
      '$errors = $null',
      '$null = [System.Management.Automation.Language.Parser]::ParseFile($env:PILOT_TEST_HELPER, [ref]$tokens, [ref]$errors)',
      'if ($errors.Count -gt 0) { throw $errors[0].Message }',
      '$source = @($tokens | Where-Object { $_.Kind -eq "HereStringLiteral" })',
      'if ($source.Count -ne 1) { throw "Unexpected native source count" }',
      'Add-Type -TypeDefinition $source[0].Value',
    ].join('\n');
    childProcess.execFileSync(process.env.SystemRoot + '\\System32\\WindowsPowerShell\\v1.0\\powershell.exe',
      ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', verify],
      { env: { ...process.env, PILOT_TEST_HELPER: helper }, windowsHide: true, timeout: 15_000 });
  });
}

test('only exact foreground evidence for a launch crosses the Windows boundary', async t => {
  let reply = 'FOREGROUND\r\n';
  fakeWindows(t, (_exe, _args, _opts, done) => done(null, reply));
  assert.deepEqual(await executeWindows(examples[0][0]), {foreground:true});
  assert.equal(await executeWindows(examples[6][0], {target}), undefined);
  for (reply of ['', 'FOREGROUND\nprivate data\n', '123:456']) {
    assert.equal(await executeWindows(examples[0][0]), undefined);
  }
});

test('the stop listener handles split frames, loss, cancellation and registration failure', async t => {
  fakeWindows(t, () => assert.fail());
  let child, count = 0;
  t.mock.method(childProcess, 'spawn', (_exe, args, options) => {
    assert.equal(options.shell, false);
    assert.equal(args.at(-1), 'watch-stop');
    child = Object.assign(new EventEmitter(), {
      stdin:new PassThrough(),stdout:new PassThrough(),kill(){this.killed=true;}
    });
    return child;
  });
  for (const reason of ['STOP', 'exit', 'cancel', 'failure']) {
    count = 0;
    const task = watchWindowsStop(() => count++);
    if (reason === 'failure') {
      child.emit('exit',1);
      await assert.rejects(task,/unavailable/);
      continue;
    }
    child.stdout.write('RE');
    child.stdout.write('ADY\r\n');
    const close = await task;
    if (reason === 'STOP') child.stdout.write('STOP\n');
    if (reason === 'cancel') close();
    child.emit('exit',0);
    close();
    assert.equal(child.killed,true);
    assert.equal(count,reason === 'cancel' ? 0 : 1);
  }
});
