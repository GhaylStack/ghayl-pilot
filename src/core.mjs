import { parseCommand } from './commands.mjs';

const pair = (ar, en) => ({ar, en});
const names = {
  files: pair('مدير الملفات', 'file manager'), downloads: pair('مجلد التنزيلات', 'Downloads folder'),
  calculator: pair('الآلة الحاسبة', 'calculator'), browser: pair('المتصفح', 'browser')
};
function outcome(status, summary, action = null, canExecute = false, guide = summary) {
  return {status, action, summary, canExecute, guide};
}
export function planCommand(text) {
  const rejected = outcome('blocked',pair('الأمر غير مدعوم. جرّب أمرًا واحدًا من الأمثلة.', 'Unsupported command. Try one of the examples.'));
  if (typeof text !== 'string' || text.length > 512 || /[\u0000-\u001F\u007F-\u009F\u2028-\u202E\u2066-\u2069]/u.test(text)) return rejected;
  const a = parseCommand(text);
  if (!a) return rejected;
  const ready = (summary,guide) => outcome('ready',summary,a,true,guide);
  switch(a.type) {
    case 'open': {
      const n = names[a.target];
      return ready(pair('فتح '+n.ar,'Open '+n.en),pair('استخدم البحث في جهازك للوصول إلى '+n.ar+' ثم افتحه.','Use system search to find the '+n.en+' and open it.'));
    }
    case 'scroll': {
      const down=a.direction==='down';
      return ready(pair('تمرير '+(down?'للأسفل':'للأعلى')+' بمقدار '+a.amount,'Scroll '+a.direction+' by '+a.amount),
        pair('حرّك المؤشر فوق المحتوى ثم أدر عجلة الفأرة '+(down?'للأسفل.':'للأعلى.'),'Point to the content and roll the mouse wheel '+a.direction+'.'));
    }
    case 'tab': {
      const next=a.direction==='next';
      return ready(pair(next?'الانتقال إلى التبويب التالي':'الانتقال إلى التبويب السابق',next?'Next tab':'Previous tab'),
        pair('من داخل المتصفح اضغط '+(next?'Ctrl + Tab':'Ctrl + Shift + Tab'),'In the browser press '+(next?'Ctrl + Tab':'Ctrl + Shift + Tab')));
    }
    case 'zoom': {
      const plus=a.direction==='in', key=plus?'+':'−';
      return ready(pair(plus?'تكبير العرض':'تصغير العرض',plus?'Zoom in':'Zoom out'),
        pair('اضغط Ctrl مع '+key+'، أو استخدم ⌘ على ماك.','Press Ctrl and '+key+', or use ⌘ on Mac.'));
    }
    case 'type':
      return outcome('ready',pair('معاينة نص للكتابة فقط','Text preview only'),a,false,
        pair('راجع النص ثم أدخله يدويًا في الحقل المطلوب.','Review your text and enter it manually in the destination field.'));
    case 'help': return outcome('help',pair('جرّب «افتح الحاسبة» أو «مرر للأسفل».','Try “open calculator” or “scroll down”.'));
    case 'stop': return outcome('stop',pair('توقّف','Stop'));
    default: return rejected;
  }
}
