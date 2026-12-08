/*
 * matching.js
 * Smart suggestions. Scores how well a volunteer fits an opportunity, then
 * uses that score in both directions:
 *   - organizers see the best volunteers for an unfilled sign-up sheet
 *   - volunteers see the opportunities that suit them best
 *
 * The score is simple on purpose, so every suggestion can show its reasons:
 *   +3  the volunteer has the opportunity's preferred skill
 *   +2  the volunteer is available on that weekday
 *   +1  the volunteer attends at least 90% of the shifts they sign up for
 */
"use strict";

(function (App) {
  const SKILL_POINTS = 3;
  const AVAILABILITY_POINTS = 2;
  const RELIABILITY_POINTS = 1;
  const RELIABLE_RATE = 0.9;

  /** Share of finished shifts the volunteer attended, or null with no history. */
  function attendanceRate(volunteerId) {
    const finished = App.store.signupsOf(volunteerId).filter((item) => item.status !== "scheduled");
    if (finished.length === 0) return null;
    return finished.filter((item) => item.status === "attended").length / finished.length;
  }

  /**
   * Returns { score, reasons, fitReasons } for one volunteer and one opportunity.
   * `reasons` is worded for organizers; `fitReasons` is worded for the volunteer
   * and leaves out attendance, which says nothing about a particular shift.
   */
  function score(person, opp) {
    const reasons = [];
    const fitReasons = [];
    let points = 0;

    if (opp.skill && person.skills.includes(opp.skill)) {
      points += SKILL_POINTS;
      reasons.push(`Has the ${opp.skill.toLowerCase()} skill`);
      fitReasons.push(`Uses your ${opp.skill.toLowerCase()} skill`);
    }

    const day = App.utils.weekday(opp.date);
    if (person.availability.includes(day)) {
      points += AVAILABILITY_POINTS;
      reasons.push(`Available on ${App.utils.DAY_NAMES[day]}s`);
      fitReasons.push(`On a ${App.utils.DAY_NAMES[day]}, a day you are free`);
    }

    const rate = attendanceRate(person.id);
    if (rate !== null && rate >= RELIABLE_RATE) {
      points += RELIABILITY_POINTS;
      reasons.push("Reliable attendance");
    }

    return { score: points, reasons, fitReasons };
  }

  /** Best-fitting active volunteers who are free to join this opportunity. */
  function suggestVolunteers(opp, limit) {
    return App.store.volunteers()
      .filter((person) => App.validate.signup(person.id, opp.id, { allowPast: true }) === "")
      .map((person) => ({ person, ...score(person, opp) }))
      .filter((match) => match.score >= AVAILABILITY_POINTS)
      .sort((a, b) => b.score - a.score || a.person.lastName.localeCompare(b.person.lastName))
      .slice(0, limit || 4);
  }

  /** Best-fitting upcoming opportunities this volunteer can still join. */
  function suggestOpportunities(person, limit) {
    return App.store.upcoming()
      .filter((opp) => App.validate.signup(person.id, opp.id) === "")
      .map((opp) => ({ opp, ...score(person, opp) }))
      .filter((match) => match.score >= AVAILABILITY_POINTS)
      .sort((a, b) => b.score - a.score || App.store.byDateTime(a.opp, b.opp))
      .slice(0, limit || 3);
  }

  App.matching = { attendanceRate, score, suggestVolunteers, suggestOpportunities };
})(window.App);
