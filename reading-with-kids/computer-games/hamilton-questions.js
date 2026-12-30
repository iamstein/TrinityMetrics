// Questions for the Hamilton reading game, in six levels.
//
//   p  the people to show, each as a photo from the show and a painting
//   o  1 shows only one of the two, where the question is about it: a name
//      is the photo from the show, and a name with "*" is the painting
//   q  the question
//   c  the choices, for a multiple-choice question; the first is the right
//      one, and one starting with "@" is a person. Without c the answers
//      are Yes and No
//   a  the answer to a yes-or-no question: true or false. For either kind,
//      "?" means I don't know is the right answer
//   w  a line to read once it is answered; it is also the clue when the
//      child presses I don't know on a question that has an answer
//   n  0 leaves the names off the pictures, for "who is this?"
//   k  0 never offers I don't know, where it would be a fair answer too
window.HAMILTON = {
  people: {
    hamilton: "Hamilton", burr: "Burr", eliza: "Eliza", washington: "Washington",
    jefferson: "Jefferson", madison: "Madison", laurens: "Laurens", seabury: "Seabury"
  },
  names: ["Hamilton", "Hamilton's", "Skywalker", "Skywalker's", "Burr", "Eliza", "Eliza's", "Washington", "Jefferson", "Jefferson's",
          "Madison", "Laurens", "Seabury", "Lafayette", "Philip", "Angelica", "Peggy", "Hercules", "Mulligan"],
  levels: [
    { label: "1", name: "Short words", eg: "Has Hamilton got a hat?", qs: [
      { p: ["burr"], q: "Is this Burr?", a: true, w: "Yes, this is Burr.", n: 0 },
      { p: ["eliza"], q: "Is this Burr?", a: false, w: "This is Eliza.", n: 0 },
      { p: ["washington"], q: "Is this Washington?", a: true, w: "Yes, this is Washington.", n: 0 },
      { p: ["jefferson"], q: "Is this Hamilton?", a: false, w: "This is Jefferson.", n: 0 },
      { p: ["hamilton"], q: "Has Hamilton got a hat?", a: false, w: "He has no hat on." },
      { p: ["seabury"], q: "Has Seabury got a wig?", a: true, w: "It is a big wig." },
      { p: ["madison"], q: "Is Madison a man?", a: true, w: "Madison is a man." },
      { p: ["hamilton"], q: "Is Hamilton a pig?", a: false, w: "He is a man, not a pig." },
      { p: ["washington"], q: "Is Washington a big red bug?", a: false, w: "He is a man, not a bug." },
      { p: ["burr", "burr*"], q: "Has Burr got a cat on his leg?", a: "?", w: "We can not see his legs." },
      { p: ["laurens"], q: "Has Laurens got a bug in his hand?", a: "?", w: "We can not see his hand." },
      { p: ["eliza"], q: "Did Eliza nap in the sun?", a: "?", w: "We can not tell." },
      { p: ["madison"], q: "Did Madison have ham and eggs?", a: "?", w: "We can not tell." },
      { q: "Tap Burr.", c: ["@burr", "@eliza", "@jefferson"], w: "This is Burr." },
      { q: "Tap Eliza.", c: ["@eliza", "@hamilton", "@washington"], w: "This is Eliza." },
      { q: "Tap Hamilton.", c: ["@hamilton", "@burr", "@seabury"], w: "This is Hamilton." },
      { q: "Tap Washington.", c: ["@washington", "@jefferson", "@eliza"], w: "This is Washington." },
      { o: 1, q: "Tap the man in a wig.", c: ["@seabury", "@burr", "@laurens"], w: "Seabury has a big wig." }
    ] },
    { label: "2", name: "Short sentences", eg: "Did Hamilton get on a ship?", qs: [
      { p: ["hamilton"], q: "Did Hamilton get on a ship?", a: true, w: "He got on a ship to New York." },
      { p: ["washington"], q: "Was Washington a king?", a: false, w: "He was the first president, not a king." },
      { p: ["burr", "hamilton"], q: "Do Burr and Hamilton sing in the show?", a: true, w: "They sing a lot!" },
      { p: ["eliza", "hamilton"], q: "Did Eliza wed Hamilton?", a: true, w: "They wed in 1780." },
      { p: ["seabury"], q: "Did Seabury want to stop the king?", a: false, w: "Seabury was glad to have a king." },
      { p: ["eliza"], q: "Is Eliza a frog in a pond?", a: false, w: "Eliza is a person." },
      { o: 1, p: ["burr*"], q: "Is his coat black?", a: true, w: "His coat is black." },
      { p: ["jefferson"], q: "Can Jefferson jump to the moon?", a: false, w: "No one can jump that far." },
      { p: ["laurens"], q: "What is in his hand?", c: ["a drum", "a hat", "a map"], a: "?", w: "We can not see his hands." },
      { p: ["burr"], q: "What did Burr have for lunch?", c: ["fish", "ham", "an egg"], a: "?", w: "We can not tell from this." },
      { p: ["madison"], q: "Is Madison thinking of a duck?", a: "?", w: "We can not see what he thinks." },
      { p: ["eliza"], q: "Has Eliza got a ring on?", a: "?", w: "We can not see her hands." },
      { q: "Which one has a dress on?", c: ["@eliza", "@madison", "@seabury"], w: "Eliza has a dress on." },
      { o: 1, q: "Which man has lots of big black hair?", c: ["@jefferson", "@burr", "@seabury"], w: "Jefferson has the most hair." },
      { q: "Which one is Madison?", c: ["@madison", "@seabury", "@hamilton"], w: "This is Madison." },
      { q: "Which one is Laurens?", c: ["@laurens", "@washington", "@burr"], w: "This is Laurens." },
      { p: ["hamilton"], q: "Which of these did Hamilton not have?", c: ["a truck", "a desk", "a pen"], w: "There were no trucks back then." }
    ] },
    { label: "3", name: "Longer words", eg: "Did Hamilton like to write?", qs: [
      { p: ["hamilton"], q: "Did Hamilton like to write?", a: true, w: "He wrote letters, plans and essays, day and night." },
      { o: 1, p: ["seabury"], q: "Is his coat green?", a: false, w: "His coat is brown." },
      { p: ["jefferson"], q: "Did Jefferson have a phone?", a: false, w: "Phones came a long time after him." },
      { p: ["burr", "hamilton"], q: "Did Burr and Hamilton ride in a car?", a: false, w: "They rode on horses. There were no cars." },
      { p: ["hamilton"], q: "Did Hamilton grow up on an island?", a: true, w: "He grew up on islands in the Caribbean Sea." },
      { p: ["burr", "hamilton"], q: "Did Burr tell Hamilton to smile more?", a: true, w: "In the show, he tells him to talk less and smile more." },
      { o: 1, p: ["washington"], q: "What color is his coat?", c: ["blue", "green", "pink"], w: "His coat is blue and tan." },
      { o: 1, p: ["eliza*"], q: "Is this from the show, or is it a painting?", c: ["It is a painting.", "It is from the show."], w: "It is a painting. The show has real people on a stage." },
      { p: ["eliza", "hamilton"], q: "How many kids did Eliza and Hamilton have?", c: ["eight", "one", "three"], w: "They had eight kids! The first was Philip." },
      { o: 1, q: "Which man has a brown coat?", c: ["@seabury", "@washington", "@laurens"], w: "Seabury has the brown coat." },
      { o: 1, q: "Which one is a painting of Hamilton?", c: ["@hamilton*", "@hamilton", "@burr"], w: "The other two are from the show." },
      { q: "Who did Eliza marry?", c: ["@hamilton", "@burr", "@jefferson"], w: "Eliza married Hamilton." },
      { p: ["laurens"], q: "What is Laurens about to say?", c: ["\"Good day!\"", "\"Let's eat!\"", "\"Wait for me!\""], a: "?", w: "A picture can not tell us what he will say." },
      { o: 1, p: ["washington*"], q: "Did Washington eat cake on the day of this painting?", a: "?", w: "The painting does not tell us." },
      { p: ["madison"], q: "What game did Madison like best when he was five?", c: ["tag", "hide and seek", "jump rope"], a: "?", w: "The picture does not say, and it was a long time ago." },
      { o: 1, p: ["jefferson"], q: "Is it raining outside in this picture?", a: "?", w: "We can not see outside." }
    ] },
    { label: "4", name: "The show", eg: "What does Hamilton say he will not throw away?", qs: [
      { p: ["hamilton"], q: "What does Hamilton say he will not throw away?", c: ["his shot", "his hat", "his lunch"], w: "His shot means his chance to do something big." },
      { p: ["burr"], q: "What does Burr tell Hamilton to do?", c: ["talk less", "run faster", "eat more"], w: "Talk less, and smile more." },
      { p: ["jefferson"], q: "Jefferson comes home in the second half of the show. Where has he been?", c: ["France", "England", "the moon"], w: "He was in France, and he asks what he missed." },
      { p: ["eliza"], q: "Who are Eliza's sisters in the show?", c: ["Angelica and Peggy", "Anna and Elsa", "Martha and Betsy"], w: "Angelica, Eliza and Peggy are the Schuyler sisters." },
      { p: ["jefferson"], q: "Does the man who plays Jefferson play Lafayette too?", a: true, w: "He is Lafayette in the first half and Jefferson in the second." },
      { p: ["madison"], q: "Does the man who plays Madison play Hercules Mulligan too?", a: true, w: "He is Hercules Mulligan first, and then Madison." },
      { p: ["laurens"], q: "Who else does the man who plays Laurens play?", c: ["Philip, Hamilton's son", "King George", "Peggy"], w: "He is Laurens first, and then Philip." },
      { p: ["washington", "hamilton"], q: "What does Washington need Hamilton to be?", c: ["his right hand man", "his cook", "his painter"], w: "Hamilton helped him run the army." },
      { p: ["seabury"], q: "Whose side is Seabury on in his song?", c: ["the king's", "Hamilton's", "Burr's"], w: "Hamilton does not agree, and he talks right over him!" },
      { p: ["washington"], q: "What does Washington teach the country in his last song?", c: ["how to say goodbye", "how to dance", "how to cook"], w: "He stops being president and goes home." },
      { p: ["hamilton", "burr"], q: "Are Hamilton and Burr friends for the whole show?", a: false, w: "They start out as friends. At the end they fight a duel." },
      { p: ["jefferson", "hamilton"], q: "Do Jefferson and Hamilton agree in their rap battles?", a: false, w: "They argue about money and about helping France." },
      { o: 1, p: ["hamilton"], q: "The man in this picture wrote the show! What is his name?", c: ["Lin-Manuel Miranda", "George Washington", "Han Solo"], w: "Lin-Manuel Miranda wrote it, and he played Hamilton too.", n: 0 },
      { q: "Who sings first and starts to tell the story?", c: ["@burr", "@seabury", "@madison"], w: "Burr starts the show, and he tells us how it will end." },
      { q: "Who is left to tell Hamilton's story at the end?", c: ["@eliza", "@washington", "@laurens"], w: "Eliza lived a long life and told his story." },
      { o: 1, p: ["eliza"], q: "What did this actor eat before the show?", c: ["soup", "toast", "an apple"], a: "?", w: "The picture does not tell us." },
      { o: 1, p: ["seabury"], q: "Did this actor sneeze on stage that night?", a: "?", w: "Maybe he did, and maybe he did not! We can not tell." },
      { o: 1, p: ["burr"], q: "How many times did this actor practice before the first show?", c: ["ten times", "fifty times", "five hundred times"], a: "?", w: "It was a lot, but this does not tell us how many." }
    ] },
    { label: "5", name: "History", eg: "Who was the first president of the United States?", qs: [
      { q: "Who was the first president of the United States?", c: ["@washington*", "@jefferson*", "@hamilton*"], w: "Washington was first. Jefferson was third." },
      { q: "Who wrote most of the Declaration of Independence?", c: ["@jefferson*", "@burr*", "@seabury*"], w: "Jefferson wrote it in 1776." },
      { q: "Whose face is on the ten-dollar bill?", c: ["@hamilton*", "@madison*", "@laurens*"], w: "Hamilton is on the ten. Look at one and see!" },
      { q: "Whose face is on the one-dollar bill?", c: ["@washington*", "@burr*", "@madison*"], w: "Washington is on the one, and on the quarter too." },
      { q: "Three of these men became president. Who did not?", c: ["@hamilton*", "@washington*", "@jefferson*", "@madison*"], w: "Hamilton was never president." },
      { p: ["hamilton*", "washington*"], q: "What job did Washington give Hamilton?", c: ["taking care of the country's money", "being the king", "painting the White House"], w: "He was the first Secretary of the Treasury." },
      { p: ["hamilton*"], q: "Was Hamilton ever the president?", a: false, w: "He ran the Treasury, but he was never president." },
      { p: ["eliza*"], q: "What did Eliza help to start in New York?", c: ["a home for orphans", "a zoo", "a toy store"], w: "An orphan is a child whose parents have died. Eliza helped many of them." },
      { p: ["burr*", "jefferson*"], q: "What was Burr's job when Jefferson was president?", c: ["vice president", "general", "judge"], w: "He was the third vice president." },
      { p: ["madison*"], q: "Was Madison president before Washington?", a: false, w: "Madison was the fourth president." },
      { p: ["washington*"], q: "Did Washington's side win the war against the king?", a: true, w: "The war ended in 1783, and the United States was free." },
      { p: ["hamilton*", "burr*"], q: "Hamilton and Burr had the same kind of job. What was it?", c: ["They were lawyers.", "They were bakers.", "They were sailors."], w: "Once they even worked on the same side in court." },
      { p: ["seabury*"], q: "Did Seabury want America to break away from the king?", a: false, w: "He was a Loyalist, which means he was loyal to the king." },
      { p: ["washington*"], q: "How many times was Washington elected president?", c: ["two times", "one time", "ten times"], w: "He served two terms, which is eight years." },
      { p: ["jefferson*"], q: "What was Jefferson thinking about while he sat for a painting?", c: ["his garden", "his dinner", "his next book"], a: "?", w: "Nobody can tell what he was thinking." },
      { p: ["washington*"], q: "Was Washington's nose itchy when he was painted?", a: "?", w: "He may have had an itch, but a painting can not tell us!" },
      { p: ["hamilton*"], q: "What did Hamilton dream about on the ship to America?", c: ["his island", "a storm", "New York"], a: "?", w: "Nobody knows what he dreamed." }
    ] },
    { label: "6", name: "Big ideas", eg: "What year was Hamilton born?", qs: [
      { p: ["hamilton*", "madison*"], q: "Hamilton and Madison wrote essays to explain the new Constitution. Who else wrote some?", c: ["John Jay", "King George", "Aaron Burr"], w: "There were 85 essays, called the Federalist Papers. Hamilton wrote 51 of them." },
      { p: ["laurens*"], q: "Laurens believed that slavery was wrong. What did he want enslaved people to get if they fought in the army?", c: ["their freedom", "a horse", "a new coat"], w: "He asked again and again, but the leaders of his state said no." },
      { p: ["jefferson*"], q: "Jefferson wrote that all men are created equal, but he kept hundreds of people enslaved. Did his actions match his words?", a: false, w: "No. People can write something true and still do something very wrong." },
      { p: ["washington*"], q: "Washington could have run for president again. What did he choose to do after two terms?", c: ["go home to his farm", "become the king", "move to France"], w: "He showed that a leader can let someone else have a turn." },
      { p: ["hamilton", "jefferson", "madison"], q: "Hamilton, Jefferson and Madison made a deal at a dinner. Hamilton got his money plan. What did the other two get?", c: ["the capital city near Virginia", "a new ship", "a trip to France"], w: "That is why Washington, D.C. is where it is." },
      { p: ["burr"], q: "Burr was not in the room for that dinner. Did anyone write down every word that was said?", a: false, w: "Jefferson wrote about it later, but not every word.", k: 0 },
      { p: ["eliza*"], q: "Eliza lived for fifty years after Hamilton died. What did she do with his letters and papers?", c: ["She saved them.", "She sold them all.", "She threw them in the sea."], w: "We know a lot about Hamilton because Eliza saved his papers." },
      { p: ["hamilton*", "burr*"], q: "Hamilton and Burr fought their duel in 1804. What state was it in?", c: ["New Jersey", "Virginia", "Florida"], w: "They rowed across the river from New York to New Jersey." },
      { p: ["hamilton*", "burr*"], q: "In the duel, did Hamilton miss Burr on purpose?", a: "?", w: "Hamilton wrote that he planned to miss, but people still argue about what happened." },
      { p: ["hamilton*"], q: "What year was Hamilton born?", c: ["1755", "1757"], a: "?", w: "Nobody is sure! An old paper points to 1755, but Hamilton said 1757." },
      { p: ["eliza"], q: "What did Eliza write in her letters to Hamilton?", c: ["a poem", "a joke", "a secret"], a: "?", w: "Almost none of her letters are left, so we can not read them. In the show, she burns them." },
      { p: ["madison*"], q: "Why is Madison called the Father of the Constitution?", c: ["He did much of the planning for it.", "He had many children.", "He was the oldest man there."], w: "He came with a plan, and he took notes every day." },
      { p: ["hamilton", "hamilton*"], q: "The Hamilton in the show raps, but the real Hamilton never heard any rap. Why not?", c: ["Rap was invented much later.", "He did not like music.", "He was too busy writing."], w: "Rap began in New York in the 1970s, long after Hamilton lived there." },
      { p: ["burr", "hamilton"], q: "In the show, Hamilton rushes ahead. What does Burr sing that he is willing to do?", c: ["wait for it", "run away", "write it down"], w: "Burr waits for the right time. Hamilton never wants to wait." },
      { p: ["seabury*"], q: "Seabury was loyal to the king in the war. What did he become after it?", c: ["a bishop in a church", "a general", "the president"], w: "He stayed in America and was its first Episcopal bishop." },
      { q: "One of these men started as an orphan on an island and helped build a new country. Who was he?", c: ["@hamilton*", "@washington*", "@jefferson*"], w: "Hamilton came to New York with almost nothing." }
    ] }
  ]
};
