"use strict";

// New fields live on the courier. QuestJS clears absent fields on LOAD, including
// when the player goes back to an older edition of the story.
const journeyDefaults = {
  price: "",
  child: "",
  bargain: "",
  address: "",
  post: "",
  oath: "",
  routeLog: "",
  ...Object.fromEntries(
    (
      "legacyHall legacyOrchard gateSeen signSeen compared invited questionedFen signalRead ember safeRoute delayed ferryCrossing rope skiff arch " +
      "bread letterRead flour grave ribbon mother bakerPaid homeCall bellRung ferryNote boots ferryMail seenHarl " +
      "song songSolved loftLetter vow ink print winter summer proof foundOrder metNeris confessed signed " +
      "mirrorRead firstName counterseal openedOwn ownMail harlMail nurseMail voice challenged"
    )
      .split(" ")
      .map((k) => [k, false]),
  ),
};
Object.assign(campaignDefaults, journeyDefaults);
Object.assign(w.me, journeyDefaults);
const chapters = [
  ["Bellwick Crossing", "tollhouse riverbank boathouse crossing"],
  ["The Road Beneath the Road", "washout ridge hut"],
  ["The Village Without a Name", "village bakery graves quay ward"],
  ["The Orchard of Witnesses", "orchard vestry loft"],
  ["The Forgotten Archive", "archive stacks press"],
  ["The Cost of Your Name", "lockhouse mirror island"],
  ["The Hall of Tallies", "hall records"],
  ["The Road Home", "home"],
];
chapters.forEach(([title, places], i) =>
  places.split(" ").forEach((room) => (chapterTitles[room] = [String(i + 1), title])),
);
const locations = {};
const valleyPaths = [];
function place(room, alias, desc) {
  locations[room] = alias;
  createRoom(room, { alias, desc });
}
function path(a, dir, b, ready = () => true, back = () => true) {
  const opposite = { east: "west", west: "east", north: "south", south: "north" }[dir];
  for (const [from, to, way, can] of [
    [a, b, dir, ready],
    [b, a, opposite, back],
  ]) {
    w[from][way] = new Exit(to, { isLocked: () => !can() });
    valleyPaths.push({ from, to, way, can });
  }
}
const always = () => true;
const storyAliases = new Map();
function action(room, command, label, ready, run, group = "Explore", aliases = []) {
  const id = "Valley" + campaignChoices.length;
  addAction(id, room, command, label, ready, () => {
    const line = run();
    if (typeof line === "string") msg(line);
    return world.SUCCESS;
  });
  Object.assign(campaignChoices.at(-1), { group });
  for (const alt of aliases) storyAliases.set(room + "/" + alt, command);
}
function inspect(room, object, flag, line, aliases = []) {
  action(
    room,
    "examine " + object,
    "Examine " + object,
    always,
    () => {
      player[flag] = true;
      return typeof line === "function" ? line() : line;
    },
    "Explore",
    ["read " + object, ...aliases],
  );
}
function say(room, who, label, ready, run, aliases = []) {
  action(room, who, label, ready, run, "Talk", aliases);
}
function decide(room, command, label, ready, run, aliases = []) {
  action(room, command, label, () => !player.completed && ready(), run, "Decide", aliases);
}
function letter(room, command, label, ready, run, aliases = []) {
  action(room, command, label, () => !player.completed && ready(), run, "Mail", aliases);
}

