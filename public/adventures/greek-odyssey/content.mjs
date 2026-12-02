// All story, quest and history data for Greek Odyssey. Kept free of rendering code so it can be tested.

export const SCROLL_QUESTS = ["q_olympus", "q_democracy", "q_thinkers", "q_alphabet", "q_army", "q_sparta", "q_minoan", "q_mycenae"];
export const BRONZE_AGE_SCROLLS = 3;

export const RANKS = [
  { kleos: 0, title: "Wanderer" },
  { kleos: 120, title: "Student of Clio" },
  { kleos: 300, title: "Scholar" },
  { kleos: 520, title: "Champion of the Agora" },
  { kleos: 760, title: "Hero of Hellas" },
];

export const REGIONS = [
  { id: "hub", name: "Clio's Grove", x: 0, z: 4, r: 15 },
  { id: "acropolis", name: "Acropolis of Athens", x: 0, z: -72, r: 26 },
  { id: "pnyx", name: "The Pnyx", x: -46, z: -43, r: 15 },
  { id: "stoa", name: "Stoa of Thinkers", x: 49, z: -42, r: 17 },
  { id: "school", name: "Scribe School", x: -34, z: 14, r: 10 },
  { id: "camp", name: "Hoplite Camp", x: -82, z: -4, r: 15 },
  { id: "sparta", name: "Sparta", x: -66, z: 40, r: 16 },
  { id: "harbor", name: "Harbor of Piraeus", x: 14, z: 52, r: 12 },
  { id: "stadium", name: "The Stadion", x: 60, z: 6, r: 14 },
  { id: "mycenae", name: "Mycenae", x: 74, z: 32, r: 16, bronzeAge: true },
  { id: "crete", name: "Knossos, Crete", x: 0, z: 104, r: 26, bronzeAge: true },
];

export const ITEMS = {
  lyre_of_time: { name: "Clio's Time Lyre", text: "Lets you hear echoes of people from many centuries." },
  laurel: { name: "Laurel wreath", text: "Worn on your head. Laurel was sacred to Apollo; victors at the Pythian Games won laurel crowns.", wear: true },
  owl: { name: "Little owl companion", text: "The owl was a symbol of Athena and of Athens.", wear: true },
  wax_tablet: { name: "Wax tablet and stylus", text: "Greek students practised letters on wax-covered boards." },
  helmet: { name: "Corinthian helmet and aspis", text: "Hoplite gear. You now wear a crested helmet and carry a round shield.", wear: true },
  red_cloak: { name: "Spartan red cloak", text: "Spartan soldiers were known for red cloaks.", wear: true },
  fresco: { name: "Bull-leaper fresco copy", text: "A painted copy of the famous Knossos fresco." },
  linear_b: { name: "Linear B tablet cast", text: "A cast of the 'tripod' tablet that helped confirm the decipherment." },
  sandals: { name: "Runner's sandals", text: "You run faster. (Real stadion runners actually raced barefoot!)", wear: true },
  purple_cloak: { name: "Tyrian purple cloak", text: "Purple dye from murex sea snails was precious and costly.", wear: true },
  lyre: { name: "Tortoiseshell lyre", text: "Carried on your back. The lyre accompanied poetry and song.", wear: true },
};

