// Duskwater Ledger — the lake's inhabitants, tackle and day-quests.
// Every name, colour and number here is invented for this game.

export const RARITY = [
  { name: "Common",    color: "#b8c7d9", mult: 1 },
  { name: "Uncommon",  color: "#7fe0a8", mult: 1.6 },
  { name: "Rare",      color: "#6fc3ff", mult: 2.6 },
  { name: "Epic",      color: "#c792ff", mult: 4.5 },
  { name: "Legendary", color: "#ffd166", mult: 8 },
];

// zone: 0 shallows, 1 mid-water, 2 the deep. depth: 0 surface .. 1 lakebed.
// when: "any" | "dawn" | "day" | "dusk" | "night" | "rain"
export const SPECIES = [
  { id: "minnow",   name: "Glass Minnow",     rarity: 0, zone: 0, depth: 0.25, kg: [0.08, 0.4],  coins: 4,   strength: 0.35, speed: 1.5, when: "any",
    body: "#cfe8ef", belly: "#f4fbff", fin: "#8fc3d4", pattern: "stripe", blurb: "So clear you can read the ledger through it." },
  { id: "perch",    name: "Pebble Perch",     rarity: 0, zone: 0, depth: 0.45, kg: [0.3, 0.95],  coins: 7,   strength: 0.5,  speed: 1.2, when: "any",
    body: "#9db38a", belly: "#e6ecc9", fin: "#6d8560", pattern: "bars", blurb: "Sleeps under flat stones and wakes up grumpy." },
  { id: "bream",    name: "Sunscale Bream",   rarity: 0, zone: 1, depth: 0.4,  kg: [0.5, 1.5],   coins: 11,  strength: 0.6,  speed: 1.1, when: "day",
    body: "#e8b34b", belly: "#fbe3a1", fin: "#c77f2e", pattern: "scales", blurb: "Carries a pocketful of noon wherever it goes." },
  { id: "catfish",  name: "Velvet Catfish",   rarity: 1, zone: 2, depth: 0.85, kg: [1.0, 3.2],   coins: 22,  strength: 0.95, speed: 0.8, when: "dusk",
    body: "#5b4a7a", belly: "#9a86bd", fin: "#3f3160", pattern: "whiskers", blurb: "Whiskers first, opinions later. Mostly whiskers." },
  { id: "trout",    name: "Ember Trout",      rarity: 1, zone: 1, depth: 0.35, kg: [0.8, 2.3],   coins: 26,  strength: 0.9,  speed: 1.7, when: "dawn",
    body: "#d96f4e", belly: "#ffd9b0", fin: "#a83e2a", pattern: "spots", blurb: "A campfire that learned to swim upstream." },
  { id: "pike",     name: "Lantern Pike",     rarity: 2, zone: 1, depth: 0.55, kg: [2.0, 5.0],   coins: 48,  strength: 1.25, speed: 1.9, when: "dusk",
    body: "#3f7d6b", belly: "#cfe8c9", fin: "#26594a", pattern: "glow", blurb: "Its jaw-lantern lights the way for smaller fish. Briefly." },
  { id: "eel",      name: "Moonmoth Eel",     rarity: 2, zone: 2, depth: 0.7,  kg: [1.5, 4.2],   coins: 55,  strength: 1.15, speed: 1.4, when: "night",
    body: "#8d9fd6", belly: "#e3e9ff", fin: "#5f6fb0", pattern: "ribbon", blurb: "Drawn to moonlight the way moths are drawn to porch lamps." },
  { id: "carp",     name: "Starbelly Carp",   rarity: 2, zone: 1, depth: 0.65, kg: [3.0, 7.0],   coins: 70,  strength: 1.35, speed: 0.9, when: "night",
    body: "#7a6aa8", belly: "#f2e8ff", fin: "#54457e", pattern: "stars", blurb: "A whole constellation, belly-up and unbothered." },
  { id: "drum",     name: "Thunder Drum",     rarity: 3, zone: 2, depth: 0.6,  kg: [4.0, 9.5],   coins: 120, strength: 1.7,  speed: 1.3, when: "rain",
    body: "#4a5d8f", belly: "#c9d6f2", fin: "#2e3d66", pattern: "rings", blurb: "Booms through the hull of every boat on the lake." },
  { id: "ribbon",   name: "Aurora Ribbonfish", rarity: 3, zone: 1, depth: 0.3, kg: [2.0, 6.0],   coins: 150, strength: 1.55, speed: 2.1, when: "night",
    body: "#57c8b4", belly: "#d8fff2", fin: "#b45fd6", pattern: "ribbon", blurb: "Wears the northern lights as a scarf, all year round." },
  { id: "sturgeon", name: "Comet Sturgeon",   rarity: 4, zone: 2, depth: 0.8,  kg: [8.0, 18.0],  coins: 320, strength: 2.2,  speed: 1.6, when: "dusk",
    body: "#d8d3c3", belly: "#ffffff", fin: "#8f8672", pattern: "comet", blurb: "Older than the dock, the ledger, and possibly the lake." },
  { id: "leviathan", name: "Gilded Leviathan", rarity: 4, zone: 2, depth: 0.9, kg: [10.0, 26.0], coins: 420, strength: 2.6,  speed: 1.2, when: "night",
    body: "#e0a92e", belly: "#ffe9a8", fin: "#9c6b14", pattern: "scales", blurb: "The last page of the ledger is reserved for this one." },
  { id: "dace",     name: "Brassback Dace",   rarity: 0, zone: 0, depth: 0.3,  kg: [0.15, 0.7], coins: 6,   strength: 0.42, speed: 1.8, when: "day",
    body: "#c98a4b", belly: "#f6ddae", fin: "#8a5a28", pattern: "stripe", blurb: "Polishes its back on the dock posts every morning." },
  { id: "sunfish",  name: "Opal Sunfish",     rarity: 1, zone: 0, depth: 0.38, kg: [0.4, 1.4],  coins: 18,  strength: 0.65, speed: 1.3, when: "day",
    body: "#7fc7c9", belly: "#ffe9c9", fin: "#e08a5a", pattern: "scales", blurb: "Changes colour when it is showing off. It is always showing off." },
  { id: "goby",     name: "Inkblot Goby",     rarity: 1, zone: 0, depth: 0.72, kg: [0.3, 1.1],  coins: 20,  strength: 0.7,  speed: 1.0, when: "night",
    body: "#3c4666", belly: "#aebadd", fin: "#232c47", pattern: "ink", blurb: "Writes its name in ink on the lakebed, then denies everything." },
  { id: "salmon",   name: "Cinder Salmon",    rarity: 2, zone: 1, depth: 0.42, kg: [1.8, 5.2],  coins: 62,  strength: 1.45, speed: 2.0, when: "dawn",
    body: "#b8543f", belly: "#f2c9a8", fin: "#6e2f26", pattern: "spots", blurb: "Runs at first light like the lake owes it money." },
  { id: "gar",      name: "Gravewater Gar",   rarity: 3, zone: 2, depth: 0.55, kg: [3.5, 9.0],  coins: 165, strength: 1.85, speed: 1.7, when: "night",
    body: "#46685c", belly: "#cfe0c8", fin: "#274239", pattern: "glow", blurb: "All teeth and patience. Mostly teeth, honestly." },
  { id: "crown",    name: "Crown of Duskwater", rarity: 4, zone: 2, depth: 0.82, kg: [9.0, 24.0], coins: 520, strength: 2.8, speed: 1.45, when: "rain",
    body: "#8a6fd6", belly: "#ffe9a8", fin: "#ffd166", pattern: "crown", blurb: "Only rises when rain drums on the surface like a coronation." },
];

