# Ghayl Pilot desktop roadmap

The following is the original desktop qualification plan. The official 1.0.0 application ships offline commands, sequence review, guidance and read-only MCP. Desktop and model integrations are still experimental. The milestones below apply to the path toward a fully qualified desktop edition.

Target a standalone `GhaylStack/ghayl-pilot` repository. The first acceptance exercise is opening the correct app from an Arabic command on Windows, cancelling a second request and distinguishing a dispatched request from a verified result. The macOS and Linux adapters stay experimental until each has its own results.

## Architecture and scope

A local grammar handles common Arabic, Gulf Arabic and English commands. Voice produces editable text. A manually selected image returns guidance only. Preview, guidance and the read-only MCP surface cannot submit device input. The optional control path creates a one-use ticket with a 30-second expiry, dispatches a fixed action after approval and reports dispatch only. No general clicks, autonomous background work, arbitrary script execution or signed installers are included in 0.1.0.

## Proposed work packages

Estimates are engineering days, conditional on test hardware. Phases may overlap. These are acceptance targets, not measured results.

| Version | Lead | Days | Evidence required |
|---|---|---:|---|
| 0.1 | Platform | 2–3 | Independent repository, three-OS checks, reproducible preview, passing parser, consent, MCP and connector tests |
| 0.2 | Desktop + QA | 5–7 | Windows focus binding and revalidation, global stop, verified outcomes on 50 tasks without elevation |
| 0.3 | Speech + Arabic QA | 4–6 | 120 consented utterances across Modern Standard Arabic, Omani Arabic and English. Publish intent accuracy, rejections and latency per group |
| 0.4 | Vision + UX | 5–7 | App-scoped capture with a visible stop control. Resolve accessibility elements before vision. Evaluate on 30 synthetic screens |
| 0.5 | Agent + product security | 6–9 | Bounded multi-step plans with postconditions, renewed consent on target changes and one background fixture. No payments, deletion or password entry |
| 0.6 | Desktop | 5–8 | Independently exercise macOS and Linux X11. Document Wayland limits. Hide unsupported actions |
| 1.0 | Release + docs | 4–6 | Signed packages where certificates are available, SHA-256, clean install/removal, rollback, bilingual documentation and directory listing |

## Launch gates

- No unauthorized dispatch in replay, focus switch, cancellation, expiry, image injection and connection loss tests. Block control releases on any failure.
- Match intent and arguments for at least 95% of supported texts and 90% of voice samples per language group. Include 60 out-of-scope negative cases.
- Confirm 48 of 50 task outcomes on each advertised OS by inspecting application state before and after. A successful process exit does not count on its own.
- Exercise the global stop 100 times across stages. Target p95 below 250 ms and zero new inputs after stop acknowledgement.
- Run the local path with external networking disabled. Audit logs for content. Use only synthetic or explicitly consented material.
- Verify keyboard use, both text directions and themes, 200% zoom and 375px widths.

## First backlog and integration

GP-01 three-platform CI, GP-02 bind and recheck the intended window, GP-03 global stop and verified launch, GP-04 multilingual confusion matrix, GP-05 real offline model validation, GP-06 agent isolation and untrusted image tests, GP-07 download integrity and fresh-machine installation. GP-01 through GP-03 block expansion of input control.

Use short-lived branches and reviewed pull requests. Update the GhaylStack directory generator and bilingual profile only after the download is tested. Hold a faulty build, preserve the previous version and document impact. See the [Arabic plan](../ar/PLAN.md) for the detailed backlog.
