/*
 * views/welcome.js
 * The start screen. It is the first thing anyone sees, and the way in for
 * each kind of user: organizers, volunteers, and people who want to apply.
 * The sheet on the right is live: it shows the next real opportunity.
 */
"use strict";

(function (App) {
  const { esc, fullName, formatDate, formatTime, plural } = App.utils;
  const store = App.store;
  const ui = App.ui;

  const PREVIEW_LINES = 6;   // most lines shown on the preview sheet
  const OPEN_CARDS = 3;      // opportunity cards shown below the hero
  let choosingName = false;  // true while the volunteer name picker is showing

  /** The tilted sign-up sheet: the next opportunity, with first names only. */
  function previewSheet() {
    const opp = store.upcoming()[0];
    if (!opp) {
      return `
        <figure class="hero-sheet">
          <figcaption><strong>Your first opportunity</strong><span>Create one to start a sign-up sheet</span></figcaption>
          <ol class="signup-sheet">
            ${Array.from({ length: 4 }, () => '<li class="open-line"><span>Open spot</span></li>').join("")}
          </ol>
        </figure>`;
    }

    const lines = Math.min(opp.capacity, PREVIEW_LINES);
    const names = store.signupsFor(opp.id)
      .map((item) => store.volunteer(item.volunteerId))
      .filter(Boolean)
      .slice(0, lines)
      .map((person) => `${person.firstName} ${person.lastName[0]}.`); // a public screen shows no full names
    const open = opp.capacity - store.filled(opp.id);

    return `
      <figure class="hero-sheet">
        <figcaption>
          <strong>${esc(opp.title)}</strong>
          <span>${formatDate(opp.date, "short")}, ${formatTime(opp.start)} to ${formatTime(opp.end)}</span>
        </figcaption>
        <ol class="signup-sheet">
          ${names.map((name, index) => `<li><span class="signed-name" style="--order:${index}">${esc(name)}</span></li>`).join("")}
          ${Array.from({ length: lines - names.length }, () => '<li class="open-line"><span>Open spot</span></li>').join("")}
        </ol>
        <p class="hero-note">${open > 0 ? `<span class="flag">${plural(open, "open spot")}</span>` : "This sheet is full"}</p>
      </figure>`;
  }

  /** The three ways in, or the name picker after "I'm a volunteer". */
  function choices() {
    if (!choosingName) {
      return `
        <div class="choice-row">
          <button type="button" class="btn-pill btn-pill-solid" data-action="organizer">I'm an organizer</button>
          <button type="button" class="btn-pill" data-action="volunteer">I'm a volunteer</button>
          <a class="btn-pill" href="#apply">Apply to volunteer</a>
        </div>`;
    }

    const active = store.volunteers()
      .filter((person) => person.status === "active")
      .sort((a, b) => a.lastName.localeCompare(b.lastName));

    if (active.length === 0) {
      return `
        <p class="welcome-lede">No volunteers are on record yet. Apply to volunteer, or ask an organizer to add you.</p>
        <div class="choice-row">
          <a class="btn-pill btn-pill-solid" href="#apply">Apply to volunteer</a>
          <button type="button" class="btn-pill" data-action="back">Back</button>
        </div>`;
    }

    return `
      <form class="choose-name" novalidate>
        ${ui.select({
          label: "Your name", name: "volunteerId", placeholder: "Choose your name",
          options: active.map((person) => ({ value: person.id, label: fullName(person) }))
        })}
        <div class="choice-row">
          <button type="submit" class="btn-pill btn-pill-solid">Continue</button>
          <button type="button" class="btn-pill" data-action="back">Back</button>
        </div>
      </form>`;
  }

  /** Cards for the next few open opportunities, like listings on a volunteering site. */
  function openCards() {
    const list = store.upcoming().slice(0, OPEN_CARDS);
    if (list.length === 0) return "";
    return `
      <section class="welcome-section" aria-labelledby="open-heading">
        <p class="eyebrow">Opportunities</p>
        <h2 id="open-heading">Ways to help this month</h2>
        <ul class="listing-cards">
          ${list.map((opp) => {
            const open = Math.max(0, opp.capacity - store.filled(opp.id));
            return `
              <li class="listing-card">
                <span class="listing-tag">${esc(opp.category)}</span>
                <h3>${esc(opp.title)}</h3>
                <p class="muted">${formatDate(opp.date, "short")}, ${formatTime(opp.start)} to ${formatTime(opp.end)}<br>${esc(opp.location)}</p>
                <p class="listing-spots">${open > 0 ? plural(open, "open spot") : "Sheet is full"}</p>
              </li>`;
          }).join("")}
        </ul>
        <p class="welcome-cta"><a class="btn btn-primary" href="#apply">Apply to volunteer</a></p>
      </section>`;
  }

  function render(root) {
    const org = esc(store.settings().orgName);
    root.innerHTML = `
      <div class="welcome">
        <section class="welcome-hero">
          <p class="welcome-bar">
            <span class="brand-name">Rollcall</span>
            <span>${org}</span>
          </p>
          <div class="welcome-body">
            <div>
              <p class="eyebrow eyebrow-light">Volunteer with ${org}</p>
              <h1>Every volunteer, every shift, every hour in one place.</h1>
              <p class="welcome-lede">Rollcall helps ${org} recruit volunteers, fill sign-up sheets and keep a record of service.</p>
              <div id="welcome-choices">${choices()}</div>
            </div>
            ${previewSheet()}
          </div>
        </section>

        <section class="welcome-section" aria-labelledby="how-heading">
          <p class="eyebrow">How it works</p>
          <h2 id="how-heading">Doing good takes a team. Rollcall keeps it together.</h2>
          <ul class="feature-cards">
            <li class="feature-card">
              <img src="img/spot-sprout.svg" alt="" width="160" height="120">
              <h3>Grow your team</h3>
              <p>New volunteers apply in minutes. Organizers review every application before anyone is scheduled.</p>
            </li>
            <li class="feature-card">
              <img src="img/spot-sheet.svg" alt="" width="160" height="120">
              <h3>Fill every sign-up sheet</h3>
              <p>Smart matching suggests the right people for each shift, by skill, available days and attendance.</p>
            </li>
            <li class="feature-card">
              <img src="img/spot-earth.svg" alt="" width="160" height="120">
              <h3>See your impact</h3>
              <p>Attendance and hours are recorded on each sheet, and reports total them by volunteer, activity and month.</p>
            </li>
          </ul>
        </section>

        ${openCards()}

        <footer class="welcome-footer">
          <span class="brand-name">Rollcall</span>
          <span>Volunteer management for ${org}. Works offline; data stays on this computer.</span>
        </footer>
      </div>`;

    /* Redraws only the buttons, then puts the cursor on the first control. */
    const showChoices = () => {
      const area = root.querySelector("#welcome-choices");
      area.innerHTML = choices();
      area.querySelector("select, button, a").focus();
    };

    root.onclick = (event) => {
      const button = event.target.closest("[data-action]");
      if (!button) return;

      if (button.dataset.action === "organizer") {
        store.updateSettings({ role: "organizer", volunteerId: null });
        window.location.hash = "#dashboard";
      }
      if (button.dataset.action === "volunteer") {
        choosingName = true;
        showChoices();
      }
      if (button.dataset.action === "back") {
        choosingName = false;
        showChoices();
      }
    };

    root.onsubmit = (event) => {
      event.preventDefault();
      const volunteerId = ui.readForm(event.target).volunteerId;
      if (!volunteerId) {
        ui.showErrors(event.target, { volunteerId: "Choose your name to continue." });
        return;
      }
      choosingName = false;
      store.updateSettings({ role: "volunteer", volunteerId });
      window.location.hash = "#dashboard";
    };
  }

  App.views.welcome = { title: () => "Welcome", render };
})(window.App);