export const CODEX = [
  { id: "clio", title: "Clio, Muse of History", tag: "Myth", era: "Mythology", text: "In Greek myth the nine Muses inspired the arts. Clio was the Muse of history. In this game she is your guide, but the Muses were stories, not historical people." },
  { id: "time_echoes", title: "People from different centuries", tag: "Game note", era: "c. 3000 BCE – 415 CE", text: "This game lets you meet people who never lived at the same time. Minoan Crete flourished more than 1,000 years before Socrates. Every character shows their era and whether they are real, fictional or mythical." },
  { id: "olympians", title: "The Twelve Olympians", tag: "Myth", era: "Mythology", text: "Greeks told stories of gods who lived on Mount Olympus. Lists of 'the Twelve' varied: Dionysus sometimes replaced Hestia, goddess of the hearth. Greeks honored gods with sacrifices, festivals, prayers and temples." },
  { id: "god_zeus", title: "Zeus", tag: "Myth", era: "Mythology", text: "King of the gods, god of the sky and thunder. Symbols: thunderbolt and eagle. His great sanctuary was at Olympia, where the Olympic Games were held in his honor." },
  { id: "god_hera", title: "Hera", tag: "Myth", era: "Mythology", text: "Queen of the gods and goddess of marriage and family. Symbols: peacock, cow and crown. The early temple of Hera at Olympia is one of the oldest known Greek temples." },
  { id: "god_poseidon", title: "Poseidon", tag: "Myth", era: "Mythology", text: "God of the sea, earthquakes and horses. Symbol: the trident. Sailors prayed to him for safe voyages." },
  { id: "god_athena", title: "Athena", tag: "Myth", era: "Mythology", text: "Goddess of wisdom, crafts and battle strategy and protector of Athens. Symbols: owl and olive tree. The Parthenon, built 447–432 BCE, was her temple." },
  { id: "god_demeter", title: "Demeter", tag: "Myth", era: "Mythology", text: "Goddess of grain and the harvest. The myth of her daughter Persephone, who spends part of each year in the underworld, explained the seasons." },
  { id: "god_apollo", title: "Apollo", tag: "Myth", era: "Mythology", text: "God of music, prophecy, healing and light. Symbols: lyre and laurel. People traveled to his oracle at Delphi to ask questions about the future." },
  { id: "god_artemis", title: "Artemis", tag: "Myth", era: "Mythology", text: "Apollo's twin sister, goddess of the hunt, wild animals and the moon. Symbols: bow and deer." },
  { id: "god_ares", title: "Ares", tag: "Myth", era: "Mythology", text: "God of war's violence and courage. Athenians usually preferred Athena, who stood for clever strategy rather than raw fury." },
  { id: "god_aphrodite", title: "Aphrodite", tag: "Myth", era: "Mythology", text: "Goddess of love and beauty. Symbols: dove and rose. One myth says she was born from the sea foam." },
  { id: "god_hermes", title: "Hermes", tag: "Myth", era: "Mythology", text: "Messenger of the gods, protector of travelers, merchants and thieves. Symbols: winged sandals and the caduceus staff." },
  { id: "god_hephaestus", title: "Hephaestus", tag: "Myth", era: "Mythology", text: "God of fire, metalworking and the forge. Myths say he made armor for heroes and the gods' thrones." },
  { id: "god_dionysus", title: "Dionysus", tag: "Myth", era: "Mythology", text: "God of wine, celebration and theater. Athenian drama competitions were held at his festival, the City Dionysia." },
  { id: "athena_contest", title: "Athena and Poseidon's contest", tag: "Myth", era: "Mythology", text: "In the myth, Poseidon struck the Acropolis and made a salty spring; Athena planted the first olive tree. The people chose the olive, so the city was named Athens. Olive oil really was vital to Athens' economy." },
  { id: "parthenon", title: "The Parthenon", tag: "History", era: "447–432 BCE", text: "A marble temple to Athena Parthenos built under Pericles. Inside stood Pheidias's huge statue of Athena made of gold and ivory. The building was later a church, a mosque and a gunpowder store; an explosion in 1687 badly damaged it." },
  { id: "democracy", title: "Athenian democracy", tag: "History", era: "from 508/507 BCE", text: "Demokratia means 'power of the people' (demos + kratos). After Cleisthenes' reforms in 508/507 BCE, citizens met in the Assembly on the Pnyx hill to debate and vote by show of hands. It was direct democracy: citizens voted themselves instead of electing representatives." },
  { id: "citizens", title: "Who could vote?", tag: "History", era: "5th–4th c. BCE", text: "Only adult male Athenian citizens could vote. Women, enslaved people and metics (free foreigners living in Athens) were excluded, so only a minority of residents had political rights." },
  { id: "lot", title: "Choosing by lot", tag: "History", era: "5th–4th c. BCE", text: "Athenians chose most officials and jurors by lottery. The Council of 500 was chosen by lot each year. A stone device called a kleroterion randomly picked jurors. Lot gave ordinary citizens a turn and made bribery harder." },
  { id: "ostracism", title: "Ostracism", tag: "History", era: "c. 487–417 BCE", text: "Once a year citizens could vote to exile one powerful person for ten years by scratching a name on a pottery shard (ostrakon). The person kept their property and citizenship. Thousands of real ostraka have been found, including some naming Themistocles." },
  { id: "pericles", title: "Pericles", tag: "History", era: "c. 495–429 BCE", text: "A leading Athenian general and speaker. He supported the Parthenon building program and pay for jurors so poorer citizens could serve. He died in the plague during the war with Sparta." },
  { id: "socrates", title: "Socrates", tag: "History", era: "c. 470–399 BCE", text: "An Athenian philosopher who questioned people about ideas such as justice and courage. He wrote nothing; we know him through Plato, Xenophon and others. In 399 BCE an Athenian jury sentenced him to death by drinking hemlock." },
  { id: "plato", title: "Plato and the Cave", tag: "History", era: "c. 428–348 BCE", text: "Socrates' student. He founded the Academy in Athens. In his Republic, prisoners in a cave mistake shadows for reality. The story asks how we can know what is truly real." },
  { id: "aristotle", title: "Aristotle", tag: "History", era: "384–322 BCE", text: "Plato's student and tutor to Alexander the Great. He founded the Lyceum and studied logic, politics and animals, carefully observing and classifying living things. He noticed that dolphins breathe air and nurse their young." },
  { id: "pythagoras", title: "Pythagoras", tag: "History & legend", era: "c. 570–495 BCE", text: "Leader of a community in southern Italy that studied numbers and music. The theorem a² + b² = c² carries his name, but Babylonian mathematicians used the relationship more than 1,000 years earlier. Many stories about him are legends." },
  { id: "euclid", title: "Euclid", tag: "History", era: "fl. c. 300 BCE", text: "A mathematician in Alexandria, Egypt. His Elements organised geometry by proving each idea from a few basic statements. It was used as a textbook for over 2,000 years." },
  { id: "archimedes", title: "Archimedes", tag: "History & legend", era: "c. 287–212 BCE", text: "A mathematician and engineer from Syracuse in Sicily. He studied levers, buoyancy and estimated pi. The bathtub 'Eureka!' story was written about two centuries later and may be a legend, but the density idea it describes is real." },
  { id: "eratosthenes", title: "Eratosthenes measures Earth", tag: "History", era: "c. 276–194 BCE", text: "Librarian at Alexandria. Shadows showed the Sun was 7.2° (1/50 of a circle) lower at Alexandria than at Syene. Multiplying the 5,000 stadia between them by 50 gave about 250,000 stadia, close to Earth's real circumference." },
  { id: "alphabet", title: "The Greek alphabet", tag: "History", era: "c. 8th c. BCE", text: "Greeks adapted the Phoenician alphabet. They turned some Phoenician consonant signs into vowels, such as aleph becoming alpha. Phoenician did not normally write vowels, so Greek became one of the first alphabets to write them regularly. The word 'alphabet' comes from alpha + beta." },
  { id: "letters_today", title: "Greek letters today", tag: "History", era: "Today", text: "Scientists and mathematicians still use Greek letters: π (pi) for circles, Δ (delta) for change, Σ (sigma) for sums and Ω (omega) for electrical resistance. The Latin and Cyrillic alphabets developed from the Greek alphabet." },
  { id: "hoplites", title: "Hoplites", tag: "History", era: "c. 700–300 BCE", text: "Citizen soldiers who usually paid for their own armor: a bronze helmet, a large round shield called an aspis, and a spear called a dory about 2–3 meters long. Many were farmers rather than full-time soldiers." },
  { id: "phalanx", title: "The phalanx", tag: "History", era: "c. 700–300 BCE", text: "Hoplites stood shoulder to shoulder in rows, often eight deep. Each shield partly covered the man to the left, so the formation only worked if everyone held the line together." },
  { id: "marathon", title: "Battle of Marathon", tag: "History & legend", era: "490 BCE", text: "Athenians and Plataeans defeated a Persian invasion force at Marathon. Herodotus says a runner, Pheidippides, ran to Sparta for help. The story of a runner dying after reaching Athens appears much later and inspired the modern marathon race." },
  { id: "salamis", title: "Battle of Salamis and triremes", tag: "History", era: "480 BCE", text: "Themistocles persuaded Athens to build a fleet of triremes, fast warships rowed by about 170 rowers in three levels. At Salamis the Greek fleet defeated the larger Persian navy in narrow waters. Many rowers were poorer citizens, which gave them a stronger voice in democracy." },
  { id: "thermopylae", title: "Thermopylae", tag: "History", era: "480 BCE", text: "King Leonidas of Sparta led a few thousand Greeks, including 300 Spartans, to hold a narrow pass against the Persian army. They were defeated after being outflanked, but their stand became famous." },
  { id: "sparta_govt", title: "Sparta's government", tag: "History", era: "c. 7th–4th c. BCE", text: "Sparta had two kings at once from two royal families, a council of elders called the Gerousia, five ephors elected every year, and an assembly of citizens. Greeks credited the laws to Lycurgus, who may be legendary." },
  { id: "agoge", title: "The agoge", tag: "History", era: "c. 6th–4th c. BCE", text: "From about age seven, Spartan boys from citizen families trained in groups. They learned endurance, fighting, obedience, singing and dancing. Spartan girls also exercised and raced, unusual in Greece." },
  { id: "helots", title: "Helots", tag: "History", era: "c. 8th–2nd c. BCE", text: "Helots were people forced to farm Spartan land and hand over part of the harvest. They greatly outnumbered Spartan citizens. Sparta's soldier lifestyle depended on their forced labor, and Spartans feared helot revolts and treated them harshly." },
  { id: "spartan_women", title: "Spartan women", tag: "History", era: "c. 6th–4th c. BCE", text: "Spartan women could own and inherit land and ran households while men trained. Queen Gorgo, daughter of King Cleomenes I and wife of Leonidas, is famous for clever, short sayings." },
  { id: "laconic", title: "Laconic speech", tag: "History & legend", era: "4th c. BCE", text: "Spartans from Laconia were famous for very short replies. According to Plutarch, Philip II of Macedon warned, 'If I invade Laconia, I will destroy you.' The Spartans answered: 'If.'" },
  { id: "olympics", title: "The ancient Olympic Games", tag: "History", era: "from 776 BCE (traditional date)", text: "Held every four years at Olympia in honor of Zeus. The oldest event was the stadion, a sprint of about 192 meters. Competitors were free Greek men; women had separate games honoring Hera." },
  { id: "milo", title: "Milo of Croton", tag: "History & legend", era: "6th c. BCE", text: "A famous wrestler who won at Olympia several times. Later writers told legends that he trained by carrying a calf every day until it became a bull." },
  { id: "minoans", title: "The Minoans", tag: "Archaeology", era: "c. 3000–1100 BCE", text: "A Bronze Age civilization on Crete that built palaces like Knossos, traded across the sea and painted bright frescoes. We do not know what they called themselves; archaeologist Arthur Evans named them after the mythical King Minos." },
  { id: "linear_a", title: "Linear A", tag: "Archaeology", era: "c. 1800–1450 BCE", text: "The Minoan writing system. Scholars can sound out many signs using Linear B, but the language is still unknown, so Linear A remains undeciphered." },
  { id: "bull_leaping", title: "Bull-leaping", tag: "Archaeology", era: "c. 1600–1450 BCE", text: "Frescoes from Knossos show acrobats grabbing horns and flipping over charging bulls. We do not know exactly how it was done or what it meant, though it may have been part of rituals." },
  { id: "minotaur", title: "The Labyrinth and the Minotaur", tag: "Myth", era: "Mythology", text: "In the myth, King Minos kept the half-bull Minotaur in a Labyrinth until Theseus killed it, guided by Ariadne's thread. Some scholars connect the word labyrinth with the labrys, a double axe symbol found at Knossos." },
  { id: "evans", title: "Arthur Evans at Knossos", tag: "Archaeology", era: "1900 CE onward", text: "Evans excavated Knossos from 1900. He rebuilt parts of the palace in reinforced concrete and repainted frescoes. Those reconstructions help visitors imagine the palace, but scholars debate how accurate they are." },
  { id: "thera", title: "The Thera eruption", tag: "Archaeology", era: "c. 1600 BCE", text: "A huge volcanic eruption on the island of Thera (Santorini) buried the Minoan-style town of Akrotiri. The Minoan palaces carried on afterward; Mycenaean Greeks gained control of Knossos around 1450 BCE." },
  { id: "mycenaeans", title: "The Mycenaeans", tag: "Archaeology", era: "c. 1600–1100 BCE", text: "The first Greek-speaking civilization. Rulers called a wanax controlled palaces at Mycenae, Pylos and elsewhere, organizing farming, crafts and trade. Later Greek myths about Agamemnon and the Trojan War are set in this age." },
  { id: "linear_b", title: "Linear B", tag: "Archaeology", era: "c. 1450–1200 BCE", text: "A syllabic script: most signs stand for a syllable like 'ko' or 'ti'. Michael Ventris deciphered it in 1952 and showed it wrote an early form of Greek. Most tablets are palace records of goods such as sheep, wool, chariots and pots." },
  { id: "lion_gate", title: "The Lion Gate", tag: "Archaeology", era: "c. 1250 BCE", text: "The main entrance to the citadel of Mycenae. Two carved lions (their heads are now missing) stand above the lintel, one of the largest monumental sculptures from Bronze Age Europe." },
  { id: "cyclopean", title: "Cyclopean walls", tag: "Archaeology & myth", era: "c. 1350–1200 BCE", text: "Mycenaean walls made of huge, roughly shaped stones. Later Greeks thought only the giant Cyclopes could have lifted them, which is how they got their name." },
  { id: "schliemann", title: "Schliemann and the gold mask", tag: "Archaeology", era: "1876 CE", text: "Heinrich Schliemann dug at Mycenae in 1876 and found royal shaft graves full of gold. He linked a gold mask to Agamemnon, but it dates to about 1550–1500 BCE, centuries before any Trojan War could have happened. His methods also damaged parts of sites." },
  { id: "collapse", title: "The Bronze Age collapse", tag: "Archaeology", era: "c. 1200–1100 BCE", text: "Mycenaean palaces were destroyed or abandoned. Possible causes include warfare, earthquakes, drought and broken trade networks. Linear B stopped being used, and Greeks did not write again until they adopted the alphabet centuries later." },
  { id: "coins", title: "Owl coins", tag: "History", era: "5th c. BCE", text: "Athens' silver tetradrachm showed Athena on one side and her owl on the other. Silver from the Laurion mines paid for these coins and helped fund Athens' fleet." },
  { id: "purple", title: "Tyrian purple", tag: "History", era: "Ancient Mediterranean", text: "A precious dye made from thousands of murex sea snails, famously produced by the Phoenicians. Purple cloth became a sign of wealth and power." },
];

const visualGod = (color, extra) => ({ statue: true, color, ...extra });
const stop = "end";

function godStatue(id, name, x, z, intro, story, look) {
  return {
    id: `statue_${id}`, kind: "statue", name: `Statue of ${name}`, title: `Olympian god`, era: "Myth", region: "acropolis", x, z, look,
    objective: { quest: "q_olympus", once: `god_${id}` },
    nodes: {
      start: { text: intro, effects: [{ learn: `god_${id}` }, { progress: "q_olympus.gods", once: `god_${id}` }], choices: [{ label: "Tell me a story about you.", next: "story" }, { label: "Thank you.", next: stop }] },
      story: { text: story, choices: [{ label: "I'll remember that.", next: stop }] },
    },
  };
}

// Rotate the right answer through a fixed, balanced pattern so it isn't always option 1 but never moves between visits.
const ANSWER_SLOTS = [2, 0, 1, 0, 2, 1];
let quizCount = 0;
function placeCorrect(correct, wrongs) {
  const choices = [...wrongs];
  choices.splice(ANSWER_SLOTS[quizCount++ % ANSWER_SLOTS.length] % (wrongs.length + 1), 0, correct);
  return choices;
}

function quiz(question, correctLabel, wrongs, onCorrect, explain) {
  // Builds a question node plus a retry node; wrong answers explain and send you back.
  return {
    q: { text: question, choices: placeCorrect({ label: correctLabel, next: onCorrect, correct: true }, wrongs.map(label => ({ label, next: "__wrong" }))) },
    wrong: { text: explain, choices: [{ label: "Let me try again.", next: "__q" }] },
  };
}

function withQuiz(nodes, key, ...args) {
  const built = quiz(...args);
  built.q.choices = built.q.choices.map(choice => ({ ...choice, next: choice.next === "__wrong" ? `${key}_wrong` : choice.next }));
  built.wrong.choices = [{ label: "Let me try again.", next: key }];
  nodes[key] = built.q;
  nodes[`${key}_wrong`] = built.wrong;
  return nodes;
}

