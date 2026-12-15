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
