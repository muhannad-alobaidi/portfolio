/*
  Two Rivers, as the laptop tells it. Names, counts and dates were read from the
  game's own project on 30 Dec 2026; the pictures in public/tworivers are its art,
  made smaller.
*/
export const ART = '/tworivers/';

/* what runs on the laptop's screen from afar */
export const TEASERS = [
  { art: 'gate.webp', title: 'Two Rivers', text: 'A game I am making' },
  {
    art: 'night.webp',
    cards: ['heroes/ishtar.webp', 'heroes/gilgamesh.webp', 'heroes/ereshkigal.webp'],
    title: 'Heroes of Mesopotamia',
    text: 'Sneak peek, in development',
  },
  { art: 'world/stage2.webp', title: 'Guard the Tablet', text: 'Click to look inside' },
];

export const FACTIONS = {
  ancients: 'Ancients',
  babylon: 'Babylon',
  assyria: 'Assyria',
  wisdom: 'House of Wisdom',
  legend: 'Land and Legend',
  nights: 'Thousand and One Nights',
  irkalla: 'Irkalla',
};

/* id, name, Arabic name, faction, class, who that is */
export const HEROES = [
  ['gilgamesh', 'Gilgamesh', 'جلجامش', 'ancients', 'Fighter', 'King of Uruk, two thirds god.'],
  ['enkidu', 'Enkidu', 'أنكيدو', 'ancients', 'Defender', 'The wild brother, shaped from clay.'],
  ['hammurabi', 'Hammurabi', 'حمورابي', 'babylon', 'Fighter', 'King of Babylon, who gave it its law.'],
  ['ishtar', 'Ishtar', 'عشتار', 'babylon', 'Mage', 'The morning star, and the evening star.'],
  ['ashurbanipal', 'Ashurbanipal', 'آشوربانيبال', 'assyria', 'Marksman', 'Hunter of lions, keeper of the library.'],
  ['lamassu', 'Lamassu', 'لاماسو', 'assyria', 'Defender', 'The winged bull that guards the gate.'],
  ['as_suli', 'As-Suli', 'الصولي', 'wisdom', 'Fighter', 'The master of chess.'],
  ['zarqa', 'Zarqa', 'زرقاء', 'wisdom', 'Marksman', 'She throws pots of burning naphtha.'],
  ['saalwa', 'The Saalwa', 'السعلوة', 'legend', 'Mage', 'She waits by the river bank.'],
  ['antara', 'Antara', 'عنترة', 'legend', 'Fighter', 'The knight the poems are about.'],
  ['shahrazad', 'Shahrazad', 'شهرزاد', 'nights', 'Mage', 'A new tale every night.'],
  ['sinbad', 'Sinbad the Sailor', 'السندباد البحري', 'nights', 'Fighter', 'Seven voyages out of Basra.'],
  ['ereshkigal', 'Ereshkigal', 'إريشكيغال', 'irkalla', 'Mage', 'Queen of the underworld.'],
  ['nergal', 'Nergal', 'نيرغال', 'irkalla', 'Fighter', 'War, plague and the scorching sun.'],
].map(([id, name, ar, faction, role, text]) => ({ id, name, ar, faction, role, text }));

/* the campaign: each chapter has a land, a band of monsters and a boss */
export const CHAPTERS = [
  {
    land: 'The Basra marshes',
    stages: 9,
    band: 'Black Water',
    boss: ['asag', 'Asag', 'His black water rises through the reeds.'],
    monsters: [['raider', 'Raider'], ['slinger', 'Slinger'], ['shaman', 'Shaman'], ['champion', 'Champion']],
  },
  {
    land: 'The Euphrates and Babylon',
    stages: 10,
    band: 'Wind of Pazuzu',
    boss: ['pazuzu', 'Pazuzu', 'King of the wind demons.'],
    monsters: [['dustjackal', 'Dust Jackal'], ['sirrush', 'Sirrush Hatchling'], ['lilitu', 'Lilitu'], ['windimp', 'Wind Imp']],
  },
  {
    land: 'The Tigris and Nineveh',
    stages: 11,
    band: "Tiamat's Brood",
    boss: ['kingu', 'Kingu', 'He held the Tablet of Destinies first, and wants it back.'],
    monsters: [['uridimmu', 'Uridimmu'], ['kusarikku', 'Kusarikku'], ['girtablullu', 'Girtablullu'], ['ugallu', 'Storm Ugallu']],
  },
  {
    land: 'The desert road to Uruk',
    stages: 12,
    band: 'The Stone Brood',
    boss: ['kur', 'Kur', 'The living mountain.'],
    monsters: [['flintrunner', 'Flint Runner'], ['basaltgiant', 'Basalt Giant'], ['sandwraith', 'Sand Wraith'], ['haematitegolem', 'Haematite Golem']],
  },
];

export const COUNTS = { heroes: 62, planned: 100, monsters: 48, stages: 42, factions: 7 };

/* 'done' | 'now' | 'next' */
export const PARTS = [
  ['Campaign: 4 chapters, 42 stages', 'done'],
  ['Hard and Nightmare on every chapter', 'done'],
  ['Four kinds of raids: resources, artifacts, gear, promotion', 'done'],
  ['Gallery and monster guide', 'done'],
  ['Final effects and stage life, one hero at a time', 'now'],
  ['The new glass interface, screen by screen', 'now'],
  ['The remaining heroes', 'next'],
  ['Arena and clans', 'next'],
];

export const LOG = [
  ['30 Nov', 'First playable battle'],
  ['2 Dec', 'First 3D monsters'],
  ['7 Dec', 'Chapters 2, 3 and 4'],
  ['16 Dec', 'Painted boards for chapters 3 and 4'],
  ['27 Dec', 'Hard and Nightmare'],
  ['29 Dec', 'Promotion raids, new chapter maps'],
];
