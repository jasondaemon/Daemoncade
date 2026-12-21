// Each stem has an intentional blank position. The same stem can support a different phrase in reverse.
export const deck = [];
function add(level, side, words) {
  for (const word of words.trim().split(/\s+/)) deck.push({ word: word.toUpperCase(), level, side });
}
add(
  "Family",
  "left",
  `
apple banana cake candy cookie chocolate lemon orange cherry berry strawberry peanut jelly jam sugar
butter cream cheese milk honey potato tomato chicken fish egg pizza burger bread roll toast sandwich
muffin popcorn soup noodle salad meat corn rice fruit carrot grape peach pumpkin pie juice soda ice
water salt pepper spice snack lunch dinner breakfast pancake coffee tea bean dog cat puppy kitten bear
lion tiger horse pony monkey bunny duck bird frog turtle mouse rabbit sheep pig cow goat shark whale
dolphin seal dragon dinosaur snake butterfly bee bug spider ant elephant unicorn fairy monster pirate
robot hero princess prince king queen witch magic baby boy girl family friend pet teddy toy doll park
beach house home school bus car boat truck train plane bike ball game play book story picture movie
music dance song drum guitar party birthday holiday summer winter spring fall snow rain wind sun moon
star sky cloud rainbow night day morning light fire tree flower grass leaf garden rock sand river lake
sea ocean island mountain forest zoo farm road street town city world space hat shirt shoe sock dress
hair foot hand head eye face nose ear heart tooth smile bath bed pillow blanket chair table door room
floor window wall phone clock bag box cup bowl bottle glass key bell ring card gift paper pen pencil
paint color gold silver pink blue green red yellow black white cracker chip stick bar sauce shake cone
popsicle pudding crust dough taco donut pretzel bites seed fries melon cereal smoothie frosting
topping kite wagon scooter wheel sled skate swing slide race ride track hop jump fun pool playground
castle fort ship crown tail wing paw nest shell leash collar pants coat shorts boots scarf glasses
slippers cape suit ribbon bow towel brush teeth shampoo soap bubbles pajamas nap dream hug time trip
stop station shop store stand mall seat class teacher club team lesson test break camp show basket jar
dish pan board plate
`,
);
add(
  "Standard",
  "left",
  `
air airport alley animal apron arm back band bank barn bat bay belt bench block blood body bone boot
border boss bottom brain branch brand bridge bubble bucket building button cabin camera candle cap
captain carpet cart cash chain chalk change channel chapter charm check chest child circle circus
coach coast coin corner country court cover crowd crystal data desk diamond doctor dollar double drill
drop dust earth edge engine fan field file film finger flag flame flight food frame front gate goal
ground group guide hall hammer hill hole hotel hour iron jack jacket job lamp land letter library life
line list lock love machine map mark market master match metal mind mirror money mouth name neck news
note oil page path photo piece pilot pipe place plant point power price prize radio record roof root
rose round rule run sale season shadow shape side sign skin sound speed sport square stone storm style
ticket top travel watch wave week wood word work year account act agent aid alarm angle area art
attack award balance battle beauty bin bite blast booth brake budget builder call campaign care case
center chance charge chart cleaner code collection committee competition concert control course crash
crew cut date deal design draw drink driver effect end equipment event expert force gas grade guard
guy gym hit idea image judge kick leader league link load man meal message model net number order pass
player pocket post problem program question report roller sailor score screen service shot site size
skill spot start state step stock student
`,
);
add(
  "Challenging",
  "left",
  `
action address anchor arrow autumn badge bamboo base beam bill blind bond boom bullet business cable
capital carrier cause cell challenge champion cold column company copy credit cross culture current
cycle deck direction down drive east energy fashion form half health heat history industry ink kitchen
language law lead level nature office pattern police press right role science turn way weather access
ache agency alliance analysis architect artist asset attention attitude authority bargain barrier beat
behavior benefit breath buyer career category ceremony chief choice claim client climate college
command community computer condition conference connection contest contract convention cost crisis
customer decision department device difference director economy editor education election element
engineer error evening exchange experience experiment expression failure feature fee feeling fight
figure focus fund furniture growth habit help host impact information injury instruction interest
interview issue item knowledge limit loss management manager material meaning measure medium member
memory method minute mission moment movement network object opportunity option organization owner
partner performance person policy position practice process product project property rate reaction
reason relationship research result review risk search stage standard study subject success support
tax technology theory tour training truth value voice writer crush
`,
);
add(
  "Family",
  "right",
  `
apple banana cake candy cookie chocolate lemon orange cherry berry strawberry peanut jelly jam sugar
butter cream cheese milk honey potato tomato chicken fish egg pizza burger bread roll toast sandwich
muffin popcorn soup noodle salad meat corn rice fruit carrot grape peach pumpkin pie juice soda ice
water salt pepper spice snack lunch dinner breakfast pancake coffee tea bean dog cat puppy kitten bear
lion tiger horse pony monkey bunny duck bird frog turtle mouse rabbit sheep pig cow goat shark whale
dolphin seal dragon dinosaur snake butterfly bee bug spider ant elephant unicorn fairy monster pirate
robot hero princess prince king queen witch magic baby boy girl family friend pet teddy toy doll park
beach house home school bus car boat truck train plane bike ball game play book story picture movie
music dance song drum guitar party birthday holiday summer winter spring fall snow rain wind sun moon
star sky cloud rainbow night day morning light fire tree flower grass leaf garden rock sand river lake
sea ocean island mountain forest zoo farm road street town city world space hat shirt shoe sock dress
hair foot hand head eye face nose ear heart tooth smile bath bed pillow blanket chair table door room
floor window wall phone clock bag box cup bowl bottle glass key bell ring card gift paper pen pencil
paint color gold silver pink blue green red yellow black white big little best happy silly funny quiet
loud super fast slow tiny giant crazy sleepy angry pretty cute scary soft hard warm hot cold cool
sweet sour spicy salty fresh sticky crunchy wet dry wild lucky shiny bright dark deep tall short long
round square golden purple brown gray striped fuzzy fluffy dirty clean empty full broken new old
favorite secret hidden pretend real flying smiling dancing talking singing running jumping barking
hungry make take go find draw pick open close wash bake drive ride catch throw blow eat drink wear
read build watch
`,
);
add(
  "Standard",
  "right",
  `
air airport alley animal apron arm back band bank barn basket bat bay belt bench block blood board
body bone boot border boss bottom brain branch brand bridge brush bubble bucket building button cabin
camera candle cap captain carpet cart cash chain chalk change channel chapter charm check chest child
chip circle circus class club coach coast coat coin corner country court cover crowd crown crystal
data desk diamond doctor dollar double dream drill drop dust earth edge engine fan field file film
finger flag flame flight food frame front gate goal ground group guide hall hammer hill hole hotel
hour iron jack jacket job knife lamp land letter library life line list lock machine map mark market
master match metal mind mirror money mouth name neck news note oil page path photo piece pilot pipe
place plant plate point power price prize radio record roof root rose rule run sale season seat seed
shadow shape shop show side sign skin sound speed sport station stone storm style team test ticket
time top track travel wave week wheel wood word work year after all around true false high low middle
main last first second third next final whole half single special free public private local national
royal great strong worst early late modern classic small large young closed clear heavy perfect fine
safe fair easy smart live dead quick rich poor original natural busy strange rare tough normal common
serious famous friendly simple fancy blind beautiful sharp french english american midnight sunday
saturday pocket shopping fishing wedding swimming racing haunted
`,
);
add(
  "Challenging",
  "right",
  `
action address anchor angle arrow art attack autumn badge balance bamboo bar base battle beam bill
bond boom brake break budget bullet business cable camp capital carrier case castle cause cell
challenge champion charge chart code column company concert control copy crash credit cross culture
current cycle deal deck design direction down driver east effect energy event fashion force form gas
grade guard health heat history image industry ink judge kitchen language law lead level link man
model nature net number office order pass pattern plan police pool press program race report right
role science service state step stock stop turn way weather zone absolute academic active actual
advanced against ancient annual artificial automatic average basic better blank bold broad central
certain chief civil commercial complete complex corporate creative critical daily digital direct
eastern economic electronic emergency entire equal essential even exact extra familiar federal flat
foreign former future general global grand historic human ideal important independent individual
industrial instant international leading left legal major maximum medical mental nuclear official
personal physical political popular positive potential professional raw recent regular scientific
social standard technical total traditional united universal upper urban virtual visual wide working
written
`,
);
