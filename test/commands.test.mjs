import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCommand } from '../src/commands.mjs';

const cases = [
  [{ type: 'open', target: 'calculator' }, ['OPEN Calculator', 'افتح الحاسبة', 'افتحلي الآلة الحاسبة']],
  [{ type: 'open', target: 'files' }, ['open files', 'open the file manager', 'افتح الملفات', 'افتح لي مدير الملفات']],
  [{ type: 'open', target: 'downloads' }, ['open downloads', 'افتح التنزيلات', 'افتح مجلد التحميلات']],
  [{ type: 'open', target: 'browser' }, ['open browser', 'Open The Web Browser.', 'افتح المتصفح']],
  [{ type: 'tab', direction: 'next' }, ['next tab', 'التبويب التالي', 'التبويب اللي بعده']],
  [{ type: 'tab', direction: 'previous' }, ['previous tab', 'التبويب السابق', 'التبويب اللي قبله']],
  [{ type: 'zoom', direction: 'in' }, ['zoom in', 'كبّر', 'تكبير', 'كبر الصفحة']],
  [{ type: 'zoom', direction: 'out' }, ['zoom out', 'صغّر', 'تصغير', 'صغر الصفحة']],
  [{ type: 'scroll', direction: 'up', amount: 3 }, ['Scroll up', 'مرّر للأعلى', 'مرر فوق']],
  [{ type: 'scroll', direction: 'down', amount: 3 }, ['scroll down', 'مرر للأسفل ٣', 'نزّل تحت']],
  [{ type: 'scroll', direction: 'up', amount: 2 }, ['scroll up 2', 'اطلع فوق ٢', 'مرر إلى الأعلى ۲']],
  [{ type: 'scroll', direction: 'down', amount: 10 }, ['scroll down ۱۰', 'انزل تحت ١٠']],
  [{ type: 'scroll', direction: 'down', amount: 1 }, ['scroll down a bit', 'نزّل شوي', 'مـرر للأسفل قليلاً']],
  [{ type: 'stop' }, ['  STOP! ', 'Cancel', 'توقّف', 'أوقف', 'خلاص']],
  [{ type: 'help' }, ['help', 'show   commands', 'مساعدة', 'وش الأوامر']],
];
for (const [expected, variants] of cases) {
  test('local commands / ' + variants[0].trim(), () => {
    for (const text of variants) assert.deepEqual(parseCommand(text), expected, text);
  });
}

test('dictation preserves capitalization, spacing, numerals and punctuation', () => {
  for (const payload of ['مرحبًا يا غيل', '  Name: Ghayl ٠٥    ', 'The English text!', 'نصّ  مع  حركاتٍ 🎉', '١٢٣.٤٥']) {
    for (const prefix of ['TYPE ', '  اكتب ', 'أُكْتُب ']) {
      assert.deepEqual(parseCommand(prefix + payload), { type: 'type', text: payload });
    }
  }
});

test('one action only, no arbitrary file, process, URL or multiline input', () => {
  for (const text of [
    null, undefined, false, 1, new String('help'), {}, [], '', '      ', 'type', 'اكتب  ', 'type \u00A0',
    'scroll down 0', 'scroll down 0001', 'scroll up 11', 'scroll up 1.5', 'مرر تحت -١', 'انزل ١١',
    'open files; stop', 'لا تفتح المتصفح', 'هل أفتح الحاسبة', 'open https://example.org', 'open /etc',
    'open Downloads && rm', 'run powershell', 'مساعدة؟', 'افتح الملفات ثم افتح الحاسبة',
    'type Hi then press Enter', 'type message and click send', 'اكتب مرحبا وأرسل', 'اكتب نص ثم افتح الملفات',
    'type Hello\nopen files', 'type Hi\tthere', 'type Hey\u2028again', 'open files\r', 'type \u0000',
    'open\u202E files', 'type \u2066hi', 'type \ud800', 'type ' + 'a'.repeat(4096),
  ]) assert.equal(parseCommand(text), null, String(text));
});

