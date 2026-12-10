# Rollcall

Volunteer management for nonprofits.

Rollcall helps a nonprofit recruit volunteers, plan service opportunities, fill sign up sheets, record attendance and hours, and report on participation. Organizers and volunteers each get their own view.

**Team:** Nicole Zheng, Willie Nguyen, Pranav Manthena

**Chapter/School:** East Lake High School

**Event:** Coding and Programming

## How to run it

**Online:** open the live copy at **https://zhengnicole142-cpu.github.io/rollcall-redesign/**

**Offline:**

1. Download the source code from [github.com/zhengnicole142-cpu/rollcall-redesign](https://github.com/zhengnicole142-cpu/rollcall-redesign) (green **Code** button, then **Download ZIP**) and unzip it anywhere on the computer.
2. Double-click `index.html`. It opens in the default browser.

That is all. There is nothing to install, no server and no internet connection needed. Sample data loads the first time so every page has something to show.

- Tested in Google Chrome. Check it once in the browser you will present with.
- Data is saved in that browser on that computer. Use **Settings > Download backup** to move data to another computer.
- To start from scratch, use **Settings > Erase all records** or **Reload sample data**.

## What it does

| Need in the topic | Where it lives in Rollcall |
|---|---|
| Recruit volunteers | **Application form** collects details, skills and available days. Organizers approve or decline each application on **Volunteers**. |
| Organize and manage volunteers | **Volunteers** searches and filters by name, status, skill and available day. Add, edit, deactivate, reactivate, delete, and open anyone's history with total hours. |
| Manage service opportunities | **Opportunities** creates, edits, cancels and reopens activities with date, time, place, capacity and a preferred skill. Search by title or place, and filter by upcoming/past, category, status (open spots, full, cancelled) and exact date. |
| Coordinate schedules and participation | Each opportunity has a **sign-up sheet** that enforces capacity and blocks double-booking. **Schedule** shows every week. |
| Maintain records and monitor participation | The organizer logs and verifies attendance and hours on each sign-up sheet; each volunteer's total updates automatically. **Reports** totals them four ways, with shift fulfillment rates and top volunteers. |
| Support volunteers and leaders | The **start screen** asks who is using the program. Organizers and volunteers each get their own menu, home page and help. |

### Intelligent features

- **Smart matching** (`js/matching.js`). Scores each volunteer against an opportunity: 3 points for the preferred skill, 2 for being available that weekday, 1 for attending at least 90% of past shifts. Organizers see suggested volunteers for an unfilled sheet; volunteers see suggested opportunities. Every suggestion shows its reasons.
- **Ask Rollcall** (`js/assistant.js`). An interactive Q&A on the Help page. It answers data questions from live records ("Who is available on Saturday?", "How many hours has Amara served?") and matches how-to questions to help topics by shared keywords. It runs offline; it is rule-based, not a cloud AI service.

### Input validation

All rules are in `js/validate.js`. Every form is checked at two levels:

| Level | Examples |
|---|---|
| Syntactic (format) | Email contains `@` and a domain. Phone has 10 digits. Dates are real calendar dates. Capacity is a whole number. Names contain only letters, spaces, hyphens and apostrophes. |
| Semantic (meaning) | Email is not already used by another volunteer. End time is after start time. New opportunities are not in the past. Capacity is not below the number already signed up. A volunteer cannot be on two overlapping shifts. A full sheet takes no more sign-ups. Recorded hours cannot exceed the shift length plus two hours. |

Errors appear beside the field, in words, and the cursor moves to the first problem.

### Reports

Choose **what** to report (hours by volunteer, participation by opportunity, hours by category, hours by month), a **date range**, a **category** and a **sort order**. The table and bars update immediately.

Every report opens with three highlights: the **shift fulfillment rate** (spots filled out of spots needed), how many sheets were **fully staffed**, and the **top three volunteers** by verified hours. Participation by opportunity also shows each event's fill rate.

Export any report three ways: **Download CSV** (for spreadsheets), **Download summary (.txt)** (a plain-text summary laid out in columns, which prints on any computer), or **Print or save PDF**. Volunteers can download their own service hours.

## How the code is organized

Language: HTML, CSS and JavaScript with no frameworks or libraries. Each file has one job.

| File | Job |
|---|---|
| `README.md` | This guide |
| `CREDITS.md` | Record of every library, outside material and tool (there are no third-party libraries) |
| `index.html` | Page skeleton; loads the scripts in order |
| `css/styles.css` | All visual design |
| `img/*.svg` | Original illustrations and the logo |
| `js/utils.js` | Date, time, text and CSV helpers |
| `js/data.js` | Fixed lists (skills, categories) and sample data |
| `js/store.js` | Data layer: every read and write, saving, backup and restore, and display settings |
| `js/validate.js` | Every input rule |
| `js/matching.js` | Smart matching scores |
| `js/assistant.js` | Help Q&A engine and help topics |
| `js/ui.js` | Reusable form fields, dialogs, toasts, badges, downloads |
| `js/views/*.js` | One file per page: welcome (start screen), dashboard, volunteers, apply, opportunities, schedule, reports, help, settings |
| `js/app.js` | Menu, page switching, start-up |

Scripts are plain `<script>` files (not ES modules) because browsers block modules when a page is opened straight from a folder. Each file wraps its code in a function and attaches its public functions to one shared object, `App`, so nothing leaks into global scope.

### Data storage and structures

All data is one object saved as JSON in the browser's `localStorage`:

```
state = {
  volunteers:    [ { id, firstName, lastName, email, phone, skills[], availability[], status, joined, notes } ],
  opportunities: [ { id, title, category, description, date, start, end, location, capacity, skill, status } ],
  signups:       [ { id, volunteerId, opportunityId, status, hours } ],
  nextId,
  settings:      { orgName, role, volunteerId, textSize, lineSpacing, letterSpacing, theme }
}
```

- **Arrays of objects** hold the three record types. A sign-up links one volunteer to one opportunity by id, so no information is stored twice.
- **Maps** group records in reports and in the weekly schedule. A **Set** counts each volunteer once per month.
- Dates are stored as `YYYY-MM-DD` text and times as `HH:MM`, so they sort correctly as plain strings.
- Variables use `const` unless they must change, and are declared in the smallest scope that needs them.


### Accessibility

- Works by keyboard alone; visible focus outline; Escape closes dialogs; skip link to main content.
- Every input has a label. Errors and status are written in words, never color alone.
- Screen readers hear saved changes, errors and report updates (`aria-live`).
- Text colors meet WCAG AA contrast. Base text is 17px.
- **Settings > Display** offers text size (100%, 125%, 150%, with A− and A+ buttons), line spacing, letter spacing, and three themes: Default, Dark and High contrast. **Reset all display settings** restores the defaults in one click. Choices are saved with the rest of the data.
- Layout adapts to narrow screens. Reports, schedules and sign-up sheets have print styles.
- User-entered text is escaped before display, and CSV exports neutralize spreadsheet formulas.


### Suggested demo path for judges

1. Start screen: choose **I'm an organizer**.
2. **Dashboard**: review the counts and the Needs attention list.
3. **Volunteers**: filter by skill and by **Available on Saturday**; open a history; try adding someone with a bad email to see validation.
4. **Opportunities**: filter by **Status: Has open spots**; open one, add a suggested volunteer, then try adding someone already booked that day (double-booking is blocked).
5. Open a past opportunity and **Record attendance** to log and verify hours; the volunteer's total updates on Volunteers.
6. **Reports**: read the highlights, switch report types, then download the CSV and text summary or print.
7. **Help**: ask "Who is available on Saturday?"
8. **Switch user** and sign in as a volunteer to see their home page and suggestions.

## Known limits

- There are no passwords. Choosing a role on the start screen stands in for a login because the program is offline and single-computer; a hosted version would add accounts.
- Data stays in one browser on one computer unless moved with a backup file.

## Sources, libraries and tools

The full record is in **[CREDITS.md](CREDITS.md)**. In short:

- **Libraries:** none. No frameworks, templates, icon sets or web fonts; only features built into the browser.
- **Images:** all original SVG drawings.
- **Data:** sample volunteers and organizations are fictional.
- **Tools (not part of the program):** Claude, an AI assistant by Anthropic, helped detect errors in the code which the team reviewed and edited. Playwright and Node.js ran automated checks; GitHub hosts the code and the live site.
