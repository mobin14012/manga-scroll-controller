# Test report

## Automated tests

The production `dist/` build passed TypeScript checking and eleven unit tests on Windows with Node.js 24.20.0. The browser suite uses temporary profiles, installs `dist/` through the browser, and invokes the toolbar action through DevTools. Pointer and keyboard input are sent through the browser, and the tests assert actual scroll offsets and persisted preferences.

| Browser installed on the test machine | Headless | Headed |
| --- | --- | --- |
| Chrome 159.0.8154.110 | 7 scenario groups passed | 7 scenario groups passed |
| Brave 159.1.101.67 | 7 scenario groups passed | 7 scenario groups passed |

Coverage in each browser:

- Toolbar activation, duplicate prevention, no injection in an inactive unrelated tab, strict page CSP, ordinary page buttons, and restricted-page badges.
- Single Up and Down; hold both directions; release, pointer departure, touch cancellation, tab switch, and hide while held.
- Long documents and images, multiple nested readers, user-selected readers, a programmatically scrollable `overflow: hidden` reader, a separate body scroller, SPA chapter replacement, and pages with no scrolling.
- Keyboard event delivery, preservation of editable focus, asynchronous keyboard movement, transformed readers, Hybrid fallback, and cancellation without late fallback when hidden.
- Custom key assignment and clearing, duplicate protection, Up and Down scrolling, hold-to-repeat, input typing, minimized use, and persistence after reload.
- Hands-free auto scroll inside nested readers, speed changes, button and Escape stops, end-of-page stop, and cleanup when hidden.
- Dragging and viewport bounds, minimize and restore after reload, separate settings window, live speed changes, show/hide, position reset, and defaults.
- Element fullscreen, browser-window fullscreen (headed), browser zoom, viewport resize, and no uncaught JavaScript exceptions in the observed browser runs.

The production manifest was checked for its three expected permissions, no host permissions, no automatic page injection, and the presence of all referenced files. The controller and settings were also visually checked from Chrome screenshots of the local fixture.

## Hands-on browser checklist

A person-operated pass in a regular browser profile and testing on live manga sites were not performed.

1. Follow [the installation steps](README.md#install-in-chrome-or-brave) in both browsers.
2. Run `npm run test:fixtures`. Open `http://127.0.0.1:4173/?kind=long`, click the extension icon, then click and hold **UP** and **DOWN**. Release while holding, drag off a held button, and switch tabs while holding. Scroll should stop in each case. Click **Ordinary page button** to check that the page remains interactive.
3. Drag the controller to each corner, minimize and restore it, and change the distance preset in Settings. Reload the tab, reopen the controller with the toolbar icon, and confirm its position, minimized state, and speed.
4. Try `?kind=nested`, `?kind=hidden`, `?kind=images`, and `?kind=spa`. On the SPA fixture, click **Next chapter** and use the same controller on the replacement reader.
5. On `?kind=nested`, use **Fullscreen reader** and also try the browser’s own fullscreen and Zoom menu. Confirm the widget stays inside the page and can still scroll.
6. On `?kind=keyboard`, compare **Keyboard Compatibility** and **Hybrid**. On `?kind=keyboard&ignore=1`, confirm **Hybrid** falls back to exactly one direct step. On `?kind=input`, focus **Notes** before clicking a controller button; the input text should remain unchanged.
7. In **Keyboard shortcuts**, assign **I** to Scroll down and **K** to Scroll up. Test tapping and holding on the page, after minimizing, and after reloading and reactivating. Focus **Notes** and confirm **I** types into the field. Clear the shortcut and confirm it no longer scrolls.
8. In **Auto scroll**, set the speed, then click **AUTO** on a long or nested page. Confirm the reader keeps moving after release and stops when clicked again, on Escape, at the end, or when hidden.
