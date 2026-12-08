/*
 * assistant.js
 * The interactive Q&A on the Help page. It answers typed questions in two ways:
 *
 *   1. Live data questions ("How many hours has Amara served?", "Who is
 *      available on Saturday?") are answered from the organization's own records.
 *   2. How-to questions ("How do I record attendance?") are matched to the
 *      closest help topic by counting shared keywords.
 *
 * It runs entirely on this computer. Nothing is sent over the internet.
 */
"use strict";

(function (App) {
  /* Help topics. `keywords` are the words that point a question at this topic. */
  const TOPICS = [
    {
      question: "How do I add a volunteer?",
      answer: "Open Volunteers and choose Add volunteer. Enter their contact details, skills and the days they are available, then choose Add volunteer.",
      keywords: "add new volunteer person create enter register",
      link: { href: "#volunteers", label: "Open Volunteers" }
    },
    {
      question: "How do people apply to volunteer?",
      answer: "Choose Apply to volunteer on the start screen, or Application form in the organizer menu, and hand over the laptop. Each application waits in Volunteers under Applications until an organizer approves or declines it.",
      keywords: "apply application recruit recruiting join form interested",
      link: { href: "#apply", label: "Open the application form" }
    },
    {
      question: "How do I approve or decline an application?",
      answer: "Open Volunteers and set Show to Applications. Choose Approve to make the person an active volunteer, or Decline to remove the application.",
      keywords: "approve decline accept reject pending application review",
      link: { href: "#volunteers", label: "Open Volunteers" }
    },
    {
      question: "How do I create an opportunity?",
      answer: "Open Opportunities and choose New opportunity. Give it a date, start and end time, location, the number of volunteers needed and, if useful, a preferred skill.",
      keywords: "create new opportunity event shift activity service schedule make post",
      link: { href: "#opportunities", label: "Open Opportunities" }
    },
    {
      question: "How do I put a volunteer on a sign-up sheet?",
      answer: "Open the opportunity. Under Add a volunteer, choose Add to sheet next to a suggested volunteer, or pick anyone from the list. Rollcall blocks double-booking and full sheets.",
      keywords: "assign sign signup sheet roster add volunteer shift spot fill staff",
      link: { href: "#opportunities", label: "Open Opportunities" }
    },
    {
      question: "How do I sign up for a shift as a volunteer?",
      answer: "On the start screen choose I'm a volunteer and pick your name. Then open Opportunities and choose Sign up. To give up a spot, choose Cancel my spot on the same row or in My schedule.",
      keywords: "sign signup join shift volunteer myself cancel spot my",
      link: { href: "#opportunities", label: "Open Opportunities" }
    },
    {
      question: "How do I record attendance and hours?",
      answer: "Open an opportunity on or after its date. Choose Record attendance next to a name, or Mark everyone attended to record the full shift for the whole sheet at once.",
      keywords: "record attendance hours attended noshow show log track participation check",
      link: { href: "#opportunities", label: "Open Opportunities" }
    },
    {
      question: "How do I run a report?",
      answer: "Open Reports. Choose what to report on, a date range, a category and a sort order. The table and bars update as you change each setting.",
      keywords: "report reports analyze analysis total summary statistics data chart",
      link: { href: "#reports", label: "Open Reports" }
    },
    {
      question: "How do I export or print a report?",
      answer: "On Reports, choose Download CSV to open the report in a spreadsheet, or Print for a paper copy. Volunteers can download their own hours from My schedule.",
      keywords: "export download csv spreadsheet excel print paper save file",
      link: { href: "#reports", label: "Open Reports" }
    },
    {
      question: "How do suggestions work?",
      answer: "Rollcall scores each volunteer against an opportunity: 3 points for the preferred skill, 2 for being available that weekday and 1 for reliable attendance. It shows the reasons beside every suggestion.",
      keywords: "suggest suggestion suggested match matching recommend smart score fit best",
      link: null
    },
    {
      question: "How do I switch between organizer and volunteer views?",
      answer: "Choose Switch user at the top of the menu to return to the start screen. Then choose I'm an organizer to manage everything, or I'm a volunteer and a name to see what that volunteer sees.",
      keywords: "switch role view viewing organizer volunteer leader change user login",
      link: null
    },
    {
      question: "Where is my data stored?",
      answer: "Everything is saved on this computer, inside the browser. Rollcall works with no internet connection. Use Settings to download a backup file you can restore later or move to another computer.",
      keywords: "data stored storage saved where backup restore internet offline privacy lose",
      link: { href: "#setup", label: "Open Settings" }
    },
    {
      question: "How do I edit or cancel an opportunity?",
      answer: "Open the opportunity and choose Edit details or Cancel opportunity. A cancelled opportunity keeps its records and can be reopened.",
      keywords: "edit change cancel cancelled reopen delete update opportunity event",
      link: { href: "#opportunities", label: "Open Opportunities" }
    },
    {
      question: "How do I make the text larger?",
      answer: "Open Settings. Under Display you can make text 125% or 150%, add space between lines and letters, and switch to Dark or High-contrast mode. Reset all display settings puts everything back. Every page also works with the keyboard alone: Tab moves between controls and Enter activates them.",
      keywords: "text larger bigger smaller size font accessibility keyboard read zoom contrast dark theme mode night spacing letter line reset motion animation",
      link: { href: "#setup", label: "Open Settings" }
    }
  ];

  /* Common words that carry no meaning for matching. */
  const STOP_WORDS = new Set([
    "a", "an", "the", "do", "does", "i", "is", "are", "to", "for", "of", "in", "on", "at", "it", "how",
    "what", "can", "my", "me", "and", "or", "with", "this", "that", "has", "have", "be", "there", "you"
  ]);

  const DAY_WORDS = {
    monday: "Mon", tuesday: "Tue", wednesday: "Wed", thursday: "Thu",
    friday: "Fri", saturday: "Sat", sunday: "Sun"
  };

  /** Splits text into lowercase words, without punctuation. */
  function words(text) {
    return text.toLowerCase().replace(/[^\p{L}\s]/gu, " ").split(/\s+/).filter(Boolean);
  }

  /** Reduces a word to a rough root so "hours", "reporting" and "reports" still match. */
  function stem(word) {
    if (word.length > 5 && word.endsWith("ing")) return word.slice(0, -3);
    if (word.length > 4 && word.endsWith("ed")) return word.slice(0, -2);
    if (word.length > 3 && word.endsWith("s")) return word.slice(0, -1);
    return word;
  }

  /* ---------- Live data answers ---------- */

  /** Tries each data question in turn. Returns an answer object, or null if none fits. */
  function answerFromData(text) {
    const { fullName, plural, formatHours, formatDate, DAY_NAMES } = App.utils;
    const store = App.store;
    const asked = words(text);
    const has = (...options) => options.some((option) => asked.includes(option));
    const active = store.volunteers().filter((person) => person.status === "active");

    // "How many hours has Amara served?" / "total hours"
    if (has("hours", "hour", "served", "serve")) {
      const person = store.volunteers().find((candidate) =>
        words(candidate.firstName).every((part) => asked.includes(part)) ||
        words(candidate.lastName).every((part) => asked.includes(part)));
      if (person) {
        const attended = store.signupsOf(person.id).filter((item) => item.status === "attended").length;
        return {
          answer: `${fullName(person)} has served ${formatHours(store.hoursOf(person.id))} hours across ${plural(attended, "shift")}.`,
          link: { href: "#reports", label: "Open Reports" }
        };
      }
      if (has("total", "all", "everyone", "organization", "many")) {
        const total = store.volunteers().reduce((sum, candidate) => sum + store.hoursOf(candidate.id), 0);
        return {
          answer: `Volunteers have served ${formatHours(total)} hours in total.`,
          link: { href: "#reports", label: "Open Reports" }
        };
      }
    }

    // "Who is available on Saturday?"
    const dayWord = Object.keys(DAY_WORDS).find((name) => asked.includes(name) || asked.includes(`${name}s`));
    if (dayWord && has("available", "free", "who", "availability")) {
      const code = DAY_WORDS[dayWord];
      const free = active.filter((person) => person.availability.includes(code)).map(fullName);
      return {
        answer: free.length
          ? `${plural(free.length, "active volunteer")} can serve on ${DAY_NAMES[code]}s: ${free.join(", ")}.`
          : `No active volunteers list ${DAY_NAMES[code]} as an available day.`,
        link: { href: "#volunteers", label: "Open Volunteers" }
      };
    }

    // "How many applications are pending?"
    if (has("pending", "applications", "application", "applicants") && has("many", "any", "pending", "waiting", "number")) {
      const pending = store.volunteers().filter((person) => person.status === "pending");
      return {
        answer: pending.length
          ? `${plural(pending.length, "application")} waiting for review: ${pending.map(fullName).join(", ")}.`
          : "No applications are waiting for review.",
        link: { href: "#volunteers", label: "Open Volunteers" }
      };
    }

    // "How many volunteers do we have?"
    if (has("volunteers") && has("many", "number", "count")) {
      return {
        answer: `There are ${plural(active.length, "active volunteer")} out of ${store.volunteers().length} people on record.`,
        link: { href: "#volunteers", label: "Open Volunteers" }
      };
    }

    // "Which opportunities still need volunteers?"
    if (has("need", "needs", "open", "unfilled", "understaffed", "short", "spots")) {
      const short = store.upcoming().filter((opp) => store.filled(opp.id) < opp.capacity);
      return {
        answer: short.length
          ? `${plural(short.length, "upcoming opportunity", "upcoming opportunities")} with open spots: ${short
            .map((opp) => `${opp.title} (${formatDate(opp.date, "short")}, ${opp.capacity - store.filled(opp.id)} open)`)
            .join("; ")}.`
          : "Every upcoming sign-up sheet is full.",
        link: { href: "#opportunities", label: "Open Opportunities" }
      };
    }

    // "What is coming up next?"
    if (has("next", "upcoming", "coming", "soon")) {
      const next = store.upcoming().slice(0, 3);
      return {
        answer: next.length
          ? `Coming up: ${next.map((opp) => `${opp.title} on ${formatDate(opp.date, "short")}`).join("; ")}.`
          : "Nothing is scheduled yet.",
        link: { href: "#schedule", label: "Open the schedule" }
      };
    }

    return null;
  }

  /* ---------- How-to answers ---------- */

  /** Ranks help topics by how many keywords they share with the question. */
  function rankTopics(text) {
    const asked = new Set(words(text).filter((word) => !STOP_WORDS.has(word)).map(stem));
    return TOPICS
      .map((topic) => {
        const keywords = words(topic.keywords).map(stem);
        const shared = keywords.filter((keyword) => asked.has(keyword)).length;
        return { topic, shared };
      })
      .filter((match) => match.shared > 0)
      .sort((a, b) => b.shared - a.shared);
  }

  /**
   * Answers a question. Returns:
   *   { answer, link, related }  where `related` lists other questions worth trying.
   */
  function ask(text) {
    const fromData = answerFromData(text);
    if (fromData) return { ...fromData, related: [] };

    const ranked = rankTopics(text);
    if (ranked.length > 0) {
      const best = ranked[0].topic;
      return {
        answer: best.answer,
        link: best.link,
        related: ranked.slice(1, 3).map((match) => match.topic.question)
      };
    }

    return {
      answer: "I couldn't match that to a help topic. Try different words, or choose one of these questions.",
      link: null,
      related: TOPICS.slice(0, 3).map((topic) => topic.question)
    };
  }

  App.assistant = { TOPICS, ask };
})(window.App);