test('a caller cannot mutate a future action', () => {
  parseCommand('open files').target = 'other';
  assert.equal(parseCommand('افتح الملفات').target, 'files');
});


// Hand-authored synthetic text regression fixtures, deliberately reproducible
// and limited to this grammar. No recordings, STT model, dialect benchmark,
// user sampling, or claim of real-world recognition accuracy is involved.
// Each row lists equivalent target actions in English, MSA and Gulf/Omani Arabic.
const open = target => ({ type: 'open', target });
const tab = direction => ({ type: 'tab', direction });
const zoom = direction => ({ type: 'zoom', direction });
const scroll = (direction, amount) => ({ type: 'scroll', direction, amount });
const stop = { type: 'stop' }, help = { type: 'help' };
const corpus = [
  [open('calculator'), 'open calculator', 'افتح الآلة الحاسبة', 'افتحلي الحاسبه'],
  [open('calculator'), 'open the calculator', 'شغّل الحاسبة', 'شغّل لي الحاسبة'],
  [open('calculator'), 'please open calculator', 'من فضلك افتح الحاسبة', 'لو تكرمت افتحلي الحاسبة'],
  [open('files'), 'open files', 'افتح الملفات', 'افتحلي الملفات'],
  [open('files'), 'open the file manager', 'افتح مدير الملفات', 'ودّني للملفات'],
  [open('files'), 'open file explorer', 'افتح مستكشف الملفات', 'روح لمدير الملفات'],
  [open('downloads'), 'open downloads', 'افتح التنزيلات', 'ودّني للتحميلات'],
  [open('downloads'), 'open the downloads folder', 'افتح مجلد التنزيلات', 'افتحلي التنزيلات'],
  [open('downloads'), 'please open downloads', 'افتح مجلد التحميلات', 'روح لمجلد التنزيلات'],
  [open('browser'), 'open browser', 'افتح المتصفح', 'افتحلي المتصفح'],
  [open('browser'), 'open the web browser', 'شغّل متصفح الإنترنت', 'شغل لي المتصفح'],
  [open('browser'), 'please open the browser', 'من فضلك افتح المتصفح', 'لو سمحت افتحلي المتصفح'],

  [tab('next'), 'next tab', 'التبويب التالي', 'التاب اللي بعده'],
  [tab('next'), 'switch to next tab', 'علامة التبويب التالية', 'روح للتاب اللي بعده'],
  [tab('next'), 'go to the next tab', 'انتقل إلى التبويب التالي', 'ودّني للتبويب الجاي'],
  [tab('previous'), 'previous tab', 'التبويب السابق', 'التاب اللي قبله'],
  [tab('previous'), 'switch to previous tab', 'علامة التبويب السابقة', 'ارجع للتاب اللي قبله'],
  [tab('previous'), 'go to the previous tab', 'انتقل إلى التبويب السابق', 'ردّني للتبويب اللي قبله'],

  [zoom('in'), 'zoom in', 'كبّر الصفحة', 'كبّر شوي'],
  [zoom('in'), 'zoom in once', 'تكبير', 'كبّر لي الصفحة'],
  [zoom('in'), 'zoom in on the page', 'كبّر العرض', 'زوم إن'],
  [zoom('out'), 'zoom out', 'صغّر الصفحة', 'صغّر شوي'],
  [zoom('out'), 'zoom out once', 'تصغير', 'صغّر لي الصفحة'],
  [zoom('out'), 'zoom out on the page', 'صغّر العرض', 'زوم آوت'],

  [scroll('up', 3), 'scroll up', 'مرر للأعلى', 'طلّع الصفحة فوق'],
  [scroll('up', 1), 'scroll up a little', 'مرر لأعلى قليلاً', 'اطلع فوق شوي'],
  [scroll('up', 2), 'scroll up 2', 'مرر إلى الأعلى ٢', 'اطلع فوق ٢'],
  [scroll('up', 4), 'scroll up 4', 'مرر الصفحة إلى الأعلى ٤', 'حرّك الصفحة لفوق ٤'],
  [scroll('down', 3), 'scroll down', 'مرر للأسفل', 'نزّل الصفحة تحت'],
  [scroll('down', 1), 'scroll down a bit', 'مرر لأسفل قليلا', 'نزّل شوي'],
  [scroll('down', 5), 'scroll down 5', 'مرر إلى الأسفل ٥', 'انزل تحت ٥'],
  [scroll('down', 10), 'scroll down 10', 'مرر الصفحة للأسفل ١٠', 'حرّك الصفحة لتحت ١٠'],

  [stop, 'stop', 'توقف', 'وقّف تو'],
  [stop, 'halt', 'أوقف التنفيذ', 'وقّف الحين'],
  [stop, 'cancel', 'ألغ الأمر', 'خلاص وقّف'],
  [help, 'help', 'مساعدة', 'ويش الأوامر'],
  [help, 'show commands', 'اعرض الأوامر', 'ورّني الأوامر'],
  [help, 'list commands', 'اعرض قائمة الأوامر', 'مو الأوامر'],
  [{ type: 'type' }, 'type Hello!', 'اكتب صباح الخير', 'اكتب هلا والله'],
  [{ type: 'type' }, 'type See you at 5.', 'اكتب نلتقي الساعة ٥', 'اكتب مو أخبارك؟'],
];

