# Operator guide

Start with [local setup](../../START-HERE.md). The offline HTML file and the public demo parse text and offer guidance. The Node session adds optional integrations. The eight most recent command summaries live in page memory. Dictation content is left out of the history.

## Commands

| Try | Limits |
|---|---|
| open calculator, open downloads, open files, open browser | Fixed targets only. Browser means Edge on Windows and Safari on macOS |
| scroll up 2, scroll down a bit | 1–10 notches. The OS controls the distance |
| next tab, previous tab, zoom in, zoom out | Shortcuts for the selected window |
| type Hello | Preview only |
| stop, help | No desktop input |

## Review steps locally

Choose **Steps**, enter one command per line and select **Review**. Up to five open, tab, scroll or zoom commands can be checked together. The whole list is rejected if any command fails. Select a step to preview it. There is no batch execution. The optional AI plan uses a separate model.

In Steps, search for “zoom” in the library and choose an entry to append it. Press Ctrl+Enter to review. Select a step to reorder or remove it. Three sample tabs each keep their own zoom and reading position, starting halfway down the page. The figures are illustrative. Browser shortcuts return to the sample browser after a folder or calculator example.

## Experimental opt-in control

Use an ordinary account, a test window and non-sensitive data. Stop the preview process first. Run the following and open the new private URL on the same computer. Its fragment contains a session token.

~~~sh
node src/server.mjs --control
~~~

1. Preview “open calculator”, choose **Review action** and then **Allow once** within 30 seconds. Opening an application dispatches immediately upon approval.
2. For shortcuts or scrolling, select the intended window within four seconds after **Review action**. Keep it focused until capture completes. Return to Pilot to approve, then return to that same window within four seconds. For scrolling, place the pointer over it. A mismatch blocks input. The check cannot distinguish tabs in one window or eliminate last-instant focus changes.
3. Use Cancel or Esc while Pilot has focus. Ctrl+C in the terminal stops the server. On Windows, Ctrl+Alt+F9 disables server control from any window and cancels pending approvals. If registration fails or the listener exits, preview remains available. Restart the server to request control again. This shortcut excludes standalone CLI commands and other operating systems. A matching foreground process after launch cannot confirm a folder or tab. Input already sent cannot be recalled.
4. Check the actual result in the application before repeating. Dispatch is not visual verification.

Alternatively run `node src/cli.mjs --execute "open calculator"` from an interactive terminal. Type YES when prompted. Never put private text in shell arguments.

## System requirements

- **Windows** uses Windows PowerShell under the existing script policy. If blocked, stay in preview and consult your administrator. Do not elevate Pilot.
- **macOS** uses System Events, Automation and Accessibility permissions. Focus checks require a standard visible window. Wheel input is unavailable. Zoom shortcuts can depend on keyboard layout.
- **Linux** input requires X11 and xdotool. Some clients ignore synthetic events. Folder launches use xdg-open. Applications vary by distribution. Wayland keyboard and wheel input are unavailable.

## Optional experimental model services

Pilot does not download models or audio engines. Use trusted local services and check their own logging and network settings. Start the Ollama process with `OLLAMA_NO_CLOUD=1` and have local weights available before use.

| Feature | Local configuration | Interaction |
|---|---|---|
| Voice | Multilingual Whisper server on `127.0.0.1:8178/v1/audio/transcriptions`, multipart WAV input and JSON text field | Pick the UI language, press the mic and stop with the square. Recording ends at 25 seconds. A modern browser converts the clip to 16 kHz mono WAV. Review the transcript |
| Task planning | Ollama at `127.0.0.1:11434`, default `qwen2.5:3b`, override with `GHAYL_PLANNER_MODEL` | Ask “open browser then zoom in”. Review one to five proposed steps individually. The model can misunderstand |
| Image help | Same Ollama endpoint, default `qwen2.5vl:3b`, override with `GHAYL_VISION_MODEL` | Select a redacted PNG up to 3 MiB and 16,777,216 pixels. Guidance only. No automatic capture |

## MCP

Configure an stdio client with an absolute path. The server provides `pilot_capabilities`, `pilot_preview` for a single command and `pilot_plan` for up to five newline-separated commands in the `text` field. It has no execution, screen, or microphone tool. Do not submit secrets to an external client.

~~~toml
[mcp_servers.ghayl_pilot]
command = "node"
args = ["C:/Ghayl/ghayl-pilot/src/mcp.mjs"]
~~~

[Project home](../../README.md) · [Roadmap](PLAN.md)
