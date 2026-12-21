import {readSessions,resumeURL} from "./arcade/rooms/sessions.mjs?v=r54";
import { nickname, readName, saveName, roomRecord } from "./arcade/profile.mjs";
import { isRoomOrigin } from "./arcade/rooms/environment.mjs?v=multiplayer-1";
import {
  STORAGE_KEY,
  ART,
  catalogGames,
  initialState,
  collection,
  toggleFavorite,
  recordLaunch,
  neighbor,
  gameURL,
  iconURL,
  artURL,
  releaseStage,
  multiplayerKind,
} from "./arcade/model.mjs?v=release-filters-3";

const $ = (selector) => document.querySelector(selector);
const shelf = $("#games"),
  stage = $("#stage"),
  play = $("#play"),
  favorite = $("#favorite");
const searchDialog = $("#search-dialog"),
  helpDialog = $("#help-dialog");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
let games = [],
  state,
  visible = [],
  view = "all",
  genre = "All",
  multiplayerOnly = false,
  audio = null,
  padFrame = 0;
let storageAvailable = true,
  loadRequest = 0;

function readState() {
  let raw;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
  } catch {
    storageAvailable = false;
    return null;
  }
  try {
    return JSON.parse(raw || "null");
  } catch {
    return null;
  }
}
function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    storageAvailable = false;
    $("#storage-note").textContent =
      "Favorites and recent games are available for this visit. Browser storage is unavailable. Your game saves have not been changed.";
  }
}
function announce(text) {
  $("#announcer").textContent = text;
}
function icon(name, className) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  if (className) svg.setAttribute("class", className);
  svg.setAttribute("aria-hidden", "true");
  const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
  use.setAttribute("href", `#i-${name}`);
  svg.append(use);
  return svg;
}
function span(className, text) {
  const node = document.createElement("span");
  node.className = className;
  node.textContent = text;
  return node;
}
function current() {
  return visible.find((g) => g.slug === state?.selected);
}
function sound(kind = "select") {
  if (!state?.sound || document.hidden) return;
  try {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    audio ??= new Audio();
    const note = () => {
      if (document.hidden || !state.sound || audio.state !== "running") return;
      const t = audio.currentTime,
        gain = audio.createGain();
      gain.connect(audio.destination);
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.025, t + 0.006);
      gain.gain.exponentialRampToValueAtTime(
        0.0001,
        t + (kind === "launch" ? 0.23 : 0.065),
      );
      const osc = audio.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(
        kind === "launch" ? 330 : kind === "favorite" ? 580 : 420,
        t,
      );
      osc.frequency.exponentialRampToValueAtTime(
        kind === "launch" ? 880 : kind === "favorite" ? 750 : 310,
        t + (kind === "launch" ? 0.18 : 0.045),
      );
      osc.connect(gain);
      osc.start(t);
      osc.stop(t + 0.25);
      osc.onended = () => {
        gain.disconnect();
        osc.disconnect();
      };
    };
    if (audio.state === "suspended")
      audio
        .resume()
        .then(note)
        .catch(() => {});
    else note();
  } catch {
    /* Audio is optional; navigation never depends on it. */
  }
}
function syncSound() {
  const button = $("#sound");
  button.setAttribute("aria-pressed", String(state?.sound === true));
  button.replaceChildren(
    icon(state?.sound ? "sound" : "mute"),
    span("", state?.sound ? "Sound on" : "Sound off"),
  );
  $("#sound-setting").checked = state?.sound === true;
}
function setSound(enabled) {
  if (!state) return;
  state = { ...state, sound: enabled };
  save();
  syncSound();
  if (enabled) sound("favorite");
  else audio?.suspend().catch(() => {});
}
function updateFavorites() {
  if (!state) return;
  const count = $("#favorite-count");
  count.textContent = String(state.favorites.length);
  count.hidden = !state.favorites.length;
  const game = current();
  if (!game) return;
  const on = state.favorites.includes(game.slug);
  favorite.setAttribute("aria-pressed", String(on));
  favorite.setAttribute(
    "aria-label",
    `${on ? "Remove" : "Add"} ${game.title} ${on ? "from" : "to"} favorites`,
  );
}
function select(
  slug,
  { focus = false, quiet = false, scroll = true, persist = true } = {},
) {
  const game = visible.find((g) => g.slug === slug);
  if (!game) return;
  const changed = state.selected !== slug || stage.dataset.game !== slug;
  if (state.selected !== slug) {
    state = { ...state, selected: slug };
    if (persist) save();
  }
  if (changed) {
    const art = ART[slug] || {};
    stage.dataset.game = slug;
    stage.dataset.titleStyle = art.style || "sans";
    stage.classList.toggle("wide-art", !!art.wide);
    stage.classList.remove("art-fallback");
    stage.classList.toggle("long-title", game.title.length > 11);
    const image = $("#stage-image");
    image.hidden = false;
    image.style.objectPosition = art.position || "50% 50%";
    image.onerror = () => {
      if (stage.dataset.game !== slug) return;
      stage.classList.add("art-fallback");
      if (image.getAttribute("src") !== iconURL(game))
        image.src = iconURL(game);
      else image.hidden = true;
    };
    // Restart just the artwork transition; it never runs a game in the launcher.
    image.style.animation = "none";
    image.getBoundingClientRect();
    image.style.animation = "";
    image.src = artURL(game);
    $("#stage-title").textContent = game.title;
    $("#stage-description").textContent = art.description || game.summary;
    $("#stage-category").textContent =
      `${game.category.toUpperCase()} / ${game.players === "Solo" ? "SINGLE PLAYER" : game.players.toUpperCase()}`;
    const mode = multiplayerKind(game);
    const traits = [
      mode === "preview"
        ? "Multiplayer · test"
        : mode === "online"
          ? "Online multiplayer"
          : game.players,
    ];
    if (game.mobile_ready) traits.push("Touch ready");
    else if (/keyboard/i.test(game.controls)) traits.push("Keyboard");
    $("#game-traits").replaceChildren(...traits.map((t) => span("", t)));
    $("#stage-controls").textContent = game.controls;
    $("#stage-version").textContent =
      game.release_stage === "stable"
        ? `v${game.version}`
        : `${game.release_stage === "beta" ? "Beta" : "Early access"} · ${game.version}`;
    play.href = gameURL(game);
    $("#expand-game").hidden = !canExpand;
    $("#phone-tip").hidden = !showTip || !game.home_screen;
    $("#install-game").href = play.href + "app.html?install=1";
    $("#install-game").textContent = "Add " + game.title + " to Home Screen";
    const rooms = game.multiplayer?.online === true && isRoomOrigin(location.origin);
    $(".stage-actions").classList.toggle("has-rooms", rooms);
    $("#stage-mode-note").hidden = !rooms;
    $("#stage-mode-note").textContent = ["tic-tac-toe","connect-four","checkers","dots-and-boxes","hangman","paddle-duel","spacefighter","canyon-crawler","orbit-run","snake"].includes(game.slug) ? "Private rooms · 2 players" : game.slug === "hollow-creek" ? "Private rooms · 5–12 players" : ["mindtwins","caption-chaos"].includes(game.slug) ? "Private rooms · 3–12 players" : game.slug === "squigglekin" ? "Private rooms · 2–12 players" : game.slug === "chess" ? "Private rooms · 2–3 players" : ["racecar","apex-run"].includes(game.slug) ? "Private rooms · 2–8 players" : "Private rooms · 2–4 players";
    const playLabel = ["mindtwins","squigglekin","hollow-creek","caption-chaos"].includes(game.slug) ? "One device" : rooms ? "Solo Play" : "Play now";
    play.querySelector("span").textContent = playLabel;
    for (const action of ["host", "join"]) {
      const link = $("#"+action+"-room");
      link.hidden = !rooms;
      if (rooms) link.href = play.href+"?room="+action;
      else link.removeAttribute("href");
    }
    play.setAttribute("aria-label", rooms ? `${playLabel} · ${game.title}` : `Play ${game.title}`);
    play.hidden = false;
    favorite.hidden = false;
    if (!quiet) {
      sound();
      announce(`Selected ${game.title}`);
    }
  }
  for (const tile of shelf.children) {
    const selected = tile.dataset.slug === slug;
    tile.classList.toggle("selected", selected);
    tile.setAttribute("aria-pressed", String(selected));
    tile.tabIndex = selected ? 0 : -1;
    tile.querySelector(".tile-badge").hidden = !selected;
  }
  const selected = shelf.querySelector(`[data-slug="${slug}"]`);
  if (selected && scroll && focus) {
    selected.scrollIntoView({
      block: "nearest",
      inline: "nearest",
      behavior: reducedMotion.matches ? "instant" : "smooth",
    });
  }
  if (focus) selected?.focus({ preventScroll: true });
  const index = visible.findIndex((g) => g.slug === slug);
  $(".selection-number").hidden = index < 0;
  $("#selection-index").textContent = String(index + 1).padStart(2, "0");
  $("#selection-total").textContent = String(visible.length).padStart(2, "0");
  updateFavorites();
}
function tile(game) {
  const button = document.createElement("button");
  button.className = "game-tile";
  button.type = "button";
  button.dataset.slug = game.slug;
  button.title = game.title;
  button.setAttribute("aria-label", `Select ${game.title}`);
  button.setAttribute("aria-pressed", "false");
  const cover = span("tile-cover", ""),
    image = new Image();
  image.alt = "";
  image.loading = "lazy";
  image.decoding = "async";
  image.src = ART[game.slug]?.tile ? artURL(game) : iconURL(game);
  image.onerror = () =>
    image.replaceWith(span("tile-placeholder", game.title[0]));
  cover.append(image, span("tile-badge", "SELECTED"));
  const mode = multiplayerKind(game);
  if (mode)
    cover.append(
      span("tile-mode", mode === "preview" ? "MP · TEST" : "MULTIPLAYER"),
    );
  if (state.favorites.includes(game.slug)) {
    const heart = span("tile-heart", "");
    heart.append(icon("heart"));
    cover.append(heart);
  }
  button.append(
    cover,
    span("tile-title", game.title),
    span("tile-genre", game.category),
  );
  button.addEventListener("click", () => {
    select(game.slug, { scroll: false });
    play.focus({ preventScroll: true });
    stage.scrollIntoView({
      block: "start",
      behavior: reducedMotion.matches ? "instant" : "smooth",
    });
  });
  button.addEventListener("dblclick", () => launch());
  return button;
}
function renderShelf({ focus = false, quiet = true, scroll = false } = {}) {
  $("#show-prod").checked = state.showProd;
  $("#show-alpha").checked = state.showAlpha;
  $("#show-beta").checked = state.showBeta;
  visible = collection(games, state, { view, genre, multiplayerOnly });
  const hiddenMatches = collection(
    games,
    { ...state, showProd: true, showAlpha: true, showBeta: true },
    { view, genre, multiplayerOnly },
  ).filter((g) => !visible.includes(g));
  $("#include-prerelease").hidden = !!visible.length || !hiddenMatches.length;
  const hiddenStages = [...new Set(hiddenMatches.map(releaseStage))];
  $("#include-prerelease").textContent =
    `Show ${hiddenStages.map(stage => stage === "stable" ? "Prod" : stage).join(" and ")} games`;
  shelf.replaceChildren(...visible.map(tile));
  shelf.hidden = !visible.length;
  $("#empty").hidden = !!visible.length;
  $("#collection-count").textContent =
    `${visible.length} ${visible.length === 1 ? "game" : "games"}`;
  $("#collection-title").textContent =
    view === "favorites"
      ? "Your favorites"
      : view === "recent"
        ? "Recently played"
        : view === "multiplayer"
          ? "Multiplayer games"
          : "The collection";
  if (!visible.length) {
    $("#empty-title").textContent =
      genre !== "All"
        ? "Nothing in this corner yet."
        : view === "favorites"
          ? "Keep the good ones close."
          : "Your next game is waiting.";
    $("#empty-copy").textContent =
      genre !== "All"
        ? `Try another genre or browse all games.`
        : view === "favorites"
          ? "Tap the heart on a game to add it here."
          : "Games you launch from the arcade will appear here.";
    if (multiplayerOnly || hiddenMatches.length) {
      $("#empty-title").textContent = multiplayerOnly
        ? "Multiplayer games"
        : "More games to discover.";
      $("#empty-copy").textContent =
        hiddenMatches.length
            ? "Choose release stages using the filters below."
            : "No multiplayer games match these filters.";
    }
  }
  const selected = visible.some((g) => g.slug === state.selected)
    ? state.selected
    : visible[0]?.slug;
  stage.hidden = !selected;
  if (!selected) {
    stage.dataset.game = "";
    play.hidden = favorite.hidden = true;
    $("#expand-game").hidden = $("#phone-tip").hidden = true;
    $("#host-room").hidden = $("#join-room").hidden = true;
  }
  if (selected) select(selected, { focus, quiet, scroll, persist: false });
}
function renderGenres() {
  const genres = ["All", ...new Set(games.map((g) => g.category))];
  $("#genres").replaceChildren(
    ...genres.map((name) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "genre-button";
      b.textContent = name;
      b.setAttribute("aria-pressed", String(genre === name));
      b.classList.toggle("active", genre === name);
      b.addEventListener("click", () => {
        genre = name;
        renderGenres();
        renderShelf();
        $("#genres")
          .querySelectorAll("button")
          [genres.indexOf(name)]?.focus({ preventScroll: true });
        sound();
      });
      return b;
    }),
  );
}
function setView(next) {
  view = next;
  multiplayerOnly = view === "multiplayer";
  genre = "All";
  document.querySelectorAll("[data-view]").forEach((b) => {
    b.classList.toggle("active", b.dataset.view === view);
    b.setAttribute("aria-pressed", String(b.dataset.view === view));
  });
  renderGenres();
  renderShelf();
  sound();
}
function move(direction, { focus = false } = {}) {
  const slug = neighbor(visible, state?.selected, direction);
  if (slug) select(slug, { focus });
}
function favoriteCurrent() {
  const game = current();
  if (!game) return;
  state = toggleFavorite(state, game.slug);
  save();
  updateFavorites();
  const on = state.favorites.includes(game.slug);
  announce(
    `${game.title} ${on ? "added to" : "removed from"} favorites${storageAvailable ? "" : " for this visit"}`,
  );
  sound("favorite");
  renderShelf({ scroll: false });
}
function launch() {
  if (!current() || searchDialog.open || helpDialog.open || profile.open) return;
  play.click();
}
function renderSearch() {
  const results = collection(games, state, {
    query: $("#search").value,
    multiplayerOnly,
  });
  const nodes = results.map((game) => {
    const b = document.createElement("button");
    b.className = "search-result";
    b.type = "button";
    const image = new Image();
    image.src = iconURL(game);
    image.alt = "";
    image.loading = "lazy";
    image.onerror = () => {
      image.hidden = true;
    };
    const copy = document.createElement("span"),
      name = document.createElement("strong"),
      genre = document.createElement("small");
    name.textContent = game.title;
    genre.textContent = game.category;
    copy.append(name, genre);
    b.append(image, copy, span("result-arrow", "↗"));
    b.addEventListener("click", () => {
      searchDialog.close();
      setView("all");
      select(game.slug, { focus: true });
    });
    return b;
  });
  $("#search-results").replaceChildren(
    ...(nodes.length
      ? nodes
      : [
          span(
            "no-results",
            "No games found. Try another title or change the release filters in the footer.",
          ),
        ]),
  );
}
function openSearch() {
  if (!games.length) return;
  $("#search").value = "";
  renderSearch();
  searchDialog.showModal();
  $("#search").focus();
}
async function load() {
  const request = ++loadRequest;
  stage.classList.add("loading");
  stage.setAttribute("aria-busy", "true");
  $("#error").hidden = true;
  try {
    const response = await fetch("catalog.json", { cache: "no-store" });
    if (!response.ok) throw new Error("Catalog unavailable");
    const next = catalogGames(await response.json());
    if (!next.length) throw new Error("Empty catalog");
    if (request !== loadRequest) return;
    games = next;
    if (profile.open) showRecords();
    state = initialState(readState(), games);
    const requested = new URLSearchParams(location.search).get("game");
    if (games.some((g) => g.slug === requested)) state.selected = requested;
    syncSound();
    renderGenres();
    renderShelf();
    stage.classList.remove("loading");
    stage.setAttribute("aria-busy", "false");
  } catch {
    if (request !== loadRequest) return;
    stage.setAttribute("aria-busy", "false");
    stage.classList.remove("loading");
    $("#stage-title").textContent = "Back in a moment.";
    $("#stage-description").textContent =
      "The game collection couldn’t load. Check your connection and try again.";
    $("#error").hidden = false;
    $("#expand-game").hidden = $("#phone-tip").hidden = true;
    $("#host-room").hidden = $("#join-room").hidden = true;
    play.hidden = true;
    favorite.hidden = true;
  }
}
document.querySelectorAll("[data-view]").forEach((b) =>
  b.addEventListener("click", () => {
    if (state) setView(b.dataset.view);
  }),
);
favorite.addEventListener("click", favoriteCurrent);
$("#show-all").addEventListener("click", () => {
  multiplayerOnly = false;
  setView("all");
});
for (const [id, key] of [
  ["show-prod", "showProd"],
  ["show-alpha", "showAlpha"],
  ["show-beta", "showBeta"],
]) {
  $(`#${id}`).addEventListener("change", (event) => {
    if (!state) return;
    state = { ...state, [key]: event.target.checked };
    save();
    renderShelf();
    if (searchDialog.open) renderSearch();
  });
}
$("#include-prerelease").addEventListener("click", () => {
  const matches = collection(
    games,
    { ...state, showProd: true, showAlpha: true, showBeta: true },
    { view, genre, multiplayerOnly },
  );
  state = {
    ...state,
    showProd: state.showProd || matches.some((g) => releaseStage(g) === "stable"),
    showAlpha:
      state.showAlpha || matches.some((g) => releaseStage(g) === "alpha"),
    showBeta: state.showBeta || matches.some((g) => releaseStage(g) === "beta"),
  };
  save();
  renderShelf();
});
$("#retry").addEventListener("click", load);
const player = $("#game-view");
const host = $("#game-host");
const installed = navigator.standalone || matchMedia("(display-mode: standalone)").matches;
const requestScreen = host.requestFullscreen || host.webkitRequestFullscreen;
const canExpand = !installed && !!requestScreen && !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
let showTip = !installed && !canExpand && /iPhone/.test(navigator.userAgent);
try { if (localStorage.getItem("daemoncade.hideInstallTip")) showTip = false; } catch {}
$("#phone-tip button").onclick = () => {
  showTip = false;
  $("#phone-tip").hidden = true;
  try { localStorage.setItem("daemoncade.hideInstallTip", "1"); } catch {}
};

