/*
 * views/schedule.js
 * A week-by-week view of who is working when.
 *   Organizer: every upcoming opportunity with the names on its sheet.
 *   Volunteer: their own upcoming shifts, their past record and a CSV download
 *              of their hours (useful for school or court service-hour forms).
 */
"use strict";

(function (App) {
  const { esc, today, weekStart, fullName, formatDate, formatTime, formatHours, plural, toCSV } = App.utils;
  const store = App.store;
  const ui = App.ui;

  /** Groups opportunities under the Monday that starts their week. Returns a Map. */
  function groupByWeek(opportunities) {
    const weeks = new Map();
    opportunities.forEach((opp) => {
      const key = weekStart(opp.date);
      if (!weeks.has(key)) weeks.set(key, []);
      weeks.get(key).push(opp);
    });
    return weeks;
  }

  function renderOrganizer(root) {
    const weeks = groupByWeek(store.upcoming());

    root.innerHTML = `
      <header class="page-head with-action">
        <div>
          <h1>Schedule</h1>
          <p class="lede">Upcoming opportunities by week, with everyone signed up.</p>
        </div>
        <button type="button" class="btn no-print" data-action="print">Print schedule</button>
      </header>
      ${weeks.size === 0 ? ui.empty("Nothing is scheduled. Create an opportunity to start the schedule.") : ""}
      ${[...weeks.entries()].map(([monday, list]) => `
        <section aria-label="Week of ${formatDate(monday)}">
          <h2>Week of ${formatDate(monday)}</h2>
          <ul class="agenda">
            ${list.map((opp) => {
              const names = store.signupsFor(opp.id)
                .map((item) => store.volunteer(item.volunteerId))
                .filter(Boolean)
                .map(fullName);
              const open = opp.capacity - names.length;
              return `
                <li>
                  <span class="agenda-date">${formatDate(opp.date, "short")}<br>${formatTime(opp.start)} to ${formatTime(opp.end)}</span>
                  <span class="agenda-main">
                    <a href="#opportunity-${opp.id}">${esc(opp.title)}</a>
                    <span class="muted">${esc(opp.location)}</span>
                    <span>${names.length ? esc(names.join(", ")) : "Nobody signed up yet"}</span>
                  </span>
                  ${open > 0 ? `<span class="flag">${plural(open, "open spot")}</span>` : ui.badge("attended", "Full")}
                </li>`;
            }).join("")}
          </ul>
        </section>`).join("")}`;

    root.onclick = (event) => {
      if (event.target.closest('[data-action="print"]')) window.print();
    };
  }

  function renderVolunteer(root, person) {
    const now = today();
    const mine = store.signupsOf(person.id)
      .map((item) => ({ item, opp: store.opportunity(item.opportunityId) }))
      .filter(({ opp }) => opp && opp.status === "open");
    const upcoming = mine.filter(({ opp }) => opp.date >= now).sort((a, b) => store.byDateTime(a.opp, b.opp));
    const past = mine.filter(({ opp }) => opp.date < now).sort((a, b) => store.byDateTime(b.opp, a.opp));

    root.innerHTML = `
      <header class="page-head">
        <h1>My schedule</h1>
        <p class="lede">${plural(upcoming.length, "upcoming shift")}, ${formatHours(store.hoursOf(person.id))} hours served so far.</p>
      </header>

      <section aria-labelledby="upcoming-heading">
        <h2 id="upcoming-heading">Upcoming</h2>
        ${upcoming.length === 0 ? ui.empty("No upcoming shifts. Open Opportunities to sign up for one.") : `
          <ul class="agenda">
            ${upcoming.map(({ opp }) => `
              <li>
                <span class="agenda-date">${formatDate(opp.date, "short")}<br>${formatTime(opp.start)} to ${formatTime(opp.end)}</span>
                <span class="agenda-main">
                  <a href="#opportunity-${opp.id}">${esc(opp.title)}</a>
                  <span class="muted">${esc(opp.location)}</span>
                </span>
                <button type="button" class="btn btn-small" data-action="leave" data-id="${opp.id}">Cancel my spot</button>
              </li>`).join("")}
          </ul>`}
      </section>

      <section aria-labelledby="past-heading">
        <div class="section-head">
          <h2 id="past-heading">Service record</h2>
          ${past.length ? '<button type="button" class="btn btn-small no-print" data-action="download">Download my hours (CSV)</button>' : ""}
        </div>
        ${past.length === 0 ? ui.empty("Your finished shifts and hours will appear here.") : `
          <div class="table-wrap"><table class="table">
            <thead><tr><th scope="col">Date</th><th scope="col">Opportunity</th><th scope="col">Result</th><th scope="col" class="num">Hours</th></tr></thead>
            <tbody>
              ${past.map(({ item, opp }) => `
                <tr>
                  <td>${formatDate(opp.date)}</td>
                  <td>${esc(opp.title)}</td>
                  <td>${item.status === "scheduled" ? ui.badge("scheduled", "Not recorded yet") : ui.badge(item.status)}</td>
                  <td class="num">${item.hours === null ? "" : formatHours(item.hours)}</td>
                </tr>`).join("")}
            </tbody>
            <tfoot><tr><th scope="row" colspan="3">Total</th><td class="num">${formatHours(store.hoursOf(person.id))}</td></tr></tfoot>
          </table></div>`}
      </section>`;

    root.onclick = async (event) => {
      const button = event.target.closest("[data-action]");
      if (!button) return;

      if (button.dataset.action === "download") {
        const rows = past
          .filter(({ item }) => item.status === "attended")
          .map(({ item, opp }) => [opp.date, opp.title, opp.category, opp.location, item.hours]);
        ui.download(
          `service-hours-${person.lastName.toLowerCase()}.csv`,
          toCSV(["Date", "Opportunity", "Category", "Location", "Hours"], rows),
          "text/csv"
        );
        ui.toast("Service hours downloaded");
      }

      if (button.dataset.action === "leave") {
        const opp = store.opportunity(button.dataset.id);
        const confirmed = await ui.confirm({
          title: "Cancel your spot?",
          message: `Your spot at ${opp.title} on ${formatDate(opp.date, "short")} will open up for someone else.`,
          confirmLabel: "Cancel my spot",
          danger: true
        });
        const signup = store.signupsFor(opp.id).find((item) => item.volunteerId === person.id);
        if (confirmed && signup) {
          store.removeSignup(signup.id);
          ui.toast("Spot cancelled");
          App.refresh();
        }
      }
    };
  }

  App.views.schedule = {
    title: () => (store.role() === "organizer" ? "Schedule" : "My schedule"),
    render(root) {
      const person = store.currentVolunteer();
      if (person) renderVolunteer(root, person);
      else renderOrganizer(root);
    }
  };
})(window.App);
