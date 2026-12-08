/*
 * store.js
 * The data layer. Every read and write of volunteers, opportunities and
 * sign-ups goes through this file, so the rest of the program never touches
 * storage directly.
 *
 * All data lives in one object (state) that is saved in the browser's
 * localStorage as JSON. That keeps the program fully offline: no server,
 * no internet connection, no account.
 *
 * state = {
 *   volunteers:    [ { id, firstName, lastName, email, phone, skills[], availability[], status, joined, notes } ],
 *   opportunities: [ { id, title, category, description, date, start, end, location, capacity, skill, status } ],
 *   signups:       [ { id, volunteerId, opportunityId, status, hours } ],   // links one volunteer to one opportunity
 *   nextId:        number used to create unique ids,
 *   settings:      { orgName, role, volunteerId, textSize, lineSpacing, letterSpacing, theme }
 *                  (older saves may hold largeText instead of textSize; display() reads both)
 * }
 */
"use strict";

(function (App) {
  const STORAGE_KEY = "rollcall.data.v1";

  let state = null;       // the single copy of all data while the program runs
  let persistent = true;  // false if the browser refuses to save (private mode, storage full)

  /** Checks that an object has the shape this program expects before trusting it. */
  function isValidState(candidate) {
    return Boolean(candidate)
      && Array.isArray(candidate.volunteers)
      && Array.isArray(candidate.opportunities)
      && Array.isArray(candidate.signups)
      && Number.isInteger(candidate.nextId)
      && typeof candidate.settings === "object"
      && candidate.settings !== null
      && typeof candidate.settings.orgName === "string";
  }

  /** Reads saved data, or builds the sample data on first run. */
  function load() {
    let raw = null;
    try {
      raw = localStorage.getItem(STORAGE_KEY);
    } catch (error) {
      persistent = false;
    }

    let saved = null;
    try {
      saved = raw ? JSON.parse(raw) : null;
    } catch (error) {
      saved = null; // damaged data: fall back to the sample data
    }

    state = isValidState(saved) ? saved : App.data.buildSeed();
    save();
  }

  /** Writes the whole state to localStorage. Called after every change. */
  function save() {
    if (!persistent) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      persistent = false;
    }
  }

  function newId(prefix) {
    const id = `${prefix}${state.nextId}`;
    state.nextId += 1;
    return id;
  }

  /* ---------- Volunteers ---------- */

  function volunteers() {
    return state.volunteers;
  }

  function volunteer(id) {
    return state.volunteers.find((item) => item.id === id) || null;
  }

  /** Updates a volunteer when `id` is given; otherwise adds a new one. */
  function saveVolunteer(fields, id, statusIfNew) {
    if (id) {
      Object.assign(volunteer(id), fields);
    } else {
      state.volunteers.push({
        id: newId("v"),
        status: statusIfNew || "active",
        joined: App.utils.today(),
        ...fields
      });
    }
    save();
  }

  /**
   * Changes a volunteer's status. Deactivating someone also frees their
   * upcoming spots so the sign-up sheets stay accurate.
   */
  function setVolunteerStatus(id, status) {
    volunteer(id).status = status;
    if (status === "inactive") {
      const now = App.utils.today();
      state.signups = state.signups.filter((signup) => {
        const opp = opportunity(signup.opportunityId);
        const isUpcoming = opp && opp.date >= now && signup.status === "scheduled";
        return !(signup.volunteerId === id && isUpcoming);
      });
    }
    save();
  }

  /** Deletes a volunteer and every sign-up that belongs to them. */
  function removeVolunteer(id) {
    state.volunteers = state.volunteers.filter((item) => item.id !== id);
    state.signups = state.signups.filter((signup) => signup.volunteerId !== id);
    save();
  }

  /** Total hours a volunteer has served (attended shifts only). */
  function hoursOf(volunteerId) {
    return state.signups
      .filter((signup) => signup.volunteerId === volunteerId && signup.status === "attended")
      .reduce((total, signup) => total + signup.hours, 0);
  }

  /* ---------- Opportunities ---------- */

  function opportunities() {
    return state.opportunities;
  }

  function opportunity(id) {
    return state.opportunities.find((item) => item.id === id) || null;
  }

  function saveOpportunity(fields, id) {
    if (id) {
      Object.assign(opportunity(id), fields);
    } else {
      state.opportunities.push({ id: newId("o"), status: "open", ...fields });
    }
    save();
  }

  function setOpportunityStatus(id, status) {
    opportunity(id).status = status;
    save();
  }

  /** Open opportunities from today onward, soonest first. */
  function upcoming() {
    const now = App.utils.today();
    return state.opportunities
      .filter((opp) => opp.status === "open" && opp.date >= now)
      .sort(byDateTime);
  }

  function byDateTime(a, b) {
    return (a.date + a.start).localeCompare(b.date + b.start);
  }

  /* ---------- Sign-ups ---------- */

  function signups() {
    return state.signups;
  }

  function signup(id) {
    return state.signups.find((item) => item.id === id) || null;
  }

  function signupsFor(opportunityId) {
    return state.signups.filter((item) => item.opportunityId === opportunityId);
  }

  function signupsOf(volunteerId) {
    return state.signups.filter((item) => item.volunteerId === volunteerId);
  }

  /** Number of spots taken on an opportunity's sign-up sheet. */
  function filled(opportunityId) {
    return signupsFor(opportunityId).length;
  }

  function addSignup(volunteerId, opportunityId) {
    state.signups.push({ id: newId("s"), volunteerId, opportunityId, status: "scheduled", hours: null });
    save();
  }

  function removeSignup(id) {
    state.signups = state.signups.filter((item) => item.id !== id);
    save();
  }

  /** Records whether a volunteer showed up and how many hours they served. */
  function recordAttendance(id, status, hours) {
    const record = signup(id);
    record.status = status;
    record.hours = status === "attended" ? hours : null;
    save();
  }

  /* ---------- Settings and the current user ---------- */

  function settings() {
    return state.settings;
  }

  function updateSettings(changes) {
    Object.assign(state.settings, changes);
    save();
  }

  /* ---------- Display settings (text size, spacing, theme) ---------- */

  /** The allowed values for each display setting. The first value is the default. */
  const DISPLAY_CHOICES = {
    textSize: ["100", "125", "150"],                // percent of the normal text size
    lineSpacing: ["normal", "relaxed", "extra"],    // space between lines
    letterSpacing: ["normal", "wide", "extra"],     // space between letters and words
    theme: ["default", "dark", "contrast"]
  };

  /**
   * The current display settings, always valid. A value that is missing or not
   * in DISPLAY_CHOICES (an old save, or a hand-edited backup) falls back to the
   * default, so a bad value can never break the page.
   */
  function display() {
    const saved = state.settings;
    const result = {};
    for (const [key, allowed] of Object.entries(DISPLAY_CHOICES)) {
      let value = saved[key];
      if (key === "textSize" && value === undefined && saved.largeText) value = "125"; // the old Larger text switch
      result[key] = allowed.includes(value) ? value : allowed[0];
    }
    return result;
  }

  /** Saves display changes, ignoring any value that is not allowed. */
  function updateDisplay(changes) {
    for (const [key, value] of Object.entries(changes)) {
      if (DISPLAY_CHOICES[key] && DISPLAY_CHOICES[key].includes(value)) state.settings[key] = value;
    }
    delete state.settings.largeText; // replaced by textSize
    save();
  }

  /** Puts every display setting back to its default. Records and the organization name are untouched. */
  function resetDisplay() {
    for (const [key, allowed] of Object.entries(DISPLAY_CHOICES)) state.settings[key] = allowed[0];
    delete state.settings.largeText;
    save();
  }

  /** "organizer" or "volunteer". Falls back to organizer if the chosen volunteer is gone. */
  function role() {
    return currentVolunteer() ? "volunteer" : "organizer";
  }

  function currentVolunteer() {
    if (state.settings.role !== "volunteer") return null;
    const person = volunteer(state.settings.volunteerId);
    return person && person.status === "active" ? person : null;
  }

  /* ---------- Backup, restore and reset ---------- */

  function exportJSON() {
    return JSON.stringify(state, null, 2);
  }

  /** Replaces all data with a backup file's contents. Returns an error message, or "" on success. */
  function importJSON(text) {
    let candidate = null;
    try {
      candidate = JSON.parse(text);
    } catch (error) {
      return "That file is not a Rollcall backup. Choose a .json file made with Download backup.";
    }
    if (!isValidState(candidate)) {
      return "That file is missing volunteer, opportunity or sign-up records, so it was not loaded.";
    }
    state = candidate;
    save();
    return "";
  }

  function resetToSample() {
    state = App.data.buildSeed();
    save();
  }

  function eraseAll() {
    state = App.data.buildEmpty(state.settings.orgName);
    save();
  }

  App.store = {
    load, isPersistent: () => persistent,
    volunteers, volunteer, saveVolunteer, setVolunteerStatus, removeVolunteer, hoursOf,
    opportunities, opportunity, saveOpportunity, setOpportunityStatus, upcoming, byDateTime,
    signups, signup, signupsFor, signupsOf, filled, addSignup, removeSignup, recordAttendance,
    settings, updateSettings, role, currentVolunteer,
    DISPLAY_CHOICES, display, updateDisplay, resetDisplay,
    exportJSON, importJSON, resetToSample, eraseAll
  };
})(window.App);
