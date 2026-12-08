/*
 * utils.js
 * Small helper functions shared by every other file: dates, times, safe text
 * output and CSV building. This file loads first, so it also creates the one
 * global object (App) that every other file attaches itself to.
 */
"use strict";

window.App = { views: {} };

(function (App) {
  const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const DAY_NAMES = {
    Mon: "Monday", Tue: "Tuesday", Wed: "Wednesday", Thu: "Thursday",
    Fri: "Friday", Sat: "Saturday", Sun: "Sunday"
  };

  /* ---------- Dates. Stored as "YYYY-MM-DD" text so they sort correctly. ---------- */

  /** Turns "2026-11-16" into a Date in the user's own time zone. */
  function parseDate(iso) {
    const [year, month, day] = iso.split("-").map(Number);
    return new Date(year, month - 1, day);
  }

  /** Turns a Date back into "YYYY-MM-DD". */
  function toISO(date) {
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${date.getFullYear()}-${month}-${day}`;
  }

  function today() {
    return toISO(new Date());
  }

  /** Returns the date that is `count` days after `iso` (negative = before). */
  function addDays(iso, count) {
    const date = parseDate(iso);
    date.setDate(date.getDate() + count);
    return toISO(date);
  }

  /** Three-letter weekday ("Sat") for a date. Matches the availability codes. */
  function weekday(iso) {
    return WEEKDAYS[parseDate(iso).getDay()];
  }

  /** The Monday that starts the week containing `iso`. Used to group the schedule. */
  function weekStart(iso) {
    const offset = (parseDate(iso).getDay() + 6) % 7;
    return addDays(iso, -offset);
  }

  function formatDate(iso, style) {
    const styles = {
      long: { weekday: "long", month: "long", day: "numeric", year: "numeric" },
      short: { weekday: "short", month: "short", day: "numeric" },
      plain: { month: "short", day: "numeric", year: "numeric" }
    };
    return parseDate(iso).toLocaleDateString("en-US", styles[style || "plain"]);
  }

  /** "2026-11" becomes "November 2026". */
  function formatMonth(key) {
    return parseDate(`${key}-01`).toLocaleDateString("en-US", { month: "long", year: "numeric" });
  }

  /* ---------- Times. Stored as 24-hour "HH:MM" text. ---------- */

  function toMinutes(time) {
    const [hours, minutes] = time.split(":").map(Number);
    return hours * 60 + minutes;
  }

  /** "15:30" becomes "3:30 PM". */
  function formatTime(time) {
    const [hours, minutes] = time.split(":").map(Number);
    const suffix = hours >= 12 ? "PM" : "AM";
    return `${hours % 12 || 12}:${String(minutes).padStart(2, "0")} ${suffix}`;
  }

  /** Length of an opportunity's shift in hours (3.5 for 9:00 to 12:30). */
  function shiftHours(opportunity) {
    return (toMinutes(opportunity.end) - toMinutes(opportunity.start)) / 60;
  }

  /* ---------- Text ---------- */

  /**
   * Makes user-entered text safe to place inside HTML. Without this, a name
   * such as "<script>" would be run by the browser instead of displayed.
   */
  function esc(value) {
    const replacements = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
    return String(value ?? "").replace(/[&<>"']/g, (character) => replacements[character]);
  }

  function fullName(volunteer) {
    return `${volunteer.firstName} ${volunteer.lastName}`;
  }

  /**
   * plural(1, "shift") is "1 shift"; plural(3, "shift") is "3 shifts".
   * Pass the plural form when adding "s" is wrong: plural(2, "opportunity", "opportunities").
   */
  function plural(count, word, pluralWord) {
    return `${count} ${count === 1 ? word : pluralWord || `${word}s`}`;
  }

  /** Rounds hours to two decimals and drops trailing zeros: 3, 2.5, 1.25. */
  function formatHours(hours) {
    return String(Math.round(hours * 100) / 100);
  }

  /* ---------- CSV export ---------- */

  /**
   * Builds CSV text from a header row and data rows. Cells with commas or
   * quotes are wrapped in quotes. Text that starts with = + - or @ gets a
   * leading apostrophe so a spreadsheet never treats it as a formula.
   */
  function toCSV(headers, rows) {
    const cell = (value) => {
      let text = String(value ?? "");
      if (typeof value === "string" && /^[=+\-@]/.test(text)) text = `'${text}`;
      return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
    };
    return [headers, ...rows].map((row) => row.map(cell).join(",")).join("\n");
  }

  App.utils = {
    DAY_NAMES, parseDate, toISO, today, addDays, weekday, weekStart, formatDate,
    formatMonth, toMinutes, formatTime, shiftHours, esc, fullName, plural,
    formatHours, toCSV
  };
})(window.App);