const clioNodes = {
  start: {
    text: "Welcome, traveler! I am Clio, Muse of History. Disaster! My Time Lyre snapped a string and eight scrolls of Greek history scattered across the ages. Without them, people will forget how the Greeks lived, thought and argued.",
    effects: [{ learn: "clio" }],
    choices: [{ label: "How can I help?", next: "explain" }, { label: "Wait—are you real?", next: "real" }],
  },
  real: { text: "I am a Muse from Greek mythology—a story, not a historical person. But the scrolls hold real history. Every echo you meet will tell you if they are a real person, a fictional character, or a myth.", choices: [{ label: "Got it. How can I help?", next: "explain" }] },
  explain: {
    text: "My lyre lets you meet echoes of people from many centuries at once. Socrates never met a Minoan bull-leaper—they lived over a thousand years apart! Find people with a gold ! above their heads. Help them and they will return a scroll.",
    effects: [{ learn: "time_echoes" }],
    choices: [{ label: "I accept the quest!", next: "accepted", effects: [{ start: "q_main" }, { give: "lyre_of_time" }] }],
  },
  accepted: { text: "Wonderful! Try the Acropolis to the north, the Scribe School to the west, or the Pnyx where Athenians voted. After you recover three scrolls, the time-mist over the Bronze Age will lift: the ship to Crete will sail and the Lion Gate of Mycenae will open.", choices: [{ label: "To adventure!", next: stop }] },
  hint: { text: "Your scrolls glow brighter every day. Open your quest log with J and follow the golden beacon. The ! markers show new quests; ? markers mean someone is waiting for you to return.", choices: [{ label: "Where is the Bronze Age?", next: "bronze" }, { label: "Thanks, Clio.", next: stop }] },
  bronze: { text: "The Bronze Age came long before classical Athens. Minoan Crete lies across the sea to the south; Mycenae stands to the east behind the Lion Gate. Both open once you hold three scrolls.", choices: [{ label: "Thanks.", next: stop }] },
  final: { text: "All eight scrolls! The lyre sings again. Before I restore history, answer my five questions. A true scholar keeps the centuries in order!", choices: [{ label: "I'm ready.", next: "f1" }] },
  victory: { text: "Magnificent! History is restored, and you understand that the Greek world was not one moment but thousands of years of change. Myths, records, ruins and arguments all help us learn. You are a Hero of Hellas!", effects: [{ complete: "q_main" }], choices: [{ label: "Thank you, Clio!", next: stop }] },
  done: { text: "Hero of Hellas! You may keep exploring. Talk to the echoes again, collect owl coins, or race in the stadion. History always has more to discover.", choices: [{ label: "Farewell for now.", next: stop }] },
};
withQuiz(clioNodes, "f1", "Question 1: Which came first?", "Minoan palaces on Crete", ["Athenian democracy", "Aristotle's Lyceum"], "f2", "Minoan palaces were built around 1950 BCE, in the Bronze Age—over 1,400 years before Athenian democracy began in 508/507 BCE.");
withQuiz(clioNodes, "f2", "Question 2: Who could vote in the Athenian Assembly?", "Adult male citizens", ["Every person living in Athens", "Only the richest families"], "f3", "Athenian democracy was direct but limited. Women, enslaved people and metics could not vote.");
withQuiz(clioNodes, "f3", "Question 3: Which script recorded an early form of Greek?", "Linear B", ["Linear A", "Egyptian hieroglyphs"], "f4", "Linear B, deciphered in 1952, wrote Mycenaean Greek. Linear A, used by the Minoans, is still undeciphered.");
withQuiz(clioNodes, "f4", "Question 4: The Greek alphabet was adapted from which script?", "The Phoenician alphabet", ["Linear B", "Roman letters"], "f5", "Greeks borrowed Phoenician letters around the 8th century BCE and added vowels. The Roman alphabet came later, partly from Greek.");
withQuiz(clioNodes, "f5", "Question 5: Which philosopher tutored Alexander the Great?", "Aristotle", ["Socrates", "Pythagoras"], "victory", "Aristotle, Plato's student, tutored the young Alexander in Macedonia. Socrates died in 399 BCE, before Alexander was born.");

const heraldNodes = {
  start: { text: "Hear ye! Citizens gather on the Pnyx to debate and vote. Since Cleisthenes' reforms in 508/507 BCE, Athenians have governed themselves. But do you understand how it works?", effects: [{ learn: "democracy" }], choices: [{ label: "Teach me about democracy.", next: "offer" }, { label: "Not now.", next: stop }] },
  offer: { text: "Then help me prepare a newcomer's guide! Ask Nikarete the potter who may vote, try the kleroterion stone, and study the ostraka pile. Come back and I will test you.", choices: [{ label: "I'll do it!", next: "go", effects: [{ start: "q_democracy" }] }] },
  go: { text: "The Assembly meets about forty times a year. Thousands might attend, and anyone allowed to speak could stand on the bema and argue!", choices: [{ label: "Onward.", next: stop }] },
  active: { text: "Still learning? Find Nikarete, the kleroterion and the ostraka pile. The Pnyx is full of lessons.", choices: [{ label: "On my way.", next: stop }] },
  ready: { text: "You have studied well. One final question before I give you the scroll.", choices: [{ label: "Ask me.", next: "q" }] },
  win: { text: "Correct! Demos means people, kratos means power. Take this scroll—and remember that Athenians argued about their democracy constantly, just as people do today.", effects: [{ complete: "q_democracy" }], choices: [{ label: "Thank you!", next: stop }] },
  done: { text: "Our democracy was bold but limited. Many later democracies borrowed ideas from it—and widened who could take part.", choices: [{ label: "Farewell.", next: stop }] },
};
withQuiz(heraldNodes, "q", "What does the Greek word 'demokratia' mean?", "Power of the people", ["Rule by the best", "Rule by one king"], "win", "'Rule by the best' is aristokratia and 'rule by one' is monarchia. Demos means the people; kratos means power.");

const nikareteNodes = {
  start: { text: "Welcome to my stall! I'm Nikarete, a metic—a free foreigner living in Athens. I pay taxes and my pots fill the market, yet I can never vote on the Pnyx.", effects: [{ learn: "citizens" }], choices: [{ label: "Who can vote, then?", next: "q" }, { label: "Nice pots!", next: "pots" }] },
  pots: { text: "Thank you! Athenian painters decorated pots with black figures, then later red figures. They show gods, athletes and daily life—and archaeologists love them.", choices: [{ label: "Who can vote in Athens?", next: "q" }, { label: "Bye!", next: stop }] },
  right: { text: "Exactly. Women like me, enslaved people and metics are all left out. Only a minority of Athens' people could vote. Remember that when people call Athens the 'birthplace of democracy'.", effects: [{ progress: "q_democracy.citizens", once: "nikarete" }], choices: [{ label: "I will remember.", next: stop }] },
};
withQuiz(nikareteNodes, "q", "So—who do you think could vote in the Assembly?", "Adult male citizens only", ["All adults living in Athens", "Anyone who owned a pottery stall"], "right", "Not quite. Living in Athens or owning a business was not enough. Citizenship mattered, and only adult male citizens could vote.");

const kleroterionNodes = {
  start: { text: "A tall stone slab with rows of slots. Each juror pushes a bronze name-ticket into a slot. Black and white balls fall through a tube to choose whole rows at random.", effects: [{ learn: "lot" }], choices: [{ label: "Push in a ticket.", next: "q" }, { label: "Step away.", next: stop }] },
  right: { text: "A white ball rattles out—your row is chosen to serve as jurors today! Athenians thought lot was more democratic than elections, because elections favored the rich and famous.", effects: [{ progress: "q_democracy.lot", once: "kleroterion" }], choices: [{ label: "Fascinating.", next: stop }] },
};
withQuiz(kleroterionNodes, "q", "A carved note asks: why choose jurors and officials by lottery?", "To give ordinary citizens a turn and make bribery harder", ["Because nobody could count votes", "So the gods could pick the wisest king"], "right", "Athenians could count votes perfectly well. Lot spread power among citizens, and it was hard to bribe a jury nobody could predict.");

const ostrakaNodes = {
  start: { text: "A heap of broken pottery. Names are scratched on each shard: THEMISTOCLES... ARISTIDES... MEGAKLES. These are ostraka—votes for an ostracism.", effects: [{ learn: "ostracism" }], choices: [{ label: "What happened to the loser?", next: "q" }] },
  right: { text: "Right. An ostracism was a safety valve to remove someone becoming too powerful. One legend says a man who could not write asked Aristides to scratch 'Aristides' for him, because he was tired of hearing him called 'the Just'!", effects: [{ progress: "q_democracy.ostracism", once: "ostraka" }], choices: [{ label: "Ha! Interesting.", next: stop }] },
};
withQuiz(ostrakaNodes, "q", "If enough citizens voted and your name had the most shards, what happened?", "Exile from Athens for ten years, keeping your property", ["Execution", "You became king for a year"], "right", "Ostracism was not a punishment for a crime. The person left for ten years but kept their property and could return as a citizen.");

const periclesNodes = {
  start: { text: "I am Pericles. I persuaded the Assembly to rebuild the Acropolis with the Parthenon and to pay jurors, so poorer citizens could afford to serve. Some called me a great leader; critics said I acted almost like a king.", effects: [{ learn: "pericles" }], choices: [{ label: "Why pay jurors?", next: "pay" }, { label: "Goodbye.", next: stop }] },
  pay: { text: "A farmer cannot lose a day's work for nothing. Pay let more citizens take part. Our historian Thucydides later wrote down a funeral speech he says I gave praising Athens' openness.", choices: [{ label: "Thank you.", next: stop }] },
};

const lysimacheNodes = {
  start: { text: "Welcome to the Parthenon, home of Athena Parthenos. I am Lysimache, priestess of Athena Polias. The statues inside hold the stories Greeks told about their gods.", effects: [{ learn: "parthenon" }], choices: [{ label: "Can I visit the gods?", next: "offer" }, { label: "Just looking.", next: stop }] },
  offer: { text: "Speak with at least six Olympian statues, then return to answer a riddle about how Athens got its name. These are myths—the stories and beliefs of ancient Greeks.", effects: [{ learn: "olympians" }], choices: [{ label: "I accept!", next: "go", effects: [{ start: "q_olympus" }] }] },
  go: { text: "Walk among the columns. Twelve gods await, from mighty Zeus to Dionysus, lord of the theater.", choices: [{ label: "Into the temple!", next: stop }] },
  active: { text: "Listen to at least six of the gods, then return. Look for the glowing marks above the statues you have not yet visited.", choices: [{ label: "I will.", next: stop }] },
  ready: { text: "You have listened to the gods. Now, the riddle of the city's name!", choices: [{ label: "Tell me the riddle.", next: "q" }] },
  win: { text: "Yes! Athena's olive won. An olive tree grew beside the Erechtheion temple here for centuries, and olive oil fed Athens and filled its trade jars. Take this scroll—and a laurel wreath.", effects: [{ learn: "athena_contest" }, { complete: "q_olympus" }], choices: [{ label: "Thank you, priestess!", next: stop }] },
  done: { text: "May Athena's wisdom guide you. Remember: the Greeks argued about their gods too, and their myths changed from place to place.", choices: [{ label: "Farewell.", next: stop }] },
};
withQuiz(lysimacheNodes, "q", "Poseidon struck the rock and made a spring. Athena offered a gift too. The people chose Athena's gift. What was it?", "The olive tree", ["A golden chariot", "A herd of horses"], "win", "Poseidon's spring was salty. In some versions Poseidon offers a horse, but Athena's gift—and the winner—was the olive tree.");