place("boathouse", "The chain ferry", () =>
  player.ferryCrossing
    ? "A wet line leads from the far bank to the cleat. Orra's bell has a new echo. The bank lies east."
    : "A skiff hangs by its bow from the chain. The stern knocks on a stone sill, once for every wave. A coil of rope lies on the sill. Above it in chalk, a child's instructions for getting home. The riverbank is east.",
);
path("riverbank", "west", "boathouse");
inspect(
  "boathouse",
  "chalk",
  "arch",
  "TIE THE STERN FIRST. Two rings call the far boatman. He and Orra draw the chain between them. Underneath, in a straighter hand, someone has added, YOU MUST HAVE A WITNESS AT BOTH ENDS.",
  ["read instructions"],
);
action(
  "boathouse",
  "take rope",
  "Take the rope",
  () => !player.rope && !player.skiff,
  () => {
    player.rope = true;
    return "You wind the wet hemp round your forearm. One end is already tied in a bowline.";
  },
  "Explore",
  ["get rope", "take coil"],
);
action(
  "boathouse",
  "tie stern",
  "Secure the stern",
  () => player.rope && !player.skiff,
  () => {
    player.skiff = true;
    player.rope = false;
    return "You thread the ring at the stern and take a turn around the cleat. For the first time you can hear the water under the boards.";
  },
  "Explore",
  ["tie rope", "use rope", "tie rope to stern"],
);
decide(
  "boathouse",
  "ring twice",
  "Call the night ferry",
  () => player.skiff && player.arch && player.resolution === "tolls" && !bridgeOpen(),
  () => {
    player.ferryCrossing = true;
    return "Orra rings for home. An answer travels up the chain before the sound reaches you. You carry Fen and her tools over in the skiff. She checks the underside of the bridge by lantern light and waves the first travelers across. The ferry gate is north.";
  },
  ["ring bell", "ring bell twice"],
);
w.boathouse.north = new Exit("crossing", { isLocked: () => !player.ferryCrossing });
valleyPaths.push({ from: "boathouse", to: "crossing", way: "north", can: () => player.ferryCrossing });
say(
  "boathouse",
  "call orra",
  "Call for Orra",
  () => !player.ferryCrossing,
  () =>
    player.resolution === "paid"
      ? "Your voice won’t carry. The bell is in Fen’s pack, on its way north. The empty mooring rocks in the current. Go east, then north to the tollhouse."
      : player.resolution
        ? "He comes with his bell wrapped in his apron. “I can call if you can make her fast. Read the chalk.”"
        : "“Settle the account first,” Orra calls. “The last boat that left here came back with no one in it.”",
);
say(
  "tollhouse",
  "ask fen about fares",
  "Ask about the fares",
  always,
  () => {
    player.heardSurveyor = true;
    characterSpeaks(
      "fen",
      "“Three passengers. Two coppers apiece. The widow, the ferryman and a girl so small I had to reach down for the fare. I remember her fist closing on the change. I can’t remember her face.”",
    );
  },
  ["ask fen about tally", "ask fen about tally sticks", "ask fen about the fares"],
);
inspect(
  "tollhouse",
  "tally stick",
  "heardSurveyor",
  "Three sticks, each nicked twice. One fare out, one fare home. On the smallest someone has carved a clumsy bird. A child's thumb would fit into the hollow.",
  ["examine sticks", "examine tally sticks", "examine tally"],
);
say(
  "riverbank",
  "ask leth about neris",
  "Ask about Neris",
  always,
  () => {
    characterSpeaks(
      "leth",
      "“My sister can hold a name in running water for as long as she remembers what it smells like. For Bellwick she chose the farrier’s stable. I wish she’d told me what she did with the others.”",
    );
  },
  ["ask leth about sister", "ask leth about hatch"],
);
say(
  "riverbank",
  "open hatch",
  "Pull the hatch",
  () => !player.resolution,
  () =>
    "Leth snatches your wrist. For a second you hear all of Bellwick speaking at once. Even the dead have something to say. You let the iron fall.",
);
inspect(
  "tollhouse",
  "gate",
  "gateSeen",
  () =>
    bridgeOpen()
      ? "The new plank still smells of pine."
      : "A broken plank hangs from one nail. Beyond the gate you can see the far bank through the gap. A safer way across starts in Orra’s ledger.",
  ["examine bridge", "examine plank"],
);
inspect(
  "tollhouse",
  "sign",
  "signSeen",
  () =>
    player.resolution
      ? "BELLWICK. A small pool of golden varnish hangs from the K."
      : "The wood is smooth all the way across. No nail holes. You walked under those letters this morning.",
  ["read sign"],
);
letter(
  "tollhouse",
  "give orra the invitation",
  "Give Orra his letter",
  () => !player.invited && w.invitation.isAtLoc(player.name),
  () => {
    player.invited = true;
    w.invitation.loc = false;
    orraSpeaks(
      "“By the kitchen door. They remembered I can’t get my knees under the long table.” He puts it in his breast pocket.",
      "invitation",
    );
  },
  ["deliver invitation", "give invitation to orra"],
);
place(
  "hut",
  "The lamp tender’s hut",
  "A peat fire is banked in an iron pot. On the wall a little mirror turns in its frame. A brass sight points through the east window toward the ridge span. The signal is south.",
);
path("ridge", "north", "hut");
inspect(
  "hut",
  "span",
  "safeRoute",
  "You turn the sight. At first the bridge seems to end in midair. Then you see the second arch, its dark stones threaded with grass. A flock of sheep crosses safely to the far end.",
  ["use sight", "look through sight", "examine sight"],
);
action(
  "hut",
  "take coal",
  "Bank a coal",
  () => !player.ember,
  () => {
    player.ember = true;
    return "You tuck an ember inside a twist of damp moss and put it in your tin for sealing wax. The lid rattles with heat.";
  },
  "Explore",
  ["take ember", "take fire", "examine fire"],
);
decide(
  "ridge",
  "light one wick",
  "Signal a halt",
  () => player.ember && player.signalRead && !player.ridgeSignal,
  () =>
    "The carter sets the brake. The horse shakes its head. A single wick means wait. You can still check the detour and light both.",
  ["light one"],
);
storyAliases.set("ridge/light two wicks", "light the beacon");
storyAliases.set("ridge/use coal", "light the beacon");
say(
  "washout",
  "ask fen about the road",
  "Ask about the map",
  always,
  () => {
    characterSpeaks(
      "fen",
      "“I signed this survey. I followed the council’s line on the page instead of putting my boots in the mud. That word, ABANDONED, is in my writing.” She turns her pencil around but cannot quite bring herself to use the rubber.",
    );
  },
  ["ask fen about map", "ask fen about road"],
);
place("village", "The drowned lane", () => {
  if (player.child)
    return (
      "You can read RILL on a drain cover. " +
      (player.child === "kit"
        ? "A child is teaching the baker to whistle through her teeth."
        : "A small pair of boots waits in the window for a journey nobody can remember.") +
      " West, washout. East, orchard. North, bakery. South, churchyard."
    );
  return "There are roofs all the way down the hill. Walk toward the nearest one and you find yourself back at the milestone. You try walking backward. On the seventh step a shop bell rings against the back of your head. A woman in a floury apron is counting to six over a tray of seven buns. The bakery is north. The churchyard is south. An orchard swims behind the rain to the east.";
});
place("bakery", "The seventh bun", () =>
  player.child === "kit"
    ? "Kit sits on the counter with flour up to her wrists. Her mother is letting the bread burn. The ward is east and the lane south."
    : "The baker has drawn a circle of flour on the counter. Inside it two little footprints come and go. “I’ve done the washing twice,” she says. “Whose stockings are these?” A wooden bread stamp hangs from a nail. The sick ward is east, the lane south.",
);
place(
  "graves",
  "The unwritten graves",
  "On each headstone the dates are intact. The names have come away, clean as a thumbprint on glass. A stone swallow sits on a child's memorial. A red ribbon is caught in its beak. The quay lies east, the lane north.",
);
place(
  "quay",
  "The boatman’s step",
  "A man is trying to post a letter into the river. Each time, the river posts it back. He puts a foot on it to keep it still. Above his head a little boat hangs from a bell rope. The churchyard lies west.",
);
place("ward", "The white ward", () =>
  player.delayed
    ? "A boy sits folded over a washbasin. His aunt holds his hair. “The cart came at noon,” she says. “We needed it at dawn.” A slate hangs from the bed. West to the bakery."
    : "The fever has broken. The boy in the end bed draws a cart on his slate, then draws a horse large enough to pull it. A nurse is mending a red stocking. The bakery is west.",
);
path("washout", "east", "village", () => !!player.roadDecision);
path("village", "north", "bakery");
path("village", "south", "graves");
path("graves", "east", "quay");
path("bakery", "east", "ward");
path("village", "east", "orchard", () => !!player.child || !!player.orchardDecision || player.legacyOrchard);
inspect(
  "bakery",
  "stamp",
  "flour",
  "You press the stamp into flour. It leaves a wheel with three spokes and the word RILL. The wheel on your sealed letter is missing the same fourth spoke.",
  ["examine bread stamp", "examine flour", "use stamp"],
);
say(
  "bakery",
  "talk to baker",
  "Talk to the baker",
  always,
  () => {
    player.mother = true;
    return player.child === "kit"
      ? "“Every morning I get to ask what she wants for breakfast. She changes her mind four times. Imagine how much I used to mind.”"
      : player.delayed
        ? "“My sister’s boy has the fever. I sent the little one out for a dose.” She looks down. “What little one?”"
        : "“There was a girl who took the heel of every loaf. She’d say the rest was all middle. I can still hear her. A sound like the first bit of a sneeze.”";
  },
  ["talk to mother", "ask baker about child", "talk to sella"],
);
inspect(
  "graves",
  "swallow",
  "grave",
  "Under one stone wing three letters survive, sheltered from the rain. K I T. You rub the dust from the dates. There is a birth year but no year of death. Someone erected a memorial to a living child.",
  ["examine stone", "examine memorial", "examine headstone", "examine graves"],
);
action(
  "graves",
  "take ribbon",
  "Untie the ribbon",
  () => !player.ribbon,
  () => {
    player.ribbon = true;
    return "Two knots, a greasy patch and a smell of caraway. There is a strand of red wool caught in the last knot.";
  },
  "Explore",
  ["get ribbon", "untie ribbon"],
);
inspect(
  "ward",
  "slate",
  "boots",
  () =>
    player.delayed
      ? "In an unsteady hand someone wrote KIT BROUGHT WATER. A smear of flour has dried over the K. The nurse says the child left in red stockings."
      : "Below the drawing, the boy writes MY COUSIN KIT CAN WHISTLE. He asks you to find her before the bread cools.",
  ["read slate"],
);
letter(
  "ward",
  "deliver prescription",
  "Deliver the prescription",
  () => !player.nurseMail,
  () => {
    player.nurseMail = true;
    return player.delayed
      ? "The nurse breaks the blue seal. “A second dose. There’s enough if I measure it with the little spoon.” The boy keeps it down. He will have to learn to walk again."
      : "The nurse reads Fen’s dosage twice. “Good. We’ll have enough for the next house.” She gives you a spool of red wool. “If you see Kit, her stocking is ready.”";
  },
  ["give prescription to nurse", "deliver blue letter"],
);
say(
  "quay",
  "talk to boatman",
  "Talk to the boatman",
  always,
  () => {
    player.ferryNote = true;
    return "“Leth’s boy was on my boat when the water came in. I wrote to tell her he got ashore.” He shows you a dry envelope. “She’s just there on the other side. I keep trying to remember which bank I live on.” You offer to take it.";
  },
  ["ask boatman about letter", "take letter"],
);
letter(
  "riverbank",
  "deliver ferry letter",
  "Give Leth the dry letter",
  () => player.ferryNote && !player.ferryMail,
  () => {
    player.ferryMail = true;
    characterSpeaks(
      "leth",
      "“He made it.” Leth puts her forehead on your shoulder. When she straightens up there is a wet patch on your coat exactly the size of a penny. “Tell my sister I’ll stand beside her. Whatever she says.”",
    );
  },
  ["give letter to leth", "deliver letter to leth"],
);
letter(
  "quay",
  "ring ferry bell",
  "Call across the water",
  () => player.resolution === "tolls" && player.ferryNote && !player.ferryMail,
  () => {
    player.ferryMail = true;
    player.bellRung = true;
    return "Orra hears the little boat’s bell and answers with his mother’s. Leth takes the dry letter from the ferryman midstream. Her shout carries all the way to the bakery. Her boy is safe. She will stand beside her sister.";
  },
  ["ring bell", "call ferry"],
);
action(
  "village",
  "read address",
  "Study the baker’s letter",
  always,
  () => {
    player.letterRead = true;
    return "TO SELLA, BAKER, R···. Three spokes in the seal. The paper is warm where the fourth ought to be. The envelope is still closed.";
  },
  "Mail",
  ["examine letter", "read letter", "examine seal"],
);
action(
  "village",
  "address letter to rill",
  "Address it to Rill",
  () => !player.address && (player.flour || player.letterRead),
  () => {
    player.address = "rill";
    return "The last stroke of RILL lifts off the page like a thread of steam. A dog comes around the corner of the house you couldn’t reach. Then its tail. Then, at last, the street between you.";
  },
  "Mail",
  ["write rill", "restore address", "address rill"],
);
action(
  "village",
  "address letter to bellwick",
  "Address it to Bellwick",
  () => !player.address && player.letterRead,
  () =>
    "The ink runs straight off the page. The Bellwick seal on your pass has four spokes. Find a matching impression in the bakery.",
  "Mail",
);
letter(
  "bakery",
  "deliver bread letter",
  "Deliver Sella’s letter",
  () => player.address && !player.bakerPaid,
  () => {
    player.bakerPaid = true;
    return "“It’s from me,” Sella says. “I put this in the post yesterday.” She reads it twice. “If you forget her, set out the seventh bun. Give her something that knows her. Call her by the name under the swallow’s wing.” She passes you the heel of a loaf.";
  },
  ["deliver letter", "give letter to baker", "deliver baker letter"],
);
decide(
  "bakery",
  "call kit",
  "Call Kit with the ribbon",
  () => !player.child && player.bakerPaid && player.ribbon && (player.grave || player.boots),
  () => {
    player.child = "kit";
    msg(
      "You lay the ribbon on the seventh bun. “Kit.” The prints in the flour turn toward you. “Kit.” Something warm folds itself into your hand.",
    );
    return "“You needn’t shout.” The girl has one stocking and a mouth full of caraway. Her mother sits on the floor very suddenly. When you next look out, the road east runs straight into the orchard.";
  },
  ["say kit", "give ribbon to kit", "use ribbon"],
);
decide(
  "village",
  "name the street",
  "Spend the address on the street",
  () => player.address && !player.child,
  () => {
    player.child = "street";
    return "You write RILL across the stone instead of calling the child. All twelve doors open at once. People who have been walking for days can finally go inside. You hear a girl ask if she may come too. By the time you turn, the only sound is the little shop bell. The orchard is east.";
  },
  ["restore street"],
);

