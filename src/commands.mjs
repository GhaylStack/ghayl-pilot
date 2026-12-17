/** All matching happens locally. Dictated content retains its original spelling. */
export function normalize(value) {
  return value.toLowerCase()
    .replace(/[\u0640\u064B-\u065F\u0670]/gu, '')
    .replace(/[أإآٱ]/gu, 'ا')
    .replace(/[٠-٩۰-۹]/gu, digit => String(digit.charCodeAt(0) & 15))
    .replace(/\s+/gu, ' ')
    .trim();
}

const commands = new Map();
function register(action, phrases) {
  for (const phrase of phrases) commands.set(normalize(phrase), action);
}

register({ type: 'stop' }, [
  'stop', 'cancel', 'halt', 'توقف', 'وقف', 'أوقف', 'توقفي', 'إلغاء', 'الغ', 'بس', 'خلاص',
  'قف', 'ألغ الأمر', 'أوقف التنفيذ', 'وقف الحين', 'بس وقف', 'خلاص وقف', 'وقف تو',
]);
register({ type: 'help' }, [
  'help', 'show commands', 'list commands', 'مساعدة', 'مساعده', 'ساعدني', 'الأوامر', 'اعرض الأوامر', 'وش الأوامر',
  'إيش الأوامر', 'ويش الأوامر', 'مو الأوامر', 'ورني الأوامر', 'اعرض قائمة الأوامر',
]);

for (const [target, english, arabic] of [
  ['calculator', ['calculator'], ['الحاسبة', 'الحاسبه', 'حاسبة', 'الآلة الحاسبة', 'الآله الحاسبه']],
  ['files', ['files', 'file manager', 'file explorer'], ['الملفات', 'مدير الملفات', 'مستكشف الملفات']],
  ['downloads', ['downloads', 'downloads folder'], ['التنزيلات', 'التحميلات', 'مجلد التنزيلات', 'مجلد التحميلات']],
  ['browser', ['browser', 'web browser'], ['المتصفح', 'متصفح الإنترنت']],
]) {
  const action = { type: 'open', target };
  for (const name of english) register(action, ['open ' + name, 'open the ' + name, 'launch ' + name]);
  for (const name of arabic) {
    register(action, ['افتح ' + name, 'افتح لي ' + name, 'افتحلي ' + name]);
    if (target === 'files' || target === 'downloads') {
      const destination = 'ل' + name.replace(/^ال/u, 'ل');
      register(action, ['ودني ' + destination, 'روح ' + destination, 'ودّيني ' + destination, 'ودّيني إلى ' + name]);
    } else {
      register(action, ['شغل ' + name, 'شغل لي ' + name]);
    }
  }
}

register({ type: 'tab', direction: 'next' }, [
  'next tab', 'switch to the next tab', 'روح للتاب الجاي', 'switch to next tab', 'go to the next tab', 'التبويب التالي', 'التبويب اللي بعده', 'التبويب الجاي',
  'علامة التبويب التالية', 'روح للتبويب التالي', 'انتقل للتبويب التالي', 'التاب التالي',
  'انتقل إلى التبويب التالي', 'التاب اللي بعده', 'روح للتاب اللي بعده', 'ودني للتبويب الجاي',
]);
register({ type: 'tab', direction: 'previous' }, [
  'previous tab', 'switch to the previous tab', 'رجعني للتاب السابق', 'switch to previous tab', 'go to the previous tab', 'التبويب السابق', 'التبويب اللي قبله',
  'علامة التبويب السابقة', 'ارجع للتبويب السابق', 'انتقل للتبويب السابق', 'التاب السابق',
  'انتقل إلى التبويب السابق', 'التاب اللي قبله', 'ارجع للتاب اللي قبله', 'ردني للتبويب اللي قبله',
]);
register({ type: 'zoom', direction: 'in' }, [
  'zoom in', 'zoom in once', 'zoom in on the page', 'كبر', 'تكبير', 'كبر الصفحة', 'كبر العرض',
  'كبر شوي', 'كبّرها شوي', 'كبر لي الصفحة', 'زوم إن',
]);
register({ type: 'zoom', direction: 'out' }, [
  'zoom out', 'zoom out once', 'zoom out on the page', 'صغر', 'تصغير', 'صغر الصفحة', 'صغر العرض',
  'صغر شوي', 'صغّرها شوي', 'صغر لي الصفحة', 'زوم آوت',
]);