export const BAITS = [
  { id: "crumb", name: "Dock Crumb",     cost: 0,   pack: 0, rareBoost: 0,    biteSpeed: 1,    desc: "Free forever. Fish tolerate it." },
  { id: "grub",  name: "Glow Grub",      cost: 15,  pack: 5, rareBoost: 0.9,  biteSpeed: 1.25, desc: "5 pack. Rare fish notice the glow." },
  { id: "fruit", name: "Starfruit Slice", cost: 40, pack: 3, rareBoost: 1.9,  biteSpeed: 1.15, desc: "3 pack. Epic fish cannot resist." },
  { id: "lure",  name: "Moon Lure",      cost: 110, pack: 1, rareBoost: 3.4,  biteSpeed: 0.95, desc: "Single use. Legends turn their heads." },
  { id: "chum",  name: "Chum Slick",     cost: 25,  pack: 3, rareBoost: 0.5,  biteSpeed: 1.65, desc: "3 pack. A glittering slick — bites come fast." },
];

export const UPGRADES = [
  { id: "rod",  name: "Willow Rod",   costs: [60, 140, 300], desc: "Longer, steadier casts into the deep." },
  { id: "line", name: "Silk Line",    costs: [50, 120, 260], desc: "A wider safe band before the line snaps." },
  { id: "reel", name: "Brass Reel",   costs: [55, 130, 280], desc: "Win line back faster in a fight." },
  { id: "lantern", name: "Ledger Lantern", costs: [45, 110, 240], desc: "Dusk & night rare fish drift into its glow." },
];