// Navigation loses the initiating tap. Keep this solo game mounted across fullscreen transitions.
async function expandGame() {
  try {
    await requestScreen.call(host);
  } catch {
    // Keep the playable window and its exit control if the browser denies fullscreen.
    $("#expand-again").hidden = true;
  }
  host.querySelector("iframe")?.focus();
}
$("#expand-game").onclick = () => {
  const game = current();
  if (!game || player.open) return;
  const frame = document.createElement("iframe");
  frame.title = game.title;
  frame.allow = "autoplay; fullscreen";
  frame.src = gameURL(game);
  $("#game-host strong").textContent = game.title;
  $("#expand-again").hidden = false;
  host.append(frame);
  player.showModal();
  expandGame();
};
$("#expand-again").onclick = expandGame;
player.oncancel = event => event.preventDefault();
$("#exit-game").onclick = () => {
  if (!confirm("Leave the game and return to the arcade?")) return;
  host.querySelector("iframe")?.remove();
  player.close();
};
for (const link of [play, $("#expand-game"), $("#host-room"), $("#join-room")]) link.addEventListener("click", (event) => {
  const game = current();
  if (!game) {
    event.preventDefault();
    return;
  }
  state = recordLaunch(state, game.slug);
  save();
  sound("launch");
});
$("#search-open").addEventListener("click", openSearch);
$("#search").addEventListener("input", renderSearch);
$("#help-open").addEventListener("click", () => helpDialog.showModal());
document
  .querySelectorAll("[data-close]")
  .forEach((b) =>
    b.addEventListener("click", () => b.closest("dialog").close()),
  );
