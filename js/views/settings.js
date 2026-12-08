/*
 * views/settings.js
 * Display preferences for everyone (text size, line and letter spacing,
 * theme, and a reset), plus organizer tools for the
 * organization's name and for backing up, restoring or clearing data.
 */
"use strict";

(function (App) {
  const { esc, today } = App.utils;
  const store = App.store;
  const ui = App.ui;

  /* Labels for each display choice, in the order of store.DISPLAY_CHOICES. */
  const DISPLAY_LABELS = {
    textSize: { "100": "100%", "125": "125%", "150": "150%" },
    lineSpacing: { normal: "Normal", relaxed: "Relaxed", extra: "Extra" },
    letterSpacing: { normal: "Normal", wide: "Wide", extra: "Extra" },
    theme: { default: "Default", dark: "Dark", contrast: "High contrast" }
  };

  /** What the toast says after a change, such as "Theme: Dark". */
  const DISPLAY_NAMES = { textSize: "Text size", lineSpacing: "Line spacing", letterSpacing: "Letter spacing", theme: "Theme" };

  /**
   * A row of pill-shaped choices built from radio buttons, so it works with
   * the keyboard (arrow keys move between choices) and screen readers.
   */
  function segmented(name, legend, hint, current) {
    return `
      <fieldset class="field segmented-field">
        <legend>${esc(legend)}</legend>
        <p class="hint">${esc(hint)}</p>
        <div class="segmented">
          ${store.DISPLAY_CHOICES[name].map((value) => `
            <label class="segment">
              <input type="radio" name="${name}" value="${value}" ${value === current ? "checked" : ""}>
              <span>${esc(DISPLAY_LABELS[name][value])}</span>
            </label>`).join("")}
        </div>
      </fieldset>`;
  }

  /** The text size choices with A− and A+ buttons on either side. */
  function textSizeControl(current) {
    const sizes = store.DISPLAY_CHOICES.textSize;
    const index = sizes.indexOf(current);
    return `
      <fieldset class="field segmented-field">
        <legend>Text size</legend>
        <p class="hint">Makes every page larger. Your browser's zoom works too.</p>
        <div class="segmented-row">
          <button type="button" class="btn btn-small step-button" data-action="text-smaller" aria-label="Decrease text size" title="Decrease text size" ${index === 0 ? "disabled" : ""}>A−</button>
          <div class="segmented">
            ${sizes.map((value) => `
              <label class="segment">
                <input type="radio" name="textSize" value="${value}" ${value === current ? "checked" : ""}>
                <span>${DISPLAY_LABELS.textSize[value]}</span>
              </label>`).join("")}
          </div>
          <button type="button" class="btn btn-small step-button" data-action="text-larger" aria-label="Increase text size" title="Increase text size" ${index === sizes.length - 1 ? "disabled" : ""}>A+</button>
        </div>
      </fieldset>`;
  }

  App.views.setup = {
    title: () => "Settings",
    render(root) {
      const isOrganizer = store.role() === "organizer";
      const settings = store.settings();
      const display = store.display();

      root.innerHTML = `
        <header class="page-head">
          <h1>Settings</h1>
          <p class="lede">Display preferences${isOrganizer ? " and your organization's data" : ""}.</p>
        </header>

        <section aria-labelledby="display-heading">
          <h2 id="display-heading">Display</h2>
          <p class="muted">These choices apply on this computer for everyone using Rollcall.</p>
          <form id="display-form" class="sheet display-settings" novalidate aria-label="Display settings">
            ${textSizeControl(display.textSize)}
            ${segmented("lineSpacing", "Line spacing", "More space between lines of text.", display.lineSpacing)}
            ${segmented("letterSpacing", "Letter spacing", "More space between letters and words.", display.letterSpacing)}
            ${segmented("theme", "Theme", "Dark is easier on the eyes in low light. High contrast uses black and white with strong outlines.", display.theme)}
            <div class="display-preview" aria-hidden="true">
              <strong>Preview</strong>
              <p>Weekend food drive needs 3 more volunteers on Saturday morning.</p>
            </div>
            <button type="button" class="btn" data-action="reset-display" title="Text size, spacing and theme go back to how Rollcall started">Reset all display settings</button>
          </form>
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
        if (event.target.closest("#display-form") && event.target.type === "radio") {
          const { name, value } = event.target;
          store.updateDisplay({ [name]: value });
          App.applyDisplay();
          if (name === "textSize") App.refresh(); // updates which of A− and A+ can be pressed
          ui.toast(`${DISPLAY_NAMES[name]}: ${DISPLAY_LABELS[name][value]}`);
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
        if (event.target.id !== "org-form") return; // the display form has no submit; changes apply at once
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

        if (button.dataset.action === "text-smaller" || button.dataset.action === "text-larger") {
          const sizes = store.DISPLAY_CHOICES.textSize;
          const step = button.dataset.action === "text-larger" ? 1 : -1;
          const next = sizes[sizes.indexOf(store.display().textSize) + step];
          if (next) {
            store.updateDisplay({ textSize: next });
            App.applyDisplay();
            App.refresh();
            ui.toast(`Text size: ${DISPLAY_LABELS.textSize[next]}`);
            // Keep keyboard focus on the same button after the page redraws.
            const again = document.querySelector(`[data-action="${button.dataset.action}"]:not([disabled])`)
              || document.querySelector('#display-form input[name="textSize"]:checked');
            if (again) again.focus();
          }
        }

        if (button.dataset.action === "reset-display") {
          store.resetDisplay();
          App.applyDisplay();
          App.refresh();
          ui.toast("Display settings restored to default");
        }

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
