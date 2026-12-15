# Release checks · فحوص الإصدار

## Source preview 0.1.0

- [x] Local parser fixtures cover 120 authored commands and 60 refusals. No voice accuracy is inferred.
- [x] Consent expiry, replay, cancellation, target mismatch and synthetic platform behavior covered.
- [x] Read-only MCP, local model contracts, error handling and offline preview generation exercised.
- [ ] Record results on physical Windows, macOS and Linux desktops.
- [ ] Exercise live Whisper and Ollama with consented samples and networking disabled.
- [ ] Validate global stop, app-scoped capture, task postconditions and signed installers before a stable desktop release.

## Publication procedure

1. Run the test matrix and rebuild the preview. Compare the generated HTML with the tracked file.
2. Build the source archive from a clean tree. Unpack it in a new directory, verify the checksum, run the tests again and inspect Arabic and English links.
3. Publish the matching tag as a developer preview. Include the exact limitations and a link to the source checksum. Check the download and both Pages entry points.
4. If a release fails, mark it unavailable, restore the previous verified static site and document affected builds. Preserve the history.

نسخة المصدر تجريبية. تبقى اختبارات الأجهزة والنماذج الفعلية والتوقيع متطلبات للإصدار المستقر.
