# Start here · ابدأ هنا

**النسخة المرشحة 1.2.0-rc.1** · اختر «خطوات» ثم «تصفّح وقراءة». انتقل بين الخطوات وجرّب الإضافة من المكتبة أو تغيير الترتيب. تظهر النتائج داخل محاكاة. تبقى نوافذ الحاسوب كما هي.

**Candidate 1.2.0-rc.1** · Select **Steps → Browse and read**. Choose a step, reorder the list or add a command from the library. The simulation leaves your desktop unchanged.

افتح `Ghayl-Pilot.html` في متصفح حديث. اكتب «نزّل شوي»، ثم اختر وضع الإرشاد. لتجربة الجلسة المحلية افتح الطرفية داخل مجلد المشروع بعد فك الضغط وشغّل الأوامر أدناه. استخدم Node.js 24 أو إصدارًا متوافقًا بدءًا من 22.13. لا يلزم تثبيت حزم npm.

Open `Ghayl-Pilot.html` in a modern browser. Try “next tab”, then switch to Guide. For a local session, extract the ZIP and run these commands from the project directory using Node.js 24 (minimum 22.13). No npm install is needed.

~~~sh
node --version
node --test
node src/server.mjs
~~~

افتح الرابط الخاص الظاهر في الطرفية على الجهاز نفسه. أبقِ الرابط سريًا. لإيقاف الخدمة استخدم Ctrl+C في الطرفية. الجلسة الافتراضية للمعاينة فقط.

Open the private URL printed in the terminal on the same computer. Keep it private and press Ctrl+C in the terminal to stop the server. Preview is the default.

- [دليل التشغيل والتحكم والصوت](docs/ar/GUIDE.md)
- [Control, speech and vision guide](docs/en/GUIDE.md)

[إضافة بايلوت للوحة غيل ستاك · Add Pilot to GhaylStack Dashboard](stack/README.md)
