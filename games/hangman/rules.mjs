// A setter keeps the private phrase. Both seats can derive the outcome from
// the visible letters and ordered guesses alone.
export const deck = {
  Animals:
    "red panda|sea turtle|snow leopard|hummingbird|raccoon|hammerhead shark|king penguin|jellyfish|flying squirrel|hedgehog|firefly|river otter|dolphin|barn owl|chameleon|caterpillar|bald eagle|koala|ladybug|arctic fox",
  Outdoors:
    "mountain pass|campfire stories|covered bridge|stargazing|roadside picnic|hidden waterfall|pine forest|country road|backyard garden|river crossing|winter cabin|coral reef|sand dunes|northern lights|shooting star|tide pool|rainbow|sunflower|thunderstorm|autumn leaves",
  Food: "apple pie|banana split|cinnamon roll|mashed potatoes|chocolate chip|popcorn|pumpkin soup|birthday cake|blueberry muffin|cheese pizza|lemonade|peanut butter|pancakes|grilled cheese|watermelon|gingerbread|waffles|hot cocoa|fortune cookie|french toast",
  Adventure:
    "treasure map|pirate ship|dragon egg|ancient ruins|secret tunnel|enchanted forest|suit of armor|space station|time machine|magic carpet|haunted house|desert island|crown jewels|rocket ship|crystal ball|hot air balloon|shooting stars|lost city|open horizon|moon landing",
  "Around home":
    "music practice|photo album|alarm clock|rubber duck|kitchen sink|rocking chair|bunk beds|family adventure|handwritten recipe|weekend project|old photograph|toothbrush|garden hose|feather pillow|front porch|jigsaw puzzle|bookshelf|laundry basket|teddy bear|ceiling fan",
  Sayings:
    "piece of cake|break the ice|under the weather|let it snow|once in a blue moon|spill the beans|time flies|out of the blue|easy as pie|better late than never|hold your horses|rain or shine|in the nick of time|on cloud nine|hit the road|back to square one|the early bird|don't give up|make a wish|a little bird told me",
};
export const themes = ["Custom", ...Object.keys(deck)];
export function drawBag() {
  let remaining = [],
    last;
  return () => {
    if (!remaining.length) {
      remaining = Object.entries(deck).flatMap(([theme, list]) =>
        list.split("|").map((s) => [s.toUpperCase(), theme]),
      );
      for (let i = remaining.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [remaining[i], remaining[j]] = [remaining[j], remaining[i]];
      }
      if (remaining.at(-1)[0] === last) remaining.reverse();
    }
    const next = remaining.pop();
    last = next[0];
    return next;
  };
}
export function normalize(raw) {
  if (typeof raw !== "string" || raw.length > 48 || !/^[a-zA-Z '’-]+$/.test(raw)) return null;
  const phrase = raw.trim().replace(/ +/g, " ").replaceAll("’", "'").toUpperCase();
  return /^[A-Z]+(?:[ '-][A-Z]+)*$/.test(phrase) ? phrase : null;
}
export const letter = (k) => typeof k === "string" && /^[A-Z]$/.test(k);
export const misses = ([mask, used]) => [...used].filter((k) => !mask.includes(k)).length;
export const finished = ([mask]) => !mask.includes("_");
export function puzzle(answer, theme, used = "") {
  const mask = answer.replace(/[A-Z]/g, (k) => (used.includes(k) ? k : "_"));
  return [misses([mask, used]) === 6 ? answer : mask, used, theme];
}
// A replay must preserve previous reveals, word boundaries and misses. A
// solver only accepts the next letter they requested, even after a reconnect.
export function validBoard(next, previous = null, pending = "") {
  if (!Array.isArray(next) || next.length !== 3) return false;
  const [mask, used, theme] = next;
  if (
    typeof mask !== "string" ||
    mask.length > 48 ||
    !/^[_A-Z]+(?:[ '-][_A-Z]+)*$/.test(mask) ||
    typeof used !== "string" ||
    !/^[A-Z]{0,26}$/.test(used) ||
    new Set(used).size !== used.length ||
    !themes.includes(theme)
  )
    return false;
  const wrong = misses(next);
  if (wrong > 6 || (wrong === 6 && (!finished(next) || mask.includes(used.at(-1))))) return false;
  if (wrong < 6 && [...mask].some((k) => letter(k) && !used.includes(k))) return false;
  if (finished(next) && wrong < 6 && !mask.includes(used.at(-1))) return false;
  if (!previous) return true;
  const [old, keys, category] = previous;
  return (
    category === theme &&
    (used === keys || used === keys + pending) &&
    old === mask.replace(/[A-Z]/g, (k) => (keys.includes(k) ? k : "_"))
  );
}
