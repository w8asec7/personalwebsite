(() => {
  const reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  function pinCenter(pin, container) {
    let x = pin.offsetWidth / 2;
    let y = pin.offsetHeight / 2;
    let el = pin;
    while (el && el !== container) {
      x += el.offsetLeft;
      y += el.offsetTop;
      el = el.offsetParent;
    }
    return { x, y };
  }

  function threadPath(points, wobble) {
    if (points.length < 2) return "";
    let d = `M${points[0].x},${points[0].y}`;
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1];
      const c = points[i];
      const mx = (a.x + c.x) / 2;
      const my = (a.y + c.y) / 2;
      const dist = Math.hypot(c.x - a.x, c.y - a.y);
      const horizontal = Math.abs(c.x - a.x) > Math.abs(c.y - a.y);
      const sag = horizontal ? dist * 0.3 : dist * wobble * (i % 2 ? 1 : -1);
      d += ` Q${mx + (horizontal ? 0 : sag)},${my + (horizontal ? sag : 0)} ${c.x},${c.y}`;
    }
    return d;
  }

  const timelineBoard = $("#timeline-board");
  const timelineRope = $("#timeline-rope");
  const board = $("#board");
  const boardRope = $("#board-rope");

  function measureThreads() {
    const tPins = $$("[data-pin]", timelineBoard).map((p) =>
      pinCenter(p, timelineBoard),
    );
    timelineRope.setAttribute("d", threadPath(tPins, 0.06));

    const bPins = [".cc-1", ".cc-2", ".cc-3", ".cc-4"].map((sel) =>
      pinCenter($(`${sel} [data-pin]`, board), board),
    );
    boardRope.setAttribute("d", threadPath(bPins, 0.05));
  }

  measureThreads();
  new ResizeObserver(measureThreads).observe(document.querySelector("main"));
  document.fonts.ready.then(measureThreads);
  $$(".reveal,.case-card,.pin,.skill-card,.verdict,.finale").forEach((el) =>
    el.classList.add("in"),
  );
  $$(".skill-card").forEach((el) => el.classList.add("flipped"));
  $("#folder").classList.add("open");
  $("#finale").classList.add("drawn");
  if (!reducedMotion) {
    const entrances = new IntersectionObserver(entries => {
      for (const {target, isIntersecting} of entries) {
        if (!isIntersecting) continue;
        entrances.unobserve(target);
        target.classList.add("arrive");
      }
    }, {rootMargin: "0px 0px -4%"});
    $$(".section-head, .folder, .exhibit, .board, .skill-grid, .finale").forEach(el => entrances.observe(el));
  }
  const menu = $("#menu");
  function showMenu(open) {
    menu.setAttribute("aria-expanded", String(open));
    $("#links").classList.toggle("expanded", open);
    menu.textContent = open ? "×" : "☰";
  }
  menu.onclick = () => showMenu(menu.getAttribute("aria-expanded") !== "true");
  document.addEventListener("click", (e) => {
    if (e.target !== menu) showMenu(false);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") showMenu(false);
  });
  const links = $$("#links a");
  const sections = links.map((link) => $(link.hash));
  function markSection() {
    const current = sections
      .filter((el) => el.getBoundingClientRect().top < 160)
      .pop();
    links.forEach((link, i) =>
      link.classList.toggle("current", sections[i] === current),
    );
  }
  markSection();
  window.addEventListener("scroll", markSection, { passive: true });
})();

