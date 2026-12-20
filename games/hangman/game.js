(() => {
  "use strict";
  const $ = (id) => document.getElementById(id),
    words = [
      "mountain pass",
      "family adventure",
      "campfire stories",
      "covered bridge",
      "stargazing",
      "roadside picnic",
      "hidden waterfall",
      "pine forest",
      "country road",
      "treasure map",
      "weekend project",
      "music practice",
      "handwritten recipe",
      "open horizon",
      "backyard garden",
      "river crossing",
      "old photograph",
      "winter cabin",
    ],
    key = "jasondaemon.hangman.stats.v1";
  let phrase, used, wrong, over;
  function stats() {
    try {
      return JSON.parse(localStorage.getItem(key)) || { wins: 0, losses: 0 };
    } catch {
      return { wins: 0, losses: 0 };
    }
  }
  function save(k) {
    const s = stats();
    s[k] = (s[k] || 0) + 1;
    localStorage.setItem(key, JSON.stringify(s));
    GameScores.record({ game: "hangman", mode: $("mode").value, value: s.wins, meta: { result: k } });
  }
  function won() {
    return [...phrase].every((ch) => !/^[a-z]$/.test(ch) || used.has(ch));
  }
  function guess(ch) {
    if (over || used.has(ch)) return;
    used.add(ch);
    if (!phrase.includes(ch)) wrong++;
    if (won()) {
      over = true;
      $("result").textContent = "Solved";
      $("message").textContent = "You found the whole phrase.";
      save("wins");
    } else if (wrong >= 6) {
      over = true;
      $("result").textContent = "Out of guesses";
      $("message").textContent = `The phrase was “${phrase}.”`;
      save("losses");
    }
    render();
  }
  function render() {
    const word = [];
    for (const token of phrase.split(" ")) {
      const group = document.createElement("div");
      for (const ch of token) {
        const s = document.createElement("span");
        s.textContent = used.has(ch) || over ? ch.toUpperCase() : " ";
        group.append(s);
      }
      if (group.childElementCount) word.push(group);
    }
    $("word").replaceChildren(...word);
    const names = ["head", "body", "arm1", "arm2", "leg1", "leg2"];
    $("figure").replaceChildren(
      ...names.slice(0, wrong).map((n) => {
        const d = document.createElement("i");
        d.className = `part ${n}`;
        return d;
      }),
    );
    document
      .querySelectorAll(".letters button")
      .forEach((b) => (b.disabled = used.has(b.textContent.toLowerCase()) || over));
    $("misses").textContent = `${wrong} of 6`;
    const s = stats();
    $("stats").innerHTML = `Local record<br><strong>${s.wins || 0} solved · ${s.losses || 0} missed</strong>`;
  }
  function reset() {
    const custom = $("mode").value === "local" ? $("phrase").value.trim().toLowerCase() : "";
    if ($("mode").value === "local" && !/[a-z]/.test(custom)) {
      $("message").textContent = "Enter a secret phrase first.";
      return;
    }
    phrase = custom || words[Math.floor(Math.random() * words.length)];
    $("phrase").value = "";
    used = new Set();
    wrong = 0;
    over = false;
    $("result").textContent = "In play";
    $("message").textContent = "Choose a letter.";
    render();
  }
  for (const ch of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") {
    const b = document.createElement("button");
    b.textContent = ch;
    b.onclick = () => guess(ch.toLowerCase());
    $("letters").append(b);
  }
  $("new").onclick = reset;
  $("mode").onchange = () => {
    $("phrase").hidden = $("mode").value !== "local";
    if ($("mode").value === "cpu") reset();
  };
  document.addEventListener("keydown", (e) => {
    if (e.target.matches("input, select") || e.ctrlKey || e.metaKey || e.altKey) return;
    const ch = e.key.toLowerCase();
    if (/^[a-z]$/.test(ch)) guess(ch);
  });
  reset();
})();
