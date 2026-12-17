# Verification · نتائج الاختبارات

## Ghayl Pilot 1.2.0-rc.1

Local checks used Windows, Node.js 26.13.1, Python 3.13 and Chromium via Playwright. The repository workflows use Node.js 24. See the [current runs](https://github.com/GhaylStack/ghayl-pilot/actions) for hosted results.

| Check | Local result | Scope |
|---|---|---|
| node --test | 133 passed | Parser, consent, synthetic OS adapters, MCP, models, server, dashboard installation and offline UI. Counts can vary by platform and optional SDK availability. |
| Stop behavior | 100 synthetic cases within the suite | Capture, approval, focus delay and dispatch. No physical latency measurement. |
| Windows | Registered Ctrl+Alt+F9 and released it on shutdown | No desktop input or live launch outcome was exercised. |
| GhaylStack v1.1.0 | 10 planned files, zero further edits on the second check | Dashboard pinned at f9c552ffd44e75c12d00747af4a31c101bb4f512. |
| Dashboard | Build passed, lint had 12 warnings and zero errors, five Chromium tests passed | Mocked authentication and service responses. Includes anonymous and denied access, RTL and English, editing and network assertions. |
| Offline | Chromium checks passed at 375 and 1280 CSS pixels | Local site, handbook, both languages, step order, removal, errors, keyboard and no HTTP requests. Mobile widths use emulation. |
| Distribution | Source and app SHA-256, ZIP contents and internal site links checked | Rebuild with the same Python and compression library to compare archive hashes. |

نجحت الاختبارات المحلية للتطبيق والتكامل. استخدمت فحوص اللوحة خدمات محاكاة، وجرى فحص عرض الهاتف داخل المتصفح. اختُبر تسجيل اختصار ويندوز، وأُجريت مئة محاولة إيقاف برمجية. لم يُقَس زمن الإيقاف على جهاز فعلي ولم تُعتمد نتائج فتح التطبيقات أو نماذج الصوت والرؤية.

## Reproduce · إعادة الاختبار

~~~sh
node --test
node scripts/build-preview.mjs
git diff --exit-code -- Ghayl-Pilot.html
python scripts/package.py
python scripts/verify.py
~~~

For Dashboard and browser prerequisites, see the [integration guide](../stack/README.md) and [workflow](../.github/workflows/dashboard.yml). For physical qualification, follow the [release checklist](../RELEASE-CHECKLIST.md) and [limitations](../KNOWN-LIMITATIONS.md).
