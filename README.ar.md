<p align="center">
  <a href="https://ghaylstack.github.io/ghayl-pilot/"><img src="branding/cover-ar.svg" width="100%" alt="غيل بايلوت — أوامر سطح المكتب بالعربية والإنجليزية"></a>
</p>

<p align="center" dir="rtl"><strong>عاين أمرًا على حاسوبك وتعلّم اختصاره.</strong><br>
اكتب «نزّل شوي» أو <code dir="ltr">scroll down a bit</code> ليعرض لك غيل بايلوت مقدار التمرير. يمكنك مراجعة ما يصل إلى خمس خطوات على جهازك أو داخل لوحة تحكم غيل.</p>

<p align="center" dir="rtl">
  <a href="https://ghaylstack.github.io/ghayl-pilot/demo.html?lang=ar"><strong>جرّب الإصدار المستقر</strong></a> ·
  <a href="https://github.com/GhaylStack/ghayl-pilot/releases/download/v1.2.0/Ghayl-Pilot.html"><strong>نزّل الإصدار المستقر</strong></a> ·
  <a href="https://github.com/GhaylStack/ghayl-pilot/releases/download/v1.2.0/ghayl-pilot-1.2.0-source.zip"><strong>حزمة المصدر ZIP · <bdi>v1.2.0</bdi></strong></a> ·
  <a href="https://github.com/GhaylStack/ghayl-pilot/releases/download/v1.2.0/ghayl-pilot-1.2.0-source.zip.sha256">بصمة الحزمة SHA-256</a>
</p>

<p align="center" dir="rtl">
  <a href="README.md" lang="en" dir="ltr">English</a> ·
  <a href="https://ghaylstack.github.io/ghayl-pilot/">جولة في المنتج</a> ·
  <a href="https://ghaylstack.github.io/ghayl-pilot/docs/ar/">دليل المستخدم</a> ·
  <a href="stack/README.md">إعداد لوحة التحكم</a> ·
  <a href="https://github.com/GhaylStack/ghayl-pilot/releases/tag/v1.2.0">ملاحظات الإصدار</a>
</p>

<p align="center">
  <a href="https://github.com/GhaylStack/ghayl-pilot/actions/workflows/dashboard.yml"><img alt="GhaylStack Dashboard" src="https://github.com/GhaylStack/ghayl-pilot/actions/workflows/dashboard.yml/badge.svg?branch=main"></a>
  <a href="https://github.com/GhaylStack/ghayl-pilot/actions/workflows/ci.yml"><img alt="فحوص المنتج الآلية" src="https://github.com/GhaylStack/ghayl-pilot/actions/workflows/ci.yml/badge.svg?branch=main"></a>
</p>

<div dir="rtl">

## استكشف بايلوت · الإصدار <bdi>1.2.0</bdi>

