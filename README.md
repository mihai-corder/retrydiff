# RetryDiff

**Compare a passing and failing Playwright run without uploading either trace.**

[Quick start](#quick-start) · [Record a pair](#record-a-pair) · [中文](README.zh-CN.md)

![RetryDiff opens a pair of traces, jumps to an HTTP status difference and wipes between frames](docs/demo.gif)

## Quick start

Requirements: Node.js 24 and npm. No database, account or API key.

```sh
npm ci
npm run dev
```

On Windows you can also run `npm run build` after installation, then double-click `OpenRetryDiff.cmd` to launch the production preview.

Open the localhost URL in the terminal and click **Try a real example**. It loads two genuine recordings of a draft-saving test. The failing attempt gets HTTP 500, and its passing retry gets HTTP 200. The first difference points to **POST /api/save: 200 vs 500** at the click. The failed assertion comes later. Both recordings use the [bundled synthetic app](fixtures/save.spec.ts) on an intercepted test domain, not private CI data.

To compare your own runs, click **Compare my files**, choose **Passing run** and **Failing run**, then click **Compare traces**. Use **Differences** to filter the timeline, **J/K** for keyboard navigation, and **Wipe** to inspect recorded frames. The reader runs in a browser worker. No input archives, screenshots or evidence leave the browser.

### Filter and save a review brief

Filter the timeline by HTTP status, changed outcomes, unpaired steps or uncertain repeats. J / K navigate within the visible category. Review briefs are generated on-device and include only step numbers, difference categories and validated HTTP status codes. They exclude source filenames, request addresses, selectors, raw errors and screenshots. A signal is evidence, not a verified root cause.

## Record a pair

Use the same test, browser and trace format. For a test that fails then passes on retry, configure Playwright:

```ts
use: { trace: 'retain-on-failure-and-retries' },
retries: 1,
```

Download both native `trace.zip` files under the test result directories. If CI wraps them in an artifact ZIP, unpack the wrapper first. [Playwright trace modes](https://playwright.dev/docs/test-use-options#trace-modes).

## What v0.2 compares

- Ordered actions by method and target (sequence alignment, not absolute timestamps).
- Unpaired steps, changes in action/expectation success, and HTTP status changes for matched method/path occurrences near matched actions.
- Nearby captured frames in side-by-side and wipe views. No synthetic screenshot is fabricated for missing frames.
- Playback is intentionally out of scope: RetryDiff renders inert text and recorded raster images, not HTML snapshots.

**Compatibility:** v10 ZIP format, tested with Playwright **1.66.0**, Chromium, single-test artifacts. Maximum 50 MB compressed and 750 comparable actions per archive. Older or newer formats are rejected rather than guessed. HTTP request association is time-based. Repeated actions and concurrent work can be ambiguous; a signal is evidence, not a root-cause verdict. Query parameters are excluded from the method/path key.

![Compare the 200 and 500 responses beside the recorded browser frames](docs/workbench.png)

## Development

```sh
npm run build
npm test
npm run test:e2e
```

The E2E suite needs Playwright's Chromium headless shell installed into the project. On Windows PowerShell:

```powershell
$env:PLAYWRIGHT_BROWSERS_PATH='0'
npx playwright install chromium --only-shell
npm run fixtures
npm run test:e2e
```

On Bash: `PLAYWRIGHT_BROWSERS_PATH=0 npx playwright install chromium --only-shell`. Fixture generation deliberately records a flaky first attempt; it succeeds only if both original archives were kept. The distributable sample ZIPs normalize local project paths. Tests do not require an external web service.

To refresh the README animation, set `RETRYDIFF_CAPTURE=1` for the E2E suite, then run `python scripts/demo_gif.py` (Pillow required). For a production build, serve the generated `dist/` directory from a static web server. The app does not need a backend.

## Evaluate it on a real workflow

Use the [benchmark protocol](docs/benchmark.md) to measure time to the first correct clue against two official Trace Viewer tabs. No user-study or adoption results are claimed yet.

MIT · See [LICENSE](LICENSE).