place(
  "loft",
  "The bell loft",
  "Up among the rafters a round window looks into the orchard. Three little bells hang from a yoke, one over each row of trees. An apprentice has pinned a verse to the frame. The orchard is north.",
);
path("orchard", "south", "loft");
inspect(
  "loft",
  "verse",
  "song",
  "“First comes the root that can count but can’t speak. Next comes the leaf that can carry a name. Last comes the wind that remembers them both.” Beneath each bell is a mark. A turned tag. An open tag. A feather.",
  ["read poem", "examine bells"],
);
action(
  "loft",
  "ring root leaf wind",
  "Root · leaf · wind",
  () => player.song && !player.songSolved,
  () => {
    player.songSolved = true;
    return "The turned tags stay still. The open ones turn together and for a moment you can read the backs. Six names are signed by the same hand. A folded receipt drops through a gap in the boards. The signature is Harl’s.";
  },
  "Explore",
  ["ring bells root leaf wind"],
);
action(
  "loft",
  "ring leaf root wind",
  "Leaf · root · wind",
  () => player.song && !player.songSolved,
  () =>
    "The bright bell sets every private tag shaking. A hand catches the clapper. “Count first,” Iven calls from below. “Then ask who’s willing to speak.”",
);
say(
  "orchard",
  "show receipt to iven",
  "Show Iven the receipt",
  () => player.songSolved && !player.loftLetter,
  () => {
    player.loftLetter = true;
    characterSpeaks(
      "iven",
      "“My brother signed for people too sick to come in. Six of them. He never stopped signing. Give him the receipt and ask him which six.” She folds it small enough to hide in your palm.",
    );
  },
  ["show iven receipt"],
);
say(
  "orchard",
  "ask iven about privacy",
  "Ask about the turned tags",
  () => !player.trustBroken,
  () => {
    characterSpeaks(
      "iven",
      "“I was the first to turn mine. My brother could find me in any town by asking at the tollhouse. He used to send me peaches. Then he started sending men with paper.”",
    );
  },
  ["ask iven about harl", "ask iven about tags"],
);
say(
  "orchard",
  "repeat the promise",
  "Repeat the anonymous account",
  () => player.keptPromise && !player.vow && !player.trustBroken,
  () => {
    player.vow = true;
    characterSpeaks(
      "iven",
      "“You remembered the work and left the name behind.” She lets you take the box for a moment. It weighs less than your letters. “Somebody will have to do this when I’m gone.”",
    );
  },
  ["keep promise", "show note to iven"],
);
decide(
  "orchard",
  "name the keeper",
  "Identify the private keeper",
  () => player.orchardClue && !player.oath,
  () => {
    player.oath = "exposed";
    characterSpeaks(
      "iven",
      "“That tag faced the bark.” Iven removes the keeper’s statement before you can read it aloud. “You may count the others with me. I won’t give you the key.”",
    );
  },
);
action(
  "orchard",
  "count turned tags",
  "Count without naming",
  () => player.orchardClue && !player.oath,
  () => {
    player.oath = "counted";
    return "Iven puts a nut in your palm for each turned tag. Seven. You say the number and wait. Nobody asks for the names. The silence lasts long enough to become comfortable.";
  },
  "Explore",
  ["count tags", "count without naming"],
);
for (const choice of campaignChoices.filter((c) => ["read", "seal"].includes(c.id))) {
  const old = choice.ready;
  choice.ready = () => old() && !!player.oath;
}

