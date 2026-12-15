# Development · التطوير

Use Node.js 24. Core and test code use built-ins only. Work from the repository root.

~~~sh
node --test
node scripts/build-preview.mjs
node src/cli.mjs "نزّل شوي"
node src/server.mjs
~~~

| Boundary | Files | Invariant |
|---|---|---|
| Intent | src/commands.mjs, src/core.mjs, src/sequence.mjs | One validated intent at a time. Sequences preview up to five. No shell interpolation |
| Approval | src/control.mjs, src/server.mjs | One ticket, one action, optional target captured on the server |
| Dispatch | src/windows.mjs, src/windows.ps1, src/unix.mjs | Validate again before dispatch, no fallback to arbitrary input |
| Models | src/local-ai.mjs | Fixed loopback endpoints, size and time limits, no model execution |
| MCP | src/mcp.mjs | Stdio JSON-RPC, no device adapters |
| User interface | web/ | Separate guidance, preview, control and model paths |
| Distribution | site/, scripts/ | Static site, offline preview and reproducible source archive |

Run `python3 scripts/package.py` with Python 3.11+ on a clean tree to create dist/site and the source ZIP. Generated website downloads live in the Pages build only. Do not hand-edit the bundled preview. The CI job uses mocked OS APIs, not a real desktop. To qualify a new driver, record the OS version, a synthetic target, expected and actual state, cancellation and target-switch results.

للتطوير، شغّل الاختبارات ثم أعد توليد المعاينة. تحقّق من الأوامر على نافذة تجريبية ومن رفضها عند تغيير النافذة، ووثّق النتائج لكل نظام على حدة.