const socratesNodes = {
  start: { text: "Ah, a visitor! I am Socrates. People say I am the wisest man in Athens. But I only know that I know nothing! Tell me, what is wisdom?", effects: [{ learn: "socrates" }], choices: [{ label: "Knowing lots of facts.", next: "facts" }, { label: "Knowing what you don't know.", next: "knowing" }] },
  facts: { text: "Hmm! But if someone knows many facts and uses them badly, are they wise? You see—every answer leads to another question. That's my method!", choices: [{ label: "Okay, you got me.", next: "offer" }] },
  knowing: { text: "Splendid! Then let us learn together. You see how I ask questions? People call it the Socratic method.", choices: [{ label: "What should we learn?", next: "offer" }] },
  offer: { text: "The thinkers here have puzzles. Solve three puzzles from the mathematicians—Pythagoras, Euclid, Archimedes and Eratosthenes—and hear two philosophers, Plato and Aristotle. Then return and question me!", choices: [{ label: "Challenge accepted!", next: stop, effects: [{ start: "q_thinkers" }] }] },
  active: { text: "Have you questioned everyone yet? Three mathematical puzzles and two philosophers. An unexamined life is not worth living!", choices: [{ label: "Back to work.", next: stop }] },
  ready: { text: "You return wiser! Now let me ask you a question about me.", choices: [{ label: "Go on.", next: "q" }] },
  win: { text: "Exactly. I left no books. Plato's dialogues show me questioning people. In 399 BCE an Athenian jury condemned me for 'corrupting the youth' and 'not honoring the city's gods'. Take this scroll and a wise little owl!", effects: [{ complete: "q_thinkers" }], choices: [{ label: "Thank you, Socrates!", next: stop }] },
  done: { text: "Keep asking questions, my friend. That is the beginning of philosophy.", choices: [{ label: "I will.", next: stop }] },
};
withQuiz(socratesNodes, "q", "Why do historians learn about me mainly from Plato, Xenophon and others?", "Because Socrates never wrote any books", ["Because his books burned", "Because he wrote only in Linear B"], "win", "No books burned—I never wrote any! Linear B had disappeared centuries before me. We know Socrates mostly through his students' writing.");

const pythagorasNodes = {
  start: { text: "Numbers are everywhere—even in music! Pluck strings with lengths in simple ratios like 2:1 and they sound harmonious. Now a puzzle about right triangles.", effects: [{ learn: "pythagoras" }], choices: [{ label: "Give me the puzzle.", next: "q" }, { label: "Later.", next: stop }] },
  right: { text: "Yes! 3² + 4² = 9 + 16 = 25 = 5². Builders could use a 3-4-5 rope triangle to make square corners. And Babylonian scribes knew this long before me!", effects: [{ progress: "q_thinkers.math", once: "pythagoras" }], choices: [{ label: "Neat!", next: stop }] },
};
withQuiz(pythagorasNodes, "q", "A right triangle has sides 3 and 4. How long is the longest side, the hypotenuse? (a² + b² = c²)", "5", ["7", "12"], "right", "Not quite. Square the sides: 3² = 9 and 4² = 16. Add: 25. Which number squared makes 25?");

const euclidNodes = {
  start: { text: "Greetings from Alexandria! In my Elements I proved geometry step by step from a few simple starting ideas. Ready for a geometry puzzle?", effects: [{ learn: "euclid" }], choices: [{ label: "Ready.", next: "q" }, { label: "Maybe later.", next: stop }] },
  right: { text: "Correct! I proved that the angles of any triangle add up to two right angles—180°. Students learned from my Elements for more than 2,000 years.", effects: [{ progress: "q_thinkers.math", once: "euclid" }], choices: [{ label: "Proof accepted!", next: stop }] },
};
withQuiz(euclidNodes, "q", "In flat geometry, the three angles inside any triangle add up to...", "180 degrees", ["90 degrees", "360 degrees"], "right", "Try it: tear off a triangle's three corners and line them up. They make a straight line, which is 180°.");

const archimedesNodes = {
  start: { text: "Give me a lever long enough and a place to stand, and I will move the world! But first, the king's crown problem. A goldsmith may have mixed cheaper silver into a gold crown.", effects: [{ learn: "archimedes" }], choices: [{ label: "How do we check?", next: "q" }, { label: "Bye!", next: stop }] },
  right: { text: "EUREKA! The story says I shouted that in my bath. The tale was written much later, but the science works: same weight, more volume means lower density.", effects: [{ progress: "q_thinkers.math", once: "archimedes" }], choices: [{ label: "Eureka!", next: stop }] },
};
withQuiz(archimedesNodes, "q", "The crown and a pure gold bar weigh the same. In water, the crown pushes up MORE water than the bar. What does that show?", "The crown is bigger and less dense, so it contains lighter metal", ["The crown is pure gold", "Water makes gold heavier"], "right", "More displaced water means more volume. Same weight but more volume means lower density—and silver is less dense than gold.");

const eratosthenesNodes = {
  start: { text: "I am Eratosthenes, librarian of Alexandria. I measured the whole Earth using shadows! At noon in Syene, the Sun was straight overhead. In Alexandria, a stick cast a shadow at 7.2°.", effects: [{ learn: "eratosthenes" }], choices: [{ label: "How did that help?", next: "q" }, { label: "Wow, later!", next: stop }] },
  q2: { text: "Yes, 360 ÷ 7.2 = 50. Syene was about 5,000 stadia from Alexandria. So Earth's circumference is 5,000 × 50 = ...?", choices: [{ label: "5,050 stadia", next: "q2_wrong" }, { label: "360 stadia", next: "q2_wrong" }, { label: "250,000 stadia", next: "right" }] },
  q2_wrong: { text: "We multiply, not add: the distance between the cities is one fiftieth of the whole circle.", choices: [{ label: "Try again.", next: "q2" }] },
  right: { text: "Splendid! About 250,000 stadia—roughly 40,000 km depending on the stadion length. Modern measurement: about 40,075 km. Not bad with sticks and shadows!", effects: [{ progress: "q_thinkers.math", once: "eratosthenes" }], choices: [{ label: "Amazing!", next: stop }] },
};
withQuiz(eratosthenesNodes, "q", "A full circle is 360°. What fraction of a circle is 7.2°?", "1/50", ["1/7", "1/360"], "q2", "Divide 360 by 7.2. You get 50, so 7.2° is one fiftieth of the circle.");

const platoNodes = {
  start: { text: "I am Plato, student of Socrates and founder of the Academy. Imagine prisoners chained in a cave since birth. They see only shadows on a wall, cast by objects behind them.", effects: [{ learn: "plato" }], choices: [{ label: "What do the shadows mean?", next: "q" }, { label: "Spooky. Bye!", next: stop }] },
  right: { text: "Yes. One prisoner escapes, sees sunlight, and realizes the shadows were not the real world. For me, philosophy is that climb toward truth.", effects: [{ progress: "q_thinkers.philosophy", once: "plato" }], choices: [{ label: "Deep!", next: stop }] },
};
withQuiz(platoNodes, "q", "In my story, what might the shadows stand for?", "Appearances we mistake for reality", ["Ghosts of the dead", "A shadow-puppet theater"], "right", "It is not a ghost story. Plato used the shadows to make us ask whether what we see is the whole truth.");

const aristotleNodes = {
  start: { text: "I am Aristotle, Plato's student and tutor to young Alexander of Macedon. I prefer to observe the world closely. Let us classify an animal!", effects: [{ learn: "aristotle" }], choices: [{ label: "Which animal?", next: "q" }, { label: "Another time.", next: stop }] },
  right: { text: "Excellent observation! I noticed dolphins breathe air and nurse their young with milk, unlike fish. Careful observation is how science begins.", effects: [{ progress: "q_thinkers.philosophy", once: "aristotle" }], choices: [{ label: "Thank you!", next: stop }] },
};
withQuiz(aristotleNodes, "q", "A dolphin swims in the sea. Should we group it with fish?", "No—it breathes air and nurses its young", ["Yes—it lives in water", "Yes—it has fins"], "right", "Living in water is not enough. Watch how it breathes and how it feeds its babies.");

const damonNodes = {
  start: { text: "Chaire! Welcome to my school. I am Damon, a grammatistes—a letters teacher. Did you know our alphabet came from the Phoenicians, sea traders from the east?", effects: [{ learn: "alphabet" }], choices: [{ label: "Tell me more.", next: "offer" }, { label: "Chaire! Bye.", next: stop }] },
  offer: { text: "A storm blew five letter stones out of my courtyard! They are scattered around the land. Find all five and bring their message back to me.", choices: [{ label: "I'll find them!", next: "go", effects: [{ start: "q_alphabet" }] }] },
  go: { text: "Look for glowing stones with Greek letters. One fell near Clio's Grove, others near the Pnyx, the Stoa, Sparta and the harbor road.", choices: [{ label: "Off I go.", next: stop }] },
  active: { text: "Still searching? Five glowing letter stones: near Clio's Grove, the Pnyx, the Stoa, Sparta and the harbor road. Your minimap shows them as blue dots.", choices: [{ label: "Okay!", next: stop }] },
  ready: { text: "You found them all: Α · Θ · Η · Ν · Α. Can you read them?", choices: [{ label: "Let me try.", next: "q" }] },
  vowels: { text: "Right! Alpha-Theta-Eta-Nu-Alpha spells ATHENA. Now a harder question: what did Greeks change when they borrowed Phoenician letters?", choices: [{ label: "They removed all the consonants", next: "vowels_wrong" }, { label: "They used some letters as vowels", next: "win" }, { label: "They wrote with pictures instead", next: "vowels_wrong" }] },
  vowels_wrong: { text: "Phoenician writing mostly showed consonants. Greeks turned signs like aleph into vowels like alpha.", choices: [{ label: "Try again.", next: "vowels" }] },
  win: { text: "Excellent! Your scroll, young scribe—and a wax tablet for practice. Today scientists still use π, Δ, Σ and Ω.", effects: [{ learn: "letters_today" }, { complete: "q_alphabet" }], choices: [{ label: "Efcharistó! (Thank you)", next: stop }] },
  done: { text: "Alpha, beta, gamma, delta... keep practicing your letters!", choices: [{ label: "I will.", next: stop }] },
};
withQuiz(damonNodes, "q", "Α Θ Η Ν Α — what do these letters spell?", "ATHENA", ["SPARTA", "ALPHA"], "vowels", "Sound them out: Α=A, Θ=TH, Η=E (long), Ν=N, Α=A.");

