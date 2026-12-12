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

The grid discovers files automatically. Smaller order values come first. The default is 100 and ties use the filename. Set `visible: false` to hide a project. The first two projects share the initial desktop area with the introduction and résumé. Additional rows scroll naturally.

The card opens the app. Its **Preview** button shows the screenshot in a native popover. The build reads the image dimensions so the popover can reserve space before the screenshot loads.

- For a colored backdrop, set `preview.accent` to a quoted hex value such as `"#e1e7ff"`.
- For a custom illustration, create `src/previews/my-tool/Preview.astro` and set `preview.component` to `my-tool`. The screenshot is the fallback.
- Keep illustration styles scoped and leave links and controls to [ProjectCard.astro](src/components/ProjectCard.astro). See [I/O](src/previews/io/Preview.astro) and [Raffler](src/previews/raffler/Preview.astro).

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

Playwright uses port `4322` and builds test fixtures under `work/`. Run `npm run test:integration` for the cross-page journey alone.

`npm run audit` checks Projects, the résumé and visible showcases with mobile Lighthouse and enforces a 30 KiB compressed JavaScript budget. Run `npm run audit -- --live` after deployment to check the same pages on GitHub Pages. Both commands save HTML and JSON reports under `work/audits/`.

## Deployment

Set the Pages source to **GitHub Actions**. The [deployment workflow](.github/workflows/deploy.yml) builds and tests pull requests and pushes to `main`. After checks pass on `main`, it publishes `dist/` to GitHub Pages.

Verify [Projects](https://alwinpamintuan.github.io/), the [résumé](https://alwinpamintuan.github.io/resume/) and both download formats after deployment.