[جرّب خطوات القراءة](https://ghaylstack.github.io/ghayl-pilot/demo.html?lang=ar&mode=steps) أو نزّل **Ghayl-Pilot.html** وافتحه دون اتصال. [بصمة التحقق من التطبيق](https://github.com/GhaylStack/ghayl-pilot/releases/download/v1.2.0/Ghayl-Pilot.html.sha256).

[![مكتبة الأوامر ومراجعة الخطوات ومحاكاة المتصفح بالمظهر الفاتح](branding/showcase/pilot-ar.png)](branding/showcase/pilot-ar.png)

[المظهر الداكن بالإنجليزية](branding/showcase/pilot-en.png) · [عرض الهاتف بالعربية](branding/showcase/pilot-ar-mobile.png) · [عرض الهاتف بالإنجليزية](branding/showcase/pilot-en-mobile.png) · [البداية السريعة](START-HERE.md) · [نتائج الاختبارات](docs/TEST-EVIDENCE.md) · [القيود المعروفة](KNOWN-LIMITATIONS.md)

### جرّب قراءة صفحة

1. افتح «خطوات» واختر «تصفّح وقراءة». اضغط الخطوة الأخيرة. تعرض المحاكاة تكبيرًا بنسبة ١١٠٪ وموضع قراءة عند ٥٥٪.
2. ابحث في المكتبة عن «التبويب» أو اكتب «next». أضف «التبويب التالي» ثم قدّمه ليصبح قبل التمرير. اختر خطوة التمرير من جديد. لاحظ أن للتبويب الثاني تكبيره وموضع قراءته المستقلّين.
3. احذف خطوة أو عدّل النص ثم اضغط Ctrl+Enter لتكرار المراجعة. إذا لم يفهم بايلوت سطرًا واحدًا يرفض القائمة كاملة. الأرقام في المحاكاة توضيحية.

### كيف يعمل بايلوت؟

~~~mermaid
flowchart RL
  A[أمر عربي أو إنجليزي] --> B[تحليل محلي]
  B --> C[المحاكاة ولوحة غيل]
  B --> D[أدوات MCP للقراءة]
  B --> E[جلسة تحكم اختيارية]
  E --> F[موافقة لمرة واحدة]
  F --> G[محوّل النظام]
~~~

## جرّب أمرًا دون اتصال

نزّل ملف `Ghayl-Pilot.html` وافتحه في متصفح حديث. يعمل التطبيق المستقل دون حساب أو تثبيت أو نموذج ذكاء اصطناعي. تقتصر التجربة العامة والملف المستقل على المعاينة والإرشاد.

| اكتب | النتيجة المتوقعة |
|---|---|
| افتح التنزيلات | يعرض وضع «الأوامر» طلب فتح مجلد التنزيلات. |
| التبويب التالي | يشرح وضع «الإرشاد» اختصار المتصفح Ctrl+Tab. |
| نزّل شوي | يعرض وضع «الأوامر» التمرير للأسفل خطوة واحدة. |
| اكتب مرحبًا | يعرض بايلوت معاينة فقط ولا يُدخل النص في تطبيق آخر. |

اختر «خطوات» واكتب أمرًا واحدًا في كل سطر، ثم اضغط «راجع». إذا تعذّر فهم أحد الأوامر، يحدّد بايلوت السطر ويرفض المجموعة. بعد نجاح المراجعة، اختر أي خطوة لعرض تفاصيلها.

~~~text
افتح المتصفح
كبّر الصفحة
نزّل شوي
~~~

## أضف بايلوت إلى لوحة تحكم غيل

ضع نسخة نظيفة من [غيل ستاك 1.1.0](https://github.com/GhaylStack/ghaylstack/tree/v1.1.0) في مجلد اسمه `ghaylstack` بجوار مجلد `ghayl-pilot-1.2.0` بعد فك ضغط الحزمة. استخدم Node.js 24 من داخل مجلد بايلوت. يفحص الأمر الأول توافق النسخة. إذا نجح الفحص، شغّل الأمر الثاني لتعديل ملفات غيل ستاك.

<div dir="ltr">

~~~sh
node stack/install.mjs ../ghaylstack --check
node stack/install.mjs ../ghaylstack
~~~

</div>

[شغّل غيل ستاك بالطريقة المعتادة](https://github.com/GhaylStack/ghaylstack/blob/v1.1.0/README.ar.md). سجّل الدخول بحساب يملك صلاحية `Permissions.Dashboard.View`، ثم اختر «غيل بايلوت» من القائمة الجانبية على المسار `/pilot`. تظهر الصفحة بهوية مؤسستك ولغة لوحة التحكم.

اختر «اقرأ صفحة» لتجربة الأوامر الثلاثة أعلاه. يمكنك مراجعة أمر واحد إلى خمسة أوامر محليًا داخل المتصفح. لا ترسل نص الأوامر إلى الخادم ولا تنفّذها على الحاسوب. راجع [دليل الدمج](stack/README.md) لخطوات الإعداد والتحقق.

## شغّل جلسة محلية

لتجربة سطر الأوامر والخادم المحلي، استخدم Node.js 24 أو إصدارًا متوافقًا بدءًا من 22.13. شغّل الأمرين من مجلد بايلوت بعد فك الضغط. لا تحتاج إلى تثبيت حزم npm للأوامر الأساسية.

<div dir="ltr">

~~~sh
node src/cli.mjs "افتح التنزيلات"
node src/server.mjs
~~~

</div>

افتح الرابط الذي يظهر في الطرفية على الجهاز نفسه واحتفظ به لنفسك. تبدأ الجلسة في وضع المعاينة. لإيقاف الخادم اضغط Ctrl+C في الطرفية.

تتيح [أدوات MCP للقراءة فقط](docs/ar/GUIDE.md) معاينة أمر أو مجموعة خطوات دون الوصول إلى سطح المكتب أو الميكروفون أو الشاشة.

### الميزات التجريبية

- **التحكم بسطح المكتب** يحتاج إلى تفعيل منفصل وموافقة على كل إجراء. تحقّق من النتيجة في التطبيق المقصود. لا يميّز فحص النافذة بين التبويبات ولا يمنع كل تغيّر في التركيز. لا يتاح التمرير بالعجلة على macOS، ولا إدخال لوحة المفاتيح أو العجلة في Wayland.
- **الصوت والإرشاد بالصور واقتراح الخطوات** تحتاج إلى إعداد خدمات Whisper أو Ollama المحلية ونماذج متوافقة بحسب الميزة. يمكنك تعديل النص المفرّغ من الصوت واختيار الصورة بنفسك. لا يلتقط بايلوت الشاشة باستمرار.

يتطلّب التحكم بخادم ويندوز توفّر الاختصار Ctrl+Alt+F9. اضغطه لتعطيل التحكم طوال الجلسة. لا يشمل الاختصار سطر الأوامر المستقل والأنظمة الأخرى. لا يتوفر مثبّت موقّع أو تحكم تلقائي في الخلفية. اقرأ [دليل التشغيل](docs/ar/GUIDE.md) قبل تفعيل التحكم بالجهاز.

[ابدأ هنا](START-HERE.md) · [خطة التطوير](docs/ar/PLAN.md) · [بيئة التطوير](DEVELOPMENT.md) · [المساهمة](CONTRIBUTING.md) · [فحوص الإصدار](RELEASE-CHECKLIST.md) · [الأمان](SECURITY.md)

</div>