const kalliasNodes = {
  start: { text: "Halt! I'm Kallias, a hoplite. In peacetime I farm olives; in war I fight for Athens. Ten years ago I stood at Marathon against the Persians in 490 BCE.", effects: [{ learn: "marathon" }], choices: [{ label: "Can I train as a hoplite?", next: "offer" }, { label: "Sorry, wrong camp.", next: stop }] },
  offer: { text: "Gear first! A hoplite pays for his own. Find a bronze helmet, an aspis shield and a dory spear around the camp. Then visit Themistocles at the harbor to learn about the fleet.", effects: [{ learn: "hoplites" }], choices: [{ label: "Yes, sir!", next: stop, effects: [{ start: "q_army" }] }] },
  active: { text: "Find the helmet, aspis and dory around the camp, and speak with Themistocles at the harbor.", choices: [{ label: "On it!", next: stop }] },
  drill: { text: "You have your gear! Now phalanx drill. Shields up!", choices: [{ label: "Ready!", next: "q" }] },
  drilled: { text: "That's the spirit. A phalanx only works when everyone trusts the person beside them. Now speak with Themistocles at the harbor if you haven't yet.", effects: [{ learn: "phalanx" }, { progress: "q_army.drill", once: "drill" }], choices: [{ label: "Understood.", next: stop }] },
  ready: { text: "Gear, drill, and you understand the fleet. You are ready, recruit! Take this scroll, and keep the helmet and shield. Wear them proudly.", effects: [{ complete: "q_army" }], choices: [{ label: "For Athens!", next: stop }] },
  done: { text: "Remember: citizen soldiers fought for their city and then went home to their farms.", choices: [{ label: "Farewell, Kallias.", next: stop }] },
};
withQuiz(kalliasNodes, "q", "Why do hoplites stand shoulder to shoulder?", "Each shield also protects the soldier to the left", ["To keep warm", "So nobody can run away from the general"], "drilled", "The aspis was held on the left arm and partly covered your neighbor. Together the shields made a wall.");

const themistoclesNodes = {
  start: { text: "I am Themistocles. When Athenians found silver at Laurion, I persuaded them to build ships instead of sharing out the money. The oracle at Delphi spoke of a 'wooden wall' protecting Athens—I said it meant ships!", effects: [{ learn: "salamis" }], choices: [{ label: "What happened?", next: "q" }, { label: "Later.", next: stop }] },
  right: { text: "Yes! About 170 rowers. In 480 BCE we lured the bigger Persian fleet into the narrow strait at Salamis and won. The rowers were often poorer citizens, which strengthened their voice in democracy.", effects: [{ learn: "thermopylae" }, { progress: "q_army.salamis", once: "themistocles" }], choices: [{ label: "Brilliant!", next: stop }] },
};
withQuiz(themistoclesNodes, "q", "Our trireme warships had three levels of oars. Roughly how many rowers did one need?", "About 170", ["About 10", "About 1,000"], "right", "A trireme was big and fast, but not that big. Three banks of oars on each side needed about 170 rowers.");

const lykonNodes = {
  start: { text: "Ahoy! I'm Captain Lykon. My ship can sail to Crete—to the Bronze Age palace of Knossos. But the time-mist is thick.", choices: [{ label: "Sail to Crete!", next: "sail", if: { scrollsAtLeast: BRONZE_AGE_SCROLLS } }, { label: "Why can't we sail?", next: "locked", if: { scrollsBelow: BRONZE_AGE_SCROLLS } }, { label: "Goodbye.", next: stop }] },
  locked: { text: "Clio's mist hides the Bronze Age. Bring three scrolls and the way will clear!", choices: [{ label: "I'll return.", next: stop }] },
  sail: { text: "Hoist the sail! We go back over a thousand years to Minoan Crete...", choices: [{ label: "Let's go!", next: stop, effects: [{ travel: "crete" }] }] },
};

const shipHomeNodes = {
  start: { text: "Captain Lykon's ship rocks gently at the Cretan dock. 'Ready to return to the mainland?'", choices: [{ label: "Sail home.", next: stop, effects: [{ travel: "harbor" }] }, { label: "Not yet.", next: stop }] },
};

const gorgoNodes = {
  start: { text: "I am Gorgo, queen of Sparta. Someone once asked why Spartan women are the only ones who rule men. I said: because we are the only ones who give birth to men. Spartans like short answers.", effects: [{ learn: "spartan_women" }], choices: [{ label: "I'd like to learn about Sparta.", next: "offer" }, { label: "Bye.", next: stop }] },
  offer: { text: "Then learn it fully, not just the legends. Speak with trainer Lykos about the agoge, Ephor Chilon about our government, and Dromo in the fields about the helots. Then I shall test you.", choices: [{ label: "Agreed.", next: stop, effects: [{ start: "q_sparta" }] }] },
  active: { text: "Speak with Lykos, Chilon and Dromo. Do not stop at the heroic stories.", choices: [{ label: "Yes, my queen.", next: stop }] },
  laconic: { text: "You have learned well. Final test. Philip of Macedon threatened us: 'If I invade Laconia, I will destroy you.'", choices: [{ label: "What did Sparta reply?", next: "q" }] },
  ready: { text: "Well said—briefly. Take this scroll and a red Spartan cloak. Remember both Sparta's discipline and the helots who paid its price.", effects: [{ complete: "q_sparta" }], choices: [{ label: "Thank you.", next: stop }] },
  done: { text: "Sparta was admired and feared. Its system was strict, unequal and long-lasting.", choices: [{ label: "Farewell, Queen Gorgo.", next: stop }] },
};
withQuiz(gorgoNodes, "q", "How did the Spartans answer?", "\"If.\"", ["A 10-page letter", "\"Please don't!\""], "ready", "Far too long! Spartans were famous for laconic speech. Their reply was a single word.");
gorgoNodes.q.choices.find(c => c.correct).effects = [{ learn: "laconic" }, { progress: "q_sparta.laconic", once: "laconic" }];

const lykosNodes = {
  start: { text: "I am Lykos, a trainer. At about seven, Spartan citizen boys leave home for the agoge. They train in groups, go barefoot, and learn to endure hunger and cold. They also learn songs and dances.", effects: [{ learn: "agoge" }], choices: [{ label: "Did girls train too?", next: "girls" }] },
  girls: { text: "Yes! Spartan girls ran, wrestled and threw the javelin. Other Greeks found that shocking. Now—one lap around the training ground! Just kidding. You may go.", effects: [{ progress: "q_sparta.agoge", once: "lykos" }], choices: [{ label: "Phew.", next: stop }] },
};

const chilonNodes = {
  start: { text: "I am Chilon, one of the five ephors elected each year. Some call me one of the Seven Sages. Do you know how many kings Sparta has?", effects: [{ learn: "sparta_govt" }], choices: [{ label: "Let me guess.", next: "q" }] },
  right: { text: "Two kings at once, from two royal families. They led armies and religious rites. The Gerousia of elders and the ephors kept them in check. Our laws are said to come from Lycurgus—though he may be a legend.", effects: [{ progress: "q_sparta.government", once: "chilon" }], choices: [{ label: "Interesting!", next: stop }] },
};
withQuiz(chilonNodes, "q", "How many kings ruled Sparta at the same time?", "Two", ["One", "None"], "right", "Sparta was unusual: it had two kings at once, each from a different royal family.");

const dromoNodes = {
  start: { text: "(Dromo is a fictional character representing many real people.) I am a helot. My family farms this land, but it is not ours. We must give a large share of every harvest to Spartan citizens.", effects: [{ learn: "helots" }], choices: [{ label: "Why?", next: "why" }] },
  why: { text: "Generations ago Sparta conquered our people. Helots far outnumber Spartans. Our forced labor feeds them so they can train full-time. They fear we will revolt—so they watch us and treat us harshly.", effects: [{ progress: "q_sparta.helots", once: "dromo" }], choices: [{ label: "That's important to remember.", next: "end" }] },
  end: { text: "Remember us when you hear stories of Spartan heroes. In 370–369 BCE, after Sparta lost to Thebes, many Messenian helots were freed.", choices: [{ label: "I will.", next: stop }] },
};

const idaNodes = {
  start: { text: "Welcome to Knossos, around 1500 BCE! I am Ida, a fresco painter. (I'm fictional, but our palace is real.) We paint dolphins, lilies and bull-leapers on wet plaster.", effects: [{ learn: "minoans" }], choices: [{ label: "Can I help?", next: "offer" }, { label: "Beautiful! Bye.", next: stop }] },
  offer: { text: "An earthquake shook three pieces from my bull-leaping fresco! Find them around the palace. Also talk to the bull-leaper, and to the odd man in modern clothes—Evans, he says his name is.", choices: [{ label: "I'll find them.", next: stop, effects: [{ start: "q_minoan" }] }] },
  active: { text: "Three fresco fragments, plus words with the bull-leaper and Mr. Evans.", choices: [{ label: "Searching!", next: stop }] },
  ready: { text: "My fresco is whole! One last question before I give you the scroll. Our palace scribes keep records on clay in a script you call Linear A.", effects: [{ learn: "linear_a" }], choices: [{ label: "Okay.", next: "q" }] },
  win: { text: "Correct. Linear A is a mystery. Perhaps you'll crack it one day! Take this scroll and a copy of my fresco.", effects: [{ complete: "q_minoan" }], choices: [{ label: "Thank you, Ida!", next: stop }] },
  done: { text: "Around 1450 BCE, Mycenaean Greeks took over Knossos. Our way of life changed, but our art inspired them.", effects: [{ learn: "thera" }], choices: [{ label: "Farewell.", next: stop }] },
};
withQuiz(idaNodes, "q", "Our scribes write in Linear A. Can modern scholars read it?", "Not yet—it is still undeciphered", ["Yes, it's an early form of Greek", "Yes, it's Egyptian"], "win", "That's Linear B, used later by Mycenaeans. Linear A's language is still unknown.");

const rheaNodes = {
  start: { text: "Watch this! I grab the bull's horns and flip over its back. Frescoes show bull-leapers like me—but nobody knows exactly how it was done, or why. Was it sport? Ritual?", effects: [{ learn: "bull_leaping" }, { progress: "q_minoan.leaper", once: "rhea" }], choices: [{ label: "Is there a Minotaur here?", next: "myth" }, { label: "Wow!", next: stop }] },
  myth: { text: "Ha! That's a myth later Greeks told: King Minos kept the half-bull Minotaur in a Labyrinth until Theseus slew it with Ariadne's help. Maybe our maze-like palace and the double axes, labrys, inspired the tale.", effects: [{ learn: "minotaur" }], choices: [{ label: "Great story!", next: stop }] },
};

