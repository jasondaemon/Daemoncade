// Each tier covers even a 10 vs 2 game at three rounds (60 turns).
const phrases = [
  `walk the dog
brush your teeth
fly a kite
take a nap
build a snowman
ride a bike
blow out the candles
bake a cake
wash the dishes
make the bed
jump rope
catch a fish
climb a tree
plant a seed
open a present
tie your shoes
read a book
paint a picture
drive a car
feed the cat
skip a stone
dig a hole
kick a ball
build a sandcastle
play the drums
pop a balloon
water the flowers
eat an apple
pack a suitcase
fry an egg
throw a snowball
sweep the floor
swim in the ocean
catch a butterfly
play hide and seek
go camping
take a picture
walk in the rain
pick a flower
row a boat
slide down a slide
make a pizza
pour a drink
cut the grass
peel a banana
write a letter
cross the street
milk a cow
blow bubbles
make a sandwich
shovel snow
fly a plane
dance in the rain
wash the car
go fishing
play the piano
ride a horse
walk the plank
chase a mouse
sing in the shower`,
  `a piece of cake|piece of cake
break the ice
when pigs fly
raining cats and dogs
under the weather
hold your horses
spill the beans
a fish out of water|fish out of water
the early bird catches the worm
a needle in a haystack|needle in a haystack
let the cat out of the bag
cost an arm and a leg
once in a blue moon
on cloud nine
time flies
a couch potato|couch potato
over the moon
a storm in a teacup|storm in a teacup
hit the sack
butterflies in my stomach|butterflies in your stomach
a hot potato|hot potato
a drop in the bucket|a drop in the ocean
cool as a cucumber
walking on thin ice|on thin ice
keep your eye on the ball
the apple of my eye|apple of my eye
a wolf in sheep's clothing
reach for the stars
the tip of the iceberg|tip of the iceberg
barking up the wrong tree
a race against time|race against time
light as a feather
blind as a bat
two peas in a pod
busy as a bee
the elephant in the room|elephant in the room
back to square one
a bird in the hand
a hat trick|hat trick
a heart of gold|heart of gold
head in the clouds
the icing on the cake|icing on the cake
a tough nut to crack|tough nut to crack
the last straw|last straw
cry over spilled milk|cry over spilt milk
like a bull in a china shop
a walk in the park|walk in the park
sleep like a log
out of the blue
in hot water
hit the nail on the head
a bed of roses|bed of roses
the ball is in your court
a black sheep|black sheep
a big fish in a small pond
jump through hoops
keep an eye out
break a leg
a snake in the grass
as slow as a snail|slow as a snail`,
];
const movies = [
  `The Lion King
Ice Age
Frozen
Toy Story
Cars
Up
Happy Feet
Kung Fu Panda
The Little Mermaid
The Jungle Book
The Snowman
Chicken Run
The Polar Express
Cinderella
Sleeping Beauty
Beauty and the Beast
The Princess and the Frog
The Karate Kid
The Lego Movie
The Secret Life of Pets
The Iron Giant
The Red Balloon
The Bad Guys
Chicken Little
Monster House
The Cat in the Hat
The Boss Baby
Space Jam
The Black Stallion
Shark Tale
The Sword in the Stone
The Parent Trap
The Wizard of Oz
Home Alone
The Muppet Movie
The Prince of Egypt
The Santa Clause|the santa claus
The Grinch
The Peanuts Movie
The Water Horse
The Princess Bride
Robots
Brave
Tangled
Sing
Open Season
The Fox and the Hound
Snow Dogs
The Sandlot
The Mighty Ducks
Finding Nemo
Finding Dory
Paddington
Dumbo
The Wild Robot
Bee Movie
Jungle Cruise
The Croods
The Haunted Mansion
The Nutcracker`,
  `Cloudy with a Chance of Meatballs
How to Train Your Dragon
The Emperor's New Groove
Night at the Museum
Back to the Future
Alice in Wonderland
The Sound of Music
The NeverEnding Story
A Bug's Life
Honey I Shrunk the Kids
The Secret Garden
Charlie and the Chocolate Factory
Fantastic Mr Fox
The Princess Diaries
James and the Giant Peach
The Great Mouse Detective
Treasure Planet
Lilo and Stitch
Inside Out
The Incredibles
Monsters Inc
Monsters University
Ratatouille
The Hunchback of Notre Dame
The Little Rascals
The Land Before Time
Meet the Robinsons
The Adventures of Tintin
The Rescuers Down Under
The Road to El Dorado
The Chronicles of Narnia
Journey to the Center of the Earth
The Little Prince
A Christmas Carol
Miracle on Thirty Fourth Street
The Princess and the Pea
The Wind in the Willows
The Secret of NIMH
The Great Muppet Caper
The Nightmare Before Christmas
The Brave Little Toaster
The Tale of Despereaux
The House with a Clock in Its Walls
A Wrinkle in Time
The Mitchells vs the Machines
The Pirates Who Don't Do Anything
The Adventures of Robin Hood
The Boy and the Heron
My Neighbor Totoro|my neighbour totoro
Kiki's Delivery Service
Castle in the Sky
Spirited Away
The Book of Life
A Goofy Movie
Mary Poppins Returns
The SpongeBob SquarePants Movie
The Adventures of Sharkboy and Lavagirl
Around the World in Eighty Days
The Last Unicorn
The Indian in the Cupboard`,
];
export const packs = ["classic", "phrases", "movies", "mix"];
export const extras = [phrases, movies].flatMap((tiers, i) =>
  tiers.flatMap((lines, tier) =>
    lines.split("\n").map((line) => {
      const [word, ...aliases] = line.split("|");
      if (i && /^The /.test(word)) aliases.push(word.slice(4));
      return { word, aliases, pack: packs[i + 1], category: i ? "Movie" : "Phrase", points: tier + 2 };
    }),
  ),
);
