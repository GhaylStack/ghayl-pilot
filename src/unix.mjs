import childProcess from 'node:child_process';
import os from 'node:os';
import { isAbsolute, join } from 'node:path/posix';

// Selecting a fixed operation first keeps user-supplied strings out of argv.
function select(action) {
  if (action && typeof action === 'object' && Object.getPrototypeOf(action) === Object.prototype) {
    const data = Object.getOwnPropertyDescriptors(action);
    const exact = (...keys) => Reflect.ownKeys(data).length === keys.length &&
      keys.every(k => Object.hasOwn(data, k) && Object.hasOwn(data[k], 'value'));
    if (exact('type', 'target') && data.type.value === 'open' &&
        ['browser', 'calculator', 'downloads', 'files'].includes(data.target.value)) {
      return { open: data.target.value };
    }
    if (exact('type', 'direction')) {
      if (data.type.value === 'tab' && ['previous', 'next'].includes(data.direction.value))
        return { key: data.direction.value };
      if (data.type.value === 'zoom' && ['in', 'out'].includes(data.direction.value))
        return { key: data.direction.value };
    }
    if (exact('type', 'direction', 'amount') && data.type.value === 'scroll' &&
        ['up', 'down'].includes(data.direction.value) && Number.isInteger(data.amount.value) &&
        data.amount.value >= 1 && data.amount.value <= 10) {
      return { wheel: data.direction.value === 'up' ? '4' : '5', count: String(data.amount.value) };
    }
  }
  throw new TypeError('Unsupported desktop action');
}

function run(file, args, signal, message) {
  signal?.throwIfAborted();
  return new Promise((resolve, reject) => {
    childProcess.execFile(file, args, { shell: false, signal, timeout: 8000, maxBuffer: 32768 }, (error, stdout) => {
      if (!error) return resolve(stdout?.trim());
      if (error.name === 'AbortError') return reject(error);
      reject(new Error(message));
    });
  });
}

function folder(target) {
  const home = os.homedir();
  if (!isAbsolute(home)) throw new Error('Home folder is unavailable');
  return target === 'files' ? home : join(home, 'Downloads');
}

// A GUI process can outlive the CLI. Success means the OS accepted a launch,
// not that a window is visible. Never retry an already-started application.
async function launchLinux(paths, args, signal) {
  for (const file of paths) {
    signal?.throwIfAborted();
    try {
      await new Promise((resolve, reject) => {
        const child = childProcess.spawn(file, args, {
          shell: false, detached: true, stdio: 'ignore',
        });
        child.once('error', reject);
        child.once('spawn', () => {
          child.unref();
          resolve();
        });
      });
      return;
    } catch (error) {
      if (error.code !== 'ENOENT') throw new Error('Linux could not launch the selected application');
    }
  }
  throw new Error('No supported launcher found. Install one of: ' + paths.join(', '));
}

const xdotool = '/usr/bin/xdotool';
const xError = 'Check xdotool installation and X11 permissions';
const changed = 'Desktop target is missing or has changed';
const macError = 'Check macOS Automation and Accessibility permissions for System Events';
const id = /^[1-9][0-9]{0,9}$/;
const validId = n => typeof n === 'string' && id.test(n) && Number(n) <= 0xffffffff;

function requireX11() {
  const { DISPLAY, WAYLAND_DISPLAY, XDG_SESSION_TYPE } = process.env;
  if (!DISPLAY || WAYLAND_DISPLAY || (XDG_SESSION_TYPE && XDG_SESSION_TYPE !== 'x11'))
    throw new Error('Linux input requires an X11 session. Wayland input is unavailable');
}

// Only numeric app/window IDs cross the subprocess boundary. Never send a
// keystroke if the frontmost app lacks an identifiable normal window.
const macFocus = `
ObjC.import('AppKit');
ObjC.import('CoreGraphics');
function focusedWindow() {
  var pid = $.NSWorkspace.sharedWorkspace.frontmostApplication.processIdentifier;
  var rows = ObjC.deepUnwrap($.CGWindowListCopyWindowInfo(17, 0));
  for (var i = 0; i < rows.length; ++i) {
    var w = rows[i];
    if (w.kCGWindowOwnerPID === pid && w.kCGWindowLayer === 0 && w.kCGWindowAlpha > 0)
      return 'mac:' + pid + ':' + w.kCGWindowNumber;
  }
  return 'unavailable';
}
`;

