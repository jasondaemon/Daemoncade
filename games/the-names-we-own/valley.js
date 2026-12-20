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

place("boathouse", "The chain ferry", () => {
  if (player.ferryCrossing)
    return "A wet line leads from the far bank to the cleat. Orra’s bell has a new echo. The ferry gate is north and the riverbank east.";
  const boat = player.skiff
    ? "The skiff floats quietly, its stern tied fast to the cleat."
    : "A skiff hangs by its bow from the chain. The stern knocks on a stone sill, once for every wave." +
      (player.rope ? " The wet rope rests on your arm." : " A coil of rope lies on the sill.");
  return boat + " Above the sill in chalk, a child’s instructions for getting home. The riverbank is east.";
});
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
      : player.daylight
        ? "“Fen has opened the bridge,” Orra calls. “Go back by the riverbank.”"
        : player.resolution && player.skiff
          ? player.arch
            ? "Orra raises his bell. “The stern’s fast. Give me the signal for home.”"
            : "“She’s tied fast,” says Orra. “Read the chalk for the signal.”"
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
      player.address
        ? "For Sella in the bakery north of the lane."
        : player.flour
          ? "Finish the address in the drowned lane."
          : player.letterRead
            ? "Match the seal to the stamp in the bakery."
            : "Study the address in the drowned lane.",
    ],
    ["Blue prescription", player.nurseMail, "For the nurse in the ward east of the bakery."],
    [
      "Dry envelope",
      player.ferryMail,
      player.ferryNote
        ? player.resolution === "tolls"
          ? "Ring the bell at the quay or take the letter to Leth at the riverbank."
          : "Carry this to Leth at the riverbank south of the tollhouse."
        : "The boatman at the quay has mail.",
    ],
    [
      "Folded receipt",
      player.harlMail,
      player.loftLetter
        ? "Iven wants an answer from Harl."
        : player.songSolved
          ? "Show the receipt to Iven."
          : "Look for a verse in the orchard loft.",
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
      player.hearingDecision || player.price === "name"
        ? "This delivery closed with your decision."
        : player.counterseal
          ? "Each kitchen can hold a copy."
          : "The island office handles returns.",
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
// First the clue, then the commands that can advance it in this room.
// Keep later steps out of the hint until their prerequisites have been met.
function leads() {
  const p = player;
  if (runFailed) return ["The plank gave way. Your investigation is intact.", "retry"];
  if (p.completed)
    return ["Your last delivery is made. Review your journey or start again.", "endings", "saves"];
  const readyForKit = p.ribbon && (p.grave || p.boots);
  const nightFerry = p.resolution === "tolls" && !bridgeOpen();
  switch (p.loc) {
    case "tollhouse":
      if (crossingWarned && canRiskCrossing())
        return ["The plank won't hold. Get back onto stone.", "step back"];
      if (bridgeOpen()) return ["Bellwick’s name is back. The bridge is open.", "east"];
      if (nightFerry)
        return [
          "Wait for Fen’s inspection or reach the night ferry by the riverbank.",
          "wait until dawn",
          "south",
        ];
      if (p.spokeUp)
        return [
          "Orra admitted what he did. Decide how Bellwick should be repaid.",
          "sell the bell",
          "sign over the tolls",
        ];
      if (!p.sawLedger) return ["Who paid for the plank? Check the account on the desk.", "examine ledger"];
      if (!p.heardSurveyor) return ["Compare the ledger with the surveyor’s tally.", "talk to fen"];
      if (!p.heardWitness) return ["Someone at the riverbank saw the entry change.", "south"];
      return ["Whose mark was scratched out? Ask the keeper to explain.", "name orra"];
    case "riverbank":
      if (p.ferryNote && !p.ferryMail)
        return ["Leth is waiting for news of her son.", "deliver ferry letter"];
      if (!p.heardWitness && !p.resolution)
        return ["The woman at the hatch saw the ledger change.", "talk to leth"];
      if (nightFerry) return ["Orra still has the bell. Find the skiff west of here.", "west"];
      return [
        bridgeOpen() ? "The open bridge is at the tollhouse." : "Take Leth’s account back to the tollhouse.",
        "north",
      ];
    case "boathouse":
      if (p.ferryCrossing) return ["The crossing is clear. Follow Fen through the ferry gate.", "north"];
      if (bridgeOpen())
        return [
          p.resolution === "paid"
            ? "The bell was sold. Return through the riverbank to the open bridge."
            : "Fen has opened the bridge. Head back to the riverbank.",
          "east",
        ];
      if (!nightFerry)
        return [
          p.skiff
            ? "The stern is secure. Orra must settle the account before he can ring. Return to the riverbank."
            : "Orra cannot call the boat before the tollhouse account is settled. Return to the riverbank.",
          "east",
        ];
      if (!p.arch) return ["The chalk marks tell you how to call the boat.", "examine chalk"];
      if (!p.skiff)
        return p.rope
          ? ["Tie the rope to the stern, the back of the boat.", "tie stern"]
          : ["Find a rope on the stone sill.", "take rope"];
      return ["The stern is secure. Ask Orra for the signal that means home.", "ring twice"];
    case "crossing":
      return ["Follow the road beyond the bridge.", "north"];
    case "washout":
      if (p.roadDecision) return ["Follow the road to the drowned lane.", "east"];
      if (!p.roadClue) return ["The old stone has a story the map left out.", "examine milepost"];
      if (!p.roadWitness) return ["Fen knows what’s coming down the road.", "talk to fen"];
      return [
        p.ridgeSignal
          ? "The cart has a safe detour. Decide what to do with the stones."
          : "Clear the road or preserve the dates. Signaling from the western ridge first can prevent a delay.",
        ...(!p.ridgeSignal ? ["west"] : []),
        "open the road",
        "record the mileposts",
      ];
    case "ridge":
      if (p.ridgeSignal) return ["Both lights are burning. Return to the washout.", "east"];
      if (!p.signalRead) return ["Find out what each wick means.", "examine basket"];
      if (!p.ember || !p.safeRoute) return ["The watch hut has a fire and a view of the span.", "north"];
      return ["The detour is safe. Send the two-light signal.", "light the beacon"];
    case "hut":
      if (!p.ember) return ["Carry some heat from the fire.", "take coal"];
      if (!p.safeRoute) return ["Check the bridge through the brass sight.", "examine span"];
      return ["You have what you need. Return to the ridge.", "south"];
    case "village":
      if (p.child || p.legacyOrchard || p.orchardDecision) return ["The way to the orchard is open.", "east"];
      if (!p.address) {
        if (!p.letterRead) return ["Study the seal on the baker’s envelope.", "read address"];
        if (!p.flour) return ["Find a matching impression at the bakery.", "north"];
        return ["The stamp gives you the missing address.", "address letter to rill"];
      }
      if (!p.bakerPaid || readyForKit)
        return [
          p.bakerPaid
            ? "Take the ribbon to the bakery for the child, or spend the address on the street."
            : "Follow the child’s trail at the bakery, or spend the address on the street.",
          "north",
          "name the street",
        ];
      return [
        "Look for the swallow in the churchyard, or spend the address on the street.",
        "south",
        "name the street",
      ];
    case "bakery":
      if (!p.address && !p.flour) return ["Look for a mark the baker leaves on every loaf.", "examine stamp"];
      if (!p.address) return ["Return to the lane to finish the address.", "south"];
      if (!p.bakerPaid) return ["The baker can open the letter now.", "deliver bread letter"];
      if (p.child) return ["Return to the lane for the orchard road.", "south"];
      if (readyForKit) return ["You know the child’s name and have something she knows.", "call kit"];
      return ["Go back to the lane to reach the churchyard.", "south"];
    case "graves":
      if (!p.grave && !p.boots) return ["Look under the stone bird’s wing.", "examine swallow"];
      if (!p.ribbon) return ["Bring the child something familiar from the bird’s beak.", "take ribbon"];
      return p.ferryNote
        ? ["Return to the lane with the ribbon.", "north"]
        : ["Return to the lane or collect an extra letter at the quay.", "north", "east"];
    case "ward":
      if (!p.nurseMail) return ["The nurse needs Fen’s instructions.", "deliver prescription"];
      if (!p.boots) return ["Look for the boy’s writing beside the bed.", "examine slate"];
      return ["Return to the bakery.", "west"];
    case "quay":
      if (!p.ferryNote) return ["Ask about the letter the river keeps returning.", "talk to boatman"];
      if (!p.ferryMail && p.resolution === "tolls")
        return ["Orra can answer the little boat’s signal.", "ring ferry bell"];
      return [
        p.ferryMail
          ? "Leth has her letter. Return through the churchyard."
          : "The bell was sold. Carry the letter back through the churchyard to Leth at the riverbank.",
        "west",
      ];
    case "orchard":
      if (p.keptPromise && !p.vow && !p.trustBroken)
        return ["Tell Iven what the keeper asked of you.", "repeat the promise"];
      if (p.songSolved && !p.loftLetter)
        return ["Iven may recognize the signature from the loft.", "show receipt to iven"];
      if (p.orchardDecision) return ["Take the statements to the archive.", "north"];
      if (!p.orchardClue) return ["Some branches hide their writing.", "examine tags"];
      if (!p.orchardWitness) return ["Ask Iven who agreed to speak.", "talk to iven"];
      if (!p.oath)
        return ["You can account for the turned tags without exposing their owners.", "count turned tags"];
      return ["Choose how to share what the witnesses told you.", "read public testimony", "seal testimony"];
    case "vestry":
      return p.keptPromise
        ? ["Return to Iven in the orchard.", "west"]
        : ["Read the keeper’s request under the stone.", "examine note"];
    case "loft":
      if (!p.song) return ["The apprentice left the order of the bells.", "examine verse"];
      if (!p.songSolved) return ["Start with the bell that counts without speaking.", "ring root leaf wind"];
      return ["Return to the orchard.", "north"];
    case "archive":
      if (p.legacyHall) return ["The lockhouse leads back to the hearing.", "north"];
      if (!p.seenHarl) return ["Ask the councilor about the winter.", "talk to harl"];
      if (p.loftLetter && !p.harlMail)
        return ["Ask Harl to account for the receipt.", "give receipt to harl"];
      if (!p.winter) return ["Look for the original expiry date in the stacks.", "west"];
      if (!p.summer) return ["Find the newer wording at the press.", "east"];
      if (!p.proof && !p.compared) return ["Hold the two versions together.", "compare charters"];
      if (!p.proof) return ["Which word moves the deadline forward every winter?", "circle next"];
      if (!p.bargain)
        return [
          "Continue to the lock, accept Harl’s terms or challenge him.",
          "north",
          "accept safe conduct",
          "challenge harl",
        ];
      return ["The lockhouse door is open.", "north"];
    case "stacks":
      return p.winter
        ? ["Return to the archive.", "east"]
        : ["Check when the famine charter expires.", "examine winter roll"];
    case "press":
      if (p.summer) return ["Take the loose plate back to the archive.", "west"];
      if (!p.print) return ["Feel the paper for the impression of the type.", "examine sheet"];
      if (!p.ink) return ["Find a tool that can bring out the impression.", "take ink"];
      return ["Leave the lettering white against black.", "ink sheet"];
    case "lockhouse":
      if (p.price || p.legacyHall || p.hearingDecision) return ["Face the council.", "north"];
      if (!p.metNeris) return ["Ask Neris about the school satchel.", "ask neris about the satchel"];
      if (!p.openedOwn) return ["Look for the lost memory at the mirror.", "west"];
      if (!p.confessed) return ["Let Neris read what you found.", "show letter to neris"];
      return [
        "Keep your name to argue your case, or give it up forever to free the other names.",
        "keep my name",
        "sign my name",
        ...(p.bargain === "safe" ? ["use safe conduct"] : []),
      ];
    case "mirror":
      if (!p.mirrorRead) return ["Watch the clock in the reflection.", "examine mirror"];
      if (!p.firstName) return ["Put the name from the dial on your envelope.", "write ada"];
      if (!p.openedOwn) return ["Read what you sent yourself.", "open my letter"];
      return ["Return to the lockhouse.", "east"];
    case "island":
      if (p.counterseal) return ["Carry the returns back to the lock.", "west"];
      if (!p.foundOrder) return ["Look for an envelope stamped on both sides.", "examine returns"];
      if (!p.openedOwn)
        return ["You need your own letter open. Return to the lockhouse for the mirror path.", "west"];
      return ["Match the stamp to the gap in Ada’s letter.", "stamp my letter"];
    case "records":
      return p.clerkCopy
        ? ["Take the order back to the hearing.", "south"]
        : ["Find the clerk’s instructions.", "examine drawer"];
    case "hall":
      if (p.hearingDecision) return ["Walk home.", "east"];
      if (!p.charterClue)
        return ["Check the charter by the lamp. A charter is a written agreement.", "examine charter"];
      if (!p.nerisWitness) return ["Ask Neris who changed the date.", "talk to neris"];
      if (!p.roadPresented)
        return [
          "Which road evidence did you bring?",
          p.roadDecision === "oral" ? "call the cart driver" : "present the milepost record",
        ];
      if (!p.witnessesPresented) {
        if (p.orchardDecision === "public")
          return ["Use the testimony the witnesses volunteered.", "offer public testimony"];
        return [
          disclosureWarned
            ? "Keep the seal intact or lose Iven’s support."
            : "Consider your promise to the private witnesses.",
          "offer the sealed tally",
          disclosureWarned ? "insist on disclosure" : "disclose private names",
        ];
      }
      return [
        !ownsName()
          ? "The lock holds your name."
          : p.trustBroken && !independentSupport()
            ? "Iven withdrew. The ridge signal and copyist’s note together can replace her evidence."
            : "Decide whose hands should hold the roads.",
        ...campaignChoices
          .filter(
            (c) =>
              c.room === "hall" && c.ready() && (["shared", "local"].includes(c.id) || c.group === "Decide"),
          )
          .map((c) => c.command),
      ];
    case "home":
      return ["The kitchen door is open.", "deliver the letters"];
  }
}
const recapLead = () => leads()[0];
// At a fork, explain the consequences without making the choice for the player.
const choiceNotes = {
  "sell the bell": "Pay everyone now. The bridge opens, but the ferry loses its bell.",
  "sign over the tolls": "Repay the village over time. Orra keeps the bell for the night ferry.",
  "wait until dawn": "Wait for the bridge to open instead of taking the ferry.",
  "open the road": "Let the cart through and use the driver’s story as evidence.",
  "record the mileposts": "Save the dates as proof. The medicine will be late unless both lights are on.",
  "name the street": "Bring the families home. You’ll spend the address you could use to call the child.",
  "call kit": "Use the address to bring the child back to her mother.",
  "read public testimony": "Read only the names people agreed to share.",
  "seal testimony": "Keep the names secret and bring a count.",
  "accept safe conduct": "Promise Harl the plate. You can change your mind at the lock.",
  "challenge harl": "Question Harl and give up his offer of protection.",
  "keep my name": "Keep your name and take the case to the council.",
  "sign my name": "Give up your name forever. This closes the island and decides your ending.",
  "use safe conduct": "Keep your pass under Harl’s protection.",
  "offer the sealed tally": "Keep your promise to Iven.",
  "disclose private names": "Ask about opening the seal. You can still back out.",
  "insist on disclosure": "Break your promise. Iven will leave the hearing.",
  "offer my pass": "Give up free travel so everyone shares the cost.",
  "request local settlements": "Let each village make its own case.",
  "take the orchard key": "Become the next keeper of the names.",
  "return the plate": "Let Harl keep renewing the law.",
  "deliver the returns": "Give every household a copy of the truth.",
  "release the names": "Free the missing names, as you promised at the lock.",
};
function choiceNote(command) {
  if (player.loc === "washout" && command === "west")
    return "Light the signal first. You can still choose either plan afterward.";
  if (player.loc === "village" && ["north", "south"].includes(command) && player.address && !player.child)
    return "Keep looking for the missing child.";
  if (player.loc === "archive" && command === "north" && !player.bargain)
    return "Carry on without making a deal.";
  if (command === "record the mileposts" && player.ridgeSignal)
    return "Save the dates. The lights have shown the driver a safe way around.";
  return choiceNotes[command];
}
let previousLead = "";
function clearHintMarks() {
  for (const b of document.querySelectorAll(".hinted")) b.classList.remove("hinted");
}
function showHint(specific = false) {
  const [lead, ...commands] = leads();
  const key = [player.loc, lead, ...commands].join("|");
  clearHintMarks();
  if (!specific && previousLead !== key) {
    previousLead = key;
    msg(lead + " Use Hint again for the next step.");
    return;
  }
  previousLead = key;
  const guided = prefs.mode === "guided";
  const buttons = [...commandButtons].filter((b) => !b.hidden && !b.disabled);
  if (commands.length > 1 && !player.completed)
    msg(
      commands.some((c) => choiceNote(c))
        ? "Choose one. You can save a copy in Saves before you decide."
        : "Choose one.",
    );
  for (const command of commands) {
    let button = buttons.find((b) => b.dataset.command === command);
    if (command === "endings") button = document.querySelector("#results [data-page=Journey]");
    if (command === "saves") button = document.querySelector("#tools [data-page=Saves]");
    if (command === "retry") button = retry;
    const note = choiceNote(command);
    const label =
      guided && button
        ? "Select “" + button.textContent + "”"
        : "Type " + command.toUpperCase() + " and press Enter";
    if (guided && button) button.classList.add("hinted");
    msg(label + "." + (note ? " " + note : ""));
  }
}
