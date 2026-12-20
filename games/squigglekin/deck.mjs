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
      return { word, category, points, aliases };
    }),
  );
export const deck = [...new Map([...expand(easy, 2), ...expand(tricky, 3)].map((p) => [p.word, p])).values()];
export function shuffle(values, random = Math.random) {
  const a = [...values];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export function deal(random = Math.random) {
  const bags = [2, 3].map((value) =>
    shuffle(
      deck.map((p, i) => (p.points === value ? i : -1)).filter((i) => i >= 0),
      random,
    ),
  );
  return () => bags.map((b) => b.pop());
}
export function cleanGuess(text) {
  if (typeof text !== "string" || text.length > 48 || !/^[-a-zA-Z ']+$/.test(text)) return "";
  return text.trim().replace(/ +/g, " ");
}
export function correct(id, text) {
  const key = (s) => s.toLowerCase().replace(/[- ']/g, "");
  const word = key(cleanGuess(text));
  return !!word && [deck[id].word, ...deck[id].aliases].some((s) => key(s) === word);
}
