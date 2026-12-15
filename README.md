<p align="center">
  <a href="https://ghaylstack.github.io/ghayl-pilot/index.en.html"><img src="branding/cover.svg" width="100%" alt="Ghayl Pilot — Desktop commands in Arabic and English"></a>
</p>

<p align="center"><strong>Preview a desktop command and learn its shortcut.</strong><br>
Type <bdi dir="rtl">نزّل شوي</bdi> or <code>scroll down a bit</code>. Ghayl Pilot shows how far the page would scroll. Review up to five steps on your computer or in the GhaylStack dashboard.</p>

<p align="center">
  <a href="https://ghaylstack.github.io/ghayl-pilot/demo.html?lang=en"><strong>Try in your browser</strong></a> ·
  <a href="https://github.com/GhaylStack/ghayl-pilot/releases/download/v1.1.0/Ghayl-Pilot.html"><strong>Download the offline app</strong></a> ·
  <a href="https://github.com/GhaylStack/ghayl-pilot/releases/download/v1.1.0/ghayl-pilot-1.1.0-source.zip"><strong>Source ZIP · v1.1.0</strong></a> ·
  <a href="https://github.com/GhaylStack/ghayl-pilot/releases/download/v1.1.0/ghayl-pilot-1.1.0-source.zip.sha256">ZIP SHA-256</a>
</p>

<p align="center">
  <a href="README.ar.md" lang="ar" dir="rtl">العربية</a> ·
  <a href="https://ghaylstack.github.io/ghayl-pilot/index.en.html">Product tour</a> ·
  <a href="https://ghaylstack.github.io/ghayl-pilot/docs/en/">Handbook</a> ·
  <a href="stack/README.md">Dashboard setup</a> ·
  <a href="https://github.com/GhaylStack/ghayl-pilot/releases/tag/v1.1.0">Release notes</a>
</p>

<p align="center">
  <a href="https://github.com/GhaylStack/ghayl-pilot/actions/workflows/ci.yml"><img alt="Product CI" src="https://github.com/GhaylStack/ghayl-pilot/actions/workflows/ci.yml/badge.svg?branch=main"></a>
</p>

## Try a command offline

Open the downloaded `Ghayl-Pilot.html` in a modern browser. Choose **English** if needed. The standalone app works without an account, installation or model. Both the public demo and the offline file are for preview and guidance only.

| Enter | What to expect |
|---|---|
| `open downloads` | **Commands** identifies the Downloads folder. |
| `التبويب التالي` | **Guide** shows the browser shortcut Ctrl+Tab. |
| `نزّل شوي` | **Commands** shows one downward scroll step. |
| `type Hello` | A preview only. Pilot never types into another app. |

In **Steps**, enter one command per line and select **Review**. If any line is unsupported, Pilot identifies it and rejects the list. Select a valid step to see its details.

~~~text
open browser
zoom in
scroll down a bit
~~~

## Add Pilot to the GhaylStack dashboard

Use a clean [GhaylStack v1.1.0 checkout](https://github.com/GhaylStack/ghaylstack/tree/v1.1.0) named `ghaylstack` alongside the extracted `ghayl-pilot-1.1.0` directory. With Node.js 24, run the compatibility check from the Pilot directory. If it passes, run the second command to update the GhaylStack source.

~~~sh
node stack/install.mjs ../ghaylstack --check
node stack/install.mjs ../ghaylstack
~~~

Start [GhaylStack as usual](https://github.com/GhaylStack/ghaylstack/blob/v1.1.0/README.md). Sign in with `Permissions.Dashboard.View` and open **Ghayl Pilot** in the sidebar at `/pilot`. The page uses the tenant’s branding and the dashboard language.

Select **Read a page** to try the three commands above. The dashboard reviews one to five commands locally in the browser. It never transmits the command text or executes desktop actions. See the [integration guide](stack/README.md) for setup and checks.

## Run locally

For the CLI and local server, use Node.js 24 (minimum 22.13) in the extracted Pilot directory. The core needs no npm packages.

~~~sh
node src/cli.mjs "open downloads"
node src/server.mjs
~~~

Open the private URL printed in the terminal on the same computer. Keep the URL private. The server starts in preview mode. Press Ctrl+C in the terminal to stop it.

The [read-only MCP tools](docs/en/GUIDE.md#mcp) expose command and sequence previews without desktop, microphone or screen access.

### Experimental features

- **Desktop control** requires a separate opt-in session and approval for each action. Check the result in the target app. Window checks cannot distinguish tabs or eliminate every focus change. macOS wheel input and Wayland keyboard and wheel input are unavailable.
- **Voice, image guidance and suggested steps** need separately configured local Whisper or Ollama services and compatible models. You can edit the transcript and choose which image to share. Pilot never captures the screen continuously.

There is no signed installer, system-wide stop shortcut or autonomous background control. Read the [operator guide](docs/en/GUIDE.md) before enabling desktop input.

[Quick start](START-HERE.md) · [Roadmap](docs/en/PLAN.md) · [Development](DEVELOPMENT.md) · [Contributing](CONTRIBUTING.md) · [Release checks](RELEASE-CHECKLIST.md) · [Security](SECURITY.md)
