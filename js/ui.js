/*
 * ui.js
 * Reusable interface pieces: form fields, dialogs, confirmation prompts,
 * toast messages, badges and file downloads. Pages call these instead of
 * rebuilding the same HTML, which keeps every form looking and behaving alike.
 */
"use strict";

(function (App) {
  const { esc } = App.utils;

  /* ---------- Motion rules used by dialogs and toasts ----------
   * 1. Respect the "reduce motion" setting on the computer.
   * 2. Never animate something the keyboard started. Animation makes a key
   *    press feel slow, so a dialog opened with Enter appears at once, and
   *    Escape closes it at once.
   */
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let usingKeyboard = false;

  document.addEventListener("keydown", (event) => {
    if (!event.metaKey && !event.ctrlKey) usingKeyboard = true;
  }, true);
  document.addEventListener("pointerdown", () => { usingKeyboard = false; }, true);

  /** True when an animation should play for the action the user just took. */
  function shouldAnimate() {
    return !reducedMotion.matches && !usingKeyboard;
  }

  /* ---------- Form fields (each returns an HTML string) ---------- */

  /*
   * Every control's id is "<prefix>-<name>". Dialog and page forms use the
   * default prefix "f"; filter bars pass prefix "filter", so a dialog opened
   * over a filter bar never repeats one of its ids.
   */
  function labelText(label, required) {
    return `${esc(label)}${required ? "" : ' <span class="optional">(optional)</span>'}`;
  }

  /** A labelled text, email, date, time or number input with space for an error message. */
  function field({ label, name, type = "text", value = "", required = true, hint = "", attrs = "", prefix = "f" }) {
    const id = `${prefix}-${name}`;
    return `
      <div class="field">
        <label for="${id}">${labelText(label, required)}</label>
        ${hint ? `<p class="hint" id="${id}-hint">${esc(hint)}</p>` : ""}
        <input id="${id}" name="${name}" type="${type}" value="${esc(value)}"
          aria-describedby="${hint ? `${id}-hint ` : ""}${id}-error" ${attrs}>
        <p class="error" id="${id}-error" data-error-for="${name}"></p>
      </div>`;
  }

  function textarea({ label, name, value = "", required = false, hint = "", prefix = "f" }) {
    const id = `${prefix}-${name}`;
    return `
      <div class="field">
        <label for="${id}">${labelText(label, required)}</label>
        ${hint ? `<p class="hint" id="${id}-hint">${esc(hint)}</p>` : ""}
        <textarea id="${id}" name="${name}" rows="3"
          aria-describedby="${hint ? `${id}-hint ` : ""}${id}-error">${esc(value)}</textarea>
        <p class="error" id="${id}-error" data-error-for="${name}"></p>
      </div>`;
  }

  /** A dropdown. `options` is a list of strings or { value, label } objects. */
  function select({ label, name, options, value = "", required = true, placeholder = "", prefix = "f" }) {
    const id = `${prefix}-${name}`;
    const items = options.map((option) => (typeof option === "string" ? { value: option, label: option } : option));
    return `
      <div class="field">
        <label for="${id}">${labelText(label, required)}</label>
        <select id="${id}" name="${name}" aria-describedby="${id}-error">
          ${placeholder ? `<option value="">${esc(placeholder)}</option>` : ""}
          ${items.map((item) => `<option value="${esc(item.value)}" ${item.value === value ? "selected" : ""}>${esc(item.label)}</option>`).join("")}
        </select>
        <p class="error" id="${id}-error" data-error-for="${name}"></p>
      </div>`;
  }

  /** A group of checkboxes that share one name (skills, available days). */
  function checkGroup({ legend, name, options, selected = [], required = false, hint = "", prefix = "f" }) {
    const id = `${prefix}-${name}`;
    const items = options.map((option) => (typeof option === "string" ? { value: option, label: option } : option));
    return `
      <fieldset class="field check-group" aria-describedby="${id}-error">
        <legend>${labelText(legend, required)}</legend>
        ${hint ? `<p class="hint">${esc(hint)}</p>` : ""}
        <div class="checks">
          ${items.map((item) => `
            <label class="check">
              <input type="checkbox" name="${name}" value="${esc(item.value)}" ${selected.includes(item.value) ? "checked" : ""}>
              <span>${esc(item.label)}</span>
            </label>`).join("")}
        </div>
        <p class="error" id="${id}-error" data-error-for="${name}"></p>
      </fieldset>`;
  }

  /* ---------- Reading forms and showing errors ---------- */

  /** Collects a form's values into an object. Checkbox groups become arrays. */
  function readForm(form) {
    const data = {};
    for (const control of form.elements) {
      if (!control.name) continue;
      if (control.type === "checkbox") {
        if (!data[control.name]) data[control.name] = [];
        if (control.checked) data[control.name].push(control.value);
      } else if (control.type === "radio") {
        if (control.checked) data[control.name] = control.value;
      } else {
        data[control.name] = control.value.trim();
      }
    }
    return data;
  }

  /**
   * Shows validation messages beside their fields, marks those fields as
   * invalid for screen readers, and moves the cursor to the first problem.
   */
  function showErrors(form, errors, moveFocus = true) {
    form.querySelectorAll(".error").forEach((slot) => { slot.textContent = ""; });
    form.querySelectorAll("[aria-invalid]").forEach((control) => control.removeAttribute("aria-invalid"));

    let firstInvalid = null;
    for (const [name, message] of Object.entries(errors)) {
      const slot = form.querySelector(`[data-error-for="${name}"]`);
      if (slot) slot.textContent = message;
      const control = form.querySelector(`[name="${name}"]`);
      if (control) {
        control.setAttribute("aria-invalid", "true");
        if (!firstInvalid) firstInvalid = control;
      }
    }

    const summary = form.querySelector(".form-summary");
    const count = Object.keys(errors).length;
    if (summary) {
      summary.hidden = count === 0;
      summary.textContent = count ? `${App.utils.plural(count, "field")} need${count === 1 ? "s" : ""} fixing before this can be saved.` : "";
    }
    if (firstInvalid && moveFocus) firstInvalid.focus();
  }

  /* ---------- Dialogs ---------- */

  /**
   * Opens a pop-up form. `onSubmit(data)` should return an errors object when
   * the input is invalid; returning nothing closes the dialog.
   * Leave out submitLabel for a read-only dialog with just a Close button.
   */
  function openDialog({ title, body, submitLabel, onSubmit, danger = false, cancelLabel = "Cancel" }) {
    const dialog = document.createElement("dialog");
    dialog.className = "dialog";
    dialog.setAttribute("aria-labelledby", "dialog-title");
    dialog.innerHTML = `
      <form novalidate>
        <h2 id="dialog-title">${esc(title)}</h2>
        <div class="dialog-body">${body}</div>
        <p class="form-summary" role="alert" hidden></p>
        <div class="dialog-actions">
          <button type="button" class="btn" data-close>${submitLabel ? esc(cancelLabel) : "Close"}</button>
          ${submitLabel ? `<button type="submit" class="btn ${danger ? "btn-danger" : "btn-primary"}">${esc(submitLabel)}</button>` : ""}
        </div>
      </form>`;
    document.body.append(dialog);

    const form = dialog.querySelector("form");
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (dialog.dataset.closing) return; // ignore a second click while it closes
      const errors = onSubmit ? onSubmit(readForm(form), form) : null;
      if (errors && Object.keys(errors).length > 0) showErrors(form, errors);
      else closeDialog(dialog, "saved");
    });
    dialog.querySelector("[data-close]").addEventListener("click", () => closeDialog(dialog, ""));
    dialog.addEventListener("close", () => dialog.remove());

    // Opened with the mouse: scale in from 96%. Opened with the keyboard: appear at once.
    if (shouldAnimate()) {
      dialog.classList.add("animate-in");
      dialog.addEventListener("animationend", () => dialog.classList.remove("animate-in"), { once: true });
    }
    dialog.showModal();
    return dialog;
  }

  /**
   * Closes a dialog, fading it out first when the mouse closed it. The exit
   * (150ms) is shorter than the entrance (200ms) so the page comes back quickly.
   * Escape uses the browser's own instant close, which matches rule 2 above.
   */
  function closeDialog(dialog, returnValue) {
    if (!shouldAnimate()) {
      dialog.close(returnValue);
      return;
    }
    dialog.dataset.closing = "true";
    dialog.classList.add("animate-out");
    let closed = false;
    const finish = () => {
      if (closed) return;
      closed = true;
      dialog.close(returnValue);
    };
    dialog.addEventListener("animationend", finish, { once: true });
    setTimeout(finish, 250); // safety net if the animation event never fires
  }

  /** Asks the user to confirm an action. Resolves to true or false. */
  function confirm({ title, message, confirmLabel, danger = false }) {
    return new Promise((resolve) => {
      const dialog = openDialog({
        title,
        body: `<p>${esc(message)}</p>`,
        submitLabel: confirmLabel,
        cancelLabel: "Go back", // "Cancel" would be confusing beside "Cancel opportunity"
        danger,
        onSubmit: () => null
      });
      dialog.addEventListener("close", () => resolve(dialog.returnValue === "saved"));
    });
  }

  /* ---------- Toast messages ----------
   * Short confirmations at the bottom of the screen ("Changes saved").
   *
   *   Stacking:  the newest toast sits in front. Older ones tuck behind it,
   *              each 14px higher and 5% smaller, so you can see how many there are.
   *   Hover:     pointing at the stack fans every toast out so all can be read.
   *   Timers:    toasts disappear after 4 seconds (7 for errors). The countdown
   *              pauses while the stack is hovered or the window is hidden, so
   *              nobody misses a message.
   *   Swipe:     drag a toast down to dismiss it early. A quick flick also counts.
   *
   * Movement uses CSS transitions, not keyframe animations, because a
   * transition can change direction halfway. If three toasts arrive in a
   * row, each one smoothly re-targets instead of jumping.
   */
  const TOAST_LIMIT = 3;        // most toasts kept in the stack
  const TOAST_PEEK = 14;        // px each older toast shows above the one in front
  const TOAST_SHRINK = 0.05;    // how much smaller each older toast gets
  const TOAST_GAP = 10;         // px between toasts when the stack is fanned out
  const SWIPE_DISTANCE = 45;    // px dragged down that dismisses a toast
  const SWIPE_VELOCITY = 0.11;  // px per ms: a fast flick dismisses even if short

  const toasts = [];            // newest first: { el, height, remaining, startedAt, timer }
  const pauseReasons = new Set(); // "hover", "focus" or "hidden"; any one pauses every timer

  function toastRegion() {
    return document.getElementById("toast-region");
  }

  function isExpanded() {
    return pauseReasons.has("hover") || pauseReasons.has("focus");
  }

  /** Places every toast. Called whenever one is added, removed, or the stack is hovered. */
  function layoutToasts() {
    const region = toastRegion();
    const expanded = isExpanded();
    const frontHeight = toasts.length ? toasts[0].height : 0;
    let offset = 0;

    toasts.forEach((item, index) => {
      const style = item.el.style;
      style.zIndex = String(TOAST_LIMIT - index);
      if (expanded) {
        style.setProperty("--y", `${-offset}px`);
        style.setProperty("--scale", "1");
        style.height = `${item.height}px`;
        offset += item.height + TOAST_GAP;
      } else {
        style.setProperty("--y", `${-index * TOAST_PEEK}px`);
        style.setProperty("--scale", String(1 - index * TOAST_SHRINK));
        style.height = `${frontHeight}px`; // equal heights keep the stack edges even
      }
      item.el.dataset.front = String(index === 0);
    });

    region.dataset.expanded = String(expanded);
    // The region covers the whole stack, so moving the mouse between toasts keeps it fanned out.
    region.style.height = `${expanded ? Math.max(0, offset - TOAST_GAP) : frontHeight + (toasts.length - 1) * TOAST_PEEK}px`;
  }

  function startTimer(item) {
    item.startedAt = Date.now();
    item.timer = setTimeout(() => dismissToast(item), item.remaining);
  }

  function stopTimer(item) {
    clearTimeout(item.timer);
    item.remaining -= Date.now() - item.startedAt;
  }

  /** Turns one reason for pausing on or off, and pauses or resumes every countdown. */
  function setPaused(reason, on) {
    const wasPaused = pauseReasons.size > 0;
    if (on) pauseReasons.add(reason);
    else pauseReasons.delete(reason);
    const isPaused = pauseReasons.size > 0;
    if (isPaused && !wasPaused) toasts.forEach(stopTimer);
    if (!isPaused && wasPaused) toasts.forEach(startTimer);
    layoutToasts();
  }

  function dismissToast(item) {
    const index = toasts.indexOf(item);
    if (index === -1) return;
    clearTimeout(item.timer);
    toasts.splice(index, 1);
    item.el.dataset.removed = "true";
    setTimeout(() => item.el.remove(), 300);
    if (toasts.length === 0) {
      pauseReasons.delete("hover"); // the stack is gone, so nothing is being hovered
      pauseReasons.delete("focus");
    }
    layoutToasts();
  }

  /** Lets the user drag a toast down to dismiss it. */
  function enableSwipe(item) {
    let startY = 0;
    let startTime = 0;
    let dragging = false;

    item.el.addEventListener("pointerdown", (event) => {
      dragging = true;
      startY = event.clientY;
      startTime = Date.now();
      item.el.setPointerCapture(event.pointerId); // keep tracking even if the pointer leaves the toast
      item.el.dataset.swiping = "true";
    });

    item.el.addEventListener("pointermove", (event) => {
      if (!dragging) return;
      const distance = event.clientY - startY;
      // Downward follows the pointer. Upward meets friction, so it gives a little and no more.
      const moved = distance > 0 ? distance : -Math.sqrt(-distance) * 2;
      item.el.style.setProperty("--swipe", `${moved}px`);
    });

    const release = (event) => {
      if (!dragging) return;
      dragging = false;
      delete item.el.dataset.swiping;
      const distance = event.clientY - startY;
      const velocity = Math.abs(distance) / Math.max(1, Date.now() - startTime);
      if (distance > SWIPE_DISTANCE || (distance > 0 && velocity > SWIPE_VELOCITY)) {
        item.el.dataset.swipedOut = "true";
        dismissToast(item);
      } else {
        item.el.style.setProperty("--swipe", "0px"); // spring back into place
      }
    };
    item.el.addEventListener("pointerup", release);
    item.el.addEventListener("pointercancel", release);
  }

  /** Shows a short message at the bottom of the screen. Screen readers announce it. */
  function toast(message, kind) {
    const region = toastRegion();
    const el = document.createElement("div");
    el.className = `toast ${kind === "error" ? "toast-error" : ""}`;
    el.innerHTML = `<span class="toast-icon" aria-hidden="true">${kind === "error" ? "!" : "✓"}</span><span class="toast-text"></span>`;
    el.querySelector(".toast-text").textContent = message;
    region.append(el);

    const item = { el, height: el.offsetHeight, remaining: kind === "error" ? 7000 : 4000, startedAt: 0, timer: null };
    toasts.unshift(item);
    enableSwipe(item);
    if (pauseReasons.size === 0) startTimer(item);

    // Drop the oldest toasts beyond the limit.
    toasts.slice(TOAST_LIMIT).forEach(dismissToast);

    // Draw once below the screen edge, then on the next frame let the transition slide it up.
    layoutToasts();
    requestAnimationFrame(() => requestAnimationFrame(() => { el.dataset.mounted = "true"; }));
  }

  /* Wire up the pause reasons once the page has loaded. */
  document.addEventListener("DOMContentLoaded", () => {
    const region = toastRegion();
    region.addEventListener("mouseenter", () => setPaused("hover", true));
    region.addEventListener("mouseleave", () => setPaused("hover", false));
    region.addEventListener("focusin", () => setPaused("focus", true));
    region.addEventListener("focusout", () => setPaused("focus", false));
  });
  document.addEventListener("visibilitychange", () => setPaused("hidden", document.hidden));

  /* ---------- Small display pieces ---------- */

  const STATUS_LABELS = {
    active: "Active", pending: "Application", inactive: "Inactive",
    scheduled: "Scheduled", attended: "Attended", "no-show": "No-show",
    open: "Open", cancelled: "Cancelled"
  };

  function badge(status, text) {
    return `<span class="badge badge-${status}">${esc(text || STATUS_LABELS[status] || status)}</span>`;
  }

  /** "3 of 6 filled" with a bar. Text carries the meaning; the bar only repeats it. */
  function meter(filled, capacity) {
    const percent = Math.min(100, Math.round((filled / capacity) * 100));
    return `
      <span class="meter">
        <span class="meter-track" aria-hidden="true"><span class="meter-fill ${filled >= capacity ? "is-full" : ""}" style="width:${percent}%"></span></span>
        <span class="meter-text">${filled} of ${capacity} filled</span>
      </span>`;
  }

  function empty(message) {
    return `<p class="empty">${esc(message)}</p>`;
  }

  /* ---------- File download ---------- */

  /** Saves text as a file on the user's computer (used for CSV reports and backups). */
  function download(filename, text, mimeType) {
    const url = URL.createObjectURL(new Blob([text], { type: mimeType }));
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  App.ui = { field, textarea, select, checkGroup, readForm, showErrors, openDialog, closeDialog, confirm, toast, badge, meter, empty, download };
})(window.App);