const evansNodes = {
  start: { text: "Good heavens, a visitor! Arthur Evans, archaeologist—1900, or so I thought. I've been digging this palace. I named these people 'Minoans' after the mythical King Minos.", effects: [{ learn: "evans" }, { progress: "q_minoan.evans", once: "evans" }], choices: [{ label: "Did you rebuild the palace?", next: "rebuild" }] },
  rebuild: { text: "Indeed, with reinforced concrete, and I had artists repaint frescoes. Some scholars say I imagined too much. Archaeology means careful evidence, and being honest about guesses!", choices: [{ label: "Good lesson.", next: stop }] },
};

const eumedesNodes = {
  start: { text: "I am Eumedes, a palace scribe of Mycenae (fictional, around 1250 BCE). I record everything the wanax, our king, owns: sheep, wool, bronze, chariots. I write in Linear B.", effects: [{ learn: "mycenaeans" }, { learn: "linear_b" }], choices: [{ label: "Can I read a tablet?", next: "offer" }] },
  offer: { text: "Help me check my records! Decode this tablet, then visit the strange digger Schliemann and touch the Cyclopean wall stones. Then return.", choices: [{ label: "Let's decode!", next: "tablet", effects: [{ start: "q_mycenae" }] }] },
  tablet: { text: "Each Linear B sign is a syllable. This tablet reads: TI-RI-PO-DE, next to a drawing of a three-legged pot.", choices: [{ label: "Decode it.", next: "q" }] },
  decoded: { text: "Yes! 'Tripode'—tripods. A real tablet from Pylos with this word helped prove Michael Ventris's 1952 decipherment: Linear B wrote early Greek!", effects: [{ progress: "q_mycenae.tablet", once: "tablet" }], choices: [{ label: "Amazing!", next: stop }] },
  active: { text: "Have you met Schliemann and studied the walls? And decoded my tablet?", choices: [{ label: "Show me the tablet again.", next: "tablet", if: { objectiveNotDone: "q_mycenae.tablet" } }, { label: "Working on it.", next: stop }] },
  ready: { text: "Records complete! A sad question to finish.", choices: [{ label: "Ask.", next: "q2" }] },
  win: { text: "Sadly yes. Around 1200–1100 BCE, palaces fell. Without palaces, Linear B vanished. Greeks would write again only after adopting the alphabet. Take this scroll and a tablet cast.", effects: [{ complete: "q_mycenae" }], choices: [{ label: "Thank you, Eumedes.", next: stop }] },
  done: { text: "Later Greeks told heroic stories—Agamemnon, Troy—about our age. Archaeology shows us the real palaces behind the myths.", choices: [{ label: "Farewell.", next: stop }] },
};
withQuiz(eumedesNodes, "q", "TI-RI-PO-DE beside a three-legged pot. What word is it?", "Tripods (three-legged cauldrons)", ["Tripoli, a city", "Trident, Poseidon's spear"], "decoded", "Look at the picture: a three-legged pot. In Greek, tri- means three and pod- means foot.");
withQuiz(eumedesNodes, "q2", "What happened to Mycenaean palaces around 1200–1100 BCE?", "Many were destroyed or abandoned in the Bronze Age collapse", ["They became Roman cities", "They were turned into Olympic stadiums"], "win", "Rome did not exist yet! Palaces across the eastern Mediterranean fell. Causes probably included war, earthquakes, drought and broken trade.");
eumedesNodes.win.effects.unshift({ learn: "collapse" });

const schliemannNodes = {
  start: { text: "Heinrich Schliemann, 1876! I dug here following Homer's stories and found graves full of gold! A gold death mask... surely the face of Agamemnon!", effects: [{ learn: "schliemann" }], choices: [{ label: "Actually...", next: "q" }] },
  right: { text: "Hmph! The mask is about 1550–1500 BCE—centuries before any Trojan War. And yes, my digging was rushed and damaged layers. Modern archaeologists are much more careful.", effects: [{ progress: "q_mycenae.schliemann", once: "schliemann" }], choices: [{ label: "Lessons learned.", next: stop }] },
};
withQuiz(schliemannNodes, "q", "What is the problem with calling it the 'Mask of Agamemnon'?", "It is centuries older than any Trojan War could be", ["It's made of plastic", "Agamemnon was Egyptian"], "right", "The mask is real gold, and Agamemnon belongs to Greek legend. The problem is the date: the mask is far older than the legendary war.");

const wallNodes = {
  start: { text: "A stone as big as a cart, fitted with others without mortar. Later Greeks believed only the one-eyed giants, the Cyclopes, could have built these walls.", effects: [{ learn: "cyclopean" }, { progress: "q_mycenae.walls", once: "walls" }], choices: [{ label: "Who really built them?", next: "real" }] },
  real: { text: "Mycenaean workers, with ramps, levers and a lot of muscle, around 1350–1200 BCE. The name 'Cyclopean' stuck anyway.", choices: [{ label: "Impressive.", next: stop }] },
};

const lionGateNodes = {
  start: { text: "The Lion Gate of Mycenae: two great carved lions stand above the entrance, their heads long lost.", effects: [{ learn: "lion_gate" }], choices: [{ label: "Why is it misty?", next: "locked", if: { scrollsBelow: BRONZE_AGE_SCROLLS } }, { label: "Walk on.", next: stop }] },
  locked: { text: "Clio's time-mist blocks the way. Recover three scrolls and the Bronze Age will open.", choices: [{ label: "Okay.", next: stop }] },
};

const miloNodes = {
  start: { text: "I am Milo of Croton, champion wrestler at Olympia! The oldest Olympic event was the stadion: one sprint down the track. Fancy a race?", effects: [{ learn: "olympics" }, { learn: "milo" }], choices: [{ label: "Let's race!", next: "offer" }, { label: "Not today.", next: stop }] },
  offer: { text: "Run to the far post and back before the sand-timer empties—10 seconds! Hold Shift to sprint. Ready?", choices: [{ label: "On your marks!", next: stop, effects: [{ start: "q_stadion" }, { race: "stadion" }] }] },
  active: { text: "Want another try? Run to the far post and back in 10 seconds. Sprint with Shift!", choices: [{ label: "Race again!", next: stop, effects: [{ race: "stadion" }] }, { label: "Later.", next: stop }] },
  ready: { text: "What speed! Olympic victors won only an olive wreath—but their home cities gave them honors and free meals. Take these runner's sandals.", effects: [{ complete: "q_stadion" }], choices: [{ label: "Thanks, Milo!", next: stop }] },
  done: { text: "Race again for fun? Your best time is saved.", choices: [{ label: "Race!", next: stop, effects: [{ race: "stadion" }] }, { label: "No thanks.", next: stop }] },
};

const sosiasNodes = {
  start: { text: "Owl coins! I'm Sosias the merchant. Athens' silver tetradrachm has Athena on one side and her owl on the other. Collect owl coins around the land and spend them here!", effects: [{ learn: "coins" }], choices: [
    { label: "Buy Tyrian purple cloak (25 drachmae)", next: "bought", if: { drachmaeAtLeast: 25, notItem: "purple_cloak" }, effects: [{ drachmae: -25 }, { give: "purple_cloak" }, { learn: "purple" }] },
    { label: "Buy tortoiseshell lyre (15 drachmae)", next: "bought", if: { drachmaeAtLeast: 15, notItem: "lyre" }, effects: [{ drachmae: -15 }, { give: "lyre" }] },
    { label: "What can I buy?", next: "wares" },
    { label: "Goodbye.", next: stop },
  ] },
  wares: { text: "A Tyrian purple cloak for 25 drachmae—dye from thousands of sea snails! Or a tortoiseshell lyre for 15, like the one Hermes invented in myth.", choices: [{ label: "Back", next: "start" }] },
  bought: { text: "A fine purchase! Wear it with pride.", choices: [{ label: "Thanks!", next: stop }] },
};

const N = (data) => ({ kind: "person", ...data });

