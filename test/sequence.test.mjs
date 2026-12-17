import assert from 'node:assert/strict';
import { test } from 'node:test';
import { previewSequence } from '../src/sequence.mjs';
import { planCommand } from '../src/core.mjs';

function expectBlocked(input, line, reason = 'invalid') {
  assert.deepEqual(previewSequence(input), { status: 'blocked', steps: [], line, reason });
}

test('single-step preview preserves original language, case and meaningful spaces', () => {
  for (const text of ['وَدّني للملفات', 'Open  Calculator', 'مرّر للأسفل ۳', 'كبّر', 'previous tab']) {
    const result = previewSequence('  ' + text + '  ');
    assert.deepEqual(result, { status: 'ready', steps: [{ text, plan: planCommand(text) }] });
  }
});

test('five mixed-language steps keep their order including repeated commands', () => {
  const lines = ['افتح المتصفح', 'next tab', 'نزّل شوي', 'zoom in', 'zoom in'];
  const expected = { status: 'ready', steps: lines.map(text => ({ text, plan: planCommand(text) })) };
  for (const separator of ['\n', '\r\n']) {
    const value = lines.join(separator);
    assert.deepEqual(previewSequence(value), expected);
    assert.deepEqual(previewSequence(value + separator), expected);
  }
  assert.deepEqual(previewSequence('افتح المتصفح\r\nnext tab\nنزّل شوي\r\nzoom in\nzoom in'), expected);
});

test('a sixth command blocks the whole preview, even with a final newline', () => {
  const five = 'open files\r\n'.repeat(5);
  for (const tail of ['zoom in', 'zoom out\n', 'next tab\r\n', 'open browser\n'.repeat(1000)]) {
    expectBlocked(five + tail, 6, 'too-many');
  }
});

test('empty and whitespace lines are not skipped or renumbered', () => {
  for (const input of ['', '    ', '\n', '\r\n', '\nopen files', '\u00a0\r\nnext tab']) {
    expectBlocked(input, 1, 'empty');
  }
  for (const middle of ['', ' ', '\u2002']) {
    expectBlocked('zoom in\r\n' + middle + '\r\nopen files', 2, 'empty');
  }
  expectBlocked('open files\nzoom in\n\n', 3, 'empty');
  expectBlocked('open files\n   ', 2, 'empty');
});

test('ordinary objects, arrays and invalid types cannot supply a plan', () => {
  for (const input of [null, undefined, 7, false, {}, ['open files'], new String('open files')]) {
    expectBlocked(input, 1);
  }
});

test('line limits include surrounding spaces and exclude line endings', () => {
  const atLimit = 'open files'.padEnd(512);
  assert.equal(previewSequence((atLimit + '\r\n').repeat(5)).steps.length, 5);
  expectBlocked(atLimit + ' ', 1, 'too-long');
  expectBlocked('zoom out\n' + atLimit + ' \nopen files', 2, 'too-long');
  expectBlocked('next tab\r\nzoom in\n' + 'a'.repeat(1_000_000), 3, 'too-long');
});

test('control and formatting characters cannot create or mask a command', () => {
  for (const control of ['\r', '\t', '\u0000', '\u0085', '\u2028', '\u2029', '\u202e', '\u2068', '\ufeff', '\u200b', '\ud800']) {
    expectBlocked('next tab\n' + control + 'zoom out', 2);
    expectBlocked('next tab\nzoom out' + control, 2);
    expectBlocked('next tab\nopen' + control + ' files', 2);
  }
  expectBlocked('open files\rzoom in', 1);
  expectBlocked('open files\r\r\nzoom in', 1);
});

test('invalid, ambiguous and compound instructions never become partial plans', () => {
  for (const instruction of [
    'open downloads and zoom in', 'next tab then open files', 'open files; zoom in',
    'افتح الحاسبة ثم مرر للأعلى', 'افتح الملفات أو التنزيلات', 'كبّر وصغّر', 'لا تفتح المتصفح',
    'scroll down 11', 'open /tmp', 'click send', 'run a script',
  ]) {
    expectBlocked('open files\r\nzoom in\n' + instruction + '\nnext tab', 3);
  }
});

test('help, stop, and literal text are excluded and never echoed', () => {
  for (const command of ['help', 'مساعدة', 'توقف', 'cancel', 'type secret-123', 'اكتب سرّي ١٢٣']) {
    for (let line = 1; line <= 5; line++) {
      const list = Array(5).fill('open browser');
      list[line - 1] = command;
      expectBlocked(list.join('\n'), line);
    }
  }
});

test('the earliest invalid line takes precedence and no preview state is shared', () => {
  expectBlocked('open files\nstop\n\nopen files\nzoom in\nopen browser', 2);
  const input = 'open browser\nopen browser';
  const first = previewSequence(input);
  first.steps[0].plan.action.target = 'other';
  assert.equal(first.steps[1].plan.action.target, 'browser');
  assert.equal(previewSequence(input).steps[0].plan.action.target, 'browser');
});

test('library entries have matching intents in both languages and never append to invalid lists',async()=>{
 const {searchCommands,appendCommand}=await import('../src/sequence.mjs');
 assert.equal(searchCommands().length,10);
 for(const {ar,en} of searchCommands()){
   assert.deepEqual(previewSequence(ar).steps[0].plan.action,previewSequence(en).steps[0].plan.action);
 }
 assert.equal(searchCommands('تَحميلات')[0].en,'Open downloads');
 assert.equal(searchCommands('CTRL shift')[0].ar,'التبويب السابق');
 assert.equal(appendCommand('next tab\n','zoom in'),'next tab\nzoom in');
 assert.equal(appendCommand('type private','zoom in'),null);
 assert.equal(appendCommand('zoom in\n'.repeat(5),'zoom in'),null);
});
test('simulation restores each tab, clamps positions, and rejects partial plans',async()=>{
 const {rehearse}=await import('../src/sequence.mjs');
 const states=rehearse('كبّرها شوي\nprevious tab\nscroll up 10\nscroll up\nnext tab');
 assert.equal(states[0].zoom,110);
 assert.equal(states[1].tab,2);
 assert.equal(states[1].zoom,100);
 assert.equal(states[2].position,0);
 assert.equal(states[3].position,0);
 assert.deepEqual(states[4],states[0]);
 assert.deepEqual(rehearse('open files\nstop'),[]);
 assert.deepEqual(rehearse('ودّيني للتنزيلات\nlaunch calculator').map(s=>s.app),['downloads','calculator']);
});
