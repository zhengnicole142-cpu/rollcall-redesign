/*
 * views/apply.js
 * The recruiting form, reached from the start screen. It fills the window
 * with no menu, so a laptop can be left open at a sign-up table. Each
 * application is saved as "pending" until an organizer approves it.
 */
"use strict";

(function (App) {
  const { esc } = App.utils;
  const store = App.store;
  const ui = App.ui;

  let lastApplicant = ""; // first name shown on the thank-you message

  function renderForm(root) {
    root.innerHTML = `
      <div class="public-page">
      <p class="public-bar"><span class="brand-name">Rollcall</span><a href="#welcome">Back to start</a></p>
      <header class="page-head">
        <h1>Volunteer with ${esc(store.settings().orgName)}</h1>
        <p class="lede">Tell us how to reach you and when you can help. A coordinator reviews every application.</p>
      </header>

      <form class="sheet form-page" novalidate>
        ${App.volunteerFormFields(null)}
        <p class="form-summary" role="alert" hidden></p>
        <button type="submit" class="btn btn-primary">Send application</button>
      </form>
      </div>`;

    root.onsubmit = (event) => {
      event.preventDefault();
      const form = event.target;
      const { errors, clean } = App.validate.volunteer(ui.readForm(form), null);
      if (Object.keys(errors).length > 0) {
        ui.showErrors(form, errors);
        return;
      }
      store.saveVolunteer(clean, null, "pending");
      lastApplicant = clean.firstName;
      ui.toast("Application sent");
      renderThanks(root);
      App.refreshMenu();
    };
  }

  function renderThanks(root) {
    root.innerHTML = `
      <div class="public-page">
      <p class="public-bar"><span class="brand-name">Rollcall</span><a href="#welcome">Back to start</a></p>
      <header class="page-head">
        <h1 tabindex="-1" id="thanks-heading">Thank you, ${esc(lastApplicant)}</h1>
        <p class="lede">Your application was sent. A coordinator will review it and contact you about your first shift.</p>
      </header>
      <p><button type="button" class="btn btn-primary" data-action="again">Start another application</button></p>
      </div>`;
    root.querySelector("#thanks-heading").focus();
    root.onsubmit = null;
    root.onclick = (event) => {
      if (event.target.closest('[data-action="again"]')) renderForm(root);
    };
  }

  App.views.apply = {
    title: () => "Application form",
    render: renderForm
  };
})(window.App);
