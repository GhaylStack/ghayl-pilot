<h1 align="center">Ghayl Pilot</h1>
<p align="center"><strong>Desktop commands in Arabic and English</strong><br>
Preview an action, learn the shortcut or approve one step on your computer.</p>
<p align="center">
<a href="README.ar.md">العربية</a> · <a href="https://ghaylstack.github.io/ghayl-pilot/index.en.html">Product tour</a> · <a href="https://ghaylstack.github.io/ghayl-pilot/demo.html?lang=en">Try the preview</a> · <a href="https://github.com/GhaylStack/ghayl-pilot/releases">Releases</a> · <a href="https://github.com/GhaylStack/ghayl-pilot/archive/refs/heads/main.zip">Source ZIP</a>
</p>

## Start in one minute

Open [Ghayl-Pilot-Preview.html](Ghayl-Pilot-Preview.html) **after downloading it** for offline commands and guidance. Or use Node.js 24 (minimum 22.13) from the extracted project directory. No npm dependencies or account are required for the core.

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

## What 0.1.0 includes

- Local command parsing, bilingual guidance, editable voice transcripts, optional image questions and up to five suggested steps reviewed individually.
- Optional local Whisper and Ollama connectors. Each needs a separate service and compatible model. No continuous screen capture.
- A read-only MCP server for command previews. It cannot access the desktop or send input.
- Experimental Windows, macOS and Linux desktop adapters. Window checks reduce focus mistakes but cannot eliminate timing races. Verify the result yourself. macOS wheel input and Wayland keyboard or wheel input are unavailable.

This is a **developer preview distributed as source**. There is no signed installer, system-wide stop shortcut or autonomous background control. The browser preview cannot control your computer.

[Quick start](START-HERE.md) · [Operator guide](docs/en/GUIDE.md) · [Delivery plan](docs/en/PLAN.md) · [Development](DEVELOPMENT.md) · [Checks](RELEASE-CHECKLIST.md) · [Security](SECURITY.md)
