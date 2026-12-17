import childProcess from 'node:child_process';
import os from 'node:os';
import { win32 } from 'node:path';
import { fileURLToPath } from 'node:url';

const openActions = new Set(['calculator', 'files', 'downloads', 'browser']);
const script = fileURLToPath(new URL('./windows.ps1', import.meta.url));

function invalid() {
  throw new TypeError('Unsupported Windows action');
}

// Read only data properties. Never pass the command text or an arbitrary flag
// to PowerShell, even if a caller bypasses the natural-language parser.
function argumentsFor(action) {
  if (!action || typeof action !== 'object' || Object.getPrototypeOf(action) !== Object.prototype) invalid();
  const data = Object.getOwnPropertyDescriptors(action);
  const keys = Reflect.ownKeys(data);
  const check = (...names) => {
    if (keys.length !== names.length || !names.every(name =>
      Object.hasOwn(data, name) && Object.hasOwn(data[name], 'value'))) invalid();
  };
  switch (data.type?.value) {
    case 'open':
      check('type', 'target');
      if (openActions.has(data.target.value)) {
        return [data.target.value];
      }
      break;
    case 'scroll': {
      check('type', 'direction', 'amount');
      const amount = data.amount.value;
      if (Number.isInteger(amount) && amount >= 1 && amount <= 10 &&
          ['up', 'down'].includes(data.direction.value)) {
        return ['scroll-' + data.direction.value, String(amount)];
      }
      break;
    }
    case 'tab':
      check('type', 'direction');
      if (['next', 'previous'].includes(data.direction.value)) return ['tab-' + data.direction.value];
      break;
    case 'zoom':
      check('type', 'direction');
      if (['in', 'out'].includes(data.direction.value)) return ['zoom-' + data.direction.value];
      break;
  }
  invalid();
}

// Keep handles as decimal strings so a 64-bit HWND never loses precision.
function validTarget(value) {
  if (typeof value !== 'string' || !/^[1-9][0-9]{0,18}:[1-9][0-9]{0,9}$/.test(value)) return false;
  const [hwnd, pid] = value.split(':');
  return BigInt(hwnd) <= 0x7fffffffffffffffn && BigInt(pid) <= 0xffffffffn;
}

/** Capture only the foreground handle and process ID. Never read a window title. */
export async function captureWindowsTarget({ signal } = {}) {
  signal?.throwIfAborted();
  const stdout = await runHelper(['capture'], signal);
  const target = typeof stdout === 'string' && stdout.replace(/\r?\n$/, '');
  if (!validTarget(target)) throw new Error('No valid Windows target was captured');
  return target;
}

/**
 * Send one approved action. The caller owns confirmation and the focus delay.
 * Cancellation cannot undo input that Windows has already accepted.
 */
export async function executeWindows(action, { signal, target } = {}) {
  signal?.throwIfAborted();
  const args = argumentsFor(action);
  // Use the validated argument vector rather than reading the original action
  // again. Open actions never accept a window identifier from the caller.
  if (!openActions.has(args[0])) {
    if (!validTarget(target)) throw new TypeError('A captured Windows target is required');
    args.push('-Target', target);
  }
  const output = await runHelper(args, signal);
  if (openActions.has(args[0]) && /^FOREGROUND\r?\n$/.test(output)) return { foreground: true };
}

function powershell() {
  if (os.platform() !== 'win32') throw new Error('This adapter requires Windows');
  const root = process.env.SystemRoot;
  if (!root || !/^[a-z]:\\/i.test(root)) throw new Error('Windows system directory unavailable');
  return win32.join(root, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
}

function runHelper(args, signal) {
  const exe = powershell();
  return new Promise((resolve, reject) => {
    childProcess.execFile(exe, ['-NoLogo', '-NoProfile', '-NonInteractive', '-File', script, ...args], {
      windowsHide: true, shell: false, timeout: 15_000, maxBuffer: 32_768, signal,
    }, (error, stdout) => {
      if (!error) return resolve(stdout);
      if (error.name === 'AbortError') return reject(error);
      if (error.code === 20) return reject(new Error('Release the modifier keys and focus the target window'));
      if (error.code === 21) return reject(new Error('Windows did not accept all input. Check the target window'));
      if (error.code === 23) return reject(new Error('The selected window changed or lost focus'));
      if (error.code === 24) return reject(new Error('Move the pointer over the selected window before scrolling'));
      if (error.killed) return reject(new Error('Windows action timed out. Check its result before retrying'));
      reject(new Error('Windows action failed. Check PowerShell availability, script policy and app permissions'));
    });
  });
}

// Fail closed on startup failure, unexpected output, or loss of the listener.
export function watchWindowsStop(onStop) {
  return new Promise((resolve, reject) => {
    const child = childProcess.spawn(powershell(),
      ['-NoLogo', '-NoProfile', '-NonInteractive', '-File', script, 'watch-stop'],
      { windowsHide: true, shell: false, stdio: ['pipe', 'pipe', 'ignore'] });
    let ready = false, closed = false, buffer = '';
    const timer = setTimeout(fail, 10000);
    function close() {
      if (closed) return;
      closed = true;
      clearTimeout(timer);
      child.stdin.destroy();
      child.kill();
    }
    function fail() {
      if (closed) return;
      close();
      if (ready) onStop();
      else reject(new Error('Windows stop shortcut unavailable'));
    }
    child.once('error', fail);
    child.once('exit', fail);
    child.stdin.once('error', fail);
    child.stdout.once('error', fail);
    child.stdout.once('end', fail);
    child.stdout.setEncoding('utf8').on('data', chunk => {
      if (closed) return;
      buffer += chunk;
      if (ready || buffer.length > 16) return fail();
      if (!buffer.includes('\n')) return;
      if (!/^READY\r?\n$/.test(buffer)) return fail();
      buffer = '';
      ready = true;
      clearTimeout(timer);
      resolve(close);
    });
  });
}