(() => {
  const table = document.querySelector("#table");
  const get = (id) => document.getElementById(id);
  const hand = get("hand"),
    deal = get("deal"),
    slow = get("slow");
  const ranks = ["Q♥", "K♣", "J♠", "A♦", "K♠"];
  let round, score, cards, remaining, phase, lastPair, timeout;
  slow.checked = matchMedia("(prefers-reduced-motion: reduce)").matches;
  function state(next, message, action) {
    phase = next;
    get("status").textContent = message;
    deal.textContent = action || "Watch closely…";
    deal.disabled = !action;
    slow.disabled = next === "moving" || next === "step";
    get("score").textContent =
      "ROUND 0" + round + " / 03　 ·　 SCORE " + score + " / 3";
  }
  function prepare() {
    cards = ranks.slice(0, round + 2);
    for (let i = cards.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [cards[i], cards[j]] = [cards[j], cards[i]];
    }
    hand.replaceChildren(
      ...cards.map((rank, i) => {
        const button = document.createElement("button");
        button.className = "queen";
        button.onclick = () => choose(i);
        return button;
      }),
    );
    show(true);
    remaining = round + 2;
    lastPair = "";
    state(
      "ready",
      "Remember the queen of hearts. Follow her through " +
        remaining +
        " swaps.",
      "Shuffle cards",
    );
  }
  function show(face, enable = false) {
    Array.from(hand.children).forEach((button, i) => {
      const [rank, suit] = cards[i];
      button.classList.remove("traded");
      button.disabled = !enable;
      button.classList.toggle("back", !face);
      button.classList.toggle("black", face && "♣♠".includes(suit));
      button.innerHTML = face
        ? "<span>" +
          rank +
          "<br>" +
          suit +
          "</span>" +
          suit +
          "<span>" +
          rank +
          "<br>" +
          suit +
          "</span>"
        : "";
      button.setAttribute(
        "aria-label",
        "Card " + (i + 1) + (face ? ", " + rank + suit : ""),
      );
    });
  }
  function swap() {
    if (!remaining) {
      show(false, true);
      state("guess", "Which card is the queen of hearts? Choose one.");
      hand.firstChild.focus({ preventScroll: true });
      return;
    }
    let a, b;
    do {
      a =
        remaining === round + 2
          ? cards.indexOf("Q♥")
          : Math.floor(Math.random() * cards.length);
      b = Math.floor(Math.random() * cards.length);
      if (a > b) [a, b] = [b, a];
    } while (a === b || lastPair === a + ":" + b);
    lastPair = a + ":" + b;
    [cards[a], cards[b]] = [cards[b], cards[a]];
    remaining--;
    const message = "Cards " + (a + 1) + " and " + (b + 1) + " trade places.";
    if (slow.checked) {
      Array.from(hand.children).forEach((card, i) =>
        card.classList.toggle("traded", i === a || i === b),
      );
      state("step", message, remaining ? "Next swap" : "Make a guess");
      return;
    }
    state("moving", message);
    const duration = 680 - round * 95;
    const distance = hand.children[b].offsetLeft - hand.children[a].offsetLeft;
    for (const [idx, dir] of [
      [a, 1],
      [b, -1],
    ]) {
      hand.children[idx].animate(
        [
          { transform: "translate(0,0)" },
          {
            transform:
              "translate(" +
              (dir * distance) / 2 +
              "px," +
              dir * 29 +
              "%) rotate(" +
              dir * 9 +
              "deg)",
          },
          { transform: "translateX(" + dir * distance + "px)" },
        ],
        { duration, easing: "ease-in-out" },
      );
    }
    timeout = setTimeout(swap, duration + 120);
  }
  function choose(i) {
    if (phase !== "guess") return;
    const queen = cards.indexOf("Q♥");
    const hit = i === queen;
    if (hit) score++;
    show(true);
    hand.children[queen].classList.add("correct");
    if (!hit) hand.children[i].classList.add("miss");
    state(
      "result",
      (hit ? "Well spotted." : "The queen was card " + (queen + 1) + ".") +
        (round === 3 ? " " + score + " of 3 correct." : ""),
      round === 3 ? "Play again" : "Next round",
    );
    deal.focus({ preventScroll: true });
  }
  deal.onclick = () => {
    if (phase === "result") {
      if (round === 3) {
        round = 1;
        score = 0;
      } else round++;
      prepare();
    } else if (phase === "ready") {
      show(false);
      if (slow.checked) swap();
      else {
        state("moving", "Keep your eyes on the queen.");
        timeout = setTimeout(swap, 400);
      }
    } else if (phase === "step") swap();
  };
  function open() {
    round = 1;
    score = 0;
    prepare();
    table.showModal();
    deal.focus();
  }
  document
    .querySelectorAll("[data-play]")
    .forEach((button) => (button.onclick = open));
  get("wink").onclick = () => {
    get("wink").classList.add("winking");
    setTimeout(() => {
      get("wink").classList.remove("winking");
      open();
    }, 250);
  };
  get("close").onclick = () => table.close();
  table.onclose = () => clearTimeout(timeout);
})();