for (const dialog of [searchDialog, helpDialog])
  dialog.addEventListener("click", (event) => {
    if (event.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (
      event.clientX < r.left ||
      event.clientX > r.right ||
      event.clientY < r.top ||
      event.clientY > r.bottom
    )
      dialog.close();
  });
$("#sound").addEventListener("click", () => setSound(!state?.sound));
$("#sound-setting").addEventListener("change", (e) =>
  setSound(e.target.checked),
);
document.addEventListener("keydown", (event) => {
  if (
    event.ctrlKey ||
    event.metaKey ||
    event.altKey ||
    event.isComposing ||
    event.target.closest('input,textarea,[contenteditable="true"]')
  )
    return;
  if (player.open || searchDialog.open || helpDialog.open || profile.open) return;
  if (event.key === "/") {
    event.preventDefault();
    openSearch();
    return;
  }
  if (!state) return;
  if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
    event.preventDefault();
    move(event.key === "ArrowRight" ? 1 : -1, {
      focus: !!event.target.closest(".game-tile"),
    });
  } else if (
    (event.key === "ArrowDown" || event.key === "ArrowUp") &&
    event.target.closest(".game-tile")
  ) {
    event.preventDefault();
    const columns = getComputedStyle(shelf).gridTemplateColumns.split(" ").length;
    const index = visible.findIndex((game) => game.slug === state.selected);
    const target = Math.max(0, Math.min(visible.length - 1,
      index + (event.key === "ArrowDown" ? columns : -columns)));
    if (visible[target]) select(visible[target].slug, { focus: true });
  } else if (event.key.toLowerCase() === "f") {
    event.preventDefault();
    favoriteCurrent();
  } else if (
    event.key === "Enter" &&
    (event.target === document.body || event.target.closest(".game-tile"))
  ) {
    event.preventDefault();
    launch();
  }
});
window.addEventListener("storage", (event) => {
  if (event.key !== STORAGE_KEY || !games.length) return;
  state = initialState(readState(), games);
  syncSound();
  renderShelf();
  if (searchDialog.open) renderSearch();
});

