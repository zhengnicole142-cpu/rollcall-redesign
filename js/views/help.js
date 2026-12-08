/*
 * views/help.js
 * The help page: an interactive question box, step-by-step instructions for
 * each role, an explanation of how the program addresses the competition
 * topic, and a searchable list of every help topic.
 */
"use strict";

(function (App) {
  const { esc } = App.utils;
  const store = App.store;

  /* The conversation so far, newest last. Kept while the program is open. */
  const conversation = [];

  const STARTER_QUESTIONS = [
    "Who is available on Saturday?",
    "Which opportunities still need volunteers?",
    "How do I record attendance?",
    "How many hours has Amara served?"
  ];

  function renderConversation(root) {
    const log = root.querySelector("#qa-log");
    log.innerHTML = conversation.map((turn) => `
      <div class="qa-turn">
        <p class="qa-question"><span class="visually-hidden">You asked: </span>${esc(turn.question)}</p>
        <div class="qa-answer">
          <p>${esc(turn.answer)}</p>
          ${turn.link ? `<p><a href="${turn.link.href}">${esc(turn.link.label)}</a></p>` : ""}
          ${turn.related.length ? `
            <p class="muted">Related questions:</p>
            <ul class="chips">
              ${turn.related.map((question) => `<li><button type="button" class="chip" data-ask="${esc(question)}">${esc(question)}</button></li>`).join("")}
            </ul>` : ""}
        </div>
      </div>`).join("");
    if (log.lastElementChild) log.lastElementChild.scrollIntoView({ block: "nearest" });
  }

  function askQuestion(root, question) {
    const text = question.trim();
    if (!text) return;
    conversation.push({ question: text, ...App.assistant.ask(text) });
    renderConversation(root);
  }

  /** Shows only the help topics containing the search words. */
  function filterTopics(root, query) {
    const wanted = query.trim().toLowerCase();
    let shown = 0;
    root.querySelectorAll("#topic-list details").forEach((item) => {
      const matches = !wanted || item.textContent.toLowerCase().includes(wanted);
      item.hidden = !matches;
      if (matches) shown += 1;
    });
    root.querySelector("#topic-count").textContent = wanted
      ? `${App.utils.plural(shown, "topic")} match "${query.trim()}".`
      : "";
  }

  App.views.help = {
    title: () => "Help",
    render(root) {
      const isOrganizer = store.role() === "organizer";

      root.innerHTML = `
        <header class="page-head">
          <h1>Help</h1>
          <p class="lede">Ask a question in your own words, follow the steps, or browse every topic.</p>
        </header>

        <section aria-labelledby="ask-heading" class="sheet">
          <h2 id="ask-heading">Ask Rollcall</h2>
          <p class="muted">Answers come from your own records and the help topics. Nothing leaves this computer.</p>
          <div id="qa-log" class="qa-log" aria-live="polite"></div>
          <form id="qa-form" class="inline-form" novalidate>
            <div class="field grow">
              <label for="qa-input">Your question</label>
              <input id="qa-input" name="question" type="text" autocomplete="off" maxlength="200">
            </div>
            <button type="submit" class="btn btn-primary">Ask</button>
          </form>
          <p class="muted">Try one of these:</p>
          <ul class="chips">
            ${STARTER_QUESTIONS.map((question) => `<li><button type="button" class="chip" data-ask="${esc(question)}">${esc(question)}</button></li>`).join("")}
          </ul>
        </section>

        <section aria-labelledby="start-heading">
          <h2 id="start-heading">${isOrganizer ? "Getting started as an organizer" : "Getting started as a volunteer"}</h2>
          ${isOrganizer ? `
            <ol class="steps">
              <li><strong>Recruit.</strong> Leave the <a href="#apply">Application form</a> open at a sign-up table, or add people yourself in <a href="#volunteers">Volunteers</a>.</li>
              <li><strong>Review.</strong> Approve or decline applications in <a href="#volunteers">Volunteers</a>.</li>
              <li><strong>Plan.</strong> Create service activities in <a href="#opportunities">Opportunities</a> with a date, time and the number of volunteers needed.</li>
              <li><strong>Staff.</strong> Open an opportunity and fill its sign-up sheet. Rollcall suggests volunteers with the right skill and day.</li>
              <li><strong>Record.</strong> After the event, mark who attended and their hours on the same sheet.</li>
              <li><strong>Review results.</strong> Use <a href="#reports">Reports</a> to see hours and participation, then download or print them.</li>
            </ol>` : `
            <ol class="steps">
              <li><strong>Find a shift.</strong> <a href="#dashboard">My home</a> suggests opportunities that fit your skills and days. <a href="#opportunities">Opportunities</a> lists them all.</li>
              <li><strong>Sign up.</strong> Choose Sign up. Rollcall stops you from booking two shifts at the same time.</li>
              <li><strong>Check your schedule.</strong> <a href="#schedule">My schedule</a> shows your upcoming shifts. Cancel a spot there if your plans change.</li>
              <li><strong>Keep your record.</strong> After each shift an organizer records your hours. Download them from <a href="#schedule">My schedule</a>.</li>
            </ol>`}
          <p>To change between the organizer and volunteer views, choose <strong>Switch user</strong> at the top of the menu.</p>
        </section>

        <section aria-labelledby="topic-heading">
          <h2 id="topic-heading">How Rollcall serves the community</h2>
          <p>Rollcall was built for the topic <em>Serving the Community: Nonprofit Volunteer Management</em>. Each need in the topic has a place in the program:</p>
          <div class="table-wrap"><table class="table">
            <thead><tr><th scope="col">What a nonprofit needs</th><th scope="col">Where Rollcall does it</th></tr></thead>
            <tbody>
              <tr><th scope="row">Recruit volunteers</th><td>The application form collects contact details, skills and available days. Organizers approve or decline each application.</td></tr>
              <tr><th scope="row">Organize and manage volunteers</th><td>The Volunteers page searches and filters everyone by status and skill, with each person's history one click away.</td></tr>
              <tr><th scope="row">Manage service opportunities</th><td>The Opportunities page creates, edits, cancels and reopens activities, each with its own sign-up sheet.</td></tr>
              <tr><th scope="row">Coordinate schedules</th><td>Sign-up sheets enforce capacity and block double-booking. The Schedule page shows every week at a glance.</td></tr>
              <tr><th scope="row">Maintain records and monitor participation</th><td>Attendance and hours are recorded per shift. Reports total them by volunteer, opportunity, category or month.</td></tr>
              <tr><th scope="row">Support volunteers and leaders</th><td>Organizers and volunteers each get their own menu, home page and help steps.</td></tr>
            </tbody>
          </table></div>
        </section>

        <section aria-labelledby="all-heading">
          <h2 id="all-heading">All help topics</h2>
          <div class="field">
            <label for="topic-search">Search help topics</label>
            <input id="topic-search" type="search" autocomplete="off">
          </div>
          <p id="topic-count" class="muted" role="status"></p>
          <div id="topic-list" class="topics">
            ${App.assistant.TOPICS.map((topic) => `
              <details>
                <summary>${esc(topic.question)}</summary>
                <p>${esc(topic.answer)} ${topic.link ? `<a href="${topic.link.href}">${esc(topic.link.label)}</a>` : ""}</p>
              </details>`).join("")}
          </div>
        </section>

        <section aria-labelledby="access-heading">
          <h2 id="access-heading">Keyboard and accessibility</h2>
          <ul>
            <li>Every control works with the keyboard: Tab and Shift+Tab move, Enter or Space activates, Escape closes a dialog.</li>
            <li>Change the text size, line and letter spacing, or switch to Dark or High-contrast mode in <a href="#setup">Settings</a>.</li>
            <li>Status is always written in words, never shown by color alone.</li>
            <li>Turn on Reduce motion in your computer's accessibility settings and Rollcall stops moving things around.</li>
            <li>Messages at the bottom of the screen stay while you point at them. Drag one down to dismiss it.</li>
            <li>Screen readers announce saved changes, errors and report updates.</li>
          </ul>
        </section>`;

      renderConversation(root);

      root.onsubmit = (event) => {
        event.preventDefault();
        if (event.target.id !== "qa-form") return;
        const input = root.querySelector("#qa-input");
        askQuestion(root, input.value);
        input.value = "";
      };
      root.onclick = (event) => {
        const chip = event.target.closest("[data-ask]");
        if (chip) askQuestion(root, chip.dataset.ask);
      };
      root.oninput = (event) => {
        if (event.target.id === "topic-search") filterTopics(root, event.target.value);
      };
    }
  };
})(window.App);
