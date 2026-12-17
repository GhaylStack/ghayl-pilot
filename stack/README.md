# غيل بايلوت في لوحة غيل ستاك

تضيف الحزمة صفحة حقيقية داخل لوحة المؤسسة. تعرض الصفحة اسم المؤسسة وترث ألوانها ولغتها وشعارها من غيل ستاك. من حساب له صلاحية عرض لوحة التحكم، اختر «غيل بايلوت» من القائمة الجانبية ثم «اقرأ صفحة». تعرض الخطوات الثلاث إرشادات محلية. لا تطلب هذه الصفحة وصولًا إلى سطح المكتب أو الصوت.

## تثبيت الإضافة

1. استخدم نسخة نظيفة من [مصدر غيل ستاك 1.1.0](https://github.com/GhaylStack/ghaylstack/tree/v1.1.0) في مجلد اسمه `ghaylstack` بجوار مجلد بايلوت. أنشئ فرع عمل في نسخة غيل ستاك قبل التثبيت.
2. من مجلد بايلوت، شغّل أمر الفحص الأول ثم أمر الإضافة الثاني باستخدام Node.js 24. يعرض الفحص قائمة التغييرات دون كتابة الملفات.
3. راجع التغييرات ثم اتبع [دليل تشغيل غيل ستاك](https://github.com/GhaylStack/ghaylstack/blob/v1.1.0/README.ar.md). يحتاج المستخدم إلى `Permissions.Dashboard.View`. افتح صفحة `/pilot` من لوحة المؤسسة. لإزالة الإضافة، ارجع إلى نسخة غيل السابقة للتثبيت وأعد بناء اللوحة.

~~~sh
node stack/install.mjs ../ghaylstack --check
node stack/install.mjs ../ghaylstack
~~~

# Pilot for GhaylStack Dashboard

Use a clean [GhaylStack v1.1.0](https://github.com/GhaylStack/ghaylstack/tree/v1.1.0) checkout named `ghaylstack` beside the extracted Pilot directory. Create a working branch in the platform checkout. Run both commands above from the Pilot directory with Node.js 24. The first checks compatibility and prints planned paths. The second changes the chosen checkout. Run the check again to confirm zero outstanding changes. Review the diff, including new files, before deploying.

The installer targets the original Dashboard source layout, not a renamed template. It adds a lazy route inside the protected application shell, an entry in the shared navigation, both common locale files, the page, a typed interface, three local parser modules and browser tests. It does not change database migrations, tenant settings, passwords or package dependencies. Conflicts in expected files stop installation. To remove Pilot, restore your pre-installation source revision and rebuild the Dashboard.

Follow the [platform startup guide](https://github.com/GhaylStack/ghaylstack/blob/v1.1.0/README.md). Sign in with `Permissions.Dashboard.View`, choose **Ghayl Pilot** from the sidebar or visit `/pilot` in the organization dashboard. Choose **Read a page**. Try adding an unsupported fourth line to see the entire plan rejected. Switch languages from the dashboard controls.

## Verification

Run inside the updated `clients/dashboard` folder.

~~~sh
npm ci
npm run lint
npm run build
npx playwright install chromium
npx playwright test tests/pilot/pilot.spec.ts
~~~

Browser checks use the platform's simulated service responses for signed-in, denied and anonymous accounts. They cover English and mobile Arabic review, rejection and reset. Pilot stores command text only in component state and discards it when the user, tenant or impersonation context changes. No new privileged API or desktop actions are available in the Dashboard. A production deployment still needs the platform's usual authentication, configuration and tenant acceptance checks.

## 1.2.0-rc.1

ابحث في مكتبة الأوامر بالعربية أو الإنجليزية. أضف أمرًا أو غيّر ترتيب الخطوات أو احذف إحداها. تعرض الخطوات أرقامًا توضيحية لكل تبويب. يمسح زر المسح القائمة والبحث. عند الترقية، طبّق الإضافة على نسخة نظيفة من غيل ستاك ثم راجع الفروق مع تعديلات مؤسستك.

Search in either language, add a step, reorder or remove it. Browser steps show an illustrative per-tab state. Clear resets the search and list. For upgrades, apply the candidate to a clean platform checkout and review the diff against your existing integration. The installer refuses to overwrite edited files.
