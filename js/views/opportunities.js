/*
 * views/opportunities.js
 * Two pages that share this file:
 *   1. The list of opportunities (organizers manage them; volunteers sign up).
 *   2. One opportunity's page, built around its sign-up sheet: who is coming,
 *      which spots are open, suggested volunteers, and attendance recording.
 */
"use strict";

(function (App) {
  const { esc, today, fullName, formatDate, formatTime, formatHours, shiftHours, plural } = App.utils;
  const store = App.store;
  const ui = App.ui;

  const filter = { when: "upcoming", category: "", status: "", date: "", query: "" };

  /* ---------- Shared actions ---------- */

  function openForm(id) {
    const opp = id ? store.opportunity(id) : null;
    const current = opp || {};
    ui.openDialog({
      title: opp ? `Edit ${opp.title}` : "New opportunity",
      body: `
        ${ui.field({ label: "Title", name: "title", value: current.title, hint: "What volunteers will be doing, such as Food pantry sorting." })}
        <div class="field-row">
          ${ui.select({ label: "Category", name: "category", value: current.category, placeholder: "Choose a category", options: App.data.CATEGORIES })}
          ${ui.select({ label: "Preferred skill", name: "skill", value: current.skill, placeholder: "No skill needed", options: App.data.SKILLS, required: false })}
        </div>
        <div class="field-row three">
          ${ui.field({ label: "Date", name: "date", type: "date", value: current.date })}
          ${ui.field({ label: "Start time", name: "start", type: "time", value: current.start })}
          ${ui.field({ label: "End time", name: "end", type: "time", value: current.end })}
        </div>
        <div class="field-row">
          ${ui.field({ label: "Location", name: "location", value: current.location })}
          ${ui.field({ label: "Volunteers needed", name: "capacity", value: current.capacity, attrs: 'inputmode="numeric"' })}
        </div>
        ${ui.textarea({ label: "Description", name: "description", value: current.description })}`,
      submitLabel: opp ? "Save changes" : "Create opportunity",
      onSubmit(data) {
        const { errors, clean } = App.validate.opportunity(data, id);
        if (Object.keys(errors).length > 0) return errors;
        store.saveOpportunity(clean, id);
        ui.toast(opp ? "Changes saved" : `${clean.title} created`);
        App.refresh();
        return null;
      }
    });
  }

  /** Signs the current volunteer up, after the validation rules agree. */
  function join(person, opportunityId) {
    const problem = App.validate.signup(person.id, opportunityId);
    if (problem) {
      ui.toast(problem, "error");
      return;
    }
    store.addSignup(person.id, opportunityId);
    ui.toast(`Signed up for ${store.opportunity(opportunityId).title}`);
    App.refresh();
  }

  async function leave(person, opportunityId) {
    const opp = store.opportunity(opportunityId);
    const mine = store.signupsFor(opportunityId).find((item) => item.volunteerId === person.id);
    const confirmed = await ui.confirm({
      title: "Cancel your spot?",
      message: `Your spot at ${opp.title} on ${formatDate(opp.date, "short")} will open up for someone else.`,
      confirmLabel: "Cancel my spot",
      danger: true
    });
    if (confirmed && mine) {
      store.removeSignup(mine.id);
      ui.toast("Spot cancelled");
      App.refresh();
    }
  }

  /* ---------- Page 1: the list ---------- */

  /** The button a volunteer sees on each row: sign up, cancel, or why they can't. */
  function volunteerAction(person, opp) {
    const mine = store.signupsFor(opp.id).some((item) => item.volunteerId === person.id);
    if (opp.date < today()) return mine ? ui.badge("attended", "You signed up") : "";
    if (mine) return `<button type="button" class="btn btn-small" data-action="leave" data-id="${opp.id}">Cancel my spot</button>`;
    if (store.filled(opp.id) >= opp.capacity) return ui.badge("inactive", "Full");
    return `<button type="button" class="btn btn-primary btn-small" data-action="join" data-id="${opp.id}">Sign up</button>`;
  }

  /**
   * Status filter. "open" means the sheet still has spots, "full" means every
   * spot is taken, and "cancelled" is an opportunity the organizer called off.
   */
  function matchesStatus(opp) {
    if (!filter.status) return true;
    if (filter.status === "cancelled") return opp.status === "cancelled";
    if (opp.status !== "open") return false;
    const isFull = store.filled(opp.id) >= opp.capacity;
    return filter.status === "full" ? isFull : !isFull;
  }

  function renderList(root) {
    const now = today();
    const person = store.currentVolunteer();
    const query = filter.query.toLowerCase();

    const rows = store.opportunities()
      .filter((opp) => (filter.when === "upcoming" ? opp.date >= now : filter.when === "past" ? opp.date < now : true))
      .filter((opp) => !person || opp.status === "open")       // volunteers never see cancelled events
      .filter((opp) => !filter.category || opp.category === filter.category)
      .filter((opp) => !filter.date || opp.date === filter.date)
      .filter((opp) => matchesStatus(opp))
      .filter((opp) => !query || `${opp.title} ${opp.location}`.toLowerCase().includes(query))
      .sort(filter.when === "upcoming" ? store.byDateTime : (a, b) => store.byDateTime(b, a));

    const list = root.querySelector("#opportunity-list");
    // A typed date that is not on the calendar gets a message instead of an empty list.
    const dateForm = root.querySelector(".filters");
    ui.showErrors(dateForm, filter.date && !App.validate.isRealDate(filter.date) ? { date: "Enter a real calendar date." } : {}, false);
    if (rows.length === 0) {
      list.innerHTML = ui.empty(person
        ? "No opportunities match these filters. Try a different category or time."
        : "No opportunities match these filters. Choose New opportunity to create one.");
      return;
    }

    list.innerHTML = `
      <p class="muted" role="status">Showing ${plural(rows.length, "opportunity", "opportunities")}</p>
      <div class="table-wrap"><table class="table">
        <thead><tr>
          <th scope="col">Opportunity</th><th scope="col">When</th><th scope="col">Where</th>
          <th scope="col">Sign-up sheet</th>${person ? '<th scope="col">Your spot</th>' : ""}
        </tr></thead>
        <tbody>
          ${rows.map((opp) => {
            const match = person && opp.date >= now ? App.matching.score(person, opp) : null;
            return `
            <tr>
              <th scope="row">
                <a href="#opportunity-${opp.id}">${esc(opp.title)}</a>
                ${opp.status === "cancelled" ? ui.badge("cancelled") : ""}
                <span class="muted block">${esc(opp.category)}${opp.skill ? `, ${esc(opp.skill.toLowerCase())} preferred` : ""}</span>
                ${match && match.fitReasons.length ? `<span class="reasons">${match.fitReasons.map((reason) => `<span class="flag">${esc(reason)}</span>`).join(" ")}</span>` : ""}
              </th>
              <td class="nowrap">${formatDate(opp.date, "short")}<span class="muted block">${formatTime(opp.start)} to ${formatTime(opp.end)}</span></td>
              <td>${esc(opp.location)}</td>
              <td>${ui.meter(store.filled(opp.id), opp.capacity)}</td>
              ${person ? `<td class="actions">${volunteerAction(person, opp)}</td>` : ""}
            </tr>`;
          }).join("")}
        </tbody>
      </table></div>`;
  }

  App.views.opportunities = {
    title: () => "Opportunities",
    render(root) {
      const person = store.currentVolunteer();
      root.innerHTML = `
        <header class="page-head with-action">
          <div>
            <h1>Opportunities</h1>
            <p class="lede">${person
              ? "Service activities you can join. Highlights show why one suits you."
              : "Every service activity. Choose a title to open its sign-up sheet."}</p>
          </div>
          ${person ? "" : '<button type="button" class="btn btn-primary" data-action="new">New opportunity</button>'}
        </header>

        <form class="filters" role="search" aria-label="Filter opportunities">
          ${ui.field({ label: "Search by title or place", name: "query", type: "search", value: filter.query, prefix: "filter" })}
          ${ui.select({ label: "Show", name: "when", value: filter.when, prefix: "filter", options: [
            { value: "upcoming", label: "Upcoming" }, { value: "past", label: "Past" }, { value: "all", label: "All dates" }] })}
          ${ui.select({ label: "Category", name: "category", value: filter.category, prefix: "filter", placeholder: "Any category", options: App.data.CATEGORIES })}
          ${ui.select({ label: "Status", name: "status", value: filter.status, prefix: "filter", placeholder: "Any status", options: [
            { value: "open", label: "Has open spots" }, { value: "full", label: "Full" },
            ...(person ? [] : [{ value: "cancelled", label: "Cancelled" }])] })}
          ${ui.field({ label: "On date", name: "date", type: "date", value: filter.date, prefix: "filter" })}
        </form>

        <div id="opportunity-list"></div>`;

      renderList(root);

      root.oninput = (event) => {
        if (!event.target.closest(".filters")) return;
        filter[event.target.name] = event.target.value;
        renderList(root);
      };
      root.onsubmit = (event) => event.preventDefault();
      root.onclick = (event) => {
        const button = event.target.closest("[data-action]");
        if (!button) return;
        if (button.dataset.action === "new") openForm(null);
        if (button.dataset.action === "join") join(person, button.dataset.id);
        if (button.dataset.action === "leave") leave(person, button.dataset.id);
      };
    }
  };

  /* ---------- Page 2: one opportunity and its sign-up sheet ---------- */

  /** One line of the sign-up sheet for a volunteer who has signed up. */
  function sheetLine(item, opp, viewer) {
    const signer = store.volunteer(item.volunteerId);
    const happened = opp.date <= today();
    const isOrganizer = !viewer;

    // Volunteers see other people's first name and last initial only.
    let name = signer ? fullName(signer) : "Removed volunteer";
    if (viewer && signer) name = signer.id === viewer.id ? `${fullName(signer)} (you)` : `${signer.firstName} ${signer.lastName[0]}.`;

    let result = "";
    if (item.status === "attended") result = ui.badge("attended", `Attended, ${formatHours(item.hours)} h`);
    if (item.status === "no-show") result = ui.badge("no-show");

    let buttons = "";
    if (isOrganizer) {
      if (happened) {
        buttons += `<button type="button" class="btn btn-small" data-action="record" data-id="${item.id}" title="Log whether they came and verify the hours they served">${item.status === "scheduled" ? "Record attendance" : "Change"}</button>`;
      }
      if (item.status === "scheduled") {
        buttons += `<button type="button" class="btn btn-small" data-action="remove" data-id="${item.id}">Remove</button>`;
      }
    }

    return `<li><span class="signed-name">${esc(name)}</span>${result}<span class="actions">${buttons}</span></li>`;
  }

  function openAttendance(signupId, opp) {
    const item = store.signup(signupId);
    const signer = store.volunteer(item.volunteerId);
    const attended = item.status !== "no-show";
    ui.openDialog({
      title: `Attendance: ${signer ? fullName(signer) : "volunteer"}`,
      body: `
        <fieldset class="field check-group" aria-describedby="f-status-error">
          <legend>Did they attend ${esc(opp.title)}?</legend>
          <div class="checks">
            <label class="check"><input type="radio" name="status" value="attended" ${attended ? "checked" : ""}><span>Attended</span></label>
            <label class="check"><input type="radio" name="status" value="no-show" ${attended ? "" : "checked"}><span>No-show</span></label>
          </div>
          <p class="error" id="f-status-error" data-error-for="status"></p>
        </fieldset>
        ${ui.field({
          label: "Hours served", name: "hours", required: false,
          value: item.hours === null ? formatHours(shiftHours(opp)) : formatHours(item.hours),
          hint: `The shift ran ${formatTime(opp.start)} to ${formatTime(opp.end)} (${formatHours(shiftHours(opp))} hours). Ignored for a no-show.`,
          attrs: 'inputmode="decimal"'
        })}`,
      submitLabel: "Save attendance",
      onSubmit(data) {
        const { errors, clean } = App.validate.attendance(data, opp);
        if (Object.keys(errors).length > 0) return errors;
        store.recordAttendance(signupId, clean.status, clean.hours);
        ui.toast("Attendance saved");
        App.refresh();
        return null;
      }
    });
  }

  /** The organizer's tools for filling the sheet: suggestions first, then anyone. */
  function addVolunteerSection(opp) {
    const suggestions = App.matching.suggestVolunteers(opp, 4);
    const everyoneElse = store.volunteers()
      .filter((candidate) => candidate.status === "active"
        && !store.signupsFor(opp.id).some((item) => item.volunteerId === candidate.id))
      .sort((a, b) => a.lastName.localeCompare(b.lastName));

    return `
      <section aria-labelledby="add-heading" class="no-print">
        <h2 id="add-heading">Add a volunteer</h2>
        ${suggestions.length === 0 ? "" : `
          <p class="muted">Suggested because of their skills, available days and attendance record.</p>
          <ul class="agenda">
            ${suggestions.map(({ person: candidate, reasons }) => `
              <li>
                <span class="agenda-main">
                  <strong>${esc(fullName(candidate))}</strong>
                  <span class="reasons">${reasons.map((reason) => `<span class="flag">${esc(reason)}</span>`).join(" ")}</span>
                </span>
                <button type="button" class="btn btn-primary btn-small" data-action="add" data-id="${candidate.id}">Add to sheet</button>
              </li>`).join("")}
          </ul>`}
        <form class="inline-form" data-form="add-anyone" novalidate>
          ${ui.select({
            label: suggestions.length ? "Or add someone else" : "Choose a volunteer", name: "volunteerId",
            placeholder: "Choose a volunteer", options: everyoneElse.map((candidate) => ({ value: candidate.id, label: fullName(candidate) }))
          })}
          <button type="submit" class="btn">Add to sheet</button>
        </form>
      </section>`;
  }

  function renderDetail(root, id) {
    const opp = store.opportunity(id);
    if (!opp) {
      root.innerHTML = `
        <header class="page-head"><h1>Opportunity not found</h1>
        <p class="lede">It may have been removed. <a href="#opportunities">See every opportunity</a>.</p></header>`;
      return;
    }

    const viewer = store.currentVolunteer();            // null when the organizer is looking
    const now = today();
    const sheet = store.signupsFor(opp.id);
    const openSpots = Math.max(0, opp.capacity - sheet.length);
    const unrecorded = sheet.filter((item) => item.status === "scheduled");
    const isMine = viewer && sheet.some((item) => item.volunteerId === viewer.id);
    const canChangeSheet = opp.status === "open" && openSpots > 0;

    let volunteerButton = "";
    if (viewer && opp.status === "open" && opp.date >= now) {
      if (isMine) volunteerButton = '<button type="button" class="btn" data-action="leave">Cancel my spot</button>';
      else if (openSpots > 0) volunteerButton = '<button type="button" class="btn btn-primary" data-action="join">Sign up</button>';
    }

    root.innerHTML = `
      <p class="no-print"><a href="#opportunities">All opportunities</a></p>
      <header class="page-head with-action">
        <div>
          <h1>${esc(opp.title)} ${opp.status === "cancelled" ? ui.badge("cancelled") : ""}</h1>
          <p class="lede">${formatDate(opp.date, "long")}, ${formatTime(opp.start)} to ${formatTime(opp.end)}</p>
        </div>
        <div class="head-actions no-print">
          ${viewer ? volunteerButton : `
            <button type="button" class="btn" data-action="edit">Edit details</button>
            <button type="button" class="btn" data-action="${opp.status === "open" ? "cancel" : "reopen"}">${opp.status === "open" ? "Cancel opportunity" : "Reopen opportunity"}</button>`}
        </div>
      </header>

      <dl class="facts">
        <div><dt>Where</dt><dd>${esc(opp.location)}</dd></div>
        <div><dt>Category</dt><dd>${esc(opp.category)}</dd></div>
        <div><dt>Preferred skill</dt><dd>${opp.skill ? esc(opp.skill) : "None needed"}</dd></div>
        <div><dt>Shift length</dt><dd>${formatHours(shiftHours(opp))} hours</dd></div>
      </dl>
      ${opp.description ? `<p class="description">${esc(opp.description)}</p>` : ""}

      <section aria-labelledby="sheet-heading">
        <div class="section-head">
          <h2 id="sheet-heading">Sign-up sheet</h2>
          <p class="muted">${sheet.length} of ${opp.capacity} spots filled${openSpots ? `, ${openSpots} open` : ""}</p>
        </div>
        <ol class="signup-sheet">
          ${sheet.map((item) => sheetLine(item, opp, viewer)).join("")}
          ${Array.from({ length: openSpots }, () => '<li class="open-line"><span>Open spot</span></li>').join("")}
        </ol>
        ${!viewer && opp.date <= now && unrecorded.length > 0 ? `
          <p class="no-print"><button type="button" class="btn" data-action="record-all" title="Verify the full shift length for everyone not yet recorded">Mark everyone attended (${formatHours(shiftHours(opp))} h each)</button>
          <span class="muted">Records the full shift for the ${plural(unrecorded.length, "person", "people")} not yet recorded.</span></p>` : ""}
      </section>

      ${!viewer && canChangeSheet ? addVolunteerSection(opp) : ""}`;

    /* Adds a volunteer chosen by the organizer; walk-ins on past dates are allowed. */
    const addToSheet = (volunteerId) => {
      const problem = App.validate.signup(volunteerId, opp.id, { allowPast: true });
      if (problem) return problem;
      store.addSignup(volunteerId, opp.id);
      ui.toast(`${fullName(store.volunteer(volunteerId))} added to the sheet`);
      App.refresh();
      return "";
    };

    root.onsubmit = (event) => {
      event.preventDefault();
      if (event.target.dataset.form !== "add-anyone") return;
      const problem = addToSheet(ui.readForm(event.target).volunteerId);
      if (problem) ui.showErrors(event.target, { volunteerId: problem });
    };

    root.onclick = async (event) => {
      const button = event.target.closest("[data-action]");
      if (!button) return;
      const action = button.dataset.action;

      if (action === "edit") openForm(opp.id);
      if (action === "join") join(viewer, opp.id);
      if (action === "leave") leave(viewer, opp.id);
      if (action === "record") openAttendance(button.dataset.id, opp);

      if (action === "add") {
        const problem = addToSheet(button.dataset.id);
        if (problem) ui.toast(problem, "error");
      }

      if (action === "remove") {
        store.removeSignup(button.dataset.id);
        ui.toast("Removed from the sheet");
        App.refresh();
      }

      if (action === "record-all") {
        unrecorded.forEach((item) => store.recordAttendance(item.id, "attended", shiftHours(opp)));
        ui.toast(`Attendance saved for ${plural(unrecorded.length, "person", "people")}`);
        App.refresh();
      }

      if (action === "reopen") {
        store.setOpportunityStatus(opp.id, "open");
        ui.toast("Opportunity reopened");
        App.refresh();
      }

      if (action === "cancel") {
        const confirmed = await ui.confirm({
          title: `Cancel ${opp.title}?`,
          message: "Volunteers will no longer see it. The sign-up sheet is kept, and you can reopen the opportunity later.",
          confirmLabel: "Cancel opportunity",
          danger: true
        });
        if (confirmed) {
          store.setOpportunityStatus(opp.id, "cancelled");
          ui.toast("Opportunity cancelled");
          App.refresh();
        }
      }
    };
  }

  App.views.opportunity = {
    title: (id) => (store.opportunity(id) ? store.opportunity(id).title : "Opportunity"),
    render: renderDetail
  };
})(window.App);