place("archive", "The tide archive", () =>
  player.proof
    ? "The dates lie side by side where anyone can see them. Beyond the north door the river has climbed another stair. The stacks are west, the press east, the orchard south."
    : "The shelves here stand on iron legs. On the highest shelf a man in a council coat is pulling wet papers out of his boots. “Harl,” he says, offering a bare foot by mistake. He climbs down. “They’ve put the two copies of the charter in different rooms.” The stacks are west, the press east, the orchard south.",
);
place(
  "stacks",
  "The famine shelf",
  "The shelves smell of the last apple in an empty barrel. A winter roll has been sewn inside the cover of a seed catalogue. Someone has drawn small brown birds in every margin. The reading table is east.",
);
place(
  "press",
  "The blind press",
  "A flatbed press stands beside the sluice. The type is locked under a wooden lid. In the tray, a sheet that looks blank until you run your hand over it. An ink roller rests on a rag. The archive is west.",
);
path("orchard", "north", "archive", () => !!player.orchardDecision);
path("archive", "west", "stacks");
path("archive", "east", "press");
say(
  "archive",
  "talk to harl",
  "Talk to Harl",
  always,
  () => {
    player.seenHarl = true;
    return player.harlMail
      ? "“I’ll put my name on the renewals. Give me until the hearing to tell the other five.” He looks down at his feet. “I’d like to have my shoes on.”"
      : "“The year the river froze, we weighed children at the bridge. The light ones went first. My sister was nineteen and light enough to go.” He wrings out a sock. “I would borrow every name in that orchard again to get her across. Tell me what to do about the next winter.”";
  },
  ["ask harl about winter", "talk to councilor"],
);
letter(
  "archive",
  "give receipt to harl",
  "Deliver Iven’s receipt",
  () => player.loftLetter && player.seenHarl && !player.harlMail,
  () => {
    player.harlMail = true;
    return "Harl lists six neighbors without hesitation. At the seventh he stops. “No. She’d died by then.” He asks if Iven still likes peaches. You say you’ll ask her. He takes out his pen and signs an admission on the back.";
  },
  ["show receipt to harl", "deliver receipt"],
);
say(
  "archive",
  "ask harl about the pass",
  "Ask what the pass costs",
  () => player.seenHarl,
  () => {
    return "“Every courier rides free. Someone still has to pay. If your name is on the brass, the council can charge a whole street for your crossing.” He rubs your sleeve between finger and thumb. “I can keep that seal good until you retire. Bring me the plate at the hearing.”";
  },
  ["ask harl about pass"],
);
inspect(
  "stacks",
  "winter roll",
  "winter",
  "The famine charter runs until the FIRST THAW. On the last line, after Neris’s signature, a courier has signed as guarantor. Her name has lifted clean away, but she drew a swallow beside it. It’s the mark on your own envelope.",
  ["read roll", "examine catalogue", "examine roll"],
);
action(
  "press",
  "take ink",
  "Take the ink roller",
  () => !player.ink,
  () => {
    player.ink = true;
    return "The roller leaves a thumbprint on your wrist. From below the press someone knocks twice. There is only water under the boards.";
  },
  "Explore",
  ["take roller", "take ink roller"],
);
inspect(
  "press",
  "sheet",
  "print",
  "Tiny hollows catch your fingernail. The workman pressed the sheet without inking the type. You could roll ink across the raised side and read what stays white.",
  ["examine press", "examine type"],
);
action(
  "press",
  "ink sheet",
  "Roll ink over the sheet",
  () => player.ink && player.print && !player.summer,
  () => {
    player.summer = true;
    return "In white letters on black, UNTIL THE NEXT THAW. Below it a little screw head where the word NEXT can be taken out and replaced, year after year. You lift the loose plate into your bag.";
  },
  "Explore",
  ["use ink", "use roller", "use ink on sheet", "ink the sheet", "combine ink and sheet"],
);
action(
  "archive",
  "compare charters",
  "Compare the two copies",
  () => player.winter && player.summer && !player.proof,
  () => {
    player.compared = true;
    return "You hold the copies to the light. Even the chipped E in WINTER agrees. Only the words before THAW cast two shadows. Harl offers you his pen. “Circle the word that keeps the debt alive.”";
  },
  "Explore",
  ["compare dates", "compare copies", "compare winter roll and sheet"],
);
action(
  "archive",
  "circle first",
  "Circle FIRST",
  () => player.compared && !player.proof,
  () => {
    return "“This one?” The copyist opens his weather book. A snowdrop, flat as tissue, marks the first thaw. It came nine years ago. He turns to this year. “Now read the other copy as if you’d just got it today.”";
  },
  "Explore",
  ["first", "choose first"],
);
action(
  "archive",
  "circle next",
  "Circle NEXT",
  () => player.compared && !player.proof,
  () => {
    player.proof = true;
    msg(
      "“Next year,” you say. “And next year, when a new copy comes, it’ll be next year again.” Harl caps his pen. “I wrote it for one winter. I never thought they’d keep the type.”",
    );
    return "A black edge rises out of the paper. It’s a procession of tiny, wet footprints. They climb the north door. When you open it, Neris is on the step, holding your old school satchel.";
  },
  "Explore",
  ["next", "choose next"],
);
decide(
  "archive",
  "accept safe conduct",
  "Promise Harl the plate",
  () => player.seenHarl && player.proof && !player.bargain,
  () => {
    player.bargain = "safe";
    return "You agree to bring the plate back to Harl if he leaves your route intact. He slips a blue cord through the pass. The footprints stop at your feet. You may still change your mind at the lock.";
  },
  ["accept harls offer"],
);
say(
  "archive",
  "challenge harl",
  "Challenge Harl’s renewal",
  () => player.seenHarl && player.proof && !player.bargain,
  () => {
    player.bargain = "challenge";
    return "“If the roads are for everyone,” you ask, “why did the first missing name belong to the woman who carried your mail?” Harl dries his glasses on his shirt. “Because she got to the table before I did.”";
  },
);