const scroll = new Map();
for (const [direction, words, shortcuts] of [
  ['up', ['فوق', 'لفوق', 'للأعلى', 'إلى الأعلى', 'لأعلى', 'الأعلى'], ['اطلع فوق', 'طلع الصفحة فوق', 'حرك الصفحة لفوق']],
  ['down', ['تحت', 'لتحت', 'للأسفل', 'إلى الأسفل', 'لأسفل', 'الأسفل'], ['انزل تحت', 'نزل تحت', 'نزل الصفحة تحت', 'حرك الصفحة لتحت']],
]) {
  scroll.set('scroll ' + direction, direction);
  for (const word of words) {
    scroll.set(normalize('مرر ' + word), direction);
    scroll.set(normalize('مرر الصفحة ' + word), direction);
  }
  for (const phrase of shortcuts) scroll.set(normalize(phrase), direction);
}

// Keep short directional verbs scoped to an explicit scroll amount.
for (const phrase of ['انزل', 'نزل', 'اطلع', 'طلع']) {
  const direction = ['انزل', 'نزل'].includes(phrase) ? 'down' : 'up';
  register({ type: 'scroll', direction, amount: 1 }, [phrase + ' شوي', phrase + ' شوية', phrase + ' شويه']);
}

// Reject likely follow-up directives. Dictation is always one literal payload.
const chainedEnglish = /(?:\b(?:and|then|afterwards) |[,&;.!] *)(?:open|click|press|scroll|type|send|submit|delete|stop|switch|close|zoom|run|execute|next|previous)\b/u;
const chainedArabic = /(?:(?:^|[ ,،؛;.!])(?:ثم |بعدين |بعدها |و ?)|[،؛;] *)(?:افتح|افتحلي|انقر|اضغط|مرر|اكتب|ارسل|احذف|توقف|بدل|اغلق|شغل|نفذ|كبر|صغر|روح|ودني|انزل|اطلع)(?: |$)/u;

/**
 * Returns a new action or null. Reject control characters, including newlines
 * and bidirectional overrides, in the verb and the payload alike.
 */
export function parseCommand(text) {
  if (typeof text !== 'string' || text.length > 512 || /[\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}]/u.test(text)) {
    return null;
  }
  const input = text.trimStart();
  const verb = input.match(/^(\S+) /u);
  if (verb && ['type', 'اكتب'].includes(normalize(verb[1]))) {
    const payload = input.slice(verb[0].length);
    const check = normalize(payload);
    if (!check || chainedEnglish.test(check) || chainedArabic.test(check)) return null;
    return { type: 'type', text: payload };
  }

  const phrase = normalize(input)
    .replace(/[.!]$/u, '')
    .trimEnd()
    .replace(/^(?:please |لو سمحت |من فضلك |لو تكرمت )/u, '');
  const fixed = commands.get(phrase);
  if (fixed) return { ...fixed };

  const suffix = phrase.startsWith('scroll ')
    ? phrase.match(/ (10|[1-9]|a bit|a little)$/u)
    : phrase.match(/ (10|[1-9]|شوي|شوية|شويه|قليلا)$/u);
  const base = suffix ? phrase.slice(0, suffix.index) : phrase;
  const direction = scroll.get(base);
  if (!direction) return null;
  const amount = suffix ? Number(suffix[1]) || 1 : 3;
  return { type: 'scroll', direction, amount };
}