export const QUEST_POOL = [
  { id: "catch",   text: (n) => `Land ${n} fish today`,        target: () => 4,  reward: 30, metric: "catches" },
  { id: "earn",    text: (n) => `Earn ${n} coins`, target: () => 120, reward: 40, metric: "earned" },
  { id: "rare",    text: (n) => `Catch ${n} Rare+ fish`, target: () => 2, reward: 55, metric: "rare" },
  { id: "weight",  text: (n) => `Haul ${n} kg of fish`,         target: () => 12, reward: 45, metric: "kg" },
  { id: "perfect", text: (n) => `Hook ${n} fish perfectly`,     target: () => 2,  reward: 50, metric: "perfect" },
  { id: "deep",    text: (n) => `Catch ${n} fish from the deep`, target: () => 2, reward: 45, metric: "deep" },
  { id: "combo",   text: (n) => `Build a ${n}-fish streak`,       target: () => 3, reward: 50, metric: "bestCombo" },
  { id: "counter", text: (n) => `Counter ${n} surging runs`,     target: () => 4, reward: 55, metric: "counters" },
  { id: "trophy",  text: (n) => `Land ${n} trophy-size fish`,    target: () => 1, reward: 70, metric: "trophies" },
];

// Angler ranks, earned by lifetime score. The ledger remembers.
export const RANKS = [
  { name: "Dock Novice", at: 0 },
  { name: "Bobber Watcher", at: 250 },
  { name: "Ledger Hand", at: 700 },
  { name: "Dusk Angler", at: 1500 },
  { name: "Moonrise Fisher", at: 2800 },
  { name: "Keeper of Duskwater", at: 5000 },
  { name: "Ledger Legend", at: 8500 },
];

// What the lake occasionally gives back instead of a fish.
export const TREASURES = [
  { id: "cache", name: "Sunken coin cache", coins: [35, 90], note: "Old coins, still spendable. The lake keeps no receipts." },
  { id: "bottle", name: "Message in a bottle", coins: [15, 40], note: "\u201cThe big one is real. — a previous keeper\u201d" },
  { id: "charm", name: "Golden hook charm", coins: [60, 140], note: "Warm to the touch. Somewhere, a legend turns its head." },
];

export const WEATHERS = [
  { id: "clear", name: "Clear sky",  note: "Calm water, honest fish." },
  { id: "breeze", name: "Lake breeze", note: "Wind nudges every cast sideways." },
  { id: "rain",  name: "Soft rain",  note: "Fish bite faster; the Thunder Drum stirs." },
  { id: "mist",  name: "Evening mist", note: "Rare shapes drift closer to the dock." },
];
