# John Alwin Pamintuan’s personal site

One static Astro build serves [Projects](https://alwinpamintuan.github.io/) and the [résumé](https://alwinpamintuan.github.io/resume/). The apps keep their own repositories and deployments.

## Quick start

Use Node 24 and npm.

```sh
npm ci
npx playwright install chromium
npm run dev
```

Open the dev server at `/` for Projects and `/resume/` for the résumé. To test PDF and Word downloads, [build and preview the site](#build-and-test).

Run `npm run format` to format source files and `npm run format:check` to run the same check as CI. Both commands leave YAML, public assets and generated files alone.

## Add a project

1. Save a screenshot under `public/previews/`.
2. Add a file like `src/content/projects/my-tool.yml`. Use lowercase letters, numbers and hyphens in the filename.
3. Run `npm run check` and inspect the layout.

```yaml
title: My tool
description: Describe what someone can do with it.
url: https://example.org/my-tool/
order: 3
preview:
  image: /previews/my-tool.webp
  alt: Describe the screenshot
```

The grid discovers files automatically. Smaller order values come first. The default is 100 and ties use the filename. Set `visible: false` to hide a project. The résumé link sits below the grid and uses the same layout as the link back to Projects.

The first two projects get priority loading and the largest cards in the four-project layout. The **Preview** button opens a screenshot in a native popover. Its link defaults to **Open app**. Use `action: Explore` for a product site like Perable or `action: Try` for an interactive demo like QR Snip. The build reads the image dimensions so the popover can reserve space before the screenshot loads.

By default the card and popover share `preview.image`. Set `preview.card` to a separate crop for the grid and `preview.hover` to a matching screenshot of the app in use. An optional `preview.accent` such as `"#141e38"` keeps the crop centered on a colored backdrop instead of filling the card.

Set `preview.video` to a silent WebM clip to play a demo once per pointer hover. Moving away stops playback. Keyboard focus, reduced motion and browsers without video support use the second screenshot.

### Refresh the project previews

Run `npm run capture:previews` to refresh all demos or `npm run capture:previews -- qr-snip` to refresh one project by filename stem. The [capture script](scripts/capture-previews.ts) opens each public URL in a fresh Playwright session, tests keys in I/O, draws a winner from Raffler’s sample names, scrolls through Perable’s introduction with the Philippine locale and replays QR Snip’s sample scan. The winner can change between runs. It uses Playwright’s FFmpeg to encode the clips. Set `FFMPEG_PATH` to use another installation. Review the WebP and WebM files in `public/previews/` before committing them. Builds and visitors use those local files and never run the capture script.

To automate another project, add a capture function and register its YAML filename stem in the script. Projects with manually supplied screenshots need no script changes.

Edit the homepage introduction and the two cards linking Projects and Résumé in [home.yml](src/content/home.yml). Edit the name, role, contact details, career entries, skills, credentials and export profiles in [resume.yml](src/content/resume.yml). See the [résumé guide](docs/content-guide.md) for examples and document settings.

## Motion and accessibility

Shared timings and easing live in [site-tokens.css](src/styles/site-tokens.css). Keep keyboard navigation and disclosure changes immediate. Only apply hover movement on fine pointers that support hover. With reduced motion enabled, keep focus and color feedback visible and skip movement, smooth scrolling and page transitions.

The [motion tests](tests/browser/motion.spec.ts) cover the Manila clock at midnight, keyboard navigation, screenshot previews and the split download button.

## Build and test

```sh
npm run build
npm test
npm run audit
npm run preview
```

The build runs Astro and TypeScript checks, validates YAML, generates HTML and exports PDF and Word files to `dist/resume/downloads/`. Both formats are public. The document route at `/resume/resume/` remains available for the exporter and old bookmarks. The primary download links directly to the PDF.

Playwright uses port `4322` and builds test fixtures under `work/`. A [test-only Astro configuration](tests/fixtures/astro.config.mjs) supplies eleven projects to exercise both grid breakpoints. Run `npm run test:integration` for the cross-page journey alone.

The npm overrides for SVGO pin patched selector dependencies while its declared ranges exclude those versions. Recheck the overrides when updating Astro or SVGO. Run `npm ci`, `npm audit` and the build and test commands above before removing them.

`npm run audit` checks Projects, the résumé and visible showcases with mobile Lighthouse and enforces a 30 KiB compressed JavaScript budget. Run `npm run audit -- --live` after deployment to check the same pages on GitHub Pages. Both commands save HTML and JSON reports under `work/audits/`.

## Deployment

Set the Pages source to **GitHub Actions**. The [deployment workflow](.github/workflows/deploy.yml) builds and tests pull requests and pushes to `main`. After checks pass on `main`, it publishes `dist/` to GitHub Pages.

Verify [Projects](https://alwinpamintuan.github.io/), the [résumé](https://alwinpamintuan.github.io/resume/) and both download formats after deployment.