// Negative fixtures cover ambiguity, unsupported requests, chained actions,
// malformed amounts, user negations, private targets and control characters.
const refused = [
  'next', 'tab', 'zoom', 'open', 'scroll', 'up', 'down', 'بعدين', 'انزل', 'اطلع',
  'أي تبويب', 'لا تفتح المتصفح', 'لا تكبر', 'لا تمرر تحت', 'ما أريدك تفتح الحاسبة',
  'لا تروح للملفات', 'ما أبي المتصفح', 'افتح المتصفح الافتراضي', 'نزل الملف', 'افتح ملفاتي الخاصة',
  'افتح الملف السري', 'ودي للبيت', 'ودني للتبويب الرابع', 'روح للتحميلات واحذفها', 'ويش في الملفات',
  'افتحلي الحاسبة وبعدين المتصفح', 'افتحلي الملفات أو التنزيلات', 'روح للتاب اللي بعده ثم وقّف',
  'اكتب مرحبا ثم أرسل', 'اكتب نعم واضغط إدخال',
  'scroll down 0', 'scroll up 11', 'scroll up 01', 'scroll down -3', 'scroll down 3.2',
  'scroll left', 'scroll up down', 'مرر للأسفل ٠', 'مرر لأعلى ١٢', 'مرر لتحت -٢',
  'open a document', 'open /tmp', 'open https://example.org', 'open browser or files', 'open downloads then exit',
  'please do not open files', 'do not stop', 'previous tab and zoom in', 'zoom in and out', 'close the window',
  'type ', 'اكتب   ', 'type draft then submit', 'type note and send', 'type Hi\nstop',
  'open\tbrowser', 'stop\r', 'help\u0000', 'افتح\u202e الملفات', 'type abc\u2066',
];

test('synthetic corpus has 120 unique text commands and 60 unique rejections', () => {
  assert.equal(corpus.length, 40);
  assert.equal(refused.length, 60);
  const accepted = corpus.flatMap(([, ...variants]) => {
    assert.equal(variants.length, 3);
    return variants;
  });
  assert.equal(new Set([...accepted, ...refused]).size, 180);
});

for (const [i, language] of ['English', 'Modern Standard Arabic', 'Gulf/Omani Arabic'].entries()) {
  test('synthetic text corpus / 40 ' + language + ' intents', () => {
    for (const [action, ...variants] of corpus) {
      const text = variants[i];
      const expected = action.type === 'type'
        ? { ...action, text: text.slice(text.indexOf(' ') + 1) }
        : action;
      assert.deepEqual(parseCommand(text), expected, text);
    }
  });
}

test('synthetic text corpus / 60 unsupported or ambiguous requests', () => {
  for (const text of refused) assert.equal(parseCommand(text), null, text);
});
