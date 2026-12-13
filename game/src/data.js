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
];

export const BAITS = [
  { id: "crumb", name: "Dock Crumb",     cost: 0,   pack: 0, rareBoost: 0,    biteSpeed: 1,    desc: "Free forever. Fish tolerate it." },
  { id: "grub",  name: "Glow Grub",      cost: 15,  pack: 5, rareBoost: 0.9,  biteSpeed: 1.25, desc: "5 pack. Rare fish notice the glow." },
  { id: "fruit", name: "Starfruit Slice", cost: 40, pack: 3, rareBoost: 1.9,  biteSpeed: 1.15, desc: "3 pack. Epic fish cannot resist." },
  { id: "lure",  name: "Moon Lure",      cost: 110, pack: 1, rareBoost: 3.4,  biteSpeed: 0.95, desc: "Single use. Legends turn their heads." },
];

export const UPGRADES = [
  { id: "rod",  name: "Willow Rod",   costs: [60, 140, 300], desc: "Longer, steadier casts into the deep." },
  { id: "line", name: "Silk Line",    costs: [50, 120, 260], desc: "A wider safe band before the line snaps." },
  { id: "reel", name: "Brass Reel",   costs: [55, 130, 280], desc: "Win line back faster in a fight." },
];

export const QUEST_POOL = [
  { id: "catch",   text: (n) => `Land ${n} fish today`,        target: () => 4,  reward: 30, metric: "catches" },
  { id: "earn",    text: (n) => `Earn ${n} coins`, target: () => 120, reward: 40, metric: "earned" },
  { id: "rare",    text: (n) => `Catch ${n} Rare+ fish`, target: () => 2, reward: 55, metric: "rare" },
  { id: "weight",  text: (n) => `Haul ${n} kg of fish`,         target: () => 12, reward: 45, metric: "kg" },
  { id: "perfect", text: (n) => `Hook ${n} fish perfectly`,     target: () => 2,  reward: 50, metric: "perfect" },
  { id: "deep",    text: (n) => `Catch ${n} fish from the deep`, target: () => 2, reward: 45, metric: "deep" },
];

export const WEATHERS = [
  { id: "clear", name: "Clear sky",  note: "Calm water, honest fish." },
  { id: "breeze", name: "Lake breeze", note: "Wind nudges every cast sideways." },
  { id: "rain",  name: "Soft rain",  note: "Fish bite faster; the Thunder Drum stirs." },
  { id: "mist",  name: "Evening mist", note: "Rare shapes drift closer to the dock." },
];
