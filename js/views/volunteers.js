/*
 * views/volunteers.js
 * Organizer page for managing people: search and filter the list, add or edit
 * a volunteer, approve or decline applications, deactivate or reactivate, and
 * view one volunteer's history.
 */
"use strict";

(function (App) {
  const { esc, fullName, formatHours, formatDate, plural } = App.utils;
  const store = App.store;
  const ui = App.ui;

  /* The filter settings are kept here so they survive when the list redraws. */
  const filter = { status: "all", skill: "", day: "", query: "" };

  /** The fields shared by the Add/Edit dialog and the public application form. */
  function formFields(person) {
    const current = person || {};
    return `
      <div class="field-row">
        ${ui.field({ label: "First name", name: "firstName", value: current.firstName, attrs: 'autocomplete="off"' })}
        ${ui.field({ label: "Last name", name: "lastName", value: current.lastName, attrs: 'autocomplete="off"' })}
      </div>
      <div class="field-row">
        ${ui.field({ label: "Email", name: "email", type: "email", value: current.email, attrs: 'autocomplete="off"' })}
        ${ui.field({ label: "Phone (10 digits)", name: "phone", type: "tel", value: current.phone, attrs: 'autocomplete="off"' })}
      </div>
      ${ui.checkGroup({ legend: "Available days", name: "availability", options: App.data.DAYS.map((day) => ({ value: day, label: App.utils.DAY_NAMES[day] })), selected: current.availability || [], required: true })}
      ${ui.checkGroup({ legend: "Skills", name: "skills", options: App.data.SKILLS, selected: current.skills || [] })}
      ${ui.textarea({ label: "Notes", name: "notes", value: current.notes, hint: "Allergies, group size, anything a shift leader should know." })}`;
  }

  function openForm(id) {
    const person = id ? store.volunteer(id) : null;
    ui.openDialog({
      title: person ? `Edit ${fullName(person)}` : "Add a volunteer",
      body: formFields(person),
      submitLabel: person ? "Save changes" : "Add volunteer",
      onSubmit(data) {
        const { errors, clean } = App.validate.volunteer(data, id);
        if (Object.keys(errors).length > 0) return errors;
        store.saveVolunteer(clean, id, "active");
        ui.toast(person ? "Changes saved" : `${clean.firstName} ${clean.lastName} added`);
        App.refresh();
        return null;
      }
    });
  }

  /** Read-only dialog listing every shift a volunteer has signed up for. */
  function openHistory(id) {
    const person = store.volunteer(id);
    const rows = store.signupsOf(id)
      .map((item) => ({ item, opp: store.opportunity(item.opportunityId) }))
      .filter(({ opp }) => opp)
      .sort((a, b) => store.byDateTime(b.opp, a.opp));

    ui.openDialog({
      title: `${fullName(person)}: history`,
      body: `
        <p>${esc(person.email)}, ${esc(person.phone)}. Joined ${formatDate(person.joined)}.
           ${formatHours(store.hoursOf(id))} hours served.</p>
        ${person.notes ? `<p><strong>Notes:</strong> ${esc(person.notes)}</p>` : ""}
        ${rows.length === 0 ? ui.empty("No shifts yet.") : `
          <div class="table-wrap"><table class="table">
            <thead><tr><th scope="col">Date</th><th scope="col">Opportunity</th><th scope="col">Result</th><th scope="col" class="num">Hours</th></tr></thead>
            <tbody>
              ${rows.map(({ item, opp }) => `
                <tr>
                  <td>${formatDate(opp.date)}</td>
                  <td>${esc(opp.title)}</td>
                  <td>${ui.badge(item.status)}</td>
                  <td class="num">${item.hours === null ? "" : formatHours(item.hours)}</td>
                </tr>`).join("")}
            </tbody>
          </table></div>`}`
    });
  }

  /** Buttons shown in a row depend on the volunteer's status. */
  function actionButtons(person) {
    const button = (action, label, extra) =>
      `<button type="button" class="btn btn-small ${extra || ""}" data-action="${action}" data-id="${person.id}">${label}</button>`;
    if (person.status === "pending") return button("approve", "Approve", "btn-primary") + button("decline", "Decline");
    const remove = `<button type="button" class="btn btn-small btn-danger" data-action="delete" data-id="${person.id}" title="Permanently delete this volunteer and their shift records">Delete</button>`;
    if (person.status === "active") {
      return button("edit", "Edit") + `<button type="button" class="btn btn-small" data-action="deactivate" data-id="${person.id}" title="Keep their hours on record but stop scheduling them">Deactivate</button>` + remove;
    }
    return button("edit", "Edit") + button("reactivate", "Reactivate") + remove;
  }

  /** Draws only the table, so typing in the search box keeps its focus. */
  function renderList(root) {
    const query = filter.query.toLowerCase();
    const rows = store.volunteers()
      .filter((person) => filter.status === "all" || person.status === filter.status)
      .filter((person) => !filter.skill || person.skills.includes(filter.skill))
      .filter((person) => !filter.day || person.availability.includes(filter.day))
      .filter((person) => !query || `${fullName(person)} ${person.email}`.toLowerCase().includes(query))
      .sort((a, b) => a.lastName.localeCompare(b.lastName) || a.firstName.localeCompare(b.firstName));

    const list = root.querySelector("#volunteer-list");
    if (rows.length === 0) {
      list.innerHTML = ui.empty(store.volunteers().length === 0
        ? "No volunteers yet. Choose Add volunteer, or collect sign-ups with the application form."
        : "No volunteers match these filters. Clear the search or choose a different status.");
      return;
    }

    list.innerHTML = `
      <p class="muted" role="status">Showing ${plural(rows.length, "person", "people")}</p>
      <div class="table-wrap"><table class="table">
        <thead><tr>
          <th scope="col">Name</th><th scope="col">Skills</th><th scope="col">Available</th>
          <th scope="col" class="num">Hours</th><th scope="col">Status</th><th scope="col">Actions</th>
        </tr></thead>
        <tbody>
          ${rows.map((person) => `
            <tr>
              <th scope="row">
                <button type="button" class="link-button" data-action="history" data-id="${person.id}">${esc(fullName(person))}</button>
                <span class="muted block">${esc(person.email)}<br>${esc(person.phone)}</span>
              </th>
              <td>${person.skills.length ? esc(person.skills.join(", ")) : '<span class="muted">None listed</span>'}</td>
              <td>${esc(person.availability.join(", "))}</td>
              <td class="num">${formatHours(store.hoursOf(person.id))}</td>
              <td>${ui.badge(person.status)}</td>
              <td class="actions">${actionButtons(person)}</td>
            </tr>`).join("")}
        </tbody>
      </table></div>`;
  }

  async function handleAction(action, id) {
    const person = id ? store.volunteer(id) : null;

    if (action === "add") openForm(null);
    if (action === "edit") openForm(id);
    if (action === "history") openHistory(id);

    if (action === "approve") {
      store.setVolunteerStatus(id, "active");
      ui.toast(`${fullName(person)} approved`);
      App.refresh();
    }

    if (action === "reactivate") {
      store.setVolunteerStatus(id, "active");
      ui.toast(`${fullName(person)} reactivated`);
      App.refresh();
    }

    if (action === "decline") {
      const confirmed = await ui.confirm({
        title: "Decline this application?",
        message: `${fullName(person)}'s application will be deleted. This can't be undone.`,
        confirmLabel: "Decline application",
        danger: true
      });
      if (confirmed) {
        store.removeVolunteer(id);
        ui.toast("Application declined");
        App.refresh();
      }
    }

    if (action === "delete") {
      const shifts = store.signupsOf(id).length;
      const confirmed = await ui.confirm({
        title: `Delete ${fullName(person)}?`,
        message: `Their profile${shifts ? ` and ${plural(shifts, "shift record")} (including ${formatHours(store.hoursOf(id))} logged hours)` : ""} will be removed for good. To keep their hours in reports, choose Deactivate instead. This can't be undone without a backup.`,
        confirmLabel: "Delete volunteer",
        danger: true
      });
      if (confirmed) {
        store.removeVolunteer(id);
        ui.toast(`${fullName(person)} deleted`);
        App.refresh();
      }
    }

    if (action === "deactivate") {
      const confirmed = await ui.confirm({
        title: `Deactivate ${fullName(person)}?`,
        message: "Their upcoming spots will be freed for other volunteers. Their past hours stay on record, and you can reactivate them at any time.",
        confirmLabel: "Deactivate",
        danger: true
      });
      if (confirmed) {
        store.setVolunteerStatus(id, "inactive");
        ui.toast(`${fullName(person)} deactivated`);
        App.refresh();
      }
    }
  }

  App.views.volunteers = {
    title: () => "Volunteers",

    /** Called from the dashboard so "Review applications" opens the right filter. */
    showApplications() {
      filter.status = "pending";
      filter.skill = "";
      filter.day = "";
      filter.query = "";
    },

    render(root) {
      root.innerHTML = `
        <header class="page-head with-action">
          <div>
            <h1>Volunteers</h1>
            <p class="lede">Everyone on record. Choose a name to see their history.</p>
          </div>
          <button type="button" class="btn btn-primary" data-action="add">Add volunteer</button>
        </header>

        <form class="filters" role="search" aria-label="Filter volunteers">
          ${ui.field({ label: "Search by name or email", name: "query", type: "search", value: filter.query, prefix: "filter" })}
          ${ui.select({ label: "Show", name: "status", value: filter.status, prefix: "filter", options: [
            { value: "all", label: "Everyone" }, { value: "active", label: "Active volunteers" },
            { value: "pending", label: "Applications" }, { value: "inactive", label: "Inactive volunteers" }] })}
          ${ui.select({ label: "Skill", name: "skill", value: filter.skill, prefix: "filter", placeholder: "Any skill", options: App.data.SKILLS })}
          ${ui.select({ label: "Available on", name: "day", value: filter.day, prefix: "filter", placeholder: "Any day", options: App.data.DAYS.map((day) => ({ value: day, label: App.utils.DAY_NAMES[day] })) })}
        </form>

        <div id="volunteer-list"></div>`;

      renderList(root);

      root.oninput = (event) => {
        if (!event.target.closest(".filters")) return;
        filter[event.target.name] = event.target.value;
        renderList(root);
      };
      root.onsubmit = (event) => event.preventDefault();
      root.onclick = (event) => {
        const button = event.target.closest("[data-action]");
        if (button) handleAction(button.dataset.action, button.dataset.id);
      };
    }
  };

  /* Shared with the application form page. */
  App.volunteerFormFields = formFields;
})(window.App);
