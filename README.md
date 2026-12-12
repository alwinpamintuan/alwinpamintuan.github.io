# John Alwin Pamintuan’s personal site

One static Astro build serves [Projects](https://alwinpamintuan.github.io/) and the [résumé](https://alwinpamintuan.github.io/resume/). The apps keep their own repositories and deployments.

## Quick start

Use Node 24 and npm.

```sh
npm ci
npx playwright install chromium
npm run dev
```

The dev server previews HTML. Run the production build and preview to check downloads.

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

For a colored backdrop, set `preview.accent` to a quoted hex value such as `"#e1e7ff"`. For a custom illustration, create `src/previews/my-tool/Preview.astro` and add `component: my-tool` under `preview`. The screenshot remains the fallback if the component is absent. Use scoped styles, keep interactions inside the card, respect reduced motion and leave navigation to `ProjectCard.astro`. The card link opens the app. Its separate Preview button shows the screenshot in a native popover. Keep custom illustrations free of nested controls. The I/O and Raffler components are examples.

Edit the homepage introduction and the two cards linking Projects and Résumé in [home.yml](src/content/home.yml). Edit the name, role, contact details, career entries, skills, credentials and export profiles in [resume.yml](src/content/resume.yml). See the [résumé guide](docs/content-guide.md) for examples and document settings.

## Build and test

```sh
npm run build
npm test
npm run preview
```

The build runs Astro and TypeScript checks, validates YAML, generates HTML and exports PDF and Word files to `dist/resume/downloads/`. Both formats are public. The document route at `/resume/resume/` remains available for the exporter and old bookmarks. The primary download links directly to the PDF.

The browser suite uses port 4322 and builds sample fixtures outside the deployable directory. It checks keyboard access, themes, reflow, desktop height, links, accessibility and document contents. Run `npm run test:integration` for the cross-page journey alone.

## Deployment

GitHub Actions builds and tests this repository on pull requests. The main branch workflow publishes only `dist/`. No sibling checkout is required.

For the first cutover, keep the previous résumé workflow disabled. After publishing the unified build, check the live `/resume/` page and both download URLs. If GitHub Pages still serves the old project site at that path, unpublish that old Pages site once the new build is ready. Disabling a workflow leaves its last published site online. Keep the old repository for history and rollback.
