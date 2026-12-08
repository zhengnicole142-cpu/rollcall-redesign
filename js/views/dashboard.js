/*
 * views/dashboard.js
 * The first page each user sees.
 *   Organizer: counts, a list of things that need attention, and what is coming up.
 *   Volunteer: their next shifts, their hours, and opportunities suggested for them.
 */
"use strict";

(function (App) {
  const { esc, today, addDays, formatDate, formatTime, plural, formatHours } = App.utils;
  const store = App.store;
  const ui = App.ui;

  /* ---------- Organizer ---------- */

  /** Builds the "needs attention" list from the current data. */
  function attentionItems() {
    const now = today();
    const items = [];

    const pending = store.volunteers().filter((person) => person.status === "pending");
    if (pending.length > 0) {
      items.push({
        text: `${plural(pending.length, "application")} waiting for review`,
        href: "#volunteers",
        label: "Review applications",
        showApplications: true
      });
    }

    // Past opportunities where nobody recorded who showed up
    store.opportunities()
      .filter((opp) => opp.status === "open" && opp.date < now
        && store.signupsFor(opp.id).some((item) => item.status === "scheduled"))
      .forEach((opp) => items.push({
        text: `Attendance for ${opp.title} (${formatDate(opp.date, "short")}) is not recorded`,
        href: `#opportunity-${opp.id}`,
        label: "Record attendance"
      }));

    // Opportunities in the next two weeks with empty spots
    store.upcoming()
      .filter((opp) => opp.date <= addDays(now, 14) && store.filled(opp.id) < opp.capacity)
      .forEach((opp) => items.push({
        text: `${opp.title} on ${formatDate(opp.date, "short")} still needs ${plural(opp.capacity - store.filled(opp.id), "volunteer")}`,
        href: `#opportunity-${opp.id}`,
        label: "Fill the sheet"
      }));

    return items;
  }

  function renderOrganizer(root) {
    const now = today();
    const people = store.volunteers();
    const monthStart = `${now.slice(0, 7)}-01`;
    const monthHours = store.signups().reduce((total, item) => {
      const opp = store.opportunity(item.opportunityId);
      const inMonth = opp && opp.date >= monthStart && opp.date <= now;
      return item.status === "attended" && inMonth ? total + item.hours : total;
    }, 0);
    const attention = attentionItems();
    const next = store.upcoming().slice(0, 5);

    root.innerHTML = `
      <header class="page-head">
        <h1>Dashboard</h1>
        <p class="lede">${esc(store.settings().orgName)}, ${formatDate(now, "long")}</p>
      </header>

      <dl class="figures">
        <div><dt>Active volunteers</dt><dd>${people.filter((person) => person.status === "active").length}</dd></div>
        <div><dt>Applications to review</dt><dd>${people.filter((person) => person.status === "pending").length}</dd></div>
        <div><dt>Upcoming opportunities</dt><dd>${store.upcoming().length}</dd></div>
        <div><dt>Hours served this month</dt><dd>${formatHours(monthHours)}</dd></div>
      </dl>

      <section aria-labelledby="attention-heading">
        <h2 id="attention-heading">Needs attention</h2>
        ${attention.length === 0
          ? ui.empty("Nothing needs attention. Every upcoming sheet is filled and every past shift is recorded.")
          : `<ul class="attention">
              ${attention.map((item) => `
                <li>
                  <span>${esc(item.text)}</span>
                  <a class="btn btn-small" href="${item.href}" ${item.showApplications ? 'data-action="applications"' : ""}>${esc(item.label)}</a>
                </li>`).join("")}
            </ul>`}
      </section>

      <section aria-labelledby="next-heading">
        <h2 id="next-heading">Coming up</h2>
        ${next.length === 0
          ? ui.empty("No opportunities are scheduled. Create one from the Opportunities page.")
          : `<ul class="agenda">
              ${next.map((opp) => `
                <li>
                  <span class="agenda-date">${formatDate(opp.date, "short")}<br>${formatTime(opp.start)}</span>
                  <span class="agenda-main">
                    <a href="#opportunity-${opp.id}">${esc(opp.title)}</a>
                    <span class="muted">${esc(opp.location)}</span>
                  </span>
                  ${ui.meter(store.filled(opp.id), opp.capacity)}
                </li>`).join("")}
            </ul>`}
      </section>`;

    root.onclick = (event) => {
      if (event.target.closest('[data-action="applications"]')) App.views.volunteers.showApplications();
    };
  }

  /* ---------- Volunteer ---------- */

  function renderVolunteer(root, person) {
    const now = today();
    const myShifts = store.signupsOf(person.id)
      .map((item) => ({ item, opp: store.opportunity(item.opportunityId) }))
      .filter(({ opp }) => opp && opp.status === "open" && opp.date >= now)
      .sort((a, b) => store.byDateTime(a.opp, b.opp));
    const suggestions = App.matching.suggestOpportunities(person, 3);
    const attended = store.signupsOf(person.id).filter((item) => item.status === "attended").length;

    root.innerHTML = `
      <header class="page-head">
        <h1>Hello, ${esc(person.firstName)}</h1>
        <p class="lede">You have served ${formatHours(store.hoursOf(person.id))} hours across ${plural(attended, "shift")} with ${esc(store.settings().orgName)}.</p>
      </header>

      <section aria-labelledby="mine-heading">
        <h2 id="mine-heading">Your next shifts</h2>
        ${myShifts.length === 0
          ? ui.empty("You have no shifts yet. Choose one below, or browse every opportunity.")
          : `<ul class="agenda">
              ${myShifts.map(({ opp }) => `
                <li>
                  <span class="agenda-date">${formatDate(opp.date, "short")}<br>${formatTime(opp.start)}</span>
                  <span class="agenda-main">
                    <a href="#opportunity-${opp.id}">${esc(opp.title)}</a>
                    <span class="muted">${esc(opp.location)}, until ${formatTime(opp.end)}</span>
                  </span>
                </li>`).join("")}
            </ul>`}
      </section>

      <section aria-labelledby="suggest-heading">
        <h2 id="suggest-heading">Suggested for you</h2>
        <p class="muted">Picked from your skills and the days you are available.</p>
        ${suggestions.length === 0
          ? ui.empty("No open opportunities match your skills and days right now.")
          : `<ul class="agenda">
              ${suggestions.map(({ opp, fitReasons }) => `
                <li>
                  <span class="agenda-date">${formatDate(opp.date, "short")}<br>${formatTime(opp.start)}</span>
                  <span class="agenda-main">
                    <a href="#opportunity-${opp.id}">${esc(opp.title)}</a>
                    <span class="reasons">${fitReasons.map((reason) => `<span class="flag">${esc(reason)}</span>`).join(" ")}</span>
                  </span>
                  <button type="button" class="btn btn-primary btn-small" data-action="join" data-id="${opp.id}">Sign up</button>
                </li>`).join("")}
            </ul>`}
        <p><a href="#opportunities">Browse every opportunity</a></p>
      </section>`;

    root.onclick = (event) => {
      const button = event.target.closest('[data-action="join"]');
      if (!button) return;
      const problem = App.validate.signup(person.id, button.dataset.id);
      if (problem) {
        ui.toast(problem, "error");
        return;
      }
      store.addSignup(person.id, button.dataset.id);
      ui.toast(`Signed up for ${store.opportunity(button.dataset.id).title}`);
      App.refresh();
    };
  }

  App.views.dashboard = {
    title: () => (store.role() === "organizer" ? "Dashboard" : "My home"),
    render(root) {
      const person = store.currentVolunteer();
      if (person) renderVolunteer(root, person);
      else renderOrganizer(root);
    }
  };
})(window.App);