// Poll only when a controller is present and the launcher is visible.
let lastButtons = [],
  lastDirection = 0,
  repeatAt = 0;
function pollPad(t) {
  padFrame = 0;
  if (document.hidden) return;
  const pad = Array.from(navigator.getGamepads?.() || []).find(
    (p) => p?.connected,
  );
  if (!pad) return;
  if (player.open) {
    lastButtons = pad.buttons.map(button => button.pressed);
    padFrame = requestAnimationFrame(pollPad);
    return;
  }
  const pressed = (i) => !!pad.buttons[i]?.pressed;
  const direction =
    pressed(14) || pad.axes[0] < -0.55
      ? -1
      : pressed(15) || pad.axes[0] > 0.55
        ? 1
        : 0;
  const modal = searchDialog.open || helpDialog.open || profile.open;
  if (
    direction &&
    (!lastDirection || direction !== lastDirection || t >= repeatAt) &&
    !modal
  ) {
    move(direction);
    repeatAt = t + (direction !== lastDirection ? 350 : 150);
  }
  if (pressed(0) && !lastButtons[0] && !modal) launch();
  if (pressed(3) && !lastButtons[3] && !modal) favoriteCurrent();
  if (pressed(1) && !lastButtons[1]) {
    if (searchDialog.open) searchDialog.close();
    else if (helpDialog.open) helpDialog.close();
    else if (profile.open) profile.open = false;
    else if (view !== "all" || genre !== "All" || multiplayerOnly) {
      multiplayerOnly = false;
      setView("all");
    }
  }
  lastDirection = direction;
  lastButtons = pad.buttons.map((b) => b.pressed);
  padFrame = requestAnimationFrame(pollPad);
}
function startPad() {
  if (!padFrame && !document.hidden) padFrame = requestAnimationFrame(pollPad);
}
window.addEventListener("gamepadconnected", () => {
  lastButtons = [];
  lastDirection = 0;
  startPad();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    if (padFrame) cancelAnimationFrame(padFrame);
    padFrame = 0;
    audio?.suspend().catch(() => {});
  } else startPad();
});
window.addEventListener("pagehide", () => {
  if (padFrame) cancelAnimationFrame(padFrame);
  padFrame = 0;
  audio?.suspend().catch(() => {});
});
window.addEventListener("pageshow", () => {
  if (games.length) {
    if (storageAvailable) state = initialState(readState(), games);
    syncSound();
    renderShelf();
  }
  startPad();
});


