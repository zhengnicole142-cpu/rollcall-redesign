/*
 * app.js
 * Starts the program and connects everything: builds the menu for the
 * current role, switches pages when the address changes, and redraws the
 * current page after data changes. This file loads last.
 *
 * Pages are chosen by the part of the address after "#":
 *   index.html                   shows the start screen (App.views.welcome)
 *   index.html#volunteers        shows App.views.volunteers
 *   index.html#opportunity-o7    shows App.views.opportunity for id "o7"
 */
"use strict";

(function (App) {
  const { esc } = App.utils;
  const store = App.store;

  /* Menu for each role: [page name, label]. A page not listed here can't be opened by that role. */
  const MENUS = {
    organizer: [
      ["dashboard", "Dashboard"], ["volunteers", "Volunteers"], ["opportunities", "Opportunities"],
      ["schedule", "Schedule"], ["reports", "Reports"], ["apply", "Application form"],
      ["help", "Help"], ["setup", "Settings"]
    ],
    volunteer: [
      ["dashboard", "My home"], ["opportunities", "Opportunities"], ["schedule", "My schedule"],
      ["help", "Help"], ["setup", "Settings"]
    ]
  };

  const DETAIL_PREFIX = "opportunity-";

  /* Pages anyone can open. They fill the whole window, with no menu. */
  const PUBLIC_PAGES = ["welcome", "apply"];

  /** Reads the address and decides which page to show. Unknown pages fall back to the dashboard. */
  function currentRoute() {
    const name = window.location.hash.replace(/^#/, "") || "welcome";
    if (PUBLIC_PAGES.includes(name)) return { page: name, param: null, menu: null };
    if (name.startsWith(DETAIL_PREFIX)) return { page: "opportunity", param: name.slice(DETAIL_PREFIX.length), menu: "opportunities" };
    const allowed = MENUS[store.role()].some(([page]) => page === name);
    return allowed ? { page: name, param: null, menu: name } : { page: "dashboard", param: null, menu: "dashboard" };
  }

  /** Draws the menu, shows who is using the program, and marks the current page. */
  function renderMenu() {
    const route = currentRoute();
    const pending = store.volunteers().filter((person) => person.status === "pending").length;

    document.getElementById("org-name").textContent = store.settings().orgName;

    document.getElementById("nav-list").innerHTML = MENUS[store.role()].map(([page, label]) => `
      <li>
        <a href="#${page}" ${page === route.menu ? 'aria-current="page"' : ""}>
          ${esc(label)}
          ${page === "volunteers" && pending > 0 ? `<span class="count">${pending}<span class="visually-hidden"> applications to review</span></span>` : ""}
        </a>
      </li>`).join("");

    const viewer = store.currentVolunteer();
    document.getElementById("who-name").textContent = viewer ? `${App.utils.fullName(viewer)}, volunteer` : "Organizer";
  }

  /** Draws the current page. Called on every page change and after every data change. */
  function renderPage() {
    const route = currentRoute();
    const view = App.views[route.page];
    const root = document.getElementById("view");

    // Remove the previous page's event handlers before the new page adds its own.
    root.onclick = null;
    root.oninput = null;
    root.onchange = null;
    root.onsubmit = null;

    document.body.classList.toggle("is-public", PUBLIC_PAGES.includes(route.page)); // hides the menu
    view.render(root, route.param);
    document.title = `${view.title(route.param)} | Rollcall`;
    renderMenu();
  }

  /** Applies display settings that affect the whole program. */
  function applyDisplay() {
    // Each setting becomes a data attribute on <html>; styles.css section 17 reads them.
    const settings = store.display();
    const root = document.documentElement.dataset;
    root.textSize = settings.textSize;
    root.lineSpacing = settings.lineSpacing;
    root.letterSpacing = settings.letterSpacing;
    root.theme = settings.theme;
  }

  function start() {
    applyDisplay();
    document.getElementById("storage-warning").hidden = store.isPersistent();
    renderPage();
  }

  /* ---------- Events that belong to the whole program ---------- */

  window.addEventListener("hashchange", () => {
    renderPage();
    // Move keyboard and screen-reader focus to the new page's content.
    const main = document.getElementById("main");
    main.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  });

  /* The skip link moves focus without changing the page address. */
  document.querySelector(".skip-link").addEventListener("click", (event) => {
    event.preventDefault();
    document.getElementById("main").focus();
  });

  /** Redraws the current page after a data change, keeping the scroll position. */
  function refresh() {
    const scroll = window.scrollY;
    renderPage();
    window.scrollTo(0, scroll);
    // The button that was clicked may no longer exist; keep keyboard focus inside the page.
    if (document.activeElement === document.body) {
      document.getElementById("main").focus({ preventScroll: true });
    }
  }

  App.refresh = refresh;          // redraw the current page after a change
  App.refreshMenu = renderMenu;   // redraw only the menu (application count)
  App.applyDisplay = applyDisplay;
  App.start = start;

  store.load();
  start();
})(window.App);
