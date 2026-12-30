// Cards for the Movie Night reading game: six movies, three levels each.
//
// Four kinds of card:
//   { r: "hat", p: ["🎩", "🦇", "🐱"] }     read a word, tap its picture
//   { q: "Is Hamm a pig?", a: true }         yes or no
//   { q: "Who am I?", c: ["Rex", "Boo"] }    pick an answer
//   { q: "Buzz has ___.", c: ["wings"] }     fill in the blank
// The first picture or choice is always the right one; the game shuffles
// them. w is a line to read once the card is answered, and e is a picture
// that appears with it. e never shows before the answer, so the words have
// to be read.
//
// Level 1 keeps to three-letter words, sh, ch, th and ck, heart words and
// names. Level 2 adds blends, endings such as ng and all, silent e and the
// easiest vowel teams. Level 3 is longer sentences with any common word.
window.MOVIES = {
  // Learned by heart, on top of the heart words in phonics-words.js.
  heart: ["who", "what", "me", "my", "said", "have", "eye", "eyes", "toy", "toys", "see", "love", "they", "or",
          "for", "there", "one", "two", "want", "wants", "your", "from", "by"],
  names: ["Luke", "Leia", "Han", "Chewie", "Yoda", "R2-D2", "C-3PO", "BB-8", "Rey", "Finn", "Vader", "Darth",
          "Ewok", "Ewoks", "Jedi", "Hoth", "Jakku", "Falcon", "Axiom",
          "Mike", "Sulley", "Boo", "Roz", "Randall", "Randy", "Celia", "George", "Waternoose", "Yeti",
          "Squishy", "Don", "Art", "Terri", "Terry", "Hardscrabble", "Dean", "MU", "Oozma", "Kappa",
          "Woody", "Buzz", "Rex", "Hamm", "Slinky", "Jessie", "Bullseye", "Bo", "Peep", "Andy", "Sid", "Bonnie",
          "Forky", "Lotso", "Duke", "Caboom", "Al", "Wheezy", "Lilypad", "Blaze", "Stinky", "Pete",
          "WALL-E", "Eve", "Mo", "Auto",
          "Sox", "Izzy", "Darby", "Zurg", "Alisha"],
  // How the computer should say names it would get wrong.
  sayAs: { "WALL-E": "Wally", "R2-D2": "R 2 D 2", "C-3PO": "C 3 P O", "BB-8": "B B 8", "Rey": "Ray", "Leia": "Laya",
           "MU": "M U", "Jakku": "Jack oo", "Lotso": "Lots oh" },
  levels: [
    { name: "short words", eg: "Is Hamm a pig?" },
    { name: "short sentences", eg: "Buzz has big wings." },
    { name: "longer sentences", eg: "What does Lotso smell like?" }
  ],
  movies: [
    { id: "starwars", name: "Star Wars", icon: "⭐", levels: [
      [
        { r: "ship", p: ["🚀", "🐚", "🐟"], w: "Get in the ship, Han!" },
        { r: "sun", p: ["☀️", "🚌", "🥜"], w: "Luke can see 2 suns." },
        { r: "hut", p: ["🛖", "🎩", "🥜"], w: "Yoda has a hut." },
        { q: "Is Han a cat?", a: false, w: "Han is a man.", e: "🧑‍✈️" },
        { q: "Has Han got a ship?", a: true, w: "Han has a big ship.", e: "🚀" },
        { q: "Is Yoda big?", a: false, w: "Yoda is not big, but he is a Jedi.", e: "🤏" },
        { q: "Is R2-D2 a bot?", a: true, w: "R2-D2 is a bot. So is BB-8.", e: "🤖" },
        { q: "Is Chewie a bug?", a: false, w: "Chewie is big, and he has lots of fuzz.", e: "🐻" },
        { q: "Is Vader Luke's dad?", a: true, w: "Vader is his dad. Luke was so mad!", e: "😮" },
        { q: "Han is in the ___.", c: ["ship", "tub", "bed"], w: "Go, Han, go!", e: "🚀" },
        { q: "Chewie is Han's ___.", c: ["pal", "hat", "bus"], w: "Han and Chewie are pals.", e: "🤝" },
        { q: "I am a Jedi. I am not big. Who am I?", c: ["Yoda", "Chewie", "Han"], w: "Yoda is not big, but he can do a lot.", e: "✨" }
      ],
      [
        { r: "tree", p: ["🌳", "3️⃣", "🦷"], w: "The Ewoks live up in the trees." },
        { r: "snow", p: ["❄️", "🐌", "🐍"], w: "Luke rode in the snow on Hoth." },
        { q: "Is Yoda green?", a: true, w: "Yoda is green, and he has long ears.", e: "🟢" },
        { q: "Can BB-8 roll?", a: true, w: "BB-8 rolls like a ball.", e: "⚽" },
        { q: "Is C-3PO made of snow?", a: false, w: "C-3PO is a gold bot.", e: "🤖" },
        { q: "Who is Luke's twin?", c: ["Leia", "Rey", "Yoda"], w: "Luke and Leia are twins.", e: "👫" },
        { q: "Who said, \"Do or do not. There is no try\"?", c: ["Yoda", "Han", "BB-8"], w: "Yoda said it to Luke.", e: "💪" },
        { q: "Luke's lightsaber can ___.", c: ["glow", "bake", "swim"], w: "It glows, and it hums.", e: "✨" },
        { q: "BB-8 is orange and ___.", c: ["white", "green", "pink"], w: "BB-8 is orange and white.", e: "🟠" },
        { q: "Rey has a long ___.", c: ["staff", "stove", "kite"], w: "Rey can fight with her staff.", e: "💪" },
        { q: "I am a bot. I am like a ball. I help Rey. Who am I?", c: ["BB-8", "Finn", "Han"], w: "BB-8 helps Rey a lot.", e: "⚽" }
      ],
      [
        { r: "bear", p: ["🐻", "🍐", "🪑"], w: "Ewoks look like little teddy bears." },
        { r: "star", p: ["⭐", "🚗", "🦈"], w: "The movies start with yellow words and lots of stars." },
        { q: "May the ___ be with you.", c: ["Force", "fork", "farm"], w: "The Force helps a Jedi feel strong and calm.", e: "✨" },
        { q: "What is the name of Han's ship?", c: ["the Falcon", "the Axiom", "the Turnip"], w: "Its whole name is the Millennium Falcon.", e: "🚀" },
        { q: "Who told Luke, \"I am your father\"?", c: ["Darth Vader", "Chewie", "C-3PO"], w: "Luke did not want to believe it!", e: "😮" },
        { q: "Luke has a robot ___.", c: ["hand", "cow", "tooth"], w: "He got it after his fight with Darth Vader.", e: "🦾" },
        { q: "What color is Darth Vader's lightsaber?", c: ["red", "blue", "green"], w: "Luke's was blue first, and then he made a green one.", e: "🔴" },
        { q: "Do Ewoks live in the forest?", a: true, w: "They live in houses high up in the trees.", e: "🌲" },
        { q: "Is C-3PO always brave?", a: false, w: "He worries a lot, and R2-D2 beeps at him.", e: "😟" },
        { q: "Are Rey and Chewie friends?", a: true, w: "They fly the Falcon together.", e: "🤝" },
        { q: "Did Rey grow up in a place with lots of sand?", a: true, w: "She lived on a planet called Jakku.", e: "🏜️" },
        { q: "I am a small bird with big eyes. I made a nest in the Falcon. What am I?", c: ["a porg", "an Ewok", "a droid"], w: "Chewie did not know what to do with all the porgs.", e: "🐧" },
        { q: "I was a stormtrooper, but I ran away. Then I helped Rey. Who am I?", c: ["Finn", "Luke", "Yoda"], w: "Finn chose to do the right thing.", e: "👍" }
      ]
    ] },

    { id: "inc", name: "Monsters, Inc.", icon: "🚪", levels: [
      [
        { r: "sock", p: ["🧦", "🪨", "🔒"], w: "Get the sock off his back!" },
        { r: "bed", p: ["🛏️", "🔴", "🦇"], w: "A kid is in the bed. Shh!" },
        { r: "kid", p: ["🧒", "🐷", "🗑️"], w: "Boo is a kid." },
        { q: "Is Mike red?", a: false, w: "Mike is not red. He is green.", e: "🟢" },
        { q: "Is Sulley big?", a: true, w: "Sulley is big, and he has lots of fuzz.", e: "🐾" },
        { q: "Is Boo big?", a: false, w: "Boo is not big. She is a kid.", e: "👧" },
        { q: "Has Mike got 10 legs?", a: false, w: "Mike has 2 legs.", e: "2️⃣" },
        { q: "Mike and ___ are pals.", c: ["Sulley", "Vader", "Rex"], w: "Mike and Sulley are pals.", e: "🤝" },
        { q: "Sulley has a lot of ___.", c: ["fuzz", "eggs", "pens"], w: "Boo can hug him.", e: "🫂" },
        { q: "I have 1 big eye. Who am I?", c: ["Mike", "Sulley", "Boo"], w: "Mike has 1 big eye.", e: "👁️" },
        { q: "I am a kid. Sulley is my pal. Who am I?", c: ["Boo", "Mike", "Roz"], w: "Boo is his pal.", e: "👧" }
      ],
      [
        { r: "snake", p: ["🐍", "🎂", "🍇"], w: "Celia has snakes for hair!" },
        { r: "cone", p: ["🍦", "🦴", "🌹"], w: "The Yeti gave Mike a snow cone." },
        { q: "Is Sulley blue?", a: true, w: "Sulley is blue, with purple spots.", e: "🔵" },
        { q: "Can Randall hide?", a: true, w: "He can blend in with a wall.", e: "🦎" },
        { q: "Is Roz fast?", a: false, w: "Roz is slow, like a slug.", e: "🐌" },
        { q: "What did Boo call Sulley?", c: ["Kitty", "Puppy", "Fishy"], w: "She said it with a big smile.", e: "🐱" },
        { q: "Who said, \"Always watching\"?", c: ["Roz", "Boo", "Sulley"], w: "Roz said it to Mike.", e: "👀" },
        { q: "George had a sock stuck on his ___.", c: ["back", "cake", "kite"], w: "They all ran to help him!", e: "🧦" },
        { q: "The screams go in a ___.", c: ["tank", "snail", "cake"], w: "The screams make the lights go on.", e: "💡" },
        { q: "I am mean. I can hide on a wall. Who am I?", c: ["Randall", "Boo", "Mike"], w: "Randall is not nice to Boo.", e: "🦎" }
      ],
      [
        { r: "door", p: ["🚪", "🦌", "🥁"], w: "Each door goes to a kid's room." },
        { q: "We scare because we ___.", c: ["care", "chair", "share"], w: "They say it at Monsters, Inc.", e: "💙" },
        { q: "What has more power?", c: ["a laugh", "a scream"], w: "A laugh has ten times more power than a scream!", e: "😂" },
        { q: "What color are the spots on Sulley's fur?", c: ["purple", "yellow", "red"], w: "He is blue with purple spots.", e: "🟣" },
        { q: "Who has snakes for hair?", c: ["Celia", "Boo", "Roz"], w: "Celia calls Mike her Googly Bear.", e: "🐍" },
        { q: "Who gave Mike and Sulley a snow cone?", c: ["the Yeti", "Boo", "Randall"], w: "He told them it was lemon!", e: "🍧" },
        { q: "Was Mr. Waternoose a good boss?", a: false, w: "He wanted to trap kids and take their screams.", e: "🦀" },
        { q: "Are the monsters afraid of kids at first?", a: true, w: "They think a kid's touch could hurt them.", e: "😱" },
        { q: "Did Sulley have to say goodbye to Boo?", a: true, w: "It was sad, but he got to see her again.", e: "👋" },
        { q: "How did Sulley get Boo's door back?", c: ["Mike fixed it.", "Roz drew it.", "Boo mailed it."], w: "Mike put all of the pieces back together.", e: "🚪" },
        { q: "What does Mike do at work at the end of the movie?", c: ["He tells jokes.", "He bakes pies.", "He drives a bus."], w: "He makes kids laugh, and that lights up the city.", e: "🎤" },
        { q: "I look like a slug. I was a secret boss all along! Who am I?", c: ["Roz", "Celia", "Boo"], w: "Roz was always watching.", e: "🐌" }
      ]
    ] },

    { id: "university", name: "Monsters University", icon: "🎓", levels: [
      [
        { r: "cap", p: ["🧢", "🐱", "🗺️"], w: "Mike has an MU cap." },
        { r: "pig", p: ["🐷", "🐛", "👜"], w: "Get the pig, Sulley!" },
        { r: "bus", p: ["🚌", "🥜", "☀️"], w: "Mike got off the bus at MU." },
        { q: "Is Mike at MU?", a: true, w: "Mike got in to MU!", e: "🎓" },
        { q: "Is Sulley a pig?", a: false, w: "Sulley is not a pig, but he ran to get a pig.", e: "🐷" },
        { q: "Is Mike as big as Sulley?", a: false, w: "Sulley is big. Mike is not.", e: "🤏" },
        { q: "Is Squishy bad?", a: false, w: "Squishy is a pal.", e: "🤝" },
        { q: "Has Squishy got a mom?", a: true, w: "His mom is a lot of fun.", e: "👩" },
        { q: "Mike was ___ at Sulley.", c: ["mad", "shut", "ten"], w: "He was mad, but then they got to be pals.", e: "😠" },
        { q: "Art has a lot of ___.", c: ["fuzz", "jam", "hens"], w: "Art is a lot of fun, and he has lots of fuzz.", e: "🟣" },
        { q: "I am big. I ran to get a pig. Who am I?", c: ["Sulley", "Mike", "Don"], w: "Sulley ran and ran to get the pig.", e: "🐷" }
      ],
      [
        { r: "cupcake", p: ["🧁", "🥤", "🎂"], w: "Randy baked cupcakes to make pals." },
        { r: "flag", p: ["🚩", "🐸", "🦀"], w: "Shh! Get the flag, and do not make a sound." },
        { q: "Is Dean Hardscrabble a fish?", a: false, w: "She has wings and lots and lots of legs.", e: "🦇" },
        { q: "Did the big scream can break?", a: true, w: "Mike and Sulley bumped it, and it fell.", e: "💥" },
        { q: "Did Mike and Randy sleep in the same room?", a: true, w: "Randy was his roommate.", e: "🛏️" },
        { q: "Did a pig run in Mike's room?", a: true, w: "It ran all over the place!", e: "🐷" },
        { q: "Terri and Terry have two ___.", c: ["heads", "trucks", "kites"], w: "They have two heads, and they are always together.", e: "2️⃣" },
        { q: "The name of Mike's club is ___.", c: ["OK", "UP", "NO"], w: "OK is short for Oozma Kappa.", e: "👌" },
        { q: "Mike likes to ___ a lot.", c: ["read", "sleep", "swim"], w: "He reads to get good at his class.", e: "📚" },
        { q: "Who made cupcakes to make pals?", c: ["Randy", "Sulley", "Art"], w: "Randy just wanted a pal.", e: "🧁" },
        { q: "I have five eyes and a nice mom. Who am I?", c: ["Squishy", "Mike", "Sulley"], w: "The club meets at Squishy's home.", e: "🏠" }
      ],
      [
        { r: "book", p: ["📖", "👢", "🪝"], w: "Mike read every book about how to be scary." },
        { q: "Mike and Sulley want to win the ___ Games.", c: ["Scare", "Square", "Chair"], w: "The Scare Games are a big contest at school.", e: "🏆" },
        { q: "Who is in charge of the scare school?", c: ["Dean Hardscrabble", "Squishy's mom", "Boo"], w: "She has big wings, and she is hard to please.", e: "🦇" },
        { q: "Who is the oldest one in the Oozma Kappa club?", c: ["Don", "Squishy", "Mike"], w: "He went back to school when he was all grown up.", e: "👨" },
        { q: "What is Sulley really good at?", c: ["a loud roar", "making hats", "being quiet"], w: "His whole family is good at roaring.", e: "🦁" },
        { q: "Were Mike and Sulley friends when they first met?", a: false, w: "They became best friends later.", e: "😤" },
        { q: "Did Sulley cheat to help Mike win?", a: true, w: "He was sorry, and he told the truth.", e: "🤫" },
        { q: "Did Mike and Sulley get to stay in school?", a: false, w: "They had to leave, but they did not give up.", e: "👋" },
        { q: "What was their first job at Monsters, Inc.?", c: ["in the mail room", "in a bake shop", "at the zoo"], w: "They worked hard and got better jobs, one by one.", e: "📬" },
        { q: "Mike went through a door. Where did it go?", c: ["to a camp cabin", "to the moon", "to a toy store"], w: "The kids there were not afraid of him at all.", e: "🏕️" },
        { q: "The pig came from another school. What is that school called?", c: ["Fear Tech", "Pizza Planet", "Star Command"], w: "Fear Tech wanted its pig back!", e: "🐷" },
        { q: "Squishy can sneak up without a ___.", c: ["sound", "house", "cloud"], w: "He pops up, and nobody hears him.", e: "🤫" },
        { q: "Mike helped the whole club get better. He was a good ___.", c: ["coach", "coin", "toast"], w: "He helped them find out what they do best.", e: "📣" }
      ]
    ] },

    { id: "toystory", name: "Toy Story", icon: "🤠", levels: [
      [
        { r: "hat", p: ["🎩", "🦇", "🐱"], w: "Woody has a big hat." },
        { r: "dog", p: ["🐶", "🪵", "🦊"], w: "Slinky is a dog." },
        { r: "van", p: ["🚐", "🥫", "👨"], w: "Run, Woody! Get to the van!" },
        { q: "Is Hamm a pig?", a: true, w: "Hamm is a pig, and he is a bank.", e: "🐷" },
        { q: "Is Rex a cat?", a: false, w: "Rex is a big T. rex.", e: "🦖" },
        { q: "Is Buzz a toy?", a: true, w: "Woody said to Buzz, \"You are a toy!\"", e: "🚀" },
        { q: "Is Sid a toy?", a: false, w: "Sid is a kid. He is bad to his toys.", e: "😈" },
        { q: "Is Bonnie a kid?", a: true, w: "Bonnie is a kid. She got her toys from Andy.", e: "👧" },
        { q: "Buzz sat on Andy's ___.", c: ["bed", "nut", "pup"], w: "Woody was so mad!", e: "🛏️" },
        { q: "Jessie has a ___ hat.", c: ["red", "ten", "shut"], w: "Jessie has a red hat.", e: "🔴" },
        { q: "I have a hat. My pal is Buzz. Who am I?", c: ["Woody", "Rex", "Hamm"], w: "Woody and Buzz are pals.", e: "🤠" }
      ],
      [
        { r: "sheep", p: ["🐑", "🚢", "🐚"], w: "Bo Peep keeps sheep." },
        { r: "frog", p: ["🐸", "🦊", "🚩"], w: "Lilypad looks like a frog." },
        { r: "bike", p: ["🚲", "🪁", "5️⃣"], w: "Duke Caboom can jump on his bike." },
        { q: "Can Bullseye run fast?", a: true, w: "Woody and Jessie ride on him.", e: "🐴" },
        { q: "Is Slinky a cat?", a: false, w: "Slinky is a dog with a spring.", e: "🐶" },
        { q: "Did Andy give his toys to Bonnie?", a: true, w: "Andy was all grown up.", e: "🎁" },
        { q: "Is Lotso nice to the toys?", a: false, w: "Lotso is pink and soft, but he is mean.", e: "🧸" },
        { q: "Buzz has big ___.", c: ["wings", "rings", "kings"], w: "Push the button, and his wings pop out!", e: "🚀" },
        { q: "Who said, \"There's a snake in my boot\"?", c: ["Woody", "Buzz", "Hamm"], w: "Pull his string, and Woody will say it.", e: "🐍" },
        { q: "Stinky Pete likes to stay in his ___.", c: ["box", "lake", "tree"], w: "No kid ever got to play with him.", e: "📦" },
        { q: "When a kid comes in, the toys ___.", c: ["stop", "sing", "swim"], w: "Shh! The toys have to be still.", e: "🤫" },
        { q: "I ride on Bullseye. I have red hair. Who am I?", c: ["Jessie", "Rex", "Bonnie"], w: "Jessie can yell, \"Yee-haw!\"", e: "🤠" }
      ],
      [
        { r: "boot", p: ["👢", "📖", "🌙"], w: "Andy wrote his name on Woody's boot." },
        { r: "fork", p: ["🍴", "🌽", "🐴"], w: "Forky is part fork and part spoon." },
        { q: "To infinity and ___!", c: ["beyond", "behind", "bedtime"], w: "Buzz says it when he is ready to fly.", e: "🚀" },
        { q: "You've got a ___ in me.", c: ["friend", "fruit", "fright"], w: "It is the song from the start of Toy Story.", e: "🎵" },
        { q: "\"The ___!\" said the little green aliens.", c: ["claw", "straw", "crown"], w: "The claw picks who will go and who will stay.", e: "👽" },
        { q: "What does Forky think he is?", c: ["trash", "a king", "a truck"], w: "Bonnie knows that he is a toy.", e: "🗑️" },
        { q: "Who dressed up as a chicken?", c: ["Al", "Andy", "Woody"], w: "He has a store called Al's Toy Barn.", e: "🐔" },
        { q: "What does Lotso smell like?", c: ["strawberries", "socks", "soup"], w: "He smells sweet, but he is not sweet.", e: "🍓" },
        { q: "What kind of animal is Wheezy?", c: ["a penguin", "a parrot", "a pony"], w: "His squeaker broke, and then it got fixed.", e: "🐧" },
        { q: "Did Buzz know that he was a toy at first?", a: false, w: "He thought he was a real Space Ranger.", e: "🧑‍🚀" },
        { q: "I ride a motorcycle, and I come from Canada. Who am I?", c: ["Duke Caboom", "Hamm", "Slinky"], w: "He can crash, too!", e: "🏍️" },
        { q: "At the end of Toy Story 4, who does Woody stay with?", c: ["Bo Peep", "Andy", "Sid"], w: "They help lost toys find kids.", e: "🐑" },
        { q: "In Toy Story 5, Bonnie gets Lilypad. What is Lilypad?", c: ["a tablet", "a teapot", "a rabbit"], w: "Lilypad is a tablet that looks like a frog.", e: "🐸" },
        { q: "Who leads Bonnie's toys in Toy Story 5?", c: ["Jessie", "Hamm", "Forky"], w: "Jessie is the one in charge now.", e: "🤠" },
        { q: "A big box of Buzz toys fell in the sea. Where did they land?", c: ["on an island", "on the moon", "in a zoo"], w: "There were fifty of them!", e: "🏝️" },
        { q: "What kind of toys does Blaze have?", c: ["horses", "sharks", "trains"], w: "Blaze lives on a farm, and she loves animals.", e: "🐴" },
        { q: "Does Bonnie make a new friend in Toy Story 5?", a: true, w: "Her name is Blaze, and they play with toys together.", e: "👭" }
      ]
    ] },

    { id: "walle", name: "WALL-E", icon: "🤖", levels: [
      [
        { r: "bug", p: ["🐛", "🥤", "🚌"], w: "WALL-E has a pet bug." },
        { r: "bin", p: ["🗑️", "📌", "🐷"], w: "Get it in the bin, WALL-E." },
        { r: "hug", p: ["🫂", "☕", "🐛"], w: "Eve can hug WALL-E." },
        { q: "Is WALL-E a bot?", a: true, w: "WALL-E is a bot, and so is Eve.", e: "🤖" },
        { q: "Is Eve a cat?", a: false, w: "Eve is a bot, and she can fly.", e: "🥚" },
        { q: "Is WALL-E big?", a: false, w: "WALL-E is not big. He can be a box!", e: "📦" },
        { q: "Is the bug WALL-E's pal?", a: true, w: "The bug is his pet and his pal.", e: "🪳" },
        { q: "WALL-E is in love with ___.", c: ["Eve", "Mo", "a bus"], w: "WALL-E and Eve are in love.", e: "💙" },
        { q: "WALL-E can ___ up a can.", c: ["pick", "nap", "fox"], w: "He can pick up a lot.", e: "🥫" },
        { q: "WALL-E and Eve got on a big ___.", c: ["ship", "bun", "hen"], w: "Mo is on the ship.", e: "🚀" },
        { q: "I am a bot. I rub and rub to get rid of mud. Who am I?", c: ["Mo", "Eve", "WALL-E"], w: "Mo is mad at mud!", e: "🧽" }
      ],
      [
        { r: "plant", p: ["🌱", "✈️", "🍽️"], w: "WALL-E gave the plant to Eve." },
        { r: "cube", p: ["🧊", "🥤", "🛁"], w: "WALL-E can make trash into a cube." },
        { q: "Is Eve white?", a: true, w: "Eve is white, with blue eyes.", e: "🥚" },
        { q: "Did WALL-E live all alone?", a: true, w: "He had just one pal, the bug.", e: "🪳" },
        { q: "WALL-E ran over the bug. Was the bug OK?", a: true, w: "It popped right back up!", e: "🪳" },
        { q: "Is Mo a dog?", a: false, w: "Mo is a bot, and he likes to clean.", e: "🧽" },
        { q: "WALL-E wants to hold Eve's ___.", c: ["hand", "plate", "sled"], w: "He saw it in a film.", e: "🤝" },
        { q: "WALL-E gets his power from the ___.", c: ["sun", "milk", "mud"], w: "When he is low, he sits in the sun.", e: "☀️" },
        { q: "The big ship is in ___.", c: ["space", "a lake", "a cave"], w: "The name of the ship is the Axiom.", e: "🚀" },
        { q: "What did WALL-E and Eve do in space?", c: ["dance", "bake", "nap"], w: "They went around and around.", e: "💫" },
        { q: "I can fly. I came to find a plant. Who am I?", c: ["Eve", "Mo", "the bug"], w: "Eve did find a plant!", e: "🌱" }
      ],
      [
        { r: "chair", p: ["🪑", "💇", "🧀"], w: "The people on the ship ride in chairs all day." },
        { q: "WALL-E put the little plant in an old ___.", c: ["boot", "boat", "book"], w: "The boot was full of dirt, so the plant could grow.", e: "👢" },
        { q: "Why did the people leave Earth?", c: ["There was too much trash.", "It was too cold.", "They ran out of hats."], w: "WALL-E stayed and cleaned up for 700 years.", e: "🌍" },
        { q: "Does WALL-E like to watch an old movie?", a: true, w: "He loves the songs and the dancing.", e: "📺" },
        { q: "Auto looks like a ship's ___.", c: ["wheel", "whale", "window"], w: "He has one red eye in the middle.", e: "☸️" },
        { q: "Did Auto want the people to go home?", a: false, w: "He tried to get rid of the plant.", e: "🚫" },
        { q: "Who stood up and turned Auto off?", c: ["the captain", "the bug", "Mo"], w: "He got out of his chair and walked!", e: "🧑‍✈️" },
        { q: "What did the captain want to learn about?", c: ["Earth", "sharks", "trains"], w: "He stayed up late and asked about farms and the sea.", e: "🌍" },
        { q: "WALL-E is covered in dirt. Who tries to clean him up?", c: ["Mo", "Eve", "the captain"], w: "Mo follows the dirt all over the ship.", e: "🧽" },
        { q: "How did Eve fix WALL-E?", c: ["with new parts", "with glue", "with a spoon"], w: "She found the parts in his home.", e: "🔧" },
        { q: "WALL-E forgot Eve. What helped him remember?", c: ["holding her hand", "a loud horn", "a slice of pie"], w: "Then he said her name.", e: "🤝" },
        { q: "Did the people go back to Earth at the end?", a: true, w: "They began to plant a garden.", e: "🌱" }
      ]
    ] },

    { id: "lightyear", name: "Lightyear", icon: "🚀", levels: [
      [
        { r: "cat", p: ["🐱", "🎩", "🦇"], w: "Sox is a cat, and he is a bot." },
        { r: "rock", p: ["🪨", "🔒", "🧦"], w: "The ship hit a big rock." },
        { r: "pen", p: ["🖊️", "🐔", "🔟"], w: "Mo has a pen." },
        { q: "Is Zurg big?", a: true, w: "Zurg is big, and he is not a pal.", e: "😈" },
        { q: "Is Buzz a duck?", a: false, w: "Buzz is not a duck. He is a man.", e: "🧑‍🚀" },
        { q: "Is Izzy Buzz's pal?", a: true, w: "Izzy can help Buzz.", e: "🤝" },
        { q: "Is Sox bad?", a: false, w: "Sox is a pal to Buzz.", e: "🐱" },
        { q: "Sox is Buzz's ___.", c: ["cat", "hat", "bus"], w: "Sox can do a lot for Buzz.", e: "🐱" },
        { q: "Buzz has to fix the ___.", c: ["ship", "bun", "sock"], w: "The ship will not go.", e: "🚀" },
        { q: "Run, Buzz! It is a big ___!", c: ["bug", "bun", "bed"], w: "The big bugs are bad.", e: "🐛" },
        { q: "I am a cat. Buzz is my pal. Who am I?", c: ["Sox", "Mo", "Zurg"], w: "Sox is his cat.", e: "🐱" }
      ],
      [
        { r: "planet", p: ["🪐", "✈️", "🌱"], w: "The ship got stuck on a strange planet." },
        { r: "clock", p: ["🕐", "🔒", "🪨"], w: "Time is not the same for Buzz." },
        { q: "Can Sox speak?", a: true, w: "He can tell jokes, and he can help Buzz sleep.", e: "🐱" },
        { q: "Is Izzy scared of space?", a: true, w: "She is scared, but she is brave and jumps.", e: "🌌" },
        { q: "Did Buzz want help at first?", a: false, w: "He liked to do things alone. Then he got a team.", e: "🧑‍🚀" },
        { q: "Is Zurg nice to Buzz?", a: false, w: "Zurg sent his bots to get Buzz.", e: "🤖" },
        { q: "Izzy, Mo and Darby are Buzz's ___.", c: ["team", "lunch", "cake"], w: "They all help Buzz, and Sox helps too.", e: "🙌" },
        { q: "Long ___ grab at the ship.", c: ["vines", "limes", "bikes"], w: "The vines pull it down in the mud.", e: "🌿" },
        { q: "Buzz wants to get his crew ___.", c: ["home", "to bed", "wet"], w: "He will not stop until he can.", e: "🏠" },
        { q: "Buzz came back from space. His pals were ___.", c: ["old", "pink", "wet"], w: "Time went by so fast for them.", e: "👵" },
        { q: "I like my pen. I trip a lot, but I want to help. Who am I?", c: ["Mo", "Zurg", "Sox"], w: "Mo gets better and better.", e: "🖊️" }
      ],
      [
        { r: "robot", p: ["🤖", "🐰", "🌹"], w: "Zurg has a big ship full of robots." },
        { q: "What color is Sox?", c: ["orange and white", "black and blue", "pink and green"], w: "He is a robot cat, and he is Buzz's best helper.", e: "🐱" },
        { q: "In Lightyear, what is on the outside of a sandwich?", c: ["meat", "bread", "leaves"], w: "The bread is in the middle. What a mess!", e: "🥪" },
        { q: "Who is inside the Zurg suit?", c: ["an older Buzz", "a baby Sox", "Mo"], w: "What a surprise! He came back from the future.", e: "😮" },
        { q: "What is Buzz's job?", c: ["Space Ranger", "bus driver", "baker"], w: "He keeps a log of everything he does.", e: "🧑‍🚀" },
        { q: "Who is Izzy's grandmother?", c: ["Alisha", "Darby", "Bo Peep"], w: "Alisha was Buzz's best friend.", e: "👵" },
        { q: "Buzz flew for four minutes. How much time went by for his friends?", c: ["four years", "four seconds", "one night"], w: "Each time he came back, they were older.", e: "🕐" },
        { q: "What did Sox work on while Buzz was gone?", c: ["the right fuel", "a new hat", "a big cake"], w: "It took him more than sixty years!", e: "🧪" },
        { q: "Is Darby the youngest one on the team?", a: false, w: "Darby is the oldest, and she is tough.", e: "👵" },
        { q: "Does Buzz learn to ask his friends for help?", a: true, w: "He finds out that a team can do more than one person.", e: "🙌" },
        { q: "At the end, does Buzz get a new team of Space Rangers?", a: true, w: "Izzy, Mo, Darby and Sox all go with him.", e: "🚀" },
        { q: "A boy loved the movie Lightyear so much that he got a Buzz toy. Who was he?", c: ["Andy", "Sid", "Luke"], w: "He is the same Andy from Toy Story!", e: "🎁" }
      ]
    ] }
  ]
};
