# Credits: libraries, open-source materials and outside sources

This file records everything Rollcall uses that the team did not write, as the FBLA Coding & Programming guidelines require. The short answer: **Rollcall uses no third-party libraries, frameworks, templates, fonts, images or icon sets.** Every file in this folder was written or drawn for this project.

## 1. Libraries and frameworks

| What | Used? | Notes |
|---|---|---|
| JavaScript libraries (jQuery, React, Chart.js and so on) | **None** | All logic is plain JavaScript in `js/`. |
| CSS frameworks (Bootstrap, Tailwind and so on) | **None** | All styling is in `css/styles.css`. |
| Icon sets and fonts | **None** | Icons are drawn in SVG or CSS. Text uses fonts already installed on the computer (Avenir Next, Segoe UI, Roboto or the system font). |
| Package managers or build steps | **None** | There is nothing to install. `index.html` runs as-is. |

### Built-in browser features used

These are part of every modern web browser, not outside code:

| Feature | Where | What for |
|---|---|---|
| `localStorage` | `js/store.js` | Saves all records on the computer |
| `JSON` | `js/store.js` | Turns the records into text for saving and backup files |
| `FileReader` | `js/views/settings.js` | Reads a backup file when restoring |
| `Blob` and `URL.createObjectURL` | `js/ui.js` | Builds CSV, text and backup files for download |
| `<dialog>` element | `js/ui.js` | Pop-up forms and confirmations |
| `window.print()` | `js/views/reports.js`, `js/views/schedule.js` | Printing and Save as PDF |
| `Intl` date formatting, `Map` and `Set` | `js/utils.js`, reports, schedule | Dates in words; grouping and counting |

## 2. Images and design

| Item | Source | License |
|---|---|---|
| All illustrations in `img/` (`ocean-hero.svg`, `earth-banner.svg`, `hills-banner.svg`, `spot-sprout.svg`, `spot-sheet.svg`, `spot-earth.svg`) | Original SVG drawings made for Rollcall | Ours |
| Logo (`img/logo.svg`) | Original SVG drawing made for Rollcall | Ours |
| Color palette, layout and all CSS | Written for Rollcall | Ours |

**Inspiration (looked at, not copied or included).** No image below is in this project. The team used them as references for style only, and the artwork in `img/` was drawn from scratch:

| Reference | What it inspired |
|---|---|
| [Idealist.org](https://www.idealist.org/en), a volunteering website | The overall layout: a white menu bar across the top, rounded cards, pill-shaped buttons and listing cards |
| A flat underwater landing-page illustration from Freepik ("Let the nature set you free") | The start screen's ocean scene style: light rays, seaweed, a jellyfish and a white wave |
| Flat "Happy Earth Day" banner illustrations (Freepik) | The page banners: the Earth with a sprout and the rings around it, and the hills-and-lake banner |
| A hand-drawn Earth illustration found on Pinterest | The logo's style: flat blue ocean, green continents with turquoise coastlines. The Rollcall logo is a new, clean vector drawing with an added sprout. |

## 3. Writing and ideas

| Source | How it was used |
|---|---|
| Emil Kowalski's articles on interface animation at [emilkowal.ski](https://emilkowal.ski): "7 Practical Animation Tips", "You Don't Need Animations", "Building a Toast Component" | The motion rules (what to animate, how fast) and the design of the stacked toast messages. The code is our own; none of his libraries are used. |
| [WCAG 2.2](https://www.w3.org/TR/WCAG22/) (Web Content Accessibility Guidelines) | Contrast targets for every color, the text-spacing settings, keyboard use and focus outlines |
| FBLA 2026-2027 Coding & Programming topic and rating sheet | What the program had to do (see the README's "What it does" and "How Rollcall meets the FBLA judging criteria") |

## 4. Data

All sample volunteers, organizations, phone numbers and email addresses in `js/data.js` are **fictional**. Email addresses use `example.org`, a domain reserved for examples, and phone numbers use the 555 area code, which is not assigned to real phones. No script loads anything from the internet.

## 5. Tools used to build and test (not part of the program)

None of these are included in the program or needed to run it.

| Tool | Used for |
|---|---|
| Claude (an AI assistant by Anthropic) | Help drafting code, illustrations and documentation; the team reviewed and edited the results |
| Google Chrome / Chromium | Running and checking the program |
| [Playwright](https://playwright.dev) (open source, Apache 2.0 license) | Automated checks during development: clicking through every page, testing forms, and scanning text contrast in each theme |
| [Node.js](https://nodejs.org) (open source, MIT license) | Running those checks and syntax-checking every script |
| Git and GitHub | Version history and hosting the source code |
| GitHub Pages | Hosting the live copy of the site |
| _Add any other tools the team used, such as a code editor_ | |

## 6. Project history

Rollcall started from the earlier version at [github.com/Willie824/rollcall](https://github.com/Willie824/rollcall). This copy, [github.com/zhengnicole142-cpu/rollcall-redesign](https://github.com/zhengnicole142-cpu/rollcall-redesign), keeps all of its features and adds the redesign, the new filters and reports, and the display settings.
