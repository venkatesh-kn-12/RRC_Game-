# C · Local extension

Run npm run extension to bundle the worker and local WASM. Follow [the consent and test procedure](../extension/README.md) for installation in a disposable development profile. On a built copy served by npm run play, generate the Python fixture with npm run evaluate:ppo -- parity and run npm run e2e:extension. Set CHROME_CHANNEL to msedge to repeat in Edge.

The extension accepts an independent ONNX and metadata pair, checks it in a dedicated worker and uses only the cooperating page's observation interface. The manifest requests activeTab and scripting. The browser grants tab access on a toolbar click. No bridge is injected until the user confirms the displayed origin and permission. Closing the controls or pressing Escape releases held keys. No network service is involved.

| Browser | Synthetic key transitions on oval | Max absolute difference over 1,000 observations | Lap seconds |
|---|---:|---:|---:|
| [Chrome for Testing 161](measurements/extension-chromium.json) | 36 | 2.98e-7 | 37.191667 |
| [Edge 159](measurements/extension-msedge.json) | 36 | 2.98e-7 | 37.191667 |

Both exercised the toolbar, permission gate, mock game, Escape, two-second timeout and full local lap. The mock uses key input. The oval uses the analog API alongside key events. The verification command passed lint, 30 tests, strict type checking and the production build. The separate installed Chrome 159 channel did not expose a working action or service worker in the disposable test profile. Use the manual unpacked installation procedure there. No personal profile was modified. See [Playwright's Chromium extension guidance](https://playwright.dev/docs/chrome-extensions) and [temporary tab permissions](https://developer.chrome.com/docs/extensions/develop/concepts/activeTab). Firefox was not tested for extensions. Its background execution model and the Chromium toolbar automation need separate integration. No third-party games are targeted.