export const NPCS = [
  N({ id: "clio", name: "Clio", title: "Muse of History", era: "Myth · your guide", region: "hub", x: 0, z: -3, look: { robe: "#f2e6c9", trim: "#4f8fc0", hair: "#3b2416", skin: "#e9c39e", glow: true, scroll: true, wreath: true, female: true }, gives: "q_main",
    entries: [{ if: { quest: "q_main", status: "done" }, node: "done" }, { if: { quest: "q_main", status: "ready" }, node: "final" }, { if: { quest: "q_main", status: "active" }, node: "hint" }], nodes: clioNodes }),
  N({ id: "sosias", name: "Sosias", title: "Merchant", era: "Fictional · 5th c. BCE", region: "hub", x: 10, z: 9, look: { robe: "#a8653a", trim: "#e1b35d", hair: "#2f2219", skin: "#c68b5f", beard: true, stall: true }, nodes: sosiasNodes }),
  N({ id: "lysimache", name: "Lysimache", title: "Priestess of Athena", era: "Real person · late 5th c. BCE", region: "acropolis", x: 20, z: -72, look: { robe: "#ffffff", trim: "#6a5acd", hair: "#d7d2c8", skin: "#e0b48f", female: true, veil: true }, gives: "q_olympus", nodes: lysimacheNodes }),
  godStatue("athena", "Athena", -11, -72, "I am Athena, goddess of wisdom, crafts and battle strategy. In myth I sprang from Zeus's head fully armed! This temple is mine, and the owl is my bird.", "Long ago, Poseidon and I both wanted this city. He struck the rock and salty water gushed out. I planted an olive tree. Which gift do you think the people chose? Ask my priestess!", visualGod("#f5e6b8", { helmet: true, shield: true, spear: true, owl: true, big: true, female: true })),
  godStatue("zeus", "Zeus", -6, -76.5, "I am Zeus, king of the gods, lord of sky and thunder. My eagle soars above, and my thunderbolt strikes the proud.", "When my father Kronos swallowed his children, my mother hid me on Crete. When I grew up, I freed my siblings and we overthrew the Titans to rule from Olympus.", visualGod("#f2ede4", { beard: true, bolt: true })),
  godStatue("hera", "Hera", -2, -76.5, "I am Hera, queen of the gods and protector of marriage. The peacock is my bird.", "The many 'eyes' on the peacock's tail came from my watchman Argus, who had a hundred eyes. When he fell, I placed his eyes on my bird's feathers.", visualGod("#f2ede4", { crown: true, female: true })),
  godStatue("poseidon", "Poseidon", 2, -76.5, "I am Poseidon, ruler of the sea, earthquakes and horses. My trident stirs the waves.", "Sailors prayed to me before voyages. In some myths, I created the first horse from sea foam.", visualGod("#dbe7ec", { beard: true, trident: true })),
  godStatue("demeter", "Demeter", 6, -76.5, "I am Demeter, goddess of grain and the harvest. I make the fields grow.", "When Hades took my daughter Persephone to the underworld, I grieved and nothing grew. Now she returns each spring, and the earth blooms. Greeks used this story to explain the seasons.", visualGod("#f2ede4", { wheat: true, female: true })),
  godStatue("apollo", "Apollo", 10, -76.5, "I am Apollo, god of music, prophecy, healing and light. I play the lyre.", "My oracle at Delphi gave mysterious answers to cities and kings. 'Know thyself' was carved at my temple there.", visualGod("#f7efdd", { lyre: true, wreath: true })),
  godStatue("artemis", "Artemis", 14, -76.5, "I am Artemis, Apollo's twin, goddess of the hunt, wild animals and the moon. My bow never misses.", "I protect young animals and the wilderness. Girls in Athens served me at Brauron, dancing as 'little bears'.", visualGod("#f2ede4", { bow: true, female: true })),
  godStatue("ares", "Ares", -6, -67.5, "I am Ares, god of war. I love the clash of battle.", "Even other gods found me hot-tempered! The Athenians honored Athena's clever strategy more than my fury.", visualGod("#eadfd2", { helmet: true, spear: true })),
  godStatue("aphrodite", "Aphrodite", -2, -67.5, "I am Aphrodite, goddess of love and beauty. Doves and roses are mine.", "One myth says I rose from the sea foam near Cyprus. Another says I am Zeus's daughter. Greek myths often had different versions!", visualGod("#f7ebe8", { female: true, dove: true })),
  godStatue("hermes", "Hermes", 2, -67.5, "I am Hermes, messenger of the gods! Travelers, merchants and even tricksters call on me.", "On the day I was born, I invented the lyre from a tortoise shell and stole Apollo's cattle. I gave him the lyre to make peace.", visualGod("#f2ede4", { wings: true, staff: true })),
  godStatue("hephaestus", "Hephaestus", 6, -67.5, "I am Hephaestus, god of fire and the forge. My hammer shapes metal.", "I forged armor for Achilles and golden robots to help me work! Metalworkers honored me—my temple still stands above the Athenian Agora.", visualGod("#e3d7c7", { beard: true, hammer: true })),
  godStatue("dionysus", "Dionysus", 10, -67.5, "I am Dionysus, god of wine, celebration and theater!", "At my festival, the City Dionysia, Athenians watched tragedies and comedies in my theater on the slope of this very Acropolis.", visualGod("#f2ede4", { wreath: true, grapes: true })),
  N({ id: "herald", name: "Euphemos", title: "Herald of the Assembly", era: "Fictional · 5th c. BCE", region: "pnyx", x: -40, z: -37, look: { robe: "#eae0cc", trim: "#3f6fb5", hair: "#3a2b1f", skin: "#d4a17a", beard: true, staff: true }, gives: "q_democracy", nodes: heraldNodes }),
  N({ id: "nikarete", name: "Nikarete", title: "Metic potter", era: "Fictional · 5th c. BCE", region: "pnyx", x: -54, z: -35, look: { robe: "#c96f4a", trim: "#2c2c2c", hair: "#1e1611", skin: "#b9805a", female: true, pot: true }, objective: { quest: "q_democracy", once: "nikarete" }, nodes: nikareteNodes }),
  N({ id: "kleroterion", kind: "object", name: "Kleroterion", title: "Lottery machine", era: "Archaeology · 4th c. BCE", region: "pnyx", x: -47, z: -51, look: { object: "kleroterion" }, objective: { quest: "q_democracy", once: "kleroterion" }, nodes: kleroterionNodes }),
  N({ id: "ostraka", kind: "object", name: "Pile of ostraka", title: "Voting shards", era: "Archaeology · 5th c. BCE", region: "pnyx", x: -34, z: -47, look: { object: "ostraka" }, objective: { quest: "q_democracy", once: "ostraka" }, nodes: ostrakaNodes }),
  N({ id: "pericles", name: "Pericles", title: "General and statesman", era: "Real person · c. 495–429 BCE", region: "pnyx", x: -50, z: -45, look: { robe: "#f0ead8", trim: "#9b2d2d", hair: "#4a3a2a", skin: "#d6a27a", beard: true, helmetUp: true }, nodes: periclesNodes }),
  N({ id: "socrates", name: "Socrates", title: "Philosopher", era: "Real person · c. 470–399 BCE", region: "stoa", x: 40, z: -35, look: { robe: "#bba98b", trim: "#7b6a4f", hair: "#c9c4bb", skin: "#d0a27c", beard: true, bald: true }, gives: "q_thinkers", nodes: socratesNodes }),
  N({ id: "plato", name: "Plato", title: "Philosopher", era: "Real person · c. 428–348 BCE", region: "stoa", x: 47, z: -35, look: { robe: "#dfe4ea", trim: "#4a6a8a", hair: "#6c5a46", skin: "#d8a983", beard: true, scroll: true }, objective: { quest: "q_thinkers", once: "plato" }, nodes: platoNodes }),
  N({ id: "aristotle", name: "Aristotle", title: "Philosopher & scientist", era: "Real person · 384–322 BCE", region: "stoa", x: 54, z: -35, look: { robe: "#e8dcc6", trim: "#5b7d4a", hair: "#3c2f22", skin: "#d4a07a", beard: true, scroll: true }, objective: { quest: "q_thinkers", once: "aristotle" }, nodes: aristotleNodes }),
  N({ id: "pythagoras", name: "Pythagoras", title: "Mathematician", era: "Real person · c. 570–495 BCE", region: "stoa", x: 38, z: -45, look: { robe: "#ffffff", trim: "#c49a2c", hair: "#d8d2c5", skin: "#d2a07a", beard: true }, objective: { quest: "q_thinkers", once: "pythagoras" }, nodes: pythagorasNodes }),
  N({ id: "euclid", name: "Euclid", title: "Mathematician", era: "Real person · fl. c. 300 BCE", region: "stoa", x: 45, z: -46, look: { robe: "#d9cfee", trim: "#5c4a8a", hair: "#2e2620", skin: "#c99670", beard: true, compass: true }, objective: { quest: "q_thinkers", once: "euclid" }, nodes: euclidNodes }),
  N({ id: "archimedes", name: "Archimedes", title: "Mathematician & engineer", era: "Real person · c. 287–212 BCE", region: "stoa", x: 52, z: -46, look: { robe: "#cfe3d8", trim: "#2d7a5a", hair: "#5a4a3a", skin: "#d1a27b", beard: true, tub: true }, objective: { quest: "q_thinkers", once: "archimedes" }, nodes: archimedesNodes }),
  N({ id: "eratosthenes", name: "Eratosthenes", title: "Librarian of Alexandria", era: "Real person · c. 276–194 BCE", region: "stoa", x: 60, z: -42, look: { robe: "#f0e2b6", trim: "#a66a1e", hair: "#8a8278", skin: "#c68f66", beard: true, gnomon: true }, objective: { quest: "q_thinkers", once: "eratosthenes" }, nodes: eratosthenesNodes }),
  N({ id: "damon", name: "Damon", title: "Letters teacher", era: "Fictional · 5th c. BCE", region: "school", x: -34, z: 11, look: { robe: "#e6dcc8", trim: "#7a4a2a", hair: "#2a1f17", skin: "#cf9d76", beard: true, tablet: true }, gives: "q_alphabet", nodes: damonNodes }),
  N({ id: "kallias", name: "Kallias", title: "Hoplite veteran", era: "Fictional · 480 BCE", region: "camp", x: -80, z: 1, look: { robe: "#8a3a2a", trim: "#d9b25a", hair: "#2b2016", skin: "#c48a5e", beard: true, hoplite: true }, gives: "q_army",
    entries: [{ if: { quest: "q_army", status: "active", objectiveDone: "q_army.gear", objectiveNotDone: "q_army.drill" }, node: "drill" }], nodes: kalliasNodes }),
  N({ id: "themistocles", name: "Themistocles", title: "Admiral", era: "Real person · c. 524–459 BCE", region: "harbor", x: 22, z: 50, look: { robe: "#2f4f7a", trim: "#e0c070", hair: "#3a2c20", skin: "#c99a70", beard: true, helmetUp: true }, objective: { quest: "q_army", once: "themistocles" }, nodes: themistoclesNodes }),
  N({ id: "lykon", name: "Captain Lykon", title: "Ship captain", era: "Fictional · sailor", region: "harbor", x: 5, z: 55, look: { robe: "#3c6e8f", trim: "#f0f0f0", hair: "#1a1410", skin: "#b07a52", beard: true }, nodes: lykonNodes }),
  N({ id: "gorgo", name: "Gorgo", title: "Queen of Sparta", era: "Real person · c. 506–after 480 BCE", region: "sparta", x: -64, z: 35, look: { robe: "#a52a2a", trim: "#e0b85a", hair: "#3a2414", skin: "#d2a07a", female: true, crown: true }, gives: "q_sparta",
    entries: [{ if: { quest: "q_sparta", status: "active", objectiveDone: ["q_sparta.agoge", "q_sparta.government", "q_sparta.helots"], objectiveNotDone: "q_sparta.laconic" }, node: "laconic" }], nodes: gorgoNodes }),
  N({ id: "lykos", name: "Lykos", title: "Agoge trainer", era: "Fictional · 5th c. BCE", region: "sparta", x: -78, z: 46, look: { robe: "#8b1f1f", trim: "#3a2a1a", hair: "#2a1a10", skin: "#c28656", beard: true, hoplite: true }, objective: { quest: "q_sparta", once: "lykos" }, nodes: lykosNodes }),
  N({ id: "chilon", name: "Chilon", title: "Ephor of Sparta", era: "Real person · 6th c. BCE", region: "sparta", x: -58, z: 47, look: { robe: "#d8cbb0", trim: "#8b1f1f", hair: "#bdb6aa", skin: "#c99a72", beard: true, staff: true }, objective: { quest: "q_sparta", once: "chilon" }, nodes: chilonNodes }),
  N({ id: "dromo", name: "Dromo", title: "Helot farmer", era: "Fictional · 5th c. BCE", region: "sparta", x: -52, z: 29, look: { robe: "#7a6a50", trim: "#5a4a35", hair: "#2a2018", skin: "#b07a50", beard: true, hoe: true }, objective: { quest: "q_sparta", once: "dromo" }, nodes: dromoNodes }),
  N({ id: "milo", name: "Milo of Croton", title: "Olympic wrestler", era: "Real person · 6th c. BCE", region: "stadium", x: 44, z: 1, look: { robe: "#d8b48a", trim: "#7a4a2a", hair: "#2a1f17", skin: "#c88a58", beard: true, strong: true }, gives: "q_stadion", nodes: miloNodes }),
  N({ id: "ida", name: "Ida", title: "Minoan fresco painter", era: "Fictional · c. 1500 BCE", region: "crete", x: -5, z: 101, look: { robe: "#2a7ab0", trim: "#e8b24a", hair: "#140e0a", skin: "#c98d5e", female: true, minoan: true, brush: true }, gives: "q_minoan", nodes: idaNodes }),
  N({ id: "rhea", name: "Rhea", title: "Bull-leaper", era: "Fictional · c. 1500 BCE", region: "crete", x: 6, z: 94, look: { robe: "#c0392b", trim: "#f0c060", hair: "#140e0a", skin: "#b9774a", minoan: true, athlete: true }, objective: { quest: "q_minoan", once: "rhea" }, nodes: rheaNodes }),
  N({ id: "evans", name: "Arthur Evans", title: "Archaeologist", era: "Real person · 1851–1941 CE", region: "crete", x: 7, z: 110, look: { robe: "#c8b99a", trim: "#6b5a3a", hair: "#ddd", skin: "#f0c8a8", beard: true, modern: true }, objective: { quest: "q_minoan", once: "evans" }, nodes: evansNodes }),
  N({ id: "ship_home", kind: "object", name: "Lykon's ship", title: "Return voyage", era: "Travel", region: "crete", x: -6, z: 84, look: { object: "sign" }, nodes: shipHomeNodes }),
  N({ id: "eumedes", name: "Eumedes", title: "Palace scribe", era: "Fictional · c. 1250 BCE", region: "mycenae", x: 72, z: 27, look: { robe: "#9a7b4f", trim: "#2f5d50", hair: "#1a120c", skin: "#c48d5f", beard: true, tablet: true }, gives: "q_mycenae", nodes: eumedesNodes }),
  N({ id: "schliemann", name: "Heinrich Schliemann", title: "Excavator", era: "Real person · 1822–1890 CE", region: "mycenae", x: 80, z: 37, look: { robe: "#4a4a4a", trim: "#222", hair: "#d0d0d0", skin: "#efc6a4", modern: true, mask: true }, objective: { quest: "q_mycenae", once: "schliemann" }, nodes: schliemannNodes }),
  N({ id: "wall", kind: "object", name: "Cyclopean stone", title: "Wall block", era: "Archaeology · c. 1250 BCE", region: "mycenae", x: 83, z: 25, look: { object: "boulder" }, objective: { quest: "q_mycenae", once: "walls" }, nodes: wallNodes }),
  N({ id: "lion_gate", kind: "object", name: "Lion Gate", title: "Entrance to Mycenae", era: "Archaeology · c. 1250 BCE", region: "mycenae", x: 55, z: 36, look: { object: "sign" }, nodes: lionGateNodes }),
];