place("lockhouse", "The last lock", () =>
  player.price
    ? "Water runs in the empty groove where the brass lay. Neris waits downstairs. The hearing is north, the archive south, the looking glass west."
    : "Neris empties the satchel onto the boards. A whistle. A slate. One shoe with a button missing. The lock keeper asks the wizard who she is talking to. She looks straight at you. For three breaths she cannot answer. Your name is coming off the brass. West, a looking glass. East, an island path. South, the archive.",
);
place(
  "mirror",
  "The glass under the river",
  "The mirror is set flat in the floor under an inch of water. You see a kitchen ceiling you remember from childhood. A woman is standing on a chair to wind a clock. A swallow is tattooed on her wrist. The lock is east.",
);
place(
  "island",
  "The island post office",
  "This office has no door and no wall facing the water. A brass handstamp lies beside a pigeonhole marked RETURNS. A girl in a courier’s coat waves at you. When you wave back you see she has your arm. The lock is west.",
);
path("archive", "north", "lockhouse", () => player.legacyHall || (player.proof && player.seenHarl));
path("lockhouse", "west", "mirror");
path("lockhouse", "east", "island", () => player.price !== "name" && player.hearingDecision !== "shared");
path("lockhouse", "north", "hall", () => player.legacyHall || !!player.price || !!player.hearingDecision);
say(
  "lockhouse",
  "ask neris about the satchel",
  "Ask Neris about the satchel",
  always,
  () => {
    player.metNeris = true;
    characterSpeaks(
      "neris",
      player.confessed
        ? "“You had her laugh until the winter she went into the book. Then you started laughing like me. It terrified me.”"
        : "“Your mother used to let you sort the letters by smell. You put the miller’s bills with the baker’s invoices. She delivered them that way once, to see what would happen.” Her eyes fill. “Do you remember her name?”",
    );
  },
  ["talk to neris", "ask neris about mother", "ask neris about satchel"],
);
inspect(
  "mirror",
  "mirror",
  "mirrorRead",
  () => {
    msg(
      "You think the woman is winding the clock. She’s turning it back. Twelve strokes become eleven. A row of letters floats up from the dial. A D A.",
    );
    return "When you say it, the school satchel on the other side falls open. A voice you haven’t heard in fifteen years says, “Don’t tie the mail so tight, love. You’ll crease the corners.”";
  },
  ["look in mirror", "examine glass"],
);
action(
  "mirror",
  "write ada",
  "Write Ada on the envelope",
  () => player.mirrorRead && !player.firstName,
  () => {
    player.firstName = true;
    return "You trace the name on the wet paper. A child’s handwriting shows through under your own. You were seven when you addressed this letter. Ada put it in the post the day she vanished.";
  },
  "Mail",
  ["say ada", "name ada", "address letter to ada"],
);
letter(
  "mirror",
  "open my letter",
  "Open your letter",
  () => player.firstName && !player.openedOwn,
  () => {
    player.openedOwn = true;
    msg(
      "Inside, in your best school hand. “Dear big me, Mum says if the road eats her name I have to keep it somewhere the road can’t get at. I picked you.”",
    );
    return "Underneath, in a grown hand. “One copy held in common can be burned. Give every household its own. The river cannot carry off a hundred kitchens.” A brown bird marks the fold.";
  },
  ["read my letter", "open letter", "open envelope"],
);
inspect(
  "island",
  "returns",
  "foundOrder",
  "An order in Harl’s hand. All undelivered mail to be pulped at the turn of the year. One envelope has been stamped RETURN TO SENDER on both sides. The stamp fits the missing space at the bottom of Ada’s letter.",
  ["examine pigeonhole", "read order"],
);
action(
  "island",
  "stamp my letter",
  "Stamp Ada’s return",
  () => player.foundOrder && player.openedOwn && !player.counterseal,
  () => {
    player.counterseal = true;
    return "You stamp the paper. The girl in the pigeonhole stamps hers. When you pull the sheets apart you have a hundred little letters, each addressed to a different kitchen. The last one is addressed to a place called Tomorrow.";
  },
  "Mail",
  ["use stamp", "stamp letter", "stamp return"],
);
say(
  "lockhouse",
  "show letter to neris",
  "Show Neris your letter",
  () => player.metNeris && player.openedOwn && !player.confessed,
  () => {
    player.confessed = true;
    characterSpeaks(
      "neris",
      "“I asked Ada to stand surety for one winter. When spring came I held the page while Harl reset the type. She was my oldest friend. At first I could remember her except on the roads. Then only at home. Then only in dreams.”",
    );
    msg(
      "She sets the pen down. “The lock needs a living signature. You can lend your name forever and clear everyone else’s. You can leave the post open and fight the debt in your own name. Or take Harl’s protection if he offered it.”",
    );
  },
  ["ask neris about ada", "give neris letter"],
);
const priceDue = () => player.confessed && !player.price && !player.hearingDecision;
decide(
  "lockhouse",
  "sign my name",
  "Stand surety forever",
  priceDue,
  () => {
    player.price = "name";
    w.brass_pass.loc = false;
    msg(
      "The nib is blunt. You have to go over the last letter twice. On the far bank a woman begins to sing a song that has had no words for fifteen years.",
    );
    return "Your pass drops through the lock. The island path folds into the water. Neris knots a string around her finger. “There. When I see this I’ll know I have to introduce myself.” North to the hearing.";
  },
  ["sacrifice my name", "give my name"],
);
decide(
  "lockhouse",
  "keep my name",
  "Refuse the debt",
  priceDue,
  () => {
    player.price = "own";
    return "You return the pen. “I’m taking your account to the hall.” The lock keeper insists somebody must pay the fee. Neris takes off both boots, ties them together and hands them over. You walk north very slowly on account of the gravel.";
  },
  ["refuse to sign"],
);
decide(
  "lockhouse",
  "use safe conduct",
  "Use Harl’s protection",
  () => priceDue() && player.bargain === "safe",
  () => {
    player.price = "safe";
    return "The blue cord tightens. A line of missing towns glides across your pass and settles under the seal. Harl will ask for the plate in the hall to the north.";
  },
);

