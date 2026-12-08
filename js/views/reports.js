/*
 * views/reports.js
 * Customizable reports for organizers. The user chooses what to report on,
 * a date range, a category and a sort order; the table and bars update at
 * once. Any report can be downloaded as CSV or printed.
 */
"use strict";

(function (App) {
  const { esc, today, addDays, fullName, formatDate, formatMonth, formatHours, plural, toCSV } = App.utils;
  const store = App.store;
  const ui = App.ui;

  /* The four report types and the label of their first column. */
  const TYPES = {
    volunteer: "Hours by volunteer",
    opportunity: "Participation by opportunity",
    category: "Hours by category",
    month: "Hours by month"
  };

  let options = null; // the user's current choices; created on first visit

  function defaultOptions() {
    return { type: "volunteer", from: addDays(today(), -90), to: today(), category: "", sort: "high" };
  }

  /**
   * Builds a report from the current options.
   * Returns { columns, rows, totals, summary } where each row is
   * { label, value, cells } and `value` (hours) drives the bars and sorting.
   */
  function buildReport() {
    // Step 1: the opportunities inside the date range and category.
    const included = store.opportunities().filter((opp) =>
      opp.status === "open"
      && opp.date >= options.from && opp.date <= options.to
      && (!options.category || opp.category === options.category));

    // Step 2: every sign-up on those opportunities, paired with its opportunity.
    const records = included.flatMap((opp) => store.signupsFor(opp.id).map((item) => ({ item, opp })));
    const attendedRecords = records.filter(({ item }) => item.status === "attended");
    const totalHours = attendedRecords.reduce((sum, { item }) => sum + item.hours, 0);
    const finished = records.filter(({ item }) => item.status !== "scheduled");

    // Step 3: group the records. A Map keeps one running total per group.
    const groups = new Map();
    const group = (key, start) => {
      if (!groups.has(key)) groups.set(key, start());
      return groups.get(key);
    };

    let columns = [];
    let rows = [];

    if (options.type === "volunteer") {
      columns = ["Volunteer", "Shifts attended", "No-shows", "Attendance rate", "Hours"];
      records.forEach(({ item }) => {
        const person = store.volunteer(item.volunteerId);
        if (!person) return;
        const entry = group(person.id, () => ({ name: fullName(person), attended: 0, missed: 0, hours: 0 }));
        if (item.status === "attended") { entry.attended += 1; entry.hours += item.hours; }
        if (item.status === "no-show") entry.missed += 1;
      });
      rows = [...groups.values()]
        .filter((entry) => entry.attended + entry.missed > 0)
        .map((entry) => ({
          label: entry.name,
          value: entry.hours,
          cells: [entry.name, entry.attended, entry.missed,
            `${Math.round((entry.attended / (entry.attended + entry.missed)) * 100)}%`, formatHours(entry.hours)]
        }));
    }

    if (options.type === "opportunity") {
      columns = ["Opportunity", "Date", "Category", "Signed up", "Attended", "Hours"];
      rows = included.map((opp) => {
        const sheet = store.signupsFor(opp.id);
        const attended = sheet.filter((item) => item.status === "attended");
        const hours = attended.reduce((sum, item) => sum + item.hours, 0);
        return {
          label: opp.date + opp.title, // sorts by date when "Name or date order" is chosen
          value: hours,
          cells: [opp.title, formatDate(opp.date), opp.category, `${sheet.length} of ${opp.capacity}`, attended.length, formatHours(hours)]
        };
      });
    }

    if (options.type === "category") {
      columns = ["Category", "Opportunities", "Shifts attended", "Hours"];
      included.forEach((opp) => { group(opp.category, () => ({ events: 0, attended: 0, hours: 0 })).events += 1; });
      attendedRecords.forEach(({ item, opp }) => {
        const entry = groups.get(opp.category);
        entry.attended += 1;
        entry.hours += item.hours;
      });
      rows = [...groups.entries()].map(([name, entry]) => ({
        label: name, value: entry.hours, cells: [name, entry.events, entry.attended, formatHours(entry.hours)]
      }));
    }

    if (options.type === "month") {
      columns = ["Month", "Opportunities", "Volunteers who served", "Hours"];
      included.forEach((opp) => { group(opp.date.slice(0, 7), () => ({ events: 0, people: new Set(), hours: 0 })).events += 1; });
      attendedRecords.forEach(({ item, opp }) => {
        const entry = groups.get(opp.date.slice(0, 7));
        entry.people.add(item.volunteerId); // a Set counts each volunteer once per month
        entry.hours += item.hours;
      });
      rows = [...groups.entries()].map(([key, entry]) => ({
        label: key, value: entry.hours, cells: [formatMonth(key), entry.events, entry.people.size, formatHours(entry.hours)]
      }));
    }

    // Step 4: sort.
    if (options.sort === "high") rows.sort((a, b) => b.value - a.value || a.label.localeCompare(b.label));
    if (options.sort === "low") rows.sort((a, b) => a.value - b.value || a.label.localeCompare(b.label));
    if (options.sort === "label") rows.sort((a, b) => a.label.localeCompare(b.label));

    const people = new Set(attendedRecords.map(({ item }) => item.volunteerId)).size;
    const rate = finished.length ? Math.round((attendedRecords.length / finished.length) * 100) : null;
    const summary = `${plural(people, "volunteer")} served ${formatHours(totalHours)} hours across `
      + `${plural(included.length, "opportunity", "opportunities")}`
      + `${rate === null ? "." : `, attending ${rate}% of recorded shifts.`}`;

    return { columns, rows, totalHours, summary };
  }

  /** Draws the report area only, so the option controls keep their focus. */
  function renderOutput(root) {
    const output = root.querySelector("#report-output");
    const form = root.querySelector("#report-options");
    const errors = App.validate.reportRange(options.from, options.to);
    ui.showErrors(form, errors, false); // keep the cursor where the user is typing
    if (Object.keys(errors).length > 0) {
      output.innerHTML = ui.empty("Fix the date range above to see the report.");
      return;
    }

    const report = buildReport();
    const largest = Math.max(...report.rows.map((row) => row.value), 0);
    const range = `${formatDate(options.from)} to ${formatDate(options.to)}`;

    if (report.rows.length === 0) {
      output.innerHTML = `
        <h2>${esc(TYPES[options.type])}</h2>
        ${ui.empty(`No recorded activity from ${range}${options.category ? ` in ${options.category}` : ""}. Widen the dates or choose Any category.`)}`;
      return;
    }

    output.innerHTML = `
      <div class="section-head">
        <h2>${esc(TYPES[options.type])}</h2>
        <div class="head-actions no-print">
          <button type="button" class="btn btn-small" data-action="csv">Download CSV</button>
          <button type="button" class="btn btn-small" data-action="print">Print</button>
        </div>
      </div>
      <p class="report-summary"><strong>${range}${options.category ? `, ${esc(options.category)}` : ""}.</strong> ${esc(report.summary)}</p>
      <div class="table-wrap"><table class="table report-table">
        <thead><tr>
          ${report.columns.map((column, index) => `<th scope="col" class="${index > 0 && column !== "Date" && column !== "Category" ? "num" : ""}">${esc(column)}</th>`).join("")}
          <th scope="col" class="bar-head"><span class="visually-hidden">Hours as a bar</span></th>
        </tr></thead>
        <tbody>
          ${report.rows.map((row) => `
            <tr>
              ${row.cells.map((cell, index) => (index === 0
                ? `<th scope="row">${esc(cell)}</th>`
                : `<td class="${report.columns[index] !== "Date" && report.columns[index] !== "Category" ? "num" : ""}">${esc(cell)}</td>`)).join("")}
              <td class="bar-cell" aria-hidden="true"><span class="bar" style="width:${largest ? (row.value / largest) * 100 : 0}%"></span></td>
            </tr>`).join("")}
        </tbody>
        <tfoot><tr>
          <th scope="row" colspan="${report.columns.length - 1}">Total hours</th>
          <td class="num">${formatHours(report.totalHours)}</td><td></td>
        </tr></tfoot>
      </table></div>`;
  }

  App.views.reports = {
    title: () => "Reports",
    render(root) {
      if (!options) options = defaultOptions();

      root.innerHTML = `
        <header class="page-head">
          <h1>Reports</h1>
          <p class="lede">Choose what to measure. The report updates as you change each setting.</p>
        </header>

        <form id="report-options" class="filters no-print" novalidate aria-label="Report settings">
          ${ui.select({ label: "Report on", name: "type", value: options.type, prefix: "filter", options: Object.entries(TYPES).map(([value, label]) => ({ value, label })) })}
          ${ui.field({ label: "From", name: "from", type: "date", value: options.from, prefix: "filter" })}
          ${ui.field({ label: "To", name: "to", type: "date", value: options.to, prefix: "filter" })}
          ${ui.select({ label: "Category", name: "category", value: options.category, prefix: "filter", placeholder: "Any category", options: App.data.CATEGORIES })}
          ${ui.select({ label: "Sort", name: "sort", value: options.sort, prefix: "filter", options: [
            { value: "high", label: "Most hours first" }, { value: "low", label: "Fewest hours first" },
            { value: "label", label: "Name or date order" }] })}
          <button type="button" class="btn" data-action="reset">Reset settings</button>
        </form>

        <div id="report-output" aria-live="polite"></div>`;

      renderOutput(root);

      root.oninput = (event) => {
        if (!event.target.closest("#report-options")) return;
        options[event.target.name] = event.target.value;
        renderOutput(root);
      };
      root.onsubmit = (event) => event.preventDefault();
      root.onclick = (event) => {
        const button = event.target.closest("[data-action]");
        if (!button) return;

        if (button.dataset.action === "reset") {
          options = defaultOptions();
          App.refresh();
        }
        if (button.dataset.action === "print") window.print();
        if (button.dataset.action === "csv") {
          const report = buildReport();
          ui.download(
            `rollcall-${options.type}-report-${options.from}-to-${options.to}.csv`,
            toCSV(report.columns, report.rows.map((row) => row.cells)),
            "text/csv"
          );
          ui.toast("Report downloaded");
        }
      };
    }
  };
})(window.App);
