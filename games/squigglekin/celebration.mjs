import { W, H, palette } from "./ink.mjs";
import { goal, teams, winner } from "./rules.mjs";

const $ = (id) => document.getElementById(id);
const gallery = $("gallery");
const pictures = new Map();
let page = 0,
  url,
  file;

function release() {
  if (url) URL.revokeObjectURL(url);
  $("preview").removeAttribute("src");
  $("download").removeAttribute("href");
  url = file = null;
}
function display(index) {
  release();
  const items = [...pictures.values()];
  page = (index + items.length) % items.length;
  const { paper, word, artist, turn } = items[page];
  $("art-count").textContent = "Sketch " + (page + 1) + " of " + items.length;
  $("art-title").textContent = word;
  $("credit").textContent = "Drawn by " + artist;
  $("browse").hidden = items.length < 2;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  paper.draw(canvas.getContext("2d"));
  // Prepare locally before the share tap so mobile browsers get a user gesture.
  const raw = atob(canvas.toDataURL("image/png").split(",")[1]);
  const bytes = Uint8Array.from(raw, (c) => c.charCodeAt(0));
  const name = "Squigglekin-" + turn + "-" + word.replace(/[^a-z0-9]+/gi, "-") + ".png";
  file = new File([bytes], name, { type: "image/png" });
  url = URL.createObjectURL(file);
  $("preview").src = $("download").href = url;
  $("download").download = name;
  let native = false;
  try {
    native = !!navigator.share && !!navigator.canShare?.({ files: [file] });
  } catch {}
  $("share-art").hidden = !native;
  $("download").classList.toggle("primary", !native);
  $("save-help").textContent = native
    ? "Choose Save Image or Photos if available. You can also press and hold the drawing."
    : "On a phone, press and hold the picture for saving options.";
  if (!gallery.open) gallery.showModal();
}
$("previous").onclick = () => display(page - 1);
$("forward").onclick = () => display(page + 1);
$("close-art").onclick = () => gallery.close();
gallery.onclose = release;
$("save-sketch").onclick = () => display(-1);
$("share-art").onclick = async () => {
  try {
    await navigator.share({ files: [file] });
  } catch (error) {
    if (error.name !== "AbortError")
      $("save-help").textContent = "Sharing unavailable. Download the PNG or press and hold the drawing.";
  }
};

// Keep only completed vector drawings in this tab until the next game.
export function rememberSketch(state, paper, artist) {
  if (state.phase !== "reveal") return;
  if (paper.lines.some((line) => line[0] % palette.length !== palette.length - 1)) {
    pictures.set(state.index, { turn: state.index + 1, word: state.word, paper, artist });
  } else pictures.delete(state.index);
  $("save-sketch").hidden = !pictures.has(state.index);
}
export function resetShow() {
  if (gallery.open) gallery.close();
  pictures.clear();
  $("summary").hidden = true;
  $("room-dialog").classList.remove("finale");
  $("room-title").removeAttribute("tabindex");
  document.querySelectorAll(".awards").forEach((el) => el.remove());
}

export function celebrate(state, online, name) {
  if (gallery.open) gallery.close();
  const target = $(online ? "room-dialog" : "summary"),
    heading = $(online ? "room-title" : "final");
  const win = winner(state),
    coop = !state.groups[1].length,
    miss = coop && win !== 0;
  const panel = document.createElement("div");
  panel.className = "awards";
  const scores = document.createElement("div");
  scores.className = "scores";
  const labels = coop ? ["Together", "Goal"] : teams;
  labels.forEach((label, i) => {
    const box = document.createElement("div"),
      score = document.createElement("strong");
    score.textContent = coop && i === 1 ? goal(state) : state.score[i];
    box.append(label, score);
    if (i === win && !miss) box.className = "best";
    scores.append(box);
  });
  panel.append(scores);
  if (!miss && win !== -1) {
    const people = document.createElement("div");
    people.className = "champions";
    people.textContent = state.groups[win].map(name).join(" · ");
    panel.append(people);
  }
  if (pictures.size) {
    const view = document.createElement("button");
    view.textContent = "View & save drawings (" + pictures.size + ")";
    view.id = "view-art";
    view.onclick = () => display(0);
    panel.append(view);
  }
  target.classList.add("finale");
  target.classList.toggle("miss", miss);
  target.dataset.winner = coop ? "coop" : String(win);
  heading.after(panel);
  heading.tabIndex = -1;
  heading.focus({ preventScroll: true });
  target.scrollTop = 0;
  if (miss || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  for (let i = 0; i < 40; i++) {
    const bit = document.createElement("i");
    bit.className = "confetti";
    panel.append(bit);
    const x = (Math.random() - 0.5) * target.clientWidth * 0.95;
    const animation = bit.animate(
      [
        { transform: "translate(0,0)", opacity: 1 },
        { transform: "translate(" + x + "px,-85px) rotate(240deg)", offset: 0.32, opacity: 1 },
        { transform: "translate(" + x * 1.12 + "px,240px) rotate(600deg)", opacity: 0 },
      ],
      { duration: 1150 + Math.random() * 600, delay: Math.random() * 300, easing: "ease-out" },
    );
    animation.onfinish = () => bit.remove();
  }
}
