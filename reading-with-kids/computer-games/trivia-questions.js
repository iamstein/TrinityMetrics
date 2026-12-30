// Questions for the Star Wars Trivia game: the first three movies, three
// levels each. The computer asks the question aloud, so the question can be
// harder than the answers, which are there for the child to read.
//
//   q    the question, as read aloud
//   c    the answers; the first is the right one, and the game shuffles them.
//        A name takes its picture from people; anything else starts with one
//   any  1 for a question about feelings or choices, where every answer earns
//        the star
//   w    a line to read and hear once it is answered. In level 3 it often
//        gives the name for the idea, such as mentor
window.TRIVIA = {
  people: {
    "Luke": "👱", "Leia": "👸", "Han": "🧑‍✈️", "Chewie": "🐻", "Yoda": "🟢", "Obi-Wan": "🧙", "Vader": "⚫",
    "R2-D2": "🤖", "C-3PO": "🟡", "Lando": "☁️", "Jabba": "🐌", "Boba Fett": "🪖", "Emperor": "⚡",
    "Ewoks": "🧸", "Jawas": "👀"
  },
  // How the computer should say names it would get wrong.
  sayAs: { "R2-D2": "R 2 D 2", "C-3PO": "C 3 P O", "Leia": "Laya", "Ewoks": "Ee wocks", "Jawas": "Jah wahs" },
  levels: [
    { name: "who and what", eg: "Who is Han's big, furry friend?" },
    { name: "the story", eg: "Who takes Han away?" },
    { name: "why, feelings and big ideas", eg: "Why does Luke throw his lightsaber away?" }
  ],
  movies: [
    { id: "hope", name: "Star Wars", icon: "⭐", levels: [
      [
        { q: "Who is Han's big, furry friend?", c: ["Chewie", "C-3PO", "Luke"], w: "Chewie is a Wookiee." },
        { q: "Who talks in beeps?", c: ["R2-D2", "Han", "Leia"], w: "C-3PO tells us what the beeps mean." },
        { q: "Who is the princess?", c: ["Leia", "Chewie", "R2-D2"], w: "Leia is a princess and a leader." },
        { q: "Which robot is gold?", c: ["C-3PO", "R2-D2", "Chewie"], w: "C-3PO is gold, and he worries a lot." },
        { q: "What color is Darth Vader's suit?", c: ["⚫ black", "🟠 orange", "🟣 purple"], w: "He is black from head to toe." },
        { q: "What is all over the planet where Luke grows up?", c: ["🏜️ sand", "❄️ snow", "🌊 water"], w: "His planet is called Tatooine." },
        { q: "How many suns does Luke's planet have?", c: ["2️⃣ two", "🔟 ten", "0️⃣ none"], w: "Luke watches both suns go down." },
        { q: "Who is the pilot of the Millennium Falcon?", c: ["Han", "R2-D2", "Vader"], w: "Han says his ship is very fast." },
        { q: "What does a Jedi fight with?", c: ["⚔️ a lightsaber", "🥄 a spoon", "🧹 a broom"], w: "Obi-Wan gives Luke his first one." },
        { q: "Who is the old Jedi who lives by himself in the desert?", c: ["Obi-Wan", "Leia", "Chewie"], w: "Luke knows him as old Ben." }
      ],
      [
        { q: "Leia hides a secret message. Who carries it?", c: ["R2-D2", "Chewie", "Han"], w: "The message is for Obi-Wan." },
        { q: "Who sells the two robots to Luke's uncle?", c: ["Jawas", "Ewoks", "Vader"], w: "Jawas are small, with brown hoods and bright eyes." },
        { q: "Why does Han say he will fly Luke and Obi-Wan?", c: ["💰 for money", "🍪 for cookies", "🎩 for a hat"], w: "At first, Han just wants to get paid." },
        { q: "What does the Death Star blow up?", c: ["🌍 a planet", "🎂 a cake", "⛵ a boat"], w: "It was Leia's home, called Alderaan." },
        { q: "What does Luke dress up as when he goes to save Leia?", c: ["🪖 a stormtrooper", "🐻 a bear", "🤡 a clown"], w: "Leia says he is a bit short for a stormtrooper!" },
        { q: "They jump down a chute to get away. What do they land in?", c: ["🗑️ trash", "❄️ snow", "🍮 pudding"], w: "Then the walls start to close in!" },
        { q: "Who does C-3PO tell R2-D2 to let win the game?", c: ["Chewie", "Vader", "Leia"], w: "Let the Wookiee win!" },
        { q: "Who comes back just in time to help Luke in the last battle?", c: ["Han", "Vader", "Jabba"], w: "Han and Chewie fly in out of the sun." },
        { q: "What does Leia give Luke and Han at the end?", c: ["🏅 medals", "🍕 pizza", "👟 shoes"], w: "Everyone claps for them." }
      ],
      [
        { q: "At the start, Luke is on a farm, and he wants to see more. Where do most hero stories start?", c: ["🏠 at home", "🏁 at the end", "🌙 on the moon"], w: "A hero starts out as a plain person at home." },
        { q: "Leia's message asks for help, and it starts the whole adventure. What is that called in a hero story?", c: ["📣 the call", "😴 the nap", "🎂 the cake"], w: "It is named the call to adventure." },
        { q: "Obi-Wan teaches Luke, and gives him a lightsaber. What do we call a wise teacher who helps a hero?", c: ["🧙 a mentor", "🐒 a monkey", "👶 a baby"], w: "A mentor is a teacher who helps a hero." },
        { q: "When Obi-Wan first asks Luke to come with him, what does Luke say?", c: ["🏠 I have to stay home", "🚀 Let's go now", "🍕 I want lunch"], w: "Lots of heroes say no at first. They have to choose to be brave." },
        { q: "Luke leaves home and flies to the stars. What is it like for him out there?", c: ["🌌 a new world", "🛏️ his own bed", "🏫 his school"], w: "In a hero story, this is when the hero crosses into a new world." },
        { q: "Han got his money, and he could have flown away. Why does he come back?", c: ["❤️ for his friends", "🎩 for his hat", "🗺️ he got lost"], w: "He learned to care about more than money." },
        { q: "At first Han thinks only of himself. In the end he helps. What does that show?", c: ["🌱 people can change", "🐌 ships are slow", "🌧️ it may rain"], w: "Luke is not the only one who grows in this story." },
        { q: "Why does Luke turn off his computer in the last battle?", c: ["✨ he trusts the Force", "😴 he is sleepy", "🔋 it is out of power"], w: "He hears Obi-Wan's voice, and he believes in himself." },
        { q: "Luke looks out at the two suns. How do you think he feels?", any: 1, c: ["😢 sad", "🌟 full of hope", "😐 bored"], w: "Tell why you think so. The music may give a clue." },
        { q: "If Obi-Wan asked you to come, what would you do?", any: 1, c: ["🚀 go right away", "😬 go, but be scared", "🏠 stay home"], w: "You can be scared and brave at the same time." }
      ]
    ] },
    { id: "empire", name: "The Empire Strikes Back", icon: "❄️", levels: [
      [
        { q: "Who teaches Luke in the swamp?", c: ["Yoda", "Vader", "Leia"], w: "Yoda has taught Jedi for 800 years." },
        { q: "What color is Yoda?", c: ["🟢 green", "🔵 blue", "🟣 purple"], w: "He is green, with big ears." },
        { q: "What is Han frozen in?", c: ["🧊 carbonite", "🍮 jelly", "🍫 chocolate"], w: "Han is frozen, but he is alive." },
        { q: "What is all over the planet Hoth?", c: ["❄️ snow", "🏜️ sand", "🌷 flowers"], w: "Brr! The rebels hide in a base made of ice." },
        { q: "Who is Luke's father?", c: ["Vader", "Han", "Yoda"], w: "Luke did not want it to be true." },
        { q: "Where is Lando's city?", c: ["☁️ in the clouds", "🌊 in the sea", "🌳 in a tree"], w: "It is called Cloud City." },
        { q: "Where does Yoda live?", c: ["🐸 in a swamp", "🏖️ on a beach", "🏰 in a castle"], w: "His small hut is in the mud." },
        { q: "Who tells Han, \"I love you\"?", c: ["Leia", "C-3PO", "Vader"], w: "Leia says it just before Han is frozen." },
        { q: "How many legs does a big snow walker have?", c: ["4️⃣ four", "1️⃣ one", "🔟 ten"], w: "It walks like a giant metal animal." },
        { q: "Who gets blasted to bits, and rides on Chewie's back?", c: ["C-3PO", "R2-D2", "Yoda"], w: "Chewie puts his head on backward!" }
      ],
      [
        { q: "What grabs Luke in the snow at the start?", c: ["👹 a snow monster", "🦆 a duck", "🐄 a cow"], w: "It is called a wampa. Luke gets away with the Force." },
        { q: "How does Luke's team trip a giant walker?", c: ["🪢 with a rope", "🍌 with a banana", "🧼 with soap"], w: "They fly around and around its legs with a cable." },
        { q: "The Falcon hides in a cave. What is the cave, really?", c: ["🐛 a giant worm", "👢 a big boot", "🫖 a teapot"], w: "They fly out just before its mouth shuts!" },
        { q: "What does Yoda lift out of the swamp with the Force?", c: ["🚀 Luke's ship", "🐸 a frog", "🛁 a bathtub"], w: "Luke says he can not believe it." },
        { q: "How does Han sneak away from the giant ship?", c: ["🗑️ with the trash", "🎈 with balloons", "🚲 on a bike"], w: "When the ship dumps its trash, the Falcon floats off with it." },
        { q: "Leia says, \"I love you.\" What does Han say?", c: ["😏 I know", "👋 Thank you", "🤔 Who, me?"], w: "That is just like Han." },
        { q: "Who takes Han away?", c: ["Boba Fett", "Yoda", "C-3PO"], w: "Boba Fett takes him to Jabba." },
        { q: "What does Luke lose in his fight with Vader?", c: ["✋ his hand", "👟 his shoe", "🎩 his hat"], w: "He gets a robot hand after that." },
        { q: "Luke calls out with the Force. Who hears him?", c: ["Leia", "Boba Fett", "Jabba"], w: "Leia turns the Falcon around to get him." }
      ],
      [
        { q: "Yoda is little, but he lifts a whole ship. What does that teach Luke?", c: ["💪 small can be strong", "🐘 big is best", "🤫 be quiet"], w: "You can't tell how strong someone is by their size." },
        { q: "Why can't Luke lift the ship by himself?", c: ["💭 he thinks he can't", "🥪 he needs lunch", "🧤 he has no gloves"], w: "Yoda says that is why he fails. He does not believe." },
        { q: "In the dark cave, Luke sees his own face in Vader's mask. What is he afraid of?", c: ["⚫ being like Vader", "🐸 frogs", "🌧️ rain"], w: "Sometimes the hero has to fight a fear inside." },
        { q: "Yoda wants Luke to stay and learn. Why does Luke leave?", c: ["❤️ to help his friends", "😴 to take a nap", "🏖️ to see the beach"], w: "He has a hard choice, and both sides have a good reason." },
        { q: "Lando tricks Han, and then he helps Leia. Why does he change?", c: ["😔 he knows it was wrong", "🎁 he gets a gift", "🎲 he loses a bet"], w: "It is hard to fix a mistake, but Lando tries." },
        { q: "Obi-Wan was Luke's first mentor. Who is the next one?", c: ["Yoda", "Vader", "Han"], w: "A hero can have more than one mentor. You can, too." },
        { q: "At the end, Han is gone and Luke is hurt. What part of a hero story is this?", c: ["🌑 the darkest part", "🎉 the party", "🏠 the start"], w: "Things look very bad, just before the hero gets up again." },
        { q: "How do you think Luke feels when Vader says, \"I am your father\"?", any: 1, c: ["😠 mad", "😢 sad", "😵 mixed up"], w: "He could feel all of them at once." },
        { q: "Would you stay with Yoda, or go help your friends?", any: 1, c: ["🟢 stay and learn", "🚀 go and help", "🤷 it is hard to pick"], w: "Yoda and Luke did not agree on this one." }
      ]
    ] },
    { id: "jedi", name: "Return of the Jedi", icon: "🌲", levels: [
      [
        { q: "Who are the small, furry ones who live in the forest?", c: ["Ewoks", "Jawas", "Jabba"], w: "They live on the forest moon of Endor." },
        { q: "Who looks like a giant slug?", c: ["Jabba", "Yoda", "Lando"], w: "He has a palace in the desert." },
        { q: "What color is Luke's new lightsaber?", c: ["🟢 green", "🟠 orange", "⚪ white"], w: "He made it himself." },
        { q: "Who is Luke's twin sister?", c: ["Leia", "Chewie", "C-3PO"], w: "Both of them can feel the Force." },
        { q: "Who do they save from Jabba?", c: ["Han", "Vader", "Obi-Wan"], w: "Han has been frozen, and at first he can't see." },
        { q: "Where do the Ewoks have their houses?", c: ["🌳 in the trees", "🌊 in the sea", "❄️ in the snow"], w: "They have bridges from tree to tree." },
        { q: "What do Luke and Leia ride through the forest?", c: ["🏍️ speeder bikes", "🐴 horses", "🛹 skateboards"], w: "Zoom! Watch out for the trees!" },
        { q: "Who does Luke help to take off his mask?", c: ["Vader", "Chewie", "Yoda"], w: "He wants to see Luke with his own eyes." },
        { q: "Who do the Ewoks think is a god?", c: ["C-3PO", "Han", "Leia"], w: "It is because he is so shiny." },
        { q: "Who is Darth Vader's boss?", c: ["Emperor", "Luke", "Jabba"], w: "The Emperor shoots lightning from his hands." }
      ],
      [
        { q: "Leia sneaks into Jabba's palace. What is she dressed as?", c: ["🪖 a bounty hunter", "🧸 an Ewok", "🤡 a clown"], w: "She takes off the helmet, and Han knows her voice." },
        { q: "What lives under Jabba's floor?", c: ["👹 a monster", "🐱 a kitten", "🐟 a fish"], w: "It is called a rancor, and Luke beats it." },
        { q: "What is at the bottom of the big pit in the sand?", c: ["🦷 a mouth with teeth", "💎 a box of gems", "🏊 a pool"], w: "It is called the Sarlacc." },
        { q: "How do the Ewoks catch Han, Luke and Chewie?", c: ["🕸️ in a net", "📦 in a box", "🫙 in a jar"], w: "Chewie smelled some meat, and it was a trap!" },
        { q: "What do they have to turn off on the forest moon?", c: ["🛡️ the shield", "📺 the TV", "⏰ the clock"], w: "The shield keeps the new Death Star safe." },
        { q: "What do the Ewoks fight with?", c: ["🪵 rocks and logs", "🍝 noodles", "🎈 balloons"], w: "Two big logs smash a walker flat!" },
        { q: "Who flies the Falcon in the last battle?", c: ["Lando", "Han", "Vader"], w: "Han lets Lando take his ship." },
        { q: "Who saves Luke from the Emperor?", c: ["Vader", "Chewie", "Lando"], w: "Vader picks the Emperor up and throws him down a deep shaft." },
        { q: "What happens in the forest at the very end?", c: ["🎉 a party", "🌧️ a storm", "🏁 a race"], w: "The Ewoks play drums on stormtrooper helmets." }
      ],
      [
        { q: "Luke could hurt Vader, but he throws his lightsaber away. Why?", c: ["🕊️ he won't be like Vader", "🏋️ it is too heavy", "🔋 it is broken"], w: "He wins by choosing not to fight." },
        { q: "What does Luke believe about his father?", c: ["❤️ some good is left", "🐟 he likes fish", "🎤 he can sing"], w: "Everyone else has given up on Vader, but not Luke." },
        { q: "Vader was bad for a long time, and then he does a good thing. What is that called?", c: ["🌅 redemption", "🏃 recess", "🍲 a recipe"], w: "Redemption means that a person turns back to good." },
        { q: "How can little Ewoks beat a big army?", c: ["🤝 they work together", "😴 they take a nap", "🎩 they wear hats"], w: "They help each other, and they know their forest." },
        { q: "Luke was a farm boy in the first movie. How is he different now?", c: ["🧘 calm and brave", "📏 much shorter", "🤖 he is a robot"], w: "The journey changes the hero." },
        { q: "A hero goes away, learns a lot, and comes back. What is the last part called?", c: ["🏡 the return", "🎂 the cake", "😴 the nap"], w: "It is right there in the name: Return of the Jedi!" },
        { q: "At the party, Luke sees three glowing ghosts. Who are they?", c: ["👻 teachers and dad", "🧸 three Ewoks", "🐌 Jabba's friends"], w: "Obi-Wan, Yoda and his father are smiling at him." },
        { q: "The Emperor tries to make Luke mad. What helps you when you get mad?", any: 1, c: ["🧘 a deep breath", "🗣️ a talk", "🚶 a walk"], w: "Luke stops, and he looks at his own hand. Then he calms down." },
        { q: "Vader did many bad things. Should Luke forgive him?", any: 1, c: ["👍 yes", "👎 no", "🤔 I am not sure"], w: "People who love the movie still talk about this." }
      ]
    ] }
  ]
};