function validMacTarget(target) {
  if (typeof target !== 'string') return false;
  const parts = target.split(':');
  return parts.length === 3 && parts[0] === 'mac' && validId(parts[1]) && validId(parts[2]);
}

export async function captureUnixTarget({ signal } = {}) {
  signal?.throwIfAborted();
  if (os.platform() === 'linux') {
    requireX11();
    const windowId = await run(xdotool, ['getactivewindow'], signal, xError);
    if (!validId(windowId)) throw new Error(changed);
    return 'x11:' + windowId;
  }
  if (os.platform() === 'darwin') {
    const token = await run('/usr/bin/osascript', ['-l', 'JavaScript', '-e', macFocus + 'focusedWindow()'],
      signal, macError);
    if (!validMacTarget(token)) throw new Error(changed);
    return token;
  }
  throw new Error('This adapter requires macOS or Linux');
}

async function linux(op, signal, target) {
  const { DISPLAY, WAYLAND_DISPLAY } = process.env;
  if (op.open) {
    if (!DISPLAY && !WAYLAND_DISPLAY) throw new Error('No graphical Linux session found');
    if (op.open === 'browser') return launchLinux([
      '/usr/bin/x-www-browser', '/usr/bin/firefox', '/usr/bin/chromium', '/usr/bin/google-chrome',
    ], [], signal);
    if (op.open === 'calculator') return launchLinux([
      '/usr/bin/gnome-calculator', '/usr/bin/kcalc', '/usr/bin/mate-calc', '/usr/bin/xcalc',
    ], [], signal);
    return launchLinux(['/usr/bin/xdg-open'], [folder(op.open)], signal);
  }
  requireX11();
  if (typeof target !== 'string' || !target.startsWith('x11:') || !validId(target.slice(4)))
    throw new Error(changed);
  const windowId = target.slice(4);
  const keys = { next: 'ctrl+Tab', previous: 'ctrl+shift+Tab', in: 'ctrl+equal', out: 'ctrl+minus' };
  const args = op.wheel
    ? ['click', '--window', windowId, '--clearmodifiers', op.wheel]
    : ['key', '--window', windowId, '--clearmodifiers', keys[op.key]];
  // Validate on every notch. Targeted events can be ignored by toolkits;
  // never fall back to an untargeted event or steal focus to work around it.
  for (let i = 0; i < Number(op.count ?? 1); ++i) {
    if (op.wheel) {
      const pointer = await run(xdotool, ['getmouselocation', '--shell'], signal, xError);
      const ids = pointer?.split('\n').filter(line => line.startsWith('WINDOW='));
      if (ids?.length !== 1 || ids[0] !== 'WINDOW=' + windowId)
        throw new Error('Pointer is outside the approved X11 window');
    }
    if (target !== await captureUnixTarget({ signal })) throw new Error(changed);
    await run(xdotool, args, signal, xError);
  }
}

async function mac(op, signal, target) {
  if (op.open) {
    const app = { browser: 'com.apple.Safari', calculator: 'com.apple.calculator' }[op.open];
    return run('/usr/bin/open', app ? ['-b', app] : [folder(op.open)], signal,
      'macOS could not open that application or folder');
  }
  if (op.wheel) throw new Error('Wheel scrolling is unavailable on macOS in this build');
  if (!validMacTarget(target)) throw new Error(changed);
  const shortcuts = {
    next: '48, {using: ["control down"]}',
    previous: '48, {using: ["control down", "shift down"]}',
    in: '24, {using: ["command down"]}',
    out: '27, {using: ["command down"]}',
  };
  // Verify in the same process as the keystroke to minimize the focus race.
  // The target is a separate, validated argument, never part of script text.
  const script = macFocus + `
function run(argv) {
  var events = Application('System Events');
  if (focusedWindow() !== argv[0]) return 'changed';
  events.keyCode(${shortcuts[op.key]});
  return 'sent';
}
`;
  const status = await run('/usr/bin/osascript', ['-l', 'JavaScript', '-e', script, target], signal, macError);
  if (status !== 'sent') throw new Error(changed);
}

/** One approved action after the caller's focus delay. Sent input cannot be undone. */
export async function executeUnix(action, { signal, target } = {}) {
  signal?.throwIfAborted();
  const op = select(action);
  if (os.platform() === 'darwin') return mac(op, signal, target);
  if (os.platform() === 'linux') return linux(op, signal, target);
  throw new Error('This adapter requires macOS or Linux');
}
