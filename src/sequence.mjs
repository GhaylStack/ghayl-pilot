import { normalize } from './commands.mjs';
import { planCommand } from './core.mjs';

const sequenceActions = new Set(['open', 'tab', 'scroll', 'zoom']);
const blockedSequence = (line, reason) => ({ status: 'blocked', steps: [], line, reason });

/**
 * Preview up to five complete local commands, with no dispatch or consent.
 * LF and CRLF delimit commands. One final line ending is optional. Errors
 * identify the first failing line (one-based) without returning its contents.
 */
export function previewSequence(text) {
  if (typeof text !== 'string') return blockedSequence(1, 'invalid');
  if (!text.length) return blockedSequence(1, 'empty');

  const steps = [];
  let start = 0;
  while (start < text.length) {
    const line = steps.length + 1;
    if (line > 5) return blockedSequence(line, 'too-many');

    // Bound each slice before allocating it. A standalone CR is invalid.
    const lf = text.indexOf('\n', start);
    let end = lf === -1 ? text.length : lf;
    if (lf > start && text[lf - 1] === '\r') end--;
    if (end - start > 512) return blockedSequence(line, 'too-long');
    const raw = text.slice(start, end);
    if (/^\p{Zs}*$/u.test(raw)) return blockedSequence(line, 'empty');

    // Validate before trimming so a leading or trailing control cannot vanish.
    const plan = planCommand(raw);
    if (plan.status !== 'ready' || !plan.canExecute || !sequenceActions.has(plan.action?.type)) {
      return blockedSequence(line, 'invalid');
    }
    steps.push({ text: raw.trim(), plan });
    if (lf === -1) break;
    start = lf + 1;
  }
  return { status: 'ready', steps };
}

// Only offer fixed examples that the same review parser accepts in either language.
const examplesByAction = [
  ['افتح المتصفح', 'Open browser', 'الإنترنت متصفح ويب web'],
  ['افتح الحاسبة', 'Open calculator', 'الآلة الحاسبة حساب calc'],
  ['افتح الملفات', 'Open files', 'مدير الملفات مستكشف file explorer manager'],
  ['افتح التنزيلات', 'Open downloads', 'التحميلات مجلد folder'],
  ['التبويب التالي', 'Next tab', 'التاب الجاي التالي Ctrl Tab'],
  ['التبويب السابق', 'Previous tab', 'التاب اللي قبله Ctrl Shift Tab'],
  ['كبّر الصفحة', 'Zoom in', 'تكبير العرض Ctrl +'],
  ['صغّر الصفحة', 'Zoom out', 'تصغير العرض Ctrl -'],
  ['نزّل شوي', 'Scroll down a bit', 'مرر للأسفل تحت عجلة wheel'],
  ['اطلع شوي', 'Scroll up a bit', 'مرر للأعلى فوق عجلة wheel'],
];

export function searchCommands(query = '') {
  const words = normalize(query).split(' ');
  return examplesByAction.filter(row => {
    const terms = normalize(row.join(' '));
    return words.every(word => terms.includes(word));
  }).map(([ar, en]) => ({ ar, en }));
}

export function appendCommand(text, command) {
  const next = text + (!text || text.endsWith('\n') ? '' : '\n') + command;
  return previewSequence(next).status === 'ready' ? next : null;
}

// A deterministic teaching example. No window handles, device observations or input.
export function rehearse(text) {
  const { steps } = previewSequence(text);
  let app = 'browser', tab = 0;
  const tabs = Array.from({ length: 3 }, () => ({ zoom: 100, position: 50 }));
  return steps.map(({ plan: { action } }) => {
    if (action.type === 'open') app = action.target;
    else {
      // Browser shortcuts always illustrate a browser, even after a folder example.
      app = 'browser';
      if (action.type === 'tab') tab = (tab + (action.direction === 'next' ? 1 : 2)) % 3;
      const page = tabs[tab];
      if (action.type === 'zoom') page.zoom += action.direction === 'in' ? 10 : -10;
      if (action.type === 'scroll') {
        const delta = (action.direction === 'down' ? 1 : -1) * action.amount;
        page.position = Math.max(0, Math.min(100, page.position + 5 * delta));
      }
    }
    return { app, tab, ...tabs[tab] };
  });
}
