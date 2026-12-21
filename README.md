<p align="center">
  <img src="assets/icons/icon-128.png" width="72" height="72" alt="">
</p>
<h1 align="center">Manga Scroll Controller</h1>
<p align="center"><strong>Read at your own pace.</strong> Click, hold, use your own keys, or scroll hands-free.</p>
<p align="center">
  <a href="https://mobin14012.github.io/manga-scroll-controller/">Website &amp; demo</a> ·
  <a href="https://github.com/mobin14012/manga-scroll-controller/releases/latest">Download</a> ·
  <a href="#install-in-chrome-or-brave">Install</a> ·
  <a href="#use-the-controller">Controls</a> ·
  <a href="#troubleshooting">Troubleshooting</a> ·
  <a href="TESTING.md">Test report</a>
</p>

![The floating Manga Scroll Controller over a demo comic chapter, with Up, Down, and Auto buttons](assets/readme/controller.png)

A lightweight Chrome and Brave extension for manga, webcomics, and long webpages. It scrolls the reading pane even when the site doesn’t respond to arrow keys. **No keyboard, account, or background website access required.**

## Install in Chrome or Brave

**The extension is already built. You don’t need Node.js to install it.**

1. Download the extension ZIP from the [latest GitHub release](https://github.com/mobin14012/manga-scroll-controller/releases/latest) and extract it.
2. Open `chrome://extensions/` in Chrome or `brave://extensions/` in Brave, then turn on **Developer mode**.
3. Click **Load unpacked** and select the extracted folder containing `manifest.json`. If you downloaded the whole source repository instead, select its [`dist/`](dist/) folder.
4. Pin **Manga Scroll Controller** from the browser’s Extensions menu. Open a chapter or webpage and click its toolbar icon.

Keep the installed folder in place. If you rebuild or replace it, click **Reload** on its extension card and refresh any pages where you were using it.

## Use the controller

| Control | What it does |
| --- | --- |
| **UP / DOWN** | Click for an 80 px step by default. Hold to start repeating after 350 ms, then every 100 ms. Release or move off the button to stop. |
| **AUTO** | Start or stop hands-free downward scrolling. Set the speed under **Settings → Auto scroll**. |
| **Two-line handle** | Drag the controller anywhere it fits. Its position is saved. |
| **Minus** | Collapse the controller into a small two-arrow button. Click that button to restore it. |
| **Sliders** | Open settings for speed, hold timing, appearance, and scroll mode. Changes save automatically. |
| **Toolbar icon** | Show or hide the controller in the active tab. Click it again after a full page reload or navigation. |

Readers that change chapters without reloading keep the controller on screen. Preferences are shared across tabs, while visibility is per page.

### Scroll hands-free

Click **AUTO** once and the reading area moves downward at **120 px per second** by default. Set a speed from 25–800 px/s in **Settings → Auto scroll**. Click **AUTO** again or press **Escape** to stop. Manual scroll controls or wheel movement, changing tabs, minimizing or hiding the controller, and reaching the end also stop it.

Auto scroll uses the page’s native scrollable reading area, even when your manual controls use Keyboard Compatibility or Hybrid. It does not turn chapters or scroll a canvas-only reader.

### Map your own keys

Open **Settings → Keyboard shortcuts**, click the **Scroll down** assignment, then press a key such as **I**. Set **Scroll up** the same way (for example, **K**). Click **Clear** to remove either assignment.

Mapped keys scroll at the same speed as the buttons and repeat while held if repeat is enabled. They work while the controller is on, including when minimized. Text fields keep their normal input, Tab and Escape stay available, and browser-reserved shortcuts may not reach the page.

### Scrolling modes

| Mode | When to use it |
| --- | --- |
| **Direct Scroll** (default) | Ordinary webpages and most manga readers. Uses native scrolling on the detected reading area. |
| **Keyboard Compatibility** | Reader apps that implement their own ArrowUp/ArrowDown handlers and accept synthetic keyboard events. |
| **Hybrid** | Readers that sometimes use an arrow-key handler. The extension gives the reader a short window to move before falling back to direct scrolling. |

<details>
<summary><strong>See the settings window</strong></summary>

<p align="center">
  <img src="assets/readme/settings.png" width="420" alt="Settings window showing keyboard shortcuts, auto-scroll speed, hold timing, and appearance controls.">
</p>

Choose a distance preset (30, 50, 80, 140, or 220 px) or set a custom distance from 10–1000 px. You can switch repeat off, adjust the hold delay (150–1500 ms) and interval (50–500 ms), or change the theme, opacity, and size. Smooth scrolling applies to single clicks and respects reduced motion. Hold repeats are instant.

</details>

## Privacy

The extension activates when you click its toolbar icon. It uses only `activeTab`, `scripting`, and `storage`, and keeps preferences in local extension storage. It does not request site-wide permissions, inspect input values, track reading activity, or make network requests.

## Troubleshooting

| What you see | What to do |
| --- | --- |
| The icon shows **!** or nothing appears | Hover over the icon for feedback. Retry on a regular website. Internal browser pages, extension stores, and some built-in viewers block injection. To use local `file:` pages, enable **Allow access to file URLs** on the extension card. |
| The wrong pane scrolls | Click or wheel inside the reading pane once, then try again. If the page has no native scrollable pane, try **Keyboard Compatibility** or **Hybrid**. |
| Compatibility mode does nothing | Synthetic arrow events are untrusted. They cannot substitute for physical keystrokes in the browser, trigger native keyboard scrolling, or satisfy a reader that explicitly requires trusted events. Use **Direct Scroll** if the reader is natively scrollable. |
| Hybrid seems to move too far on one site | Use **Keyboard Compatibility** if the reader eventually handles the arrow, or **Direct Scroll** otherwise. Hybrid can detect common scrolling, translated panels, and DOM replacements, but a late animation or movement inside a canvas may be invisible to it. |
| Controls disappear over a video or embedded reader | The extension runs in the top-level page. Open the reader as its own tab if possible. Cross-frame content, native video fullscreen, and some browser or website overlays sit outside the controller’s drawing area. |
| The controller is too far from your mouse | Open Settings and use **Reset position**. If it is minimized, click the two-arrow button first. |

## Build and test

Use Node.js 24 or newer for development:

```sh
npm ci
npm run typecheck
npm run build
npm test
npm run test:browsers
```

**Verified:** TypeScript, the production build, eleven unit tests, and browser runs on Chrome and Brave. Browser tests use fresh profiles and local fixtures. See [the test report](TESTING.md) for versions, coverage, and a hands-on walkthrough.

Browser executables are detected on Windows. To use another install, set `MSC_CHROME_PATH` or `MSC_BRAVE_PATH` to the executable. Set `MSC_HEADED=1` to run in visible browser windows.

## How it works

- [`src/background/service-worker.ts`](src/background/service-worker.ts) uses a toolbar action to activate or hide the controller in the current tab. It injects only into the top document, binds the initial CSS and activation to that document, and serializes changes for a tab to avoid duplicate initialization.
- [`src/content/scroll-target.ts`](src/content/scroll-target.ts) prefers an active reading area or an ancestor of the last page interaction. It falls back to the largest viable visible scroller, the root scroller, then the window. It revalidates cached targets and only rescans when necessary. The event listeners and structural observer are installed only while the controller is visible.
- [`src/content/scroll-engine.ts`](src/content/scroll-engine.ts) implements direct and hybrid movement. Hybrid checks scroll offsets and viewport geometry over 110 ms before falling back. It serializes compatibility attempts so a held button cannot accumulate fallback timers. [`keyboard-compatibility.ts`](src/content/keyboard-compatibility.ts) avoids dispatching events to editable inputs.
- [`src/content/controller.ts`](src/content/controller.ts) mounts a closed Shadow DOM and manages pointer capture, repeat cleanup, drag bounds, and fullscreen reparenting. The host is fixed and non-interactive; only the visible panel accepts pointer input.
- [`src/shared/settings.ts`](src/shared/settings.ts) validates versioned preferences in `chrome.storage.local`. Each edit writes only the keys it changes so separate settings edits do not overwrite each other.

## License

[MIT](LICENSE)
