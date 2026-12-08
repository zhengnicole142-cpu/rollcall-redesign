/*
 * views/settings.js
 * Display preferences for everyone, plus organizer tools for the
 * organization's name and for backing up, restoring or clearing data.
 */
"use strict";

(function (App) {
  const { esc, today } = App.utils;
  const store = App.store;
  const ui = App.ui;

  App.views.setup = {
    title: () => "Settings",
    render(root) {
      const isOrganizer = store.role() === "organizer";
      const settings = store.settings();

      root.innerHTML = `
        <header class="page-head">
          <h1>Settings</h1>
          <p class="lede">Display preferences${isOrganizer ? " and your organization's data" : ""}.</p>
        </header>

        <section aria-labelledby="display-heading">
          <h2 id="display-heading">Display</h2>
          <label class="check">
            <input type="checkbox" id="large-text" ${settings.largeText ? "checked" : ""}>
            <span>Larger text</span>
          </label>
        </section>

        ${isOrganizer ? `
        <section aria-labelledby="org-heading">
          <h2 id="org-heading">Organization</h2>
          <form id="org-form" class="inline-form" novalidate>
            ${ui.field({ label: "Organization name", name: "orgName", value: settings.orgName })}
            <button type="submit" class="btn btn-primary">Save name</button>
          </form>
        </section>

        <section aria-labelledby="data-heading">
          <h2 id="data-heading">Your data</h2>
          <p>Rollcall saves everything on this computer${store.isPersistent() ? "" : " while it is open"}. A backup file lets you restore your records or move them to another computer.</p>
          <div class="button-row">
            <button type="button" class="btn" data-action="backup">Download backup</button>
            <label class="btn file-button">
              Restore from backup
              <input type="file" id="restore-file" accept=".json,application/json" class="visually-hidden">
            </label>
          </div>

          <h3>Start over</h3>
          <div class="button-row">
            <button type="button" class="btn" data-action="sample">Reload sample data</button>
            <button type="button" class="btn btn-danger" data-action="erase">Erase all records</button>
          </div>
        </section>` : ""}`;

      root.onchange = (event) => {
        if (event.target.id === "large-text") {
          store.updateSettings({ largeText: event.target.checked });
          App.applyDisplay();
          ui.toast(event.target.checked ? "Larger text turned on" : "Larger text turned off");
        }

        if (event.target.id === "restore-file" && event.target.files[0]) {
          const reader = new FileReader();
          reader.onload = () => {
            const problem = store.importJSON(String(reader.result));
            if (problem) {
              ui.toast(problem, "error");
            } else {
              ui.toast("Backup restored");
              App.start();
            }
          };
          reader.onerror = () => ui.toast("That file could not be read. Choose it again.", "error");
          reader.readAsText(event.target.files[0]);
          event.target.value = "";
        }
      };

      root.onsubmit = (event) => {
        event.preventDefault();
        if (event.target.id !== "org-form") return;
        const { errors, clean } = App.validate.orgName(ui.readForm(event.target).orgName);
        ui.showErrors(event.target, errors);
        if (Object.keys(errors).length > 0) return;
        store.updateSettings(clean);
        ui.toast("Name saved");
        App.start();
      };

      root.onclick = async (event) => {
        const button = event.target.closest("[data-action]");
        if (!button) return;

        if (button.dataset.action === "backup") {
          ui.download(`rollcall-backup-${today()}.json`, store.exportJSON(), "application/json");
          ui.toast("Backup downloaded");
        }

        if (button.dataset.action === "sample") {
          const confirmed = await ui.confirm({
            title: "Reload the sample data?",
            message: "Your current records will be replaced with the sample volunteers and opportunities. Download a backup first if you want to keep them.",
            confirmLabel: "Reload sample data",
            danger: true
          });
          if (confirmed) {
            store.resetToSample();
            ui.toast("Sample data reloaded");
            App.start();
          }
        }

        if (button.dataset.action === "erase") {
          const confirmed = await ui.confirm({
            title: "Erase all records?",
            message: `Every volunteer, opportunity and sign-up for ${settings.orgName} will be deleted so you can enter your own. This can't be undone without a backup.`,
            confirmLabel: "Erase all records",
            danger: true
          });
          if (confirmed) {
            store.eraseAll();
            ui.toast("All records erased");
            App.start();
          }
        }
      };
    }
  };
})(window.App);
