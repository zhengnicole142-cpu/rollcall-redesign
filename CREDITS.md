# Credits: libraries, open-source materials, and outside sources

This file records everything Rollcall uses that the team did not write, as required by the FBLA Coding & Programming guidelines. **Rollcall uses no third-party libraries, frameworks, templates, fonts, images, or icon sets.** Every application file in this repository was written or drawn by the team so the app runs offline with zero installation.

## 1. Libraries and frameworks

| What | Used? | Notes |
|---|---|---|
| JavaScript libraries (jQuery, React, Chart.js, etc.) | **None** | All logic is written in plain JavaScript in `js/`. |
| CSS frameworks (Bootstrap, Tailwind, etc.) | **None** | All styling is written in `css/styles.css`. |
| Icon sets and web fonts | **None** | Icons are drawn in SVG or CSS. Text uses system-installed fonts (`Avenir Next`, `Segoe UI`, `Roboto`, or default sans-serif). |
| Package managers or build steps | **None** | No installation required; `index.html` runs directly in any modern browser. |

### Built-in browser APIs used
These are standard web platform features built into modern browsers, not external dependencies:

| Feature | Where | Purpose |
|---|---|---|
| `localStorage` | `js/store.js` | Saves volunteer and event records locally on the user's device |
| `JSON` | `js/store.js` | Serializes and parses records for storage and backup files |
| `FileReader` | `js/views/settings.js` | Reads uploaded backup files during data restoration |
| `Blob` and `URL.createObjectURL` | `js/ui.js` | Generates downloadable CSV, text, and backup files |
| `<dialog>` element | `js/ui.js` | Renders accessible modal forms and confirmation prompts |
| `window.print()` | `js/views/reports.js`, `js/views/schedule.js` | Supports native printing and Save as PDF |
| `Intl`, `Map`, and `Set` | `js/utils.js`, reports, schedule | Formats dates and handles data grouping and counting |

## 2. Images and design

| Item | Source | License |
|---|---|---|
| All illustrations in `img/` (`ocean-hero.svg`, `earth-banner.svg`, `hills-banner.svg`, `spot-sprout.svg`, `spot-sheet.svg`, `spot-earth.svg`) | Original SVG illustrations created for Rollcall | Team-owned |
| Logo (`img/logo.svg`) | Original SVG logo created for Rollcall | Team-owned |
| Color palette, layout, and all CSS | Written specifically for Rollcall | Team-owned |

## 3. Sample data

All sample volunteers, organizations, phone numbers, and email addresses in `js/data.js` are **fictional**. Email addresses use `example.org` (reserved for documentation), and phone numbers use the `555` exchange. No application script loads external resources from the internet.

## 4. Development and testing tools (not bundled in the app)

None of these tools are included in the application or required for end users to run Rollcall:

| Tool | Purpose |
|---|---|
| Claude (Anthropic) | Debugging assistance and syntax troubleshooting (all application code was written, reviewed, and tested by the team) |
| Google Chrome / Chromium | Manual browser testing and UI verification |
| [Playwright](https://playwright.dev) (Apache 2.0 license) | Automated end-to-end testing during development (navigation, forms, and color-contrast checks across themes) |
| [Node.js](https://nodejs.org) (MIT license) | Running automated test scripts and syntax checks |
| Git and GitHub | Version control and source code hosting |
| GitHub Pages | Hosting the live demo build |
