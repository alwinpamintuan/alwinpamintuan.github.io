# John Alwin Pamintuan — Projects

A static Astro and TypeScript hub for personal projects and experiments. The apps and résumé each have their own repositories.

[Live Projects hub](https://alwinpamintuan.github.io/) · [Live résumé](https://alwinpamintuan.github.io/resume/) · [Résumé repository](https://github.com/alwinpamintuan/resume)

## Quick start

Use Node.js 24 and npm. From this checkout, run the following and open the URL Astro prints.

```sh
npm ci
npm run dev
```

## Build and test

Install Playwright Chromium before the first browser test run. On Linux, use `npx playwright install --with-deps chromium` if browser system dependencies are missing. [Playwright browser setup](https://playwright.dev/docs/browsers)

```sh
npx playwright install chromium
npm run build
npm run test:e2e
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the Astro development server. |
| `npm run check` | Run Astro's type checks. |
| `npm run build` | Run the checks and write the static site to `dist/`. |
| `npm run preview` | Serve the built Projects hub. |
| `npm run test:e2e` | Test the current hub build in Chromium. |
| `npm run preview:both` | Serve the hub and résumé builds together. |
| `npm run test:integration` | Test the journey between the two builds. |

For the browser suite, rebuild after changes and free port `4323`. It checks native link destinations, preview images, keyboard navigation, theme behavior, the no-JavaScript experience, responsive reflow, and accessibility in both themes. Playwright keeps failure screenshots and traces in `.verification/`.

Write each test around a concrete production failure. Use real builds and browser interactions with independent expected results. The suite excludes unit tests, mocks, fabricated DOM scenarios, cosmetic style assertions, copy snapshots, and screenshots without assertions. For third-party links, check the `href` and clickability. The destination's availability is outside CI.

## Update projects

1. Add or edit an entry in the catalog. Keep its ID unique and stable. Cards follow catalog order and pack automatically between the introduction and résumé. [Project catalog](src/data/projects.ts)
2. Store the preview image with its original colors, intrinsic width and height, and descriptive alt text. Set `position` only when the desktop crop needs adjusting. Compact screens show the whole image. The first preview loads eagerly and the rest load lazily. [Preview images](public/previews/)
3. Build and test the change. If the expected project links changed, update the browser suite's expected destinations. [Browser tests](tests/browser/projects.spec.ts)

The catalog also holds the introduction, résumé destination, social links, and email address. Edit career details and document exports in the [résumé repository](https://github.com/alwinpamintuan/resume).

## Review both sites locally

The examples assume the résumé checkout is at `../work`. Install its npm dependencies and Playwright Chromium from that checkout before building it.

From the Projects hub, build both sites and start the combined preview.

```sh
npm --prefix ../work run build
npm run build
npm run preview:both
```

Open [Projects](http://127.0.0.1:4323/) or [Résumé](http://127.0.0.1:4323/resume/). The preview looks for `../work/dist` by default. Set `COMPANION_DIST` if the résumé build lives elsewhere. Rebuild and refresh after changes. For live editing, run separate Astro development servers on different ports.

Stop the preview to free port `4323` before running the integration suite. The suite requires both builds and an explicit `COMPANION_DIST`. Run the following from PowerShell.

```powershell
$env:COMPANION_DIST = (Resolve-Path ../work/dist).Path
npm run test:integration
```

In Bash or Zsh, run `COMPANION_DIST="$(cd ../work/dist && pwd)" npm run test:integration`. Substitute the actual build path if needed. The suite follows links between both sites, checks the PDF and Word downloads, and verifies that the chosen theme carries across pages. The combined server maps the production home link to the local hub. Each site's own checks cover its production link destinations. [Integration test](tests/integration/journey.spec.ts)

## Shared personal site

Keep these files in sync with the résumé checkout.

- [Design tokens](src/styles/site-tokens.css), [site chrome](src/styles/site-chrome.css), and [page transitions](src/styles/site-transitions.css)
- [Site navigation](src/scripts/site-navigation.ts) and [contact footer](src/components/SiteFooter.astro)

Use self-hosted Inter for prose and IBM Plex Mono for navigation and metadata. Keep the solid paper and charcoal surfaces, cobalt links and focus rings, native links, visible focus, 44px minimum control targets, fine-pointer hover feedback, and immediate reduced-motion behavior. The introduction uses three explicit heading lines. Keep styles specific to the hub in its own stylesheet. [Font licenses](public/fonts/)

The sticky header links the owner's name home. The résumé adds navigation within its own page. Links between the sites live in the page content. The footer contains GitHub, LinkedIn, Email, and Back to top.

Both sites store the theme choice under `personal-site:theme` and migrate the older `project-index:theme` key. Follow system changes until someone makes a choice. If storage is blocked, keep that choice for the current page. With JavaScript disabled, CSS follows the system theme.

## Deployment

Set **Settings → Pages → Source** to **GitHub Actions**. The [deployment workflow](.github/workflows/deploy.yml) runs on pull requests to `main`, pushes to `main`, and manual dispatches. It builds the triggering hub revision and the résumé repository's `main`, logs both commit IDs, and runs the hub suite and cross-site journey.

A successful push to `main` or manual run on `main` publishes the hub's `dist/` at the origin root. The résumé publishes separately under `/resume/`, and project destinations keep their own paths.
