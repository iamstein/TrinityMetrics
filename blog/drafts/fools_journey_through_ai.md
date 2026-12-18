---
title: "The Fool's Journey Through AI in 2026"
description: "Seven tarot cards, from the Magician to the Fool, for the year AI changed how we think and work."
categories:
  - ai
  - pharmacometrics
---

<!-- Draft. Claims marked [check] need a source read before this moves to blog/posts. -->

<!--
STRUCTURE, set by Andy 2026-12-18. The sections below this comment were
drafted before it and need reorganizing into this order.

Title chosen by Andy: "The Fool's Journey Through AI in 2026".

1. The Magician (I): the power of the tools. Everything on the table, and
   for $20 a month you can make almost anything. Cognitive enabling.
2. The Hanged Man (XII): cognitive surrender. Handing over the thinking.
3. Death (XIII): the world is totally changing.
4. The Devil (XV): compulsion. Creating more and more because there seems
   to be no limit.
5. Temperance (XIV): standing in the center, paying attention, holding the
   tension between surrender and compulsion. (In the deck Temperance comes
   before the Devil; here it comes after. Andy: "it might not match
   perfectly." The post could say so.)
6. The World (XXI): finding meaning. The click of understanding, learning
   and teaching, music, the book flip.
7. The Fool (0): unplugging, breathing, being in the world, and not taking
   any of this too seriously. The Fool is numbered 0, so it is both where
   the journey starts and where it comes back to.
-->

AI is changing how much thinking we do ourselves. Researchers have started calling the danger *cognitive surrender*: accepting what the AI produces without the reasoning that would let you judge it [check: Shaw and Nave 2026, Wharton]. The worry is real, but surrender itself is old. People have surrendered skills to tools for as long as there have been tools, and most of the time we came out ahead. The problem is surrendering a skill and taking up nothing in its place.

## Surrender Is Old

We surrendered our memory to the book. Socrates complained that writing would make people forgetful, because they would rely on marks on a page instead of what they held in their own heads [check: Plato, *Phaedrus* 275a]. He was probably right. Few people today could recite a long poem from memory, and yet far more is open to us than to anyone who had to memorize what they knew.

We surrendered to the Industrial Revolution too, and gave up making most things by hand. But we did not surrender completely: we drew lines against pollution, against child labor, against unsafe work, at least to some extent. The surrender came with boundaries.

I've surrendered my ability to program, which I never really had. Building Belementary School, a set of music lessons for kids, I wrote almost none of the code. In return I explored far more than I could have otherwise. After a page on the harmonics of a plucked string and a struck bell, I asked what other harmonics I could hear, and a page appeared. That led to the theory of why some chords sound good together, and to a scaffold I could keep building on. An architect could learn how each brick, beam and pane of glass is made, or could focus on the building. I chose the building.

## Surrender Alone Loses

A student who uses ChatGPT to answer every test question has surrendered and put nothing in its place. They lose: the test measured nothing, and they learned nothing.

The same can happen to a modeler. A pharmacometrician who hands the whole analysis to an AI and passes the output along adds nothing to it. Soon the clinical lead will notice they can ask the AI directly, and take over the modeling themselves. I wrote about this in [The Bitter Lesson for Pharmacometricians](../../posts/2026-10-13-bitter-lesson-for-pharmacometricians/index.qmd): what keeps its value is scoping the work before it goes to an AI and validating what comes back.

So the question is what we take up in place of what we surrender. The answer will keep changing as the tools improve, so I doubt there is one answer. Here are two directions I'm working on.

## Uncertainty

When the AI does the building, the modeler can spend the time on what the model does not know. Which parameters are poorly identified, which assumptions drive the prediction, and how much would the decision change if they were wrong? Our [cheat sheet for model uncertainty assessment](https://zenodo.org/records/4409236) lays out that assessment step by step. I'd like to apply it to quantitative systems pharmacology (QSP) models, which carry many more parameters and assumptions than a typical population model, and where the uncertainty is the hardest part to see.

<!-- TODO: one paragraph, or a separate post, on the QSP application. -->

## Exploration

The second direction is exploration. AI makes it fast to simulate a trial, try a design, and change it. It can also go through the literature and come back with realistic numbers to put into the simulation.

Those numbers will have problems. The [Disease Landscape](../../../drug-development/disease-landscape.qmd) page lists US prevalence and mortality for about 200 diseases, gathered by Claude from the literature. When a separate agent rechecked each entry, roughly a third had a problem with a figure or how it was derived, and one figure was wrong. But if I had gathered those numbers myself, they would have had problems too, and I would have gathered far fewer of them. For exploration, that is fine. When a number is going to inform a real decision, that is when you apply validation.

So there is cognitive surrender, and there is also what I'd call cognitive enabling: giving up one skill so that you can do something you could not do before.

<!-- Andy: "enabling" or "discovery"? Your first note asked whether "discovery" was the right word. -->

## Compulsion

I'm less sure about this part. The other side of cognitive surrender may be a compulsion to work every moment. For $20 a month these tools can already do a great deal, and if that isn't enough there is a $100 plan. It feels like there is no limit, so there is a pull to always be doing more: one more page, one more analysis, one more agent running while I sleep.

Surrender gives up too much of the work. Compulsion takes on too much of it. Both need the same correction: judgment about when to hand something over, when to keep working, and when to step back.

## Three Cards

I love the tarot's version of this. Three cards sit next to each other in the major arcana.

**The Hanged Man (XII)** hangs upside down from a tree by one foot, and looks calm about it. The card means surrender: letting go, giving up control, and seeing the world from a new angle as a result.

**Death (XIII)** usually stands for an ending, something that has to close so that something else can begin. The skill we surrendered is gone, and the job we used to do in a particular way is over.

**Temperance (XIV)** shows an angel pouring water from one cup into another, with one foot on land and one in water. It is about mixing: combining two things into something neither was alone.

The order is what I like. Surrender, then an ending, then a new mixture. The student and the modeler in the examples above stopped at the second card. The danger lies in stopping at Death, short of Temperance, where what we gave up is mixed with what we take on: our judgment with the machine's speed.

Temperance is also the right name for the correction to compulsion. Its angel measures what goes from one cup to the other, and how much: what to surrender, what to keep doing, and when to stop.

## The Rest of the Journey

The major arcana is often laid out as a journey in three rows of seven cards, with the Fool (0) as the traveler [check: Pollack, *Seventy-Eight Degrees of Wisdom*]. The three cards above end the second row. The third row begins with two harder cards before it reaches the World (XXI), where the journey is complete.

**The Devil (XV)** shows two people chained to a pedestal. The chains are loose around their necks, and they could lift them off. The card stands for compulsion and addiction, which is where the previous section ends up.

**The Tower (XVI)** shows lightning striking a tower and people falling from it. It is the fall: a crisis that knocks down what was built on a false foundation. I don't know what the Tower will be for AI, or for drug development. A model nobody could check that informs a bad decision is one candidate.

After the Tower come the Star (hope), the Moon, the Sun, Judgement, and finally the World. If the tarot is any guide, the World is reached only by passing through the Tower.

<!-- Andy: this may be bigger than one post. A series, one post per stage of the journey, is an option: surrender (Hanged Man), ending (Death), mixing (Temperance), compulsion (Devil), crisis (Tower). -->

## Open Questions

- At what point does the architect who never learned how steel is made get lost? Are we already?
- What boundaries, like the ones we drew against pollution, should we draw now?
- What do new pharmacometricians need to learn by hand before they can judge what an AI builds?
- How do we tell productive work from compulsion when the tools never tire?

## Ideas to Work In

Added 2026-12-18, from conversation, not yet drafted:

- Mathematicians surrendering proofs to AI and to formal proof checkers. How does their journey compare with the modeler's?
- The person at Anthropic who is proving everything: compulsion that is productive. (Who? Find the name and source.)
- Standing at the center of all of it, between surrender and compulsion, and working out what is truly important, then working toward that.
- Maybe what we take up in place of what we surrender is building human understanding.
- It has to rest on the joy we felt as kids, or as PhD students: the click of understanding. That click is what it is all for, and the bots can't replace it. Some people describe it as almost an orgasm. It is part of what it means to be human and alive. (Possible ending for the post.)
- Holding the tension between the two poles. Surrender leaves time and capacity free, so you feel pulled to do more and more: you feel dumber and take on more at the same time, which is a strange state to be in. The work is to sit in that tension, remember what it means to be human and where you find meaning, and then choose what to do. My choice: I love learning and teaching, and I love music even though I'm not an accomplished musician. There is so much creative force available that I've been building these websites. (Possible frame for the whole post: surrender and compulsion as the two poles, Temperance as holding the tension, the click as the reason.)
- Unplugging from it all: remembering to breathe and be in the world. Holding the tension between compulsive creation and cognitive offloading is one part; stepping away from the screens altogether is another. (Andy wants this in the post. Card: the Fool, see the structure at the top.)
- An example of the click I'm still chasing: the book flipping problem. (Andy: is this the tennis racket theorem, where a book tossed about its middle axis flips over unexpectedly? Confirm.) A friend from college never understood it, and I never did either, but I liked trying to understand it better and teach it to him. Doing that over and over again, and sharing it with my daughter and the people in my communities, would be a happy life.

---

## Original Notes

In so many ways, AI offers both tremendous promise and danger, and an area I've recently seen it is in the concept of cognitive surrender vs cognitive discovery?  (Should it be called discovery?)

Like in creating belementary school I surrender so much.  So much codin gand all that.  But then, I discovered so much too.  Like I created the string and bell harmonic page and then I'm like what other cool harmonics and it did it.  Then I'm like oh yeah, there's a whole theory of how chords sound good together.  I can build this whole scaffold.  like an architect could learn how each brick is made.  How steel is made.  How copper is made.  How glass is made.  Or he could focus on the overall building.  At what point do you get lost.  Are we already lost?
