/*
 * data.js
 * Fixed lists used across the program (skills, categories, weekdays) and the
 * sample data that fills the program the first time it is opened.
 */
"use strict";

(function (App) {
  const SKILLS = [
    "Cooking", "Driving", "Event setup", "First aid", "Fundraising",
    "Gardening", "Office work", "Spanish speaking", "Tutoring"
  ];

  const CATEGORIES = [
    "Food security", "Education", "Environment", "Seniors", "Community events", "Health"
  ];

  /* Availability is stored with these three-letter codes, Monday first. */
  const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

  /**
   * Builds the sample data. Dates are calculated from today, so the demo
   * always has both finished and upcoming opportunities whenever it is opened.
   */
  function buildSeed() {
    const { today, addDays } = App.utils;
    const day = (offset) => addDays(today(), offset);

    /* [first name, last name, skills, availability, status] */
    const people = [
      ["Amara", "Okafor", ["Cooking", "First aid"], ["Sat", "Sun"], "active"],
      ["Diego", "Ramirez", ["Driving", "Spanish speaking"], ["Mon", "Wed", "Sat"], "active"],
      ["Priya", "Natarajan", ["Tutoring", "Office work"], ["Tue", "Thu"], "active"],
      ["Marcus", "Bell", ["Event setup", "Driving"], ["Sat", "Sun"], "active"],
      ["Hannah", "Lindqvist", ["Gardening", "Event setup"], ["Sat"], "active"],
      ["Tomás", "Herrera", ["Cooking", "Spanish speaking"], ["Fri", "Sat"], "active"],
      ["Mei-Ling", "Zhou", ["Tutoring", "Fundraising"], ["Mon", "Tue", "Wed"], "active"],
      ["Jordan", "Whitaker", ["Office work", "Fundraising"], ["Thu", "Fri"], "active"],
      ["Fatima", "Rahimi", ["First aid", "Tutoring"], ["Wed", "Sun"], "active"],
      ["Caleb", "Nguyen", ["Gardening", "Driving"], ["Sat", "Sun"], "inactive"],
      ["Sofia", "Petrova", ["Cooking", "Event setup"], ["Sat"], "pending"],
      ["Elijah", "Brooks", ["Tutoring"], ["Tue", "Thu"], "pending"]
    ];

    /* Removes accents so "Tomás" gives a plain email address. */
    const plain = (text) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

    const volunteers = people.map(([firstName, lastName, skills, availability, status], index) => ({
      id: `v${index + 1}`,
      firstName,
      lastName,
      email: `${plain(firstName)}.${plain(lastName)}@example.org`,
      phone: `(555) 010-01${index + 10}`,
      skills,
      availability,
      status,
      joined: day(-150 + index * 12),
      notes: ""
    }));

    /* [title, category, days from today, start, end, location, capacity, preferred skill, description] */
    const events = [
      ["Food pantry sorting", "Food security", -42, "09:00", "12:00", "Pantry warehouse", 6, "", "Sort and shelve donated food."],
      ["After-school tutoring", "Education", -30, "15:30", "17:30", "Maple Street Library", 4, "Tutoring", "Help students in grades 3 to 6 with reading and math."],
      ["River cleanup", "Environment", -21, "08:00", "11:00", "Riverside Park, north lot", 8, "Gardening", "Collect litter along the river trail. Gloves provided."],
      ["Senior center lunch service", "Seniors", -14, "11:00", "14:00", "Oak Hill Senior Center", 5, "Cooking", "Prepare and serve lunch for about 60 guests."],
      ["Fundraiser mailing night", "Community events", -6, "17:00", "19:00", "Pantry office", 4, "Office work", "Fold, stuff and label donor letters."],
      ["Weekend food drive", "Food security", 2, "09:00", "13:00", "Greenway Market entrance", 6, "Driving", "Collect donations and drive them to the warehouse."],
      ["Homework help night", "Education", 5, "16:00", "18:00", "Maple Street Library", 4, "Tutoring", "Drop-in homework help for middle school students."],
      ["Community garden prep", "Environment", 9, "09:00", "12:00", "Elm Avenue garden", 6, "Gardening", "Clear beds and spread mulch before winter."],
      ["Holiday meal prep", "Food security", 13, "14:00", "18:00", "Pantry kitchen", 8, "Cooking", "Cook and pack 200 holiday meals."],
      ["Winter coat drive setup", "Community events", 20, "10:00", "13:00", "Community hall", 5, "Event setup", "Set up tables, racks and signs for the coat drive."],
      ["Health fair first aid booth", "Health", 27, "10:00", "14:00", "Community hall", 3, "First aid", "Staff the first aid booth during the health fair."]
    ];

    const opportunities = events.map(
      ([title, category, offset, start, end, location, capacity, skill, description], index) => ({
        id: `o${index + 1}`,
        title, category, description,
        date: day(offset),
        start, end, location, capacity, skill,
        status: "open"
      })
    );

    /* For each opportunity (same order as above): [volunteer number, result, hours]. */
    const rosters = [
      [[1, "attended", 3], [2, "attended", 3], [4, "attended", 3], [6, "attended", 2.5], [10, "attended", 3]],
      [[3, "attended", 2], [7, "attended", 2], [9, "no-show", null]],
      [[5, "attended", 3], [10, "attended", 3], [4, "attended", 3], [2, "attended", 2], [8, "no-show", null], [1, "attended", 3]],
      [[1, "attended", 3], [6, "attended", 3], [9, "attended", 3], [2, "attended", 3]],
      [[3, "scheduled", null], [8, "scheduled", null], [7, "scheduled", null]],
      [[2, "scheduled", null], [4, "scheduled", null], [1, "scheduled", null]],
      [[3, "scheduled", null], [7, "scheduled", null]],
      [[5, "scheduled", null]],
      [[1, "scheduled", null], [6, "scheduled", null], [9, "scheduled", null]],
      [],
      [[9, "scheduled", null]]
    ];

    const signups = [];
    rosters.forEach((roster, index) => {
      roster.forEach(([volunteerNumber, status, hours]) => {
        signups.push({
          id: `s${signups.length + 1}`,
          volunteerId: `v${volunteerNumber}`,
          opportunityId: `o${index + 1}`,
          status,
          hours
        });
      });
    });

    return {
      volunteers,
      opportunities,
      signups,
      nextId: 100,
      settings: {
        orgName: "Maple Street Community Pantry",
        textSize: "100", lineSpacing: "normal", letterSpacing: "normal", theme: "default",
        role: "organizer",
        volunteerId: null
      }
    };
  }

  /** An empty data set, for organizations starting with their own records. */
  function buildEmpty(orgName) {
    return {
      volunteers: [],
      opportunities: [],
      signups: [],
      nextId: 1,
      settings: { orgName, textSize: "100", lineSpacing: "normal", letterSpacing: "normal", theme: "default", role: "organizer", volunteerId: null }
    };
  }

  App.data = { SKILLS, CATEGORIES, DAYS, buildSeed, buildEmpty };
})(window.App);
