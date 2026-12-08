/*
 * validate.js
 * Every rule for checking user input lives here. Each function checks input
 * at two levels:
 *
 *   Syntactic: is the text in the right format?
 *              (an email has an @, a date is YYYY-MM-DD, capacity is a whole number)
 *   Semantic:  does the value make sense given the rest of the data?
 *              (the email is not already used, the end time is after the start,
 *               the volunteer is not double-booked, the sheet is not full)
 *
 * Form validators return { errors, clean }. `errors` maps a field name to a
 * message; an empty object means the input is valid. `clean` is the tidied
 * record that is safe to save.
 */
"use strict";

(function (App) {
  const NAME_PATTERN = /^\p{L}[\p{L} '.-]*$/u;            // letters, spaces, apostrophes, periods, hyphens
  const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
  const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

  const MAX_CAPACITY = 200;
  const MAX_YEARS_AHEAD = 2;

  /** True only for a date that exists on the calendar (rejects 2027-02-30). */
  function isRealDate(text) {
    if (!DATE_PATTERN.test(text)) return false;
    return App.utils.toISO(App.utils.parseDate(text)) === text;
  }

  /* ---------- Volunteer form ---------- */

  function volunteer(input, editingId) {
    const errors = {};
    const firstName = (input.firstName || "").trim();
    const lastName = (input.lastName || "").trim();
    const email = (input.email || "").trim().toLowerCase();
    const phoneDigits = (input.phone || "").replace(/\D/g, "");
    const skills = input.skills || [];
    const availability = input.availability || [];
    const notes = (input.notes || "").trim();

    // Syntactic checks
    for (const [field, value, label] of [["firstName", firstName, "first name"], ["lastName", lastName, "last name"]]) {
      if (!value) errors[field] = `Enter a ${label}.`;
      else if (value.length > 40) errors[field] = `Keep the ${label} to 40 characters or fewer.`;
      else if (!NAME_PATTERN.test(value)) errors[field] = `Use only letters, spaces, hyphens and apostrophes in the ${label}.`;
    }

    if (!email) errors.email = "Enter an email address.";
    else if (!EMAIL_PATTERN.test(email)) errors.email = "Enter an email address like name@example.org.";

    if (!phoneDigits) errors.phone = "Enter a phone number.";
    else if (phoneDigits.length !== 10) errors.phone = "Enter a 10-digit phone number, such as (555) 010-0142.";

    if (notes.length > 300) errors.notes = "Keep notes to 300 characters or fewer.";

    // Semantic checks
    if (!errors.email) {
      const owner = App.store.volunteers().find((other) => other.email === email && other.id !== editingId);
      if (owner) errors.email = `${App.utils.fullName(owner)} already uses this email address.`;
    }

    if (availability.length === 0) {
      errors.availability = "Choose at least one day, so shifts can be matched to this volunteer.";
    }

    const phone = `(${phoneDigits.slice(0, 3)}) ${phoneDigits.slice(3, 6)}-${phoneDigits.slice(6)}`;
    return { errors, clean: { firstName, lastName, email, phone, skills, availability, notes } };
  }

  /* ---------- Opportunity form ---------- */

  function opportunity(input, editingId) {
    const errors = {};
    const { today, addDays, toMinutes } = App.utils;
    const existing = editingId ? App.store.opportunity(editingId) : null;

    const title = (input.title || "").trim();
    const category = input.category || "";
    const description = (input.description || "").trim();
    const date = input.date || "";
    const start = input.start || "";
    const end = input.end || "";
    const location = (input.location || "").trim();
    const capacityText = (input.capacity || "").trim();
    const skill = input.skill || "";

    // Syntactic checks
    if (title.length < 3) errors.title = "Enter a title of at least 3 characters.";
    else if (title.length > 60) errors.title = "Keep the title to 60 characters or fewer.";

    if (!App.data.CATEGORIES.includes(category)) errors.category = "Choose a category.";
    if (description.length > 300) errors.description = "Keep the description to 300 characters or fewer.";
    if (!location) errors.location = "Enter where volunteers should go.";

    if (!date) errors.date = "Choose a date.";
    else if (!isRealDate(date)) errors.date = "Enter a real calendar date.";

    if (!TIME_PATTERN.test(start)) errors.start = "Choose a start time.";
    if (!TIME_PATTERN.test(end)) errors.end = "Choose an end time.";

    if (!/^\d+$/.test(capacityText)) errors.capacity = "Enter the number of volunteers needed as a whole number.";
    const capacity = Number(capacityText);

    // Semantic checks
    if (!errors.date) {
      const dateChanged = !existing || existing.date !== date;
      if (dateChanged && date < today()) {
        errors.date = "Choose today or a later date. Past dates can't be scheduled.";
      } else if (date > addDays(today(), 365 * MAX_YEARS_AHEAD)) {
        errors.date = `Choose a date within the next ${MAX_YEARS_AHEAD} years.`;
      }
    }

    if (!errors.start && !errors.end) {
      const length = toMinutes(end) - toMinutes(start);
      if (length <= 0) errors.end = "The end time must be after the start time.";
      else if (length < 30) errors.end = "A shift must last at least 30 minutes.";
      else if (length > 12 * 60) errors.end = "A shift can last at most 12 hours. Split longer events into two.";
    }

    if (!errors.capacity) {
      const taken = existing ? App.store.filled(existing.id) : 0;
      if (capacity < 1) errors.capacity = "At least 1 volunteer is needed.";
      else if (capacity > MAX_CAPACITY) errors.capacity = `Enter ${MAX_CAPACITY} or fewer. Split larger events into shifts.`;
      else if (capacity < taken) {
        errors.capacity = `${taken} volunteers are already signed up. Remove some first, or enter ${taken} or more.`;
      }
    }

    return { errors, clean: { title, category, description, date, start, end, location, capacity, skill } };
  }

  /* ---------- Signing a volunteer up for an opportunity ---------- */

  /**
   * Returns "" when the sign-up is allowed, or a message explaining why not.
   * options.allowPast lets an organizer add a walk-in to a finished event.
   */
  function signup(volunteerId, opportunityId, options) {
    const { today, toMinutes, formatTime } = App.utils;
    const store = App.store;
    const person = store.volunteer(volunteerId);
    const opp = store.opportunity(opportunityId);
    const allowPast = Boolean(options && options.allowPast);

    if (!person) return "Choose a volunteer.";
    if (!opp) return "That opportunity no longer exists.";
    if (person.status !== "active") return `${person.firstName} is not an active volunteer yet.`;
    if (opp.status !== "open") return "This opportunity was cancelled.";
    if (!allowPast && opp.date < today()) return "This opportunity has already happened.";

    const sheet = store.signupsFor(opp.id);
    if (sheet.some((item) => item.volunteerId === person.id)) {
      return `${person.firstName} is already on this sign-up sheet.`;
    }
    if (sheet.length >= opp.capacity) return "Every spot on this sign-up sheet is taken.";

    // Double-booking: another shift the same day whose times overlap this one.
    const clash = store.signupsOf(person.id)
      .map((item) => store.opportunity(item.opportunityId))
      .find((other) => other
        && other.status === "open"
        && other.date === opp.date
        && toMinutes(other.start) < toMinutes(opp.end)
        && toMinutes(opp.start) < toMinutes(other.end));
    if (clash) {
      return `${person.firstName} is already at ${clash.title} from ${formatTime(clash.start)} to ${formatTime(clash.end)} that day.`;
    }

    return "";
  }

  /* ---------- Recording attendance ---------- */

  function attendance(input, opp) {
    const errors = {};
    const status = input.status;
    const hoursText = (input.hours || "").trim();
    let hours = null;

    if (status !== "attended" && status !== "no-show") {
      errors.status = "Choose whether the volunteer attended.";
    }

    if (status === "attended") {
      const longest = App.utils.shiftHours(opp) + 2; // allows up to 2 hours of setup or cleanup
      hours = Number(hoursText);
      if (!hoursText || Number.isNaN(hours)) errors.hours = "Enter the hours served as a number, such as 2.5.";
      else if (hours <= 0) errors.hours = "Hours must be more than 0. Choose No-show if they did not attend.";
      else if ((hours * 4) % 1 !== 0) errors.hours = "Enter hours in quarter-hour steps, such as 2.25 or 2.5.";
      else if (hours > longest) {
        errors.hours = `This shift was ${App.utils.formatHours(App.utils.shiftHours(opp))} hours long, so the most you can record is ${App.utils.formatHours(longest)}.`;
      }
    }

    return { errors, clean: { status, hours } };
  }

  /* ---------- Report date range ---------- */

  function reportRange(from, to) {
    const errors = {};
    if (!isRealDate(from)) errors.from = "Choose a start date.";
    if (!isRealDate(to)) errors.to = "Choose an end date.";
    if (!errors.from && !errors.to && from > to) errors.to = "The end date must be on or after the start date.";
    return errors;
  }

  /* ---------- Organization name ---------- */

  function orgName(text) {
    const name = (text || "").trim();
    const errors = {};
    if (name.length < 2) errors.orgName = "Enter your organization's name.";
    else if (name.length > 60) errors.orgName = "Keep the name to 60 characters or fewer.";
    return { errors, clean: { orgName: name } };
  }

  App.validate = { isRealDate, volunteer, opportunity, signup, attendance, reportRange, orgName };
})(window.App);