const profile = $("#profile");
const profileName = $("#profile-name");
const feedback = $("#profile-feedback");
let activeSignature="";
function activeGames(){
  let rows=[];try{rows=readSessions(sessionStorage)}catch{}
  const badge=$("#active-count"),list=$("#active-games");
  badge.hidden=!rows.length;badge.textContent=rows.length?"Resume · "+rows.length:"";
  list.hidden=!rows.length;
  const signature=JSON.stringify([games.length,rows.map(r=>[r.game,r.room])]);
  if(signature===activeSignature){
    for(const [i,row] of rows.entries()){
      const remaining=Math.max(0,Math.ceil((row.expiresAt-Date.now())/1000));
      list.querySelectorAll(".active-time")[i].textContent=remaining<=60?remaining+"s to rejoin":"In progress";
    }
    return;
  }
  activeSignature=signature;list.replaceChildren();
  if(!rows.length)return;
  list.append(span("active-heading","Active games"));
  for(const row of rows){
    const link=document.createElement("a");link.href=resumeURL(row);link.className="active-game";
    const title=games.find(g=>g.slug===row.game)?.title||row.game;
    link.textContent="Resume "+title;
    const remaining=Math.max(0,Math.ceil((row.expiresAt-Date.now())/1000));
    link.append(span("active-time",remaining<=60?remaining+"s to rejoin":"In progress"));
    list.append(link);
  }
}
function refreshName() {
  $("#profile-label").textContent = readName() || "Player";
  activeGames();
}
let recordRequest = 0;
async function showRecords() {
  const request = ++recordRequest;
  const list = $("#profile-records");
  list.replaceChildren();
  function row(title, win, loss, draw) {
    const line = document.createElement("div");
    line.append(span("", title), span("", [win+" W", loss+" L", draw+" D"].join(" · ")));
    list.append(line);
  }
  for (const game of games) {
    const {win, loss, draw} = roomRecord(game.slug);
    if (win + loss + draw) row(game.title + " · Rooms", win, loss, draw);
  }
  try {
    const {summarize} = await import("./games/meddle/records.mjs?v=gold1");
    if (request !== recordRequest) return;
    const {matches,wins} = summarize(localStorage);
    if (matches) row("Meddle · Solo", wins, matches - wins, 0);
  } catch {}
  if (!list.children.length) list.textContent = "Complete a supported match to see your record.";
}
profile.querySelector("summary").addEventListener("click", () => {
  if (profile.open) return;
  profileName.value = readName();
  feedback.textContent = "";
  showRecords();
  activeGames();
});
$("#profile-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const value = nickname(profileName.value);
  if (value === null) {
    feedback.textContent = "Use 1–12 letters or digits with single spaces, hyphens or apostrophes. Role names are reserved.";
    profileName.focus();
  } else if (!saveName(value)) {
    feedback.textContent = "Browser storage is unavailable.";
  } else {
    profileName.value = value;
    feedback.textContent = value ? "Name saved." : "Name cleared.";
    refreshName();
  }
});
document.addEventListener("click", e => {
  if (!profile.contains(e.target)) profile.open = false;
});
profile.addEventListener("keydown", e => {
  if (e.key === "Escape") {
    profile.open = false;
    profile.querySelector("summary").focus();
  }
});
window.addEventListener("pageshow", refreshName);
window.addEventListener("storage", refreshName);
refreshName();
load();
startPad();

setInterval(activeGames,1000);