// Clio's three-scroll unlock flavours the dialogue but the actual barrier is handled by the game world.
export const QUESTS = [
  { id: "q_main", title: "The Muse's Lost Scrolls", giver: "clio", region: "hub", summary: "Recover Clio's eight scrolls of Greek history, then answer her final questions.", objectives: [{ id: "scrolls", text: "Recover scrolls", count: 8 }], reward: { kleos: 150, drachmae: 0 } },
  { id: "q_olympus", title: "Gods of Olympus", giver: "lysimache", region: "acropolis", summary: "Hear the myths of the Olympian gods inside the Parthenon.", objectives: [{ id: "gods", text: "Speak with Olympian statues", count: 6 }], reward: { kleos: 80, drachmae: 10, item: "laurel", scroll: true } },
  { id: "q_democracy", title: "Voice of the Assembly", giver: "herald", region: "pnyx", summary: "Learn how Athenian democracy worked—and who was left out.", objectives: [{ id: "citizens", text: "Ask Nikarete who may vote", count: 1 }, { id: "lot", text: "Try the kleroterion", count: 1 }, { id: "ostracism", text: "Study the ostraka", count: 1 }], reward: { kleos: 80, drachmae: 10, scroll: true } },
  { id: "q_thinkers", title: "The Thinkers' Riddles", giver: "socrates", region: "stoa", summary: "Solve mathematicians' puzzles and hear the philosophers.", objectives: [{ id: "math", text: "Solve mathematicians' puzzles", count: 3 }, { id: "philosophy", text: "Hear Plato and Aristotle", count: 2 }], reward: { kleos: 90, drachmae: 10, item: "owl", scroll: true } },
  { id: "q_alphabet", title: "Letters from the Sea", giver: "damon", region: "school", summary: "Find five scattered letter stones and read their message.", objectives: [{ id: "letters", text: "Find letter stones", count: 5 }], reward: { kleos: 80, drachmae: 10, item: "wax_tablet", scroll: true } },
  { id: "q_army", title: "Shield Wall", giver: "kallias", region: "camp", summary: "Gather hoplite gear, learn the phalanx and hear about Salamis.", objectives: [{ id: "gear", text: "Find helmet, aspis and dory", count: 3 }, { id: "drill", text: "Pass Kallias's phalanx drill", count: 1 }, { id: "salamis", text: "Talk to Themistocles at the harbor", count: 1 }], reward: { kleos: 90, drachmae: 10, item: "helmet", scroll: true } },
  { id: "q_sparta", title: "Laconic Lessons", giver: "gorgo", region: "sparta", summary: "Learn about Sparta's training, government and helots.", objectives: [{ id: "agoge", text: "Talk to trainer Lykos", count: 1 }, { id: "government", text: "Answer Ephor Chilon", count: 1 }, { id: "helots", text: "Listen to Dromo", count: 1 }, { id: "laconic", text: "Answer Gorgo laconically", count: 1 }], reward: { kleos: 90, drachmae: 10, item: "red_cloak", scroll: true } },
  { id: "q_minoan", title: "Palace of the Labyrinth", giver: "ida", region: "crete", summary: "Restore Ida's fresco and meet the people of Knossos.", objectives: [{ id: "fragments", text: "Find fresco fragments", count: 3 }, { id: "leaper", text: "Meet the bull-leaper", count: 1 }, { id: "evans", text: "Meet Arthur Evans", count: 1 }], reward: { kleos: 90, drachmae: 10, item: "fresco", scroll: true } },
  { id: "q_mycenae", title: "Gate of Lions", giver: "eumedes", region: "mycenae", summary: "Decode Linear B and explore the citadel of Mycenae.", objectives: [{ id: "tablet", text: "Decode the Linear B tablet", count: 1 }, { id: "schliemann", text: "Question Schliemann", count: 1 }, { id: "walls", text: "Examine a Cyclopean wall", count: 1 }], reward: { kleos: 90, drachmae: 10, item: "linear_b", scroll: true } },
  { id: "q_stadion", title: "Run the Stadion", giver: "milo", region: "stadium", optional: true, summary: "Race to the far post and back in under 10 seconds.", objectives: [{ id: "run", text: "Win the stadion race", count: 1 }], reward: { kleos: 40, drachmae: 15, item: "sandals" } },
];

export const RACE = { id: "stadion", start: { x: 40, z: 6 }, turn: { x: 80, z: 6 }, limit: 10 };

const coinSpots = [
  [4, 16], [-8, 12], [14, -6], [-16, -8], [0, -30], [-20, -40], [20, -46], [-30, -62], [30, -64], [0, -100],
  [-62, -40], [-30, -30], [64, -30], [70, -54], [-96, -18], [-70, 10], [-96, 12], [-82, 30], [-84, 56], [-48, 50],
  [-20, 40], [30, 30], [38, 18], [70, -10], [92, 6], [-4, 120], [-18, 98], [16, 118], [68, 40], [86, 30],
];

export const PICKUPS = [
  ...coinSpots.map(([x, z], i) => ({ id: `coin_${i}`, kind: "coin", label: "Owl coin", x, z, effects: [{ drachmae: 2 }, { kleos: 2 }] })),
  { id: "letter_alpha1", kind: "letter", glyph: "Α", label: "Letter stone Α (alpha)", x: -12, z: 20, quest: "q_alphabet", effects: [{ progress: "q_alphabet.letters" }] },
  { id: "letter_theta", kind: "letter", glyph: "Θ", label: "Letter stone Θ (theta)", x: -58, z: -28, quest: "q_alphabet", effects: [{ progress: "q_alphabet.letters" }] },
  { id: "letter_eta", kind: "letter", glyph: "Η", label: "Letter stone Η (eta)", x: 32, z: -24, quest: "q_alphabet", effects: [{ progress: "q_alphabet.letters" }] },
  { id: "letter_nu", kind: "letter", glyph: "Ν", label: "Letter stone Ν (nu)", x: -58, z: 22, quest: "q_alphabet", effects: [{ progress: "q_alphabet.letters" }] },
  { id: "letter_alpha2", kind: "letter", glyph: "Α", label: "Letter stone Α (alpha)", x: 22, z: 34, quest: "q_alphabet", effects: [{ progress: "q_alphabet.letters" }] },
  { id: "gear_helmet", kind: "gear", gear: "helmet", label: "Bronze Corinthian helmet", x: -92, z: -12, quest: "q_army", effects: [{ progress: "q_army.gear" }] },
  { id: "gear_aspis", kind: "gear", gear: "aspis", label: "Aspis shield", x: -72, z: -16, quest: "q_army", effects: [{ progress: "q_army.gear" }] },
  { id: "gear_dory", kind: "gear", gear: "dory", label: "Dory spear", x: -90, z: 8, quest: "q_army", effects: [{ progress: "q_army.gear" }] },
  { id: "fresco_1", kind: "fresco", label: "Fresco fragment (bull)", x: -16, z: 110, quest: "q_minoan", effects: [{ progress: "q_minoan.fragments" }] },
  { id: "fresco_2", kind: "fresco", label: "Fresco fragment (leaper)", x: 16, z: 99, quest: "q_minoan", effects: [{ progress: "q_minoan.fragments" }] },
  { id: "fresco_3", kind: "fresco", label: "Fresco fragment (dolphin)", x: 1, z: 118, quest: "q_minoan", effects: [{ progress: "q_minoan.fragments" }] },
];

export const TRAVEL = {
  crete: { x: 0, z: 88, label: "Knossos, Crete · c. 1500 BCE" },
  harbor: { x: 8, z: 48, label: "Harbor of Piraeus" },
};

export const CONTENT = { NPCS, QUESTS, CODEX, ITEMS, PICKUPS, REGIONS, RANKS, SCROLL_QUESTS, BRONZE_AGE_SCROLLS, TRAVEL, RACE };
