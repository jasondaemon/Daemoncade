import { extras } from "./packs.mjs";
// Each entry is a drawable prompt followed by accepted alternatives.
const easy = [
  [
    "Animals",
    "cat|kitten dog|puppy elephant snail penguin owl snake shark whale rabbit|bunny cow butterfly giraffe duck frog octopus monkey bear lion turtle|tortoise spider fish chicken|hen bee|bumblebee crab mouse pig dinosaur|dino bat zebra horse flamingo sheep jellyfish ladybug|ladybird panda seal hedgehog dolphin kangaroo",
  ],
  [
    "Snack time",
    "pizza banana watermelon apple carrot donut|doughnut cookie|biscuit cupcake popcorn strawberry egg hamburger|burger sandwich cheese pineapple cherry|cherries pear chocolate taco mushroom cake pumpkin lemon ice-cream|icecream fries|chips lollipop toast avocado hot-dog|hotdog grapes sushi noodles peach coconut pancake|pancakes",
  ],
  [
    "Outdoors",
    "rainbow mountain sun moon tree flower rose star snowman cloud beach island cactus volcano tent campfire snowflake leaf waterfall kite lightning boat|ship wave umbrella bridge castle rocket planet rainbow puddle tornado acorn nest cave lake",
  ],
  [
    "Around us",
    "car train bike|bicycle plane|airplane|aeroplane bus truck|lorry robot house door key clock bed chair book camera shoe boot sock glasses|spectacles guitar drum lamp pencil brush balloon scissors candle crown hat bell ring sword hammer ladder ball wheel flag cup|mug phone|telephone dice|die spoon fork comb toothbrush bed eyeball|eye hand heart smile ghost dragon mermaid pirate wizard",
  ],
];
const tricky = [
  [
    "Tiny adventures",
    "walking-a-dog|dog-walking riding-a-bike|cycling building-a-snowman|making-a-snowman jumping-rope|skipping-rope|jump-rope blowing-bubbles|bubbles flying-a-kite|kite-flying brushing-teeth|brushing-your-teeth roller-skating|roller-skates scuba-diving|scuba snowball-fight pillow-fight camping fishing juggling surfing skateboarding|skateboard dancing ice-skating baking swimming hiking gardening snorkeling|snorkelling skiing hide-and-seek|hide-n-seek climbing reading bowling sleeping",
  ],
  [
    "Treasure hunt",
    "hot-air-balloon treasure-chest|treasure-map fountain skateboard light-bulb|lightbulb birthday-party birthday-cake roller-coaster sandcastle|sand-castle pirate-ship tree-house|treehouse traffic-light|traffic-lights lighthouse spaceship|space-ship ferris-wheel snow-globe gold-medal rubber-duck|rubber-ducky alarm-clock backpack|rucksack toothbrush washing-machine fire-truck|fire-engine fire-hydrant windmill binoculars parachute submarine telescope microscope headphones scarecrow wheelbarrow helicopter skyscraper trampoline compass beach-ball umbrella ice-cream-truck popcorn-machine piggy-bank magic-wand rocket-ship train-station dragonfly",
  ],
  [
    "Wild cards",
    "unicorn astronaut snow-angel shooting-star superhero|super-hero knight firefighter|fireman vampire magician ballerina cowboy scarecrow peacock chameleon rhinoceros|rhino crocodile|alligator gorilla seahorse pelican raccoon grasshopper koala porcupine starfish|sea-star polar-bear hummingbird werewolf tooth-fairy orchestra tornado waterfall thunderstorm solar-system rainbow-trout black-hole northern-lights|aurora rainbow-bridge desert-island flying-saucer|ufo haunted-house haunted-castle dinosaur-egg",
  ],
];
const expand = (groups, points) =>
  groups.flatMap(([category, line]) =>
    line.split(" ").map((raw) => {
      const [word, ...aliases] = raw.replaceAll("-", " ").split("|");
      return { pack: "classic", word, category, points, aliases };
    }),
  );
export const deck = [
  ...new Map([...expand(easy, 2), ...expand(tricky, 3)].map((p) => [p.word, p])).values(),
  ...extras,
];
export function shuffle(values, random = Math.random) {
  const a = [...values];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export function deal(random = Math.random, pack = "classic", saved) {
  let bags = [2, 3].map((value) =>
    shuffle(
      deck
        .map((p, i) => (p.points === value && (pack === "mix" || pack === p.pack) ? i : -1))
        .filter((i) => i >= 0),
      random,
    ),
  );
  if(saved!==undefined){
    if(!Array.isArray(saved)||saved.length!==2||!saved.every((bag,i)=>Array.isArray(bag)&&bag.length<=deck.length&&new Set(bag).size===bag.length&&bag.every(id=>Number.isInteger(id)&&deck[id]?.points===i+2&&(pack==="mix"||deck[id].pack===pack))))throw new Error("Invalid prompt checkpoint");
    bags=saved.map(bag=>bag.slice());
  }
  const draw=()=>bags.map(b=>b.pop());
  draw.checkpoint=()=>bags.map(b=>b.slice());
  return draw;
}
export function cleanGuess(text) {
  if (typeof text !== "string" || text.length > 48) return "";
  text = text.replaceAll("’", "'");
  if (!/^[-a-zA-Z ']+$/.test(text)) return "";
  return text.trim().replace(/ +/g, " ");
}
const key = (s) => s.toLowerCase().replace(/[- ']/g, "");
const answers = deck.map(({ word, aliases }) => [word, ...aliases].map(key));
const known = new Set(answers.flat());

// One insertion, deletion, substitution or adjacent transposition.
function oneTypo(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length !== b.length) {
    const [short, long] = a.length < b.length ? [a, b] : [b, a];
    return short.slice(i) === long.slice(i + 1);
  }
  return (
    a.slice(i + 1) === b.slice(i + 1) ||
    (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2))
  );
}
export function correct(id, text, forgiving = false) {
  const guess = key(cleanGuess(text));
  if (!guess) return false;
  if (answers[id].includes(guess)) return true;
  // A valid answer elsewhere in the deck is a different guess.
  return forgiving && !known.has(guess) && answers[id].some((a) => a.length >= 5 && oneTypo(a, guess));
}
