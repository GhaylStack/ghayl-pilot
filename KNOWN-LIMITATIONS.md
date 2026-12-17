# Known limitations · القيود المعروفة

## 1.2.0-rc.1

- The offline app, dashboard and MCP offer local previews only. Simulated tabs start at 100% zoom and 50% scroll. Each zoom step adds or subtracts ten percentage points. Each wheel notch changes position by five points within 0–100%. The values do not predict an application's behavior.
- Windows server control is experimental. Ctrl+Alt+F9 depends on Windows registration and a running listener. It disables future approvals for this session and requests cancellation. An action may already be in flight. Neither this shortcut nor Esc can recall input. The CLI and other operating systems lack this global shortcut.
- A changed foreground process name can coincide with an unrelated window, miss a reused window or miss a slow start. Verify the folder, tab and result yourself before issuing another command. No screen content is read for this check.
- Window changes can race with input. macOS wheel input and Wayland keyboard and wheel input remain unavailable. No unattended execution, signed installer or qualified voice or vision model is supplied.
- Dashboard integration targets an unmodified GhaylStack v1.1.0 checkout. Use a separate branch for upgrades and compare local changes before deployment.

## العربية

- تتوفر المعاينة في الملف المستقل ولوحة غيل وأدوات MCP. تبدأ المحاكاة بتكبير ١٠٠٪ وموضع قراءة ٥٠٪. تغيّر خطوة التكبير القيمة عشر نقاط، وخطوة التمرير خمس نقاط ضمن حدود الصفحة. تختلف النتيجة الفعلية باختلاف التطبيق.
- تحكم خادم ويندوز تجريبي. يعتمد Ctrl+Alt+F9 على تسجيل الاختصار واستمرار مستمعه. يُعطّل الموافقات الجديدة ويحاول إلغاء العمل الجاري. لا يسترجع أمرًا وصل إلى النظام ولا يسري على سطر الأوامر المستقل أو الأنظمة الأخرى.
- قد تتغيّر النافذة في آخر لحظة. لا يُثبت تطابق اسم العملية فتح المجلد أو التبويب الصحيح. تحقّق بنفسك من النتيجة قبل المحاولة مجددًا. لا يقرأ الفحص محتوى الشاشة.
- التمرير بالعجلة غير متاح على ماك، وإدخال لوحة المفاتيح والعجلة غير متاح على Wayland. لم تُعتمد نماذج الصوت والرؤية على أجهزة فعلية، ولا تتضمن الحزمة مثبّتًا موقّعًا أو تنفيذًا تلقائيًا.
- تستهدف الإضافة نسخة نظيفة من غيل ستاك 1.1.0. راجع الفروق مع تعديلاتك قبل النشر.

[Verification · التحقق](docs/TEST-EVIDENCE.md)