const endings = {
  shared: "The Shared Road",
  local: "One Crossing at a Time",
  keeper: "The Keeper of Names",
  nameless: "The Nameless Courier",
  council: "The Council’s Road",
  last: "The Last Delivery",
};
const endingTitle = () => endings[player.hearingDecision] || "The Road Home";
const ownsName = () => player.price !== "name";
const canKeep = () =>
  ownsName() &&
  player.vow &&
  player.oath === "counted" &&
  !player.trustBroken &&
  player.orchardDecision === "sealed";
const completeCase = () =>
  ownsName() &&
  player.child === "kit" &&
  player.counterseal &&
  player.harlMail &&
  player.clerkCopy &&
  player.ferryMail &&
  !player.trustBroken &&
  player.oath === "counted";
for (const c of campaignChoices) {
  if (c.id === "dawn") c.ready = () => player.resolution === "tolls" && !bridgeOpen();
  if (c.id === "shared") c.ready = () => ownsName() && sharedAvailable();
  if (c.id === "local") c.ready = () => ownsName() && hearingReady();
}
function verdict(key, command, label, test, line) {
  decide(
    "hall",
    command,
    label,
    () => hearingReady() && test(),
    () => {
      player.hearingDecision = key;
      reportAdditionalEvidence();
      msg(line);
      return "The clerk opens the door to the east. For once nobody asks you to pay.";
    },
  );
}
verdict(
  "nameless",
  "release the names",
  "Release the names",
  () => !ownsName(),
  "The clerk runs a wet finger down the page. Every village in the valley answers. At the bottom there is a thumbprint. He asks who made it. Neris looks at the string on her finger and holds out her hand. “I’m Neris,” she says. You shake it.",
);
verdict(
  "keeper",
  "take the orchard key",
  "Become the keeper",
  canKeep,
  "Iven empties the box. Seven nuts roll across the table. “Seven households, seven votes. You have no claim on their names.” The chair asks who will keep the key. You hold out the hand in which she counted the nuts.",
);
verdict(
  "council",
  "return the plate",
  "Return the plate to Harl",
  () => player.price === "safe",
  "Harl takes the type. He asks for a vote on keeping the crossings open through winter. Every hand goes up, including yours. While the others carry in soup he sets the word NEXT in the press. You are close enough to stop him. You hold the paper still.",
);
verdict(
  "last",
  "deliver the returns",
  "Deliver Ada’s hundred letters",
  completeCase,
  "The clerk reads the order to pulp undelivered mail. Harl turns over his signed receipt. Before the chair can call for silence Kit stands on a chair herself. “They aren’t undelivered.” Leth and her sister take a bundle each. The council has a single key to a single drawer. By dusk every kitchen in the valley has a copy.",
);
say(
  "hall",
  "question harl",
  "Put the renewal to Harl",
  () => player.charterClue && !player.hearingDecision,
  () => {
    player.challenged = true;
    return player.harlMail
      ? "He reads his own admission aloud. “The seventh signature is mine. I have been using my sister’s name since the year she told me to stop.” Iven watches his face, then turns the tag toward the bark."
      : "“I can put first thaw back,” Harl says. “Will you come to the gate in March and tell the last family the crossing is closed?” He waits long enough for you to understand that he really wants an answer.";
  },
  ["ask harl about charter", "show plate to harl"],
);
say(
  "hall",
  "ask neris about ada",
  "Ask Neris to testify",
  () => player.confessed && !player.hearingDecision,
  () => {
    characterSpeaks(
      "neris",
      player.ferryMail
        ? "“My sister’s here. I can do it.” She gives the clerk the date, her full name and the name of the woman she let the council erase."
        : "“I’m frightened. It’s a small thing, to stand up and give a name. I’ve been sitting down for fifteen years.”",
    );
  },
);
function roadHome() {
  return {
    shared:
      "At the ridge, a new toll board charges everyone the same. You count out your first fare. Under the board a little girl is collecting signatures for a footbridge.",
    local:
      "The first village has its crossing back. At the second gate, the old seal is still in place. Neris sits on the step showing a roomful of people how to bring their own claim.",
    keeper:
      "The first person to call you Keeper asks to be left out of the book. You turn a clean page face down and go on walking.",
    nameless:
      "The boatman waves you through. Halfway across he asks if you’ve seen a passenger slip overboard. He was sure there were two people on the boat.",
    council:
      "Every gate opens at the touch of your pass. By the third gate nobody is waiting to cross. There is no village on the other side.",
    last: "You hear the same letter read aloud in a dozen kitchens. At the last house a woman is standing on a chair to wind a clock. She gets down very carefully. “Look at you,” she says.",
  }[player.hearingDecision];
}
function finishValley() {
  const key = player.hearingDecision;
  if (player.child)
    msg(
      player.child === "kit" || ["last", "nameless"].includes(key)
        ? "A little girl has cut the heel from every loaf on the table. Sella tells her to put one back. “Kit,” she says again, simply for the pleasure of it."
        : "Twelve Rill families pass the bread. Sella sets out an extra bun. All through supper it stays warm.",
    );
  if (player.roadDecision === "marked")
    msg(
      player.delayed
        ? player.nurseMail
          ? "The boy from the ward comes in leaning on a stick. His aunt draws a chair close to the fire."
          : "The nurse sends the boy’s slate in his place. He is still too weak to travel."
        : "The lamp tender and the boy from the ward have made a game of signaling across the table with their spoons.",
    );
  if (player.ferryMail)
    msg(
      "Leth brings her boy to meet Neris. He winds a string around his aunt’s finger and pulls her down to his height.",
    );
  if (player.seenHarl)
    msg(
      key === "council"
        ? "Harl sends a case of peaches. Nobody can read the grower’s address."
        : player.harlMail
          ? "Harl turns up with six peaches and a seventh cut in half. He leaves one half at his sister’s place."
          : "The winter committee has called Harl back to the gate. He sends a pair of boots for Neris.",
    );
  if (key === "last")
    msg(
      "Ada gives you one last envelope. It says TO THE PERSON WHO OPENS THE DOOR. The child who opens it insists on tipping you a copper.",
    );
  if (key === "nameless")
    msg("You knock. The farrier doesn’t recognize you. He brings you a dry coat anyway.");
  if (key === "keeper")
    msg(
      "There is a little envelope tucked under your plate. Your first request. In the morning you’ll go back to the orchard with a ladder.",
    );
  if (key === "local")
    msg(
      "The village has given Orra a sheet of clean paper for tomorrow’s claim. He has drawn the kitchen table in the margin.",
    );
  if (key === "shared")
    msg("Three people offer to pay your fare back up the ridge. You accept one copper from each.");
}
function mailRows() {
  return [
    ["Orra’s invitation", player.invited, "A chair by the kitchen door. Give it to Orra."],
    [
      "Three-spoked seal",
      player.bakerPaid,
      "A baker with half an address. Read the address in the drowned lane.",
    ],
    ["Blue prescription", player.nurseMail, "For the nurse in the ward east of the bakery."],
    [
      "Dry envelope",
      player.ferryMail,
      player.ferryNote
        ? "For Leth by the tollhouse. Orra’s bell could save the walk."
        : "The boatman at the quay has mail.",
    ],
    [
      "Folded receipt",
      player.harlMail,
      player.loftLetter ? "Iven wants an answer from Harl." : "Look for a verse in the orchard loft.",
    ],
    [
      "Your own hand",
      player.confessed,
      player.openedOwn
        ? "Show Neris the letter."
        : "A swallow in the margin. Someone wrote to your future self.",
    ],
    [
      "Hundred returns",
      player.hearingDecision === "last",
      player.counterseal ? "Each kitchen can hold a copy." : "The island office handles returns.",
    ],
    ["Farrier’s news", player.completed, "For the long table in Bellwick."],
  ];
}
function expeditionNotes() {
  return [
    player.roadWitness && "Fen’s map omits a road still in use.",
    player.delayed && "The medicine arrived late.",
    player.address && "The broken wheel identifies Sella’s bakery in Rill.",
    (player.grave || player.boots) && "The child’s name is Kit.",
    player.child &&
      (player.child === "kit" ? "Kit and Sella are together." : "You spent the address on the street."),
    player.vow && "Iven accepted an unnamed account.",
    player.songSolved && "Harl signed six statements in one hand.",
    player.harlMail && "Harl admitted signing for a dead neighbor.",
    player.proof && "The charter’s FIRST thaw became the NEXT thaw.",
    player.firstName && "Ada, your mother, was the original guarantor.",
    player.confessed && "Neris helped renew the claim against Ada.",
    player.price &&
      {
        safe: "Harl promised to protect your pass.",
        own: "You refused the lock’s debt.",
        name: "You pledged your name forever.",
      }[player.price],
    player.counterseal && "You hold a hundred copies of Ada’s letter.",
    player.roadPresented && "The council accepted the road evidence.",
    player.trustBroken && "Iven withdrew her support.",
    player.hearingDecision && endingTitle(),
  ].filter(Boolean);
}
function secrets() {
  return [
    [player.ferryCrossing, "The night ferry"],
    [player.ridgeSignal, "Two lights"],
    [player.grave, "The living memorial"],
    [player.songSolved, "The three bells"],
    [player.vow, "An unnamed witness"],
    [player.harlMail, "Six peaches"],
    [player.counterseal, "The island stamp"],
    [player.clerkCopy, "The order"],
  ];
}
function caseFile() {
  const p = player;
  return [
    p.sawLedger && "Ledger · Orra replaced his mark with Bellwick.",
    p.heardSurveyor && "Tally · Three prepaid fares of two coppers.",
    p.heardWitness && "Leth · Orra originally accepted the debt.",
    p.roadDecision &&
      (p.roadDecision === "oral" ? "Road · Call the cart driver." : "Road · Present the signed rubbing."),
    p.orchardDecision &&
      (p.trustBroken
        ? "Testimony · Withdrawn"
        : p.orchardDecision === "public"
          ? "Testimony · Open names only"
          : "Testimony · Sealed count"),
    p.clerkCopy && "Order · The council moved the date.",
    ...expeditionNotes(),
  ].filter(Boolean);
}
function bagItems() {
  return [
    [player.rope, "Wet rope"],
    [player.ember && !player.ridgeSignal, "Banked coal"],
    [player.ribbon && player.child !== "kit", "Caraway ribbon"],
    [player.ink, "Ink roller"],
    [player.summer && player.hearingDecision !== "council", "Loose printing plate"],
    [player.clerkCopy, "Copyist’s note"],
    [player.hearingDecision === "keeper", "Orchard key"],
  ]
    .filter(([has]) => has)
    .map(([, item]) => item);
}
function specialVerdicts() {
  const missing = [
    [player.child === "kit", "Kit"],
    [player.counterseal, "stamped returns"],
    [player.harlMail, "signed receipt"],
    [player.clerkCopy, "copyist’s order"],
    [player.ferryMail, "Leth’s support"],
    [player.oath === "counted" && !player.trustBroken, "Iven’s trust"],
  ];
  return missing.filter(([yes]) => !yes).map(([, name]) => name);
}
function leads() {
  const p = player;
  if (p.completed)
    return ["Your last delivery is made.", "Review your ending in the journal or start a new journey."];
  const room = p.loc;
  if (room === "home") return ["The kitchen door is open.", "DELIVER THE LETTERS."];
  if (room === "hall") {
    if (p.hearingDecision) return ["Walk home.", "EAST, then DELIVER THE LETTERS."];
    if (!hearingOpen()) return ["Find the alteration and its author.", "EXAMINE CHARTER and TALK TO NERIS."];
    if (!p.roadPresented)
      return [
        "Which road evidence did you bring?",
        p.roadDecision === "oral" ? "CALL THE CART DRIVER." : "PRESENT THE MILEPOST RECORD.",
      ];
    if (!p.witnessesPresented)
      return [
        "Honor the terms of the orchard.",
        p.orchardDecision === "public"
          ? "OFFER PUBLIC TESTIMONY."
          : "OFFER THE SEALED TALLY or DISCLOSE PRIVATE NAMES.",
      ];
    if (!ownsName()) return ["The lock holds your name.", "RELEASE THE NAMES."];
    return [
      p.trustBroken && !independentSupport()
        ? "Iven withdrew. The ridge signal and copyist’s note together can replace her evidence."
        : "Decide whose hands should hold the roads.",
      campaignChoices
        .filter(
          (c) =>
            c.room === "hall" && c.ready() && (["shared", "local"].includes(c.id) || c.group === "Decide"),
        )
        .map((c) => c.command.toUpperCase())
        .join(" or "),
    ];
  }
  const fixed = {
    riverbank: [
      "A witness is keeping the hatch closed.",
      "TALK TO LETH, then NORTH. WEST leads to the chain ferry.",
    ],
    boathouse: [
      "The boat needs a keeper and a stern line.",
      "READ CHALK, TAKE ROPE and TIE STERN. With the tolls signed over, RING TWICE.",
    ],
    crossing: ["Follow Fen and the blank mail.", "Go NORTH."],
    ridge: [
      "Read the wicks before signaling.",
      "EXAMINE BASKET, go NORTH for a coal and check the span. Return SOUTH and LIGHT THE BEACON.",
    ],
    hut: ["A safe crossing needs a light.", "TAKE COAL and EXAMINE SPAN, then SOUTH."],
    graves: [
      "Look under the bird’s wing.",
      "EXAMINE SWALLOW and TAKE RIBBON. EAST to the quay or NORTH to the lane.",
    ],
    ward: ["There’s writing under the drawing.", "READ SLATE and DELIVER PRESCRIPTION. Return WEST."],
    quay: [
      "The boatman has something for Leth.",
      "TALK TO BOATMAN. RING FERRY BELL if Orra kept it, or DELIVER FERRY LETTER at the riverbank.",
    ],
    vestry: ["Listen to the keeper’s request.", "READ NOTE. Go WEST and REPEAT THE PROMISE."],
    loft: [
      "The verse tells you the order.",
      "READ VERSE, RING ROOT LEAF WIND, go NORTH and SHOW RECEIPT TO IVEN.",
    ],
    stacks: ["Check the old terms.", "READ WINTER ROLL. Return EAST."],
    press: ["Find what the press left behind.", "EXAMINE SHEET, TAKE INK, INK SHEET. Return WEST."],
    mirror: ["Recover the name beneath the water.", "EXAMINE MIRROR, WRITE ADA, OPEN MY LETTER, then EAST."],
    island: [
      "Two copies can become many.",
      "EXAMINE RETURNS and STAMP MY LETTER after opening it. Return WEST.",
    ],
    records: ["Find the clerk’s instructions.", "EXAMINE DRAWER and return SOUTH."],
  };
  if (fixed[room]) return fixed[room];
  if (room === "washout")
    return p.roadDecision
      ? ["Follow the road into the missing village.", "Go EAST."]
      : [
          "Weigh medicine against a written record. The ridge can buy time.",
          "EXAMINE MILEPOST, TALK TO FEN. Signal in the WEST before you RECORD THE MILEPOSTS or OPEN THE ROAD.",
        ];
  if (room === "village" || room === "bakery") {
    if (p.child || p.legacyOrchard)
      return ["Follow the orchard road.", (room === "bakery" ? "SOUTH then " : "") + "EAST from the lane."];
    if (!p.address)
      return [
        "Match the seal to a baker’s mark.",
        "READ ADDRESS in the village. Go NORTH, EXAMINE STAMP, SOUTH, ADDRESS LETTER TO RILL.",
      ];
    return [
      "Spend the recovered address on the street or find the child.",
      "NAME THE STREET in the village, or DELIVER BREAD LETTER at the bakery, EXAMINE SWALLOW and TAKE RIBBON in the churchyard, then CALL KIT in the bakery.",
    ];
  }
  if (room === "orchard")
    return p.orchardDecision
      ? ["Take the statements to the archive.", "NORTH."]
      : [
          "Which witnesses agreed to be named?",
          "EXAMINE TAGS, TALK TO IVEN, COUNT TURNED TAGS. Then READ PUBLIC TESTIMONY or SEAL TESTIMONY.",
        ];
  if (room === "archive")
    return p.legacyHall || (p.proof && p.seenHarl)
      ? [
          "Choose whether to deal with Harl or continue to the lock.",
          "ACCEPT SAFE CONDUCT or CHALLENGE HARL, or simply go NORTH.",
        ]
      : [
          "Two editions of the same law disagree.",
          "TALK TO HARL. Compare the WEST roll with the EAST sheet, then COMPARE CHARTERS and CIRCLE NEXT.",
        ];
  if (room === "lockhouse")
    return p.price || p.legacyHall
      ? ["Face the council.", "Go NORTH."]
      : p.confessed
        ? [
            "Decide whose name will stand at the lock.",
            "SIGN MY NAME or KEEP MY NAME" + (p.bargain === "safe" ? " or USE SAFE CONDUCT." : "."),
          ]
        : [
            "The satchel belongs to you. The memory is older.",
            "TALK TO NERIS. Read your letter at the mirror to the WEST, then SHOW LETTER TO NERIS.",
          ];
  return [
    bellwickLead(),
    p.resolution
      ? bridgeOpen()
        ? "EAST to the bridge."
        : "WAIT UNTIL DAWN or take the ferry SOUTH then WEST."
      : p.spokeUp
        ? "SELL THE BELL or SIGN OVER THE TOLLS."
        : hasEvidence()
          ? "NAME ORRA."
          : "EXAMINE LEDGER and TALK TO FEN. Go SOUTH, TALK TO LETH, then NORTH.",
  ];
}
const recapLead = () => leads()[0];
let previousLead = "";
function showHint() {
  const [lead, solution] = leads();
  msg(previousLead === lead ? solution : lead + " Type HINT again for specific commands.");
  previousLead = lead;
}
