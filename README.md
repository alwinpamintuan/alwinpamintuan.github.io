# John Alwin Pamintuan’s personal site

One static Astro build serves [Projects](https://alwinpamintuan.github.io/) and the [résumé](https://alwinpamintuan.github.io/resume/). The apps keep their own repositories and deployments.

## Edit content with YAML

Routine updates only need `.yml` files and any new images or videos.

[Quick start](#quick-start) · [Add a project](#add-a-project) · [Update the résumé](#update-the-résumé) · [Check your changes](#check-your-changes)

| What you want to change | Where to edit |
| --- | --- |
| Introduction on Projects (`/`) | [`src/content/home.yml`](src/content/home.yml) → `heading`, `intro`, `location`. The heading preserves line breaks. |
| Cards linking the two pages | [`home.yml`](src/content/home.yml) → `toResume` on Projects and `toProjects` on the résumé. Each has a `heading` and `description`. |
| A card in the Projects grid | One [`src/content/projects/*.yml`](src/content/projects/) file per project, with media in [`public/previews/`](public/previews/). |
| Name, email and profile links on both pages | [`src/content/resume.yml`](src/content/resume.yml) → `profile.name`, `profile.email` and `profile.links`. |
| Résumé (`/resume/`), PDF and Word downloads | [`resume.yml`](src/content/resume.yml) → career details, `sections` and `exports`. |

The Projects grid and the résumé’s `work` list are independent. To feature an app in both places, add a card and a [résumé work entry](docs/content-guide.md#adding-projects).

## Quick start

From the repository root, use Node 24 and npm. Run the first two commands once after cloning, then use `npm run dev` for editing.

```sh
npm ci
npx playwright install chromium
npm run dev
```

Open the URL printed in the terminal. Visit `/` for Projects and `/resume/` for the résumé. Save the YAML file and refresh the page to see your changes. A [full build](#check-your-changes) regenerates the downloads.

Use spaces for indentation and match the surrounding entries. Quote dates, numeric display strings and hex colors. Keep booleans such as `false` unquoted. The schema rejects unknown keys.

## Add a project

1. Save a screenshot as `public/previews/csv-inspector.webp`. Use `/previews/csv-inspector.webp` in YAML, leaving off `public`.
2. Create `src/content/projects/csv-inspector.yml` directly in the [projects folder](src/content/projects/). The filename supplies the project ID. Use lowercase letters, digits and hyphens with the `.yml` extension.
3. Copy the example below and replace the text, HTTPS URL and image path. The grid discovers the file automatically.
4. Open `/`, check the card and its destination, then open **Preview** to inspect the full screenshot.

```yaml
title: CSV Inspector
description: Find missing values in a spreadsheet.
url: https://example.org/csv-inspector/
order: 5
preview:
  image: /previews/csv-inspector.webp
  alt: A table with missing values highlighted in the email column.
```

Only `title`, `description`, `url`, `preview.image` and `preview.alt` are required. To update a card, edit its existing file. See [`perable.yml`](src/content/projects/perable.yml) for a complete example.

| Optional field | Effect |
| --- | --- |
| `order` | Lower numbers come first. The default is `100`. Ties use the filename. The first two covers load with high priority. |
| `visible` | Defaults to `true`. Set `visible: false` to hide a card. Its YAML and media paths still need to pass validation. |
| `action` | Choose `Open` (default), `Explore` or `Try` for the preview link. |
| `preview.card` | Separate image for the grid. Defaults to `preview.image`. |
| `preview.hover` | Alternate still for hover and keyboard focus. |
| `preview.video` | Silent WebM demo, for example `/previews/csv-inspector.webm`. |
| `preview.accent` | Quoted six-digit hex color such as `"#141e38"` for the background behind an inset card image. |

Nest `card`, `hover`, `video` and `accent` under `preview` alongside `image` and `alt`. Images can use `.webp`, `.png`, `.jpg`, `.svg` or `.avif`.

## Update the résumé

Edit [`src/content/resume.yml`](src/content/resume.yml) in place. Keep `sample: false` for the published site.

| To update | Edit |
| --- | --- |
| Headline and role | `profile.summary` sets “Engineering dependable data.” and `profile.title` sets the role beneath it. The web introduction uses `introLocation` when present, then `location`. |
| Employers and promotions | Add employers under `experience` and roles under the employer’s `roles`. List the newest first. Use quoted dates such as `"2026-05"` and `end: Present` for an ongoing role. |
| Section order, headings or visibility | Reorder or relabel `sections`. Keep IDs stable. Set `visible: false` to hide a section. Empty sections disappear automatically. |
| Technical skills | Edit `expertise[].tools`. Match these names in a highlight’s `skills`, a work entry’s `technologies` or a linked credential’s `skills` to show related evidence. |
| Credentials and education | Edit `certifications` and `education`. Use `credentialUrl` for verification links and quote graduation years such as `"2022"`. |

### Add an achievement to the page and downloads

1. Find the role under `experience`. Replace its `highlights: []` with the block below at the same indentation. If the role already has bullets, append only the new list item. Replace the example with a verified achievement.

   ```yaml
   highlights:
     - id: ingestion-checks
       text: Added checks that flag missing source files before the daily load.
       skills: [Python, Apache Airflow]
   ```

2. Save and check the bullet on `/resume/`. Give each highlight a unique, stable ID starting with a lowercase letter and containing only lowercase letters, digits and hyphens.
3. To include the bullet in PDF and Word, find the profile under `exports.profiles` matching `exports.default` (currently `general`). Add the ID to its `highlightIds` list. For an empty list, use `highlightIds: [ingestion-checks]`. Preserve existing IDs and update references if you rename or remove a bullet.

### Choose what appears in PDF and Word

- The current `profile.document.title` overrides `profile.title` in downloads. If your role changes, check both fields. The current `summary: false` under `profile.document` omits the web headline.
- Set `includeInDocuments: false` on an individual profile link or credential to keep it web-only.
- To export a project, set `placement: selected` on its résumé `work` entry and add its ID to the export profile’s `workIds`. Keep the entry and the Selected Work section visible.

The [résumé guide](docs/content-guide.md) includes examples for [promotions](docs/content-guide.md#employment-and-promotions), [credentials](docs/content-guide.md#certifications), [project showcases](docs/content-guide.md#publish-a-showcase) and [multiple export profiles](docs/content-guide.md#résumé-exports).

## Check your changes

1. While editing, use `npm run check` to validate YAML fields, IDs, export references and local media paths.
2. When ready, run `npm run build`. It includes the same checks and generates the site, PDF and Word files together.
3. Run `npm run preview` and visit `/` and `/resume/` at the printed URL. Check the changed content at phone and desktop widths. Open both downloads from the résumé and verify the text and page breaks.
4. Commit the edited YAML and any new assets. Leave `dist/` out of version control. The [deployment workflow](#deployment) rebuilds and publishes the site after checks pass on `main`.

## Refresh the project previews

Manual screenshots are enough for a new project. Automated capture is optional and overwrites the configured preview files.

Run `npm run capture:previews` to refresh all demos or `npm run capture:previews -- qr-snip` to refresh one project by filename stem. The [capture script](scripts/capture-previews.ts) opens each public URL in a fresh Playwright session, tests keys in I/O, draws a winner from Raffler’s sample names, scrolls through Perable’s introduction with the Philippine locale, replays QR Snip’s sample scan and switches from English to Filipino during Prayerbook’s Rosary demo. The winner can change between runs. It uses Playwright’s FFmpeg to encode the clips. Set `FFMPEG_PATH` to use another installation. Review the WebP and WebM files in `public/previews/` before committing them. Builds and visitors use those local files and never run the capture script.

To automate another project, add a capture function and register its YAML filename stem in the script. Projects with manually supplied screenshots need no script changes.

## Where to change the code

| Area | Entry points |
| --- | --- |
| Project grid | [Projects page](src/pages/index.astro) and [grid layout](src/styles/projects.css). [Cover selection](src/data/project-covers.ts) supplies both the image preloads and the cards. |
| Card effects | The [build helper](src/lib/project-effects.ts) generates the fades for Perable and Raffler and the lighting for I/O. [Card styles](src/styles/projects/cards.css) apply them by project ID. New projects can use the default styles. |
| Gallery | [Preview markup](src/components/ProjectPreview.astro), [preview styles](src/styles/projects/preview.css) and [gallery navigation](src/scripts/projects/gallery.ts). Touch gestures and video playback live alongside the gallery in [swipe.ts](src/scripts/projects/swipe.ts) and [video.ts](src/scripts/projects/video.ts). |
| Résumé | The [résumé page](src/pages/resume/index.astro) renders the visible sections in YAML order. [Section styles](src/styles/resume/) and [interactions](src/scripts/resume/) are grouped by feature. |
| Skills | [Evidence](src/lib/skill-evidence.ts) connects explicit tags to visible entries. [Skills](src/components/Skills.astro) renders one panel per linked skill, even when several groups list it. |
| Downloads | [Document model](src/lib/resume-document.ts) supplies the [print view](src/components/ResumeDocument.astro) and [export script](scripts/export.ts). |

## Shared design

[Layout.astro](src/layouts/Layout.astro) renders the same header on both pages. Pass `sections` for in-page navigation. [ContactLinks.astro](src/components/ContactLinks.astro) supplies the footer and the résumé introduction from the same profile.

[site-tokens.css](src/styles/site-tokens.css) defines the shared page width, colors, type styles, outer margins, and shadows for raised controls. [site-chrome.css](src/styles/site-chrome.css) applies them to navigation, the theme switch, contacts, and the links between pages.

Spacing follows a 4px scale. Use `--space-1` for related details, `--space-2` for tight groups, `--space-3` between a mobile heading and its content, and `--space-4` for mobile card padding. Sections use `--space-6` on phones and up to `--space-10` on desktop. Keep touch targets and optical adjustments independent of these gaps.

The shell uses `--gutter` on both pages. The bento rim and card padding add up to `--panel-inset`, which also positions the text inside the links between pages. Subtract the image bezel from card caption padding so the titles line up with the orange introduction. Paired cards keep equal image heights when a description wraps.

With four or five projects, the first two get the largest desktop cards. From 360px to 900px, the third and fourth projects share a row and the fifth gets its own row. On narrower phones, each project gets its own row.

Both pages use Inter at weights 400, 500 and 600. The default sizes are 14px for labels and details, 16px for body text and 18px for section and project titles. The résumé headline scales from 32px to 40px. The Projects headline fits its card up to 32px. Use tabular figures for dates. Doto is reserved for the Manila clock. Projects embeds Inter subsets, so include new text in the matching weight group in [index.astro](src/pages/index.astro).

## Motion and accessibility

Use **Preview** to open a full screenshot, then swipe horizontally, use the previous and next buttons or press the arrow keys. Escape returns focus to the current card. The build reads image dimensions to reserve space before the screenshot loads.

Hovering a card can play its demo once. Moving away stops playback. Keyboard focus and reduced motion use the alternate still when supplied. Visitors can also choose **Play demo** in the preview on any device. The screenshot stays available if the video cannot play.

Shared timings and easing live in [site-tokens.css](src/styles/site-tokens.css). Keep keyboard navigation and disclosure changes immediate. Only apply hover movement on fine pointers that support hover. With reduced motion enabled, keep focus and color feedback visible and skip movement, smooth scrolling and page transitions.

The [motion tests](tests/browser/motion.spec.ts) cover the Manila clock at midnight, keyboard navigation and the split download button. [Preview tests](tests/browser/previews.spec.ts) exercise video playback and focus restoration. [Interaction tests](tests/browser/interactions.spec.ts) cover swipes and interrupted animations.

## Build and test

Run `npm run format` to format source files and `npm run format:check` to run the same check as CI. Both commands leave YAML, public assets and generated files alone.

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
