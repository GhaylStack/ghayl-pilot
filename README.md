<h1 align="center">Ghayl Pilot</h1>
<p align="center"><a href="https://github.com/GhaylStack/ghayl-pilot/releases/tag/v1.0.0">Official release 1.0.0</a> · <a href="https://ghaylstack.github.io/ghayl-pilot/docs/en/">Handbook</a> · <a href="https://github.com/GhaylStack/ghayl-pilot/releases/download/v1.0.0/ghayl-pilot-1.0.0-source.zip.sha256">SHA-256</a></p>
<p align="center"><strong>Desktop commands in Arabic and English</strong><br>
Preview an action, learn the shortcut or approve one step on your computer.</p>
<p align="center">
<a href="README.ar.md">العربية</a> · <a href="https://ghaylstack.github.io/ghayl-pilot/index.en.html">Product tour</a> · <a href="https://ghaylstack.github.io/ghayl-pilot/demo.html?lang=en">Try the preview</a> · <a href="https://github.com/GhaylStack/ghayl-pilot/releases">Releases</a> · <a href="https://github.com/GhaylStack/ghayl-pilot/releases/download/v1.0.0/ghayl-pilot-1.0.0-source.zip">Source ZIP</a>
</p>

## Start in one minute

Open [Ghayl-Pilot.html](https://github.com/GhaylStack/ghayl-pilot/releases/download/v1.0.0/Ghayl-Pilot.html) **after downloading it** for offline commands and guidance. Or use Node.js 24 (minimum 22.13) from the extracted project directory. No npm dependencies or account are required for the core.

~~~sh
node src/cli.mjs "open downloads"
node src/server.mjs
~~~

Open the private loopback URL printed in the terminal. The default session previews commands. Stop the process with Ctrl+C. For explicit, experimental desktop input follow the [operator guide](docs/en/GUIDE.md).

| Try | What Pilot understands |
|---|---|
| `افتح الحاسبة` | Open the calculator |
| `نزّل شوي` | Scroll down one notch |
| `next tab` | Switch to the next tab |
| `zoom out` | Reduce zoom |
| `type Hello` | Preview only. Pilot never sends the text to another app |

## Review several steps offline

Select **Steps**. Enter one supported command per line, up to five. Use **Review** and choose one step at a time. Pilot rejects the entire sequence if any line is unsupported. No model is needed.

~~~text
open browser
zoom in
scroll down a bit
~~~

## What 1.0.0 includes

- Local command parsing, bilingual guidance, editable voice transcripts, optional image questions and up to five suggested steps reviewed individually.
- Optional local Whisper and Ollama connectors. Each needs a separate service and compatible model. No continuous screen capture.
- A read-only MCP server for command and sequence previews. It cannot access the desktop or send input.
- Experimental Windows, macOS and Linux desktop adapters. Window checks reduce focus mistakes but cannot eliminate timing races. Verify the result yourself. macOS wheel input and Wayland keyboard or wheel input are unavailable.

**Release 1.0.0** covers the offline app, local text commands, step review, guidance and read-only MCP. Desktop control, speech and model features are opt-in experiments. There is no signed installer, system-wide stop shortcut or autonomous background control. The browser preview cannot control your computer.

[Quick start](START-HERE.md) · [Operator guide](docs/en/GUIDE.md) · [Delivery plan](docs/en/PLAN.md) · [Development](DEVELOPMENT.md) · [Checks](RELEASE-CHECKLIST.md) · [Security](SECURITY.md)
