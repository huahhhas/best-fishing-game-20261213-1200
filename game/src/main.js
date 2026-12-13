// Duskwater Ledger — a moonrise fishing game.
// Cast for the deep, grade your splash, hook on the gold ring, then win the
// tension fight: reel, ease off, and counter each telegraphed run (lean
// against it, or brace for a dive). Land fish back-to-back to build a streak
// multiplier, chase feeding frenzies and trophy sizes, and fill all 18 pages
// of the ledger before night closes the book. Progress saves locally.

import { SPECIES, BAITS, UPGRADES, QUEST_POOL, WEATHERS, RARITY, RANKS, TREASURES } from "./data.js";
import { LakeAudio } from "./audio.js";
import {
  W, H, SURFACE, palette, phaseName, drawSky, drawHills, drawWater,
  drawDock, drawFish, drawAngler, roundRect, panel, text,
} from "./art.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const statusEl = document.getElementById("status");
const params = new URLSearchParams(location.search);

// Deterministic RNG when a seed is given (screenshots, replays); free otherwise.
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
let seedNum = 987654321;
if (params.get("seed")) {
  seedNum = 0;
  for (const ch of params.get("seed")) seedNum = (seedNum * 31 + ch.charCodeAt(0)) | 0;
} else {
  seedNum = (Math.random() * 1e9) | 0;
}
const rng = mulberry32(seedNum);
const rand = (a, b) => a + rng() * (b - a);
const pick = (arr) => arr[(rng() * arr.length) | 0];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

const DAY_LENGTH = 200; // seconds from dawn to full night
const DOCK_X = 212, DOCK_Y = SURFACE - 26;
const ZONE_NAMES = ["the shallows", "mid-water", "the deep"];

const audio = new LakeAudio();

const G = {
  state: "title",        // title | idle | charging | casting | waiting | bite | fight | caught | dayend
  overlay: null,         // null | log | shop | help | pause
  time: 0,
  day: 1,
  dayElapsed: 0,
  coins: 40,
  score: 0,
  baitIdx: 0,
  baitStock: { grub: 2, fruit: 0, lure: 0, chum: 1 },
  upgrades: { rod: 0, line: 0, reel: 0, lantern: 0 },
  combo: 0,              // landed-fish streak; each step pays +6% coins
  frenzy: 0,             // seconds left in a feeding frenzy
  frenzyTimer: 48,       // seconds until the next one stirs
  tutorial: true,        // guided first casts, until the first catch / T
  shake: 0,
  treasure: null,        // { kind, coins, x, t } while a find surfaces
  collection: {},        // species id -> { count, best }
  totalCatches: 0,
  bestKg: 0,
  dayStats: null,
  quests: [],
  weather: WEATHERS[0],
  weatherTimer: 42,
  wind: 0,
  targetX: 880,
  power: 0,
  powerDir: 1,
  cast: null,            // { t, fromX, fromY, toX, zone, meters }
  bobber: null,          // { x, y, dip }
  waitTimer: 0,
  nibbleTimer: 0,
  bite: null,            // { sp, kg, ring, perfectZone }
  fight: null,           // { sp, kg, dist, startDist, tension, stamina, surge, surgeTimer, snap, slack, perfect }
  lastCatch: null,
  message: "",
  messageTimer: 0,
  held: false,
  reelClickTimer: 0,
  castArm: 0,
  bend: 0,
  dayEnded: false,
};

const ambient = [];   // fish shadows cruising under the surface
const ripples = [];
const particles = [];
const floaters = [];  // rising text popups
const coinFx = [];    // coins arcing from a catch into the HUD balance
const stars = Array.from({ length: 130 }, () => ({ x: rng() * W, y: rng() * 330, r: rng() < 0.12 ? 2.4 : 1.4, p: rng() * 6.28 }));
const pines = [];
for (let i = 0; i < 42; i++) {
  const x = 360 + rng() * 900;
  pines.push({ x, y: SURFACE - 8 - rng() * 26, s: rand(0.55, 1.25) });
}
const fireflies = Array.from({ length: 26 }, () => ({ x: rand(320, 1260), y: rand(300, 470), p: rng() * 6.28 }));
const rainDrops = Array.from({ length: 150 }, () => ({ x: rng() * W, y: rng() * H, v: rand(620, 900) }));

function freshDayStats() {
  return { catches: 0, earned: 0, rare: 0, kg: 0, perfect: 0, deep: 0, escaped: 0, snapped: 0,
           bestCombo: 0, counters: 0, trophies: 0, treasures: 0, perfectCasts: 0 };
}

// Size grades: where a catch falls inside its species' weight range.
function sizeGrade(sp, kg) {
  const frac = (kg - sp.kg[0]) / Math.max(0.01, sp.kg[1] - sp.kg[0]);
  if (frac >= 0.88) return { name: "TROPHY", mult: 1.6, frac };
  if (frac >= 0.68) return { name: "XL", mult: 1.3, frac };
  if (frac >= 0.45) return { name: "Large", mult: 1.12, frac };
  if (frac >= 0.22) return { name: "Regular", mult: 1, frac };
  return { name: "Small", mult: 0.85, frac };
}
function comboMult() { return 1 + Math.min(G.combo, 12) * 0.06; }
function rankOf() {
  let r = RANKS[0], next = null;
  for (const cand of RANKS) {
    if (G.score >= cand.at) r = cand;
    else { next = cand; break; }
  }
  return { ...r, next };
}

// Local save (never in screenshot/seed mode, so staged shots stay honest).
const SAVE_KEY = "duskwater-ledger-v2";
function saveGame() {
  if (params.get("shot") || params.get("seed")) return;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      coins: G.coins, score: G.score, day: G.day, baitStock: G.baitStock,
      upgrades: G.upgrades, collection: G.collection,
      totalCatches: G.totalCatches, bestKg: G.bestKg,
    }));
  } catch { /* private mode: play on without a save */ }
}
function loadGame() {
  if (params.get("shot") || params.get("seed")) return;
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return;
    const s = JSON.parse(raw);
    if (typeof s.coins === "number") G.coins = s.coins;
    if (typeof s.score === "number") G.score = s.score;
    if (typeof s.day === "number") G.day = s.day;
    if (s.baitStock) G.baitStock = { ...G.baitStock, ...s.baitStock };
    if (s.upgrades) G.upgrades = { ...G.upgrades, ...s.upgrades };
    if (s.collection) G.collection = s.collection;
    if (typeof s.totalCatches === "number") G.totalCatches = s.totalCatches;
    if (typeof s.bestKg === "number") G.bestKg = s.bestKg;
    if (G.totalCatches > 0) G.tutorial = false;
  } catch { /* a corrupt save never blocks the dock */ }
}
loadGame();
G.dayStats = freshDayStats();

function rollQuests() {
  const pool = [...QUEST_POOL];
  G.quests = [];
  for (let i = 0; i < 3; i++) {
    const q = pool.splice((rng() * pool.length) | 0, 1)[0];
    G.quests.push({ ...q, targetN: q.target(), done: false });
  }
}
rollQuests();

function say(msg, secs = 3.2) {
  G.message = msg;
  G.messageTimer = secs;
  statusEl.textContent = msg;
}

function zoneOf(x) { return x < 640 ? 0 : x < 950 ? 1 : 2; }
function metersOf(x) { return clamp((x - 300) / 27, 5, 36); }
function dayT() { return clamp(G.dayElapsed / DAY_LENGTH, 0, 1); }

function spawnAmbient() {
  while (ambient.length < 11) {
    const sp = pick(SPECIES.filter((s) => s.rarity <= 2));
    ambient.push({
      sp,
      x: rand(380, 1240),
      y: SURFACE + 46 + sp.depth * 250 + rand(-16, 16),
      dir: rng() < 0.5 ? -1 : 1,
      speed: rand(14, 34) * sp.speed,
      size: rand(44, 86),
      phase: rng() * 6.28,
    });
  }
}
spawnAmbient();

function splash(x, y, n = 16, color = "rgba(220,242,255,") {
  for (let i = 0; i < n; i++) {
    particles.push({
      x, y, vx: rand(-70, 70), vy: rand(-190, -40),
      life: rand(0.35, 0.8), max: 0.8, r: rand(1.6, 3.6), color,
    });
  }
  ripples.push({ x, y: SURFACE + 4, r: 6, max: rand(46, 78), a: 0.55 });
}

function floater(x, y, str, color = "#ffe9a8", size = 24) {
  floaters.push({ x, y, str, color, size, life: 1.9 });
}

// ---------- species selection ----------
function phaseKey() {
  const t = dayT();
  if (G.weather.id === "rain") return "rain";
  if (t < 0.16) return "dawn";
  if (t < 0.55) return "day";
  if (t < 0.86) return "dusk";
  return "night";
}

function chooseFish(zone) {
  const bait = BAITS[G.baitIdx];
  const phase = phaseKey();
  const base = [100, 40, 16, 5.5, 1.7];
  let total = 0;
  const weights = SPECIES.map((sp) => {
    let w = base[sp.rarity];
    const zd = Math.abs(sp.zone - zone);
    w *= zd === 0 ? 3.2 : zd === 1 ? 1 : 0.14;
    if (sp.when === phase) w *= 3.4;
    else if (sp.when !== "any") w *= 0.32;
    if (sp.rarity >= 2) w *= 1 + bait.rareBoost * (sp.rarity - 1) * 0.85;
    if (G.weather.id === "mist" && sp.rarity >= 2) w *= 1.7;
    if (G.weather.id === "rain" && (sp.id === "drum" || sp.id === "crown")) w *= 4;
    if (G.frenzy > 0 && sp.rarity >= 1) w *= 1 + sp.rarity * 0.55;
    if (G.upgrades.lantern > 0 && (phase === "dusk" || phase === "night") && sp.rarity >= 2) {
      w *= 1 + G.upgrades.lantern * 0.45;
    }
    if (G.cast && G.cast.grade === "PERFECT" && sp.rarity >= 2) w *= 1.8;
    total += w;
    return w;
  });
  let roll = rng() * total;
  let sp = SPECIES[0];
  for (let i = 0; i < SPECIES.length; i++) {
    roll -= weights[i];
    if (roll <= 0) { sp = SPECIES[i]; break; }
  }
  const skew = Math.pow(rng(), 1.35);
  const kg = lerp(sp.kg[0], sp.kg[1], skew);
  return { sp, kg };
}

function fishSize(sp, kg) {
  return clamp(52 + Math.sqrt(kg) * 34, 56, 205);
}

// ---------- flow ----------
function startDay() {
  G.dayElapsed = 0;
  G.dayStats = freshDayStats();
  G.dayEnded = false;
  rollQuests();
  G.state = "idle";
  G.overlay = null;
  say(`Day ${G.day} on Duskwater. The ledger is open — cast when ready.`, 4);
}

function currentBait() { return BAITS[G.baitIdx]; }

function beginCharge() {
  if (G.state !== "idle") return;
  const bait = currentBait();
  if (bait.pack > 0 && (G.baitStock[bait.id] || 0) <= 0) {
    say(`No ${bait.name} left — buy more in the shop (B), or pick another bait.`);
    G.baitIdx = 0;
    return;
  }
  G.state = "charging";
  G.power = 0;
  G.powerDir = 1;
}

function releaseCast() {
  if (G.state !== "charging") return;
  const bait = currentBait();
  if (bait.pack > 0) G.baitStock[bait.id]--;
  // The gold band sits at 62–82 power: land on your marker. Short or long
  // power throws short or long of it; wind and a better rod shift the result.
  const gold = 72;
  const err = (G.power - gold) * 6.4;
  const rodBonus = G.upgrades.rod * 26;
  const windPush = G.weather.id === "breeze" ? G.wind * 46 : 0;
  const toX = clamp(G.targetX + err + windPush + rand(-8, 8), 392, 1246);
  const off = Math.abs(G.power - gold);
  const grade = off <= 4 ? "PERFECT" : off <= 10 ? "Great" : off <= 20 ? "Good" : "Wild";
  G.cast = { t: 0, toX, zone: zoneOf(toX), meters: metersOf(toX) + rodBonus / 27, grade };
  if (grade === "PERFECT") G.dayStats.perfectCasts++;
  G.state = "casting";
  audio.cast();
}

function landBobber() {
  const { toX, zone } = G.cast;
  G.bobber = { x: toX, y: SURFACE + 3, dip: 0 };
  splash(toX, SURFACE, 20);
  audio.splash();
  const bait = currentBait();
  let wait = rand(2.6, 6.2) / bait.biteSpeed;
  if (G.weather.id === "rain") wait *= 0.68;
  if (G.frenzy > 0) wait *= 0.55;
  if (zone === 2) wait *= 1.25;
  const gradeWait = { PERFECT: 0.55, Great: 0.78, Good: 1, Wild: 1.18 }[G.cast.grade];
  wait *= gradeWait;
  G.waitTimer = wait;
  G.nibbleTimer = rand(0.9, 1.8);
  G.state = "waiting";
  audio.grade(G.cast.grade === "PERFECT");
  if (G.cast.grade === "PERFECT") {
    floater(toX, SURFACE - 84, "PERFECT CAST!", "#ffd166", 30);
    splash(toX, SURFACE, 26, "rgba(255,233,168,");
  }
  say(`${G.cast.grade} cast — bobber down in ${ZONE_NAMES[zone]} (${G.cast.meters.toFixed(0)} m). Watch it…`, 2.6);
}

function startBite() {
  // Now and then the lake gives back something that is not a fish.
  if (rng() < 0.07) {
    const kind = pick(TREASURES);
    const coins = Math.round(rand(kind.coins[0], kind.coins[1]));
    G.treasure = { kind, coins, x: G.bobber.x, t: 0 };
    G.state = "treasure";
    G.dayStats.treasures++;
    G.coins += coins;
    G.score += coins;
    audio.treasure();
    splash(G.bobber.x, SURFACE, 34, "rgba(255,233,168,");
    floater(G.bobber.x, SURFACE - 120, `+${coins} coins`, "#ffd166", 30);
    say(`${kind.name}! ${kind.note} (+${coins} coins)`, 4.2);
    saveGame();
    return;
  }
  const { sp, kg } = chooseFish(G.cast.zone);
  G.bite = { sp, kg, ring: 1, window: clamp(1.05 - sp.speed * 0.14, 0.62, 1.0) };
  G.bobber.dip = 1;
  splash(G.bobber.x, SURFACE, 12);
  audio.bite();
  G.state = "bite";
  say("A bite! Press when the ring turns gold!", 1.6);
}

function hookFish(perfect) {
  const { sp, kg } = G.bite;
  G.bite = null;
  const dist = G.cast.meters;
  G.fight = {
    sp, kg, dist, startDist: dist, tension: 34,
    stamina: (0.55 + sp.strength * 0.45) * (perfect ? 0.72 : 1),
    surge: 0, surgeTimer: rand(1.6, 2.6), telegraph: 0,
    snap: 0, slack: 0, perfect, jump: 0, flash: 0,
    runDir: 0, countered: false, counters: 0,
  };
  if (perfect) G.dayStats.perfect++;
  G.state = "fight";
  audio.hook(perfect);
  splash(G.bobber.x, SURFACE, perfect ? 30 : 20);
  say(perfect ? `Perfect hook! Something strong — a ${sp.name}?` : `Hooked! Hold to reel, ease off when it surges.`, 2.8);
  checkQuests();
}

function loseFish(reason) {
  const f = G.fight;
  if (G.combo >= 3) floater(W / 2, 170, `Streak lost at ×${G.combo}`, "#ff8a7a", 26);
  G.combo = 0;
  G.shake = Math.max(G.shake, reason === "snap" ? 7 : 3);
  if (reason === "snap") { G.dayStats.snapped++; audio.snap(); say("The line snapped! The lake keeps that one."); }
  else if (reason === "slack") { G.dayStats.escaped++; audio.escape(); say("Too much slack — it shook the hook free."); }
  else { G.dayStats.escaped++; audio.escape(); say("It ran for the deep and won."); }
  if (f) splash(fishX(), SURFACE, 18);
  G.fight = null;
  G.bobber = null;
  G.state = "idle";
  maybeDayEnd();
}

function landFish() {
  const f = G.fight;
  const sp = f.sp;
  const grade = sizeGrade(sp, f.kg);
  if (grade.name === "TROPHY") G.dayStats.trophies++;
  const streakBefore = G.combo;
  G.combo++;
  G.dayStats.bestCombo = Math.max(G.dayStats.bestCombo, G.combo);
  let coins = Math.round(sp.coins * (0.72 + grade.frac * 0.75) * grade.mult);
  if (f.perfect) coins = Math.round(coins * 1.25);
  coins = Math.round(coins * comboMult());
  G.coins += coins;
  G.score += coins + sp.rarity * 25;
  G.totalCatches++;
  G.dayStats.catches++;
  G.dayStats.earned += coins;
  G.dayStats.kg += f.kg;
  if (sp.rarity >= 2) G.dayStats.rare++;
  if (G.cast.zone === 2) G.dayStats.deep++;
  if (f.kg > G.bestKg) G.bestKg = f.kg;
  const rec = G.collection[sp.id] || { count: 0, best: 0 };
  const isNew = rec.count === 0;
  const isRecord = !isNew && f.kg > rec.best;
  rec.count++;
  rec.best = Math.max(rec.best, f.kg);
  G.collection[sp.id] = rec;
  G.lastCatch = { sp, kg: f.kg, coins, perfect: f.perfect, isNew, isRecord,
                  zone: G.cast.zone, grade: grade.name, combo: G.combo,
                  counters: f.counters, streakBefore };
  G.tutorial = false;
  for (let i = 0; i < Math.min(14, 4 + sp.rarity * 3); i++) {
    coinFx.push({ x: 430 + rand(-30, 30), y: SURFACE - 90 + rand(-16, 16),
                  t: -i * 0.05, sx: 430, sy: SURFACE - 90 });
  }
  if (sp.rarity >= 3) G.shake = Math.max(G.shake, 5);
  saveGame();
  G.fight = null;
  G.bobber = null;
  G.state = "caught";
  audio.caught(sp.rarity);
  setTimeout(() => audio.coin(), 350);
  splash(430, SURFACE, 34, "rgba(255,233,168,");
  floater(430, SURFACE - 130, `+${coins} coins`, "#ffd166", 30);
  if (G.combo >= 2) { floater(430, SURFACE - 168, `STREAK ×${G.combo}  (+${Math.round((comboMult() - 1) * 100)}%)`, "#7fe0a8", 24); audio.combo(G.combo); }
  say(`Caught a ${sp.name}, ${f.kg.toFixed(2)} kg — sold to the ledger for ${coins} coins.`, 4);
  checkQuests();
}

function checkQuests() {
  for (const q of G.quests) {
    if (q.done) continue;
    const progress = q.metric === "kg" ? G.dayStats.kg : G.dayStats[q.metric];
    if (progress >= q.targetN) {
      q.done = true;
      G.coins += q.reward;
      G.score += q.reward;
      audio.quest();
      floater(W / 2, 150, `Quest complete  +${q.reward} coins`, "#7fe0a8", 28);
      say(`Quest complete: ${q.text(q.targetN)} (+${q.reward} coins)`, 3.6);
    }
  }
}

function maybeDayEnd() {
  if (G.dayEnded && (G.state === "idle")) {
    G.state = "dayend";
    say(`Night falls on Duskwater. Day ${G.day} is written into the ledger.`, 5);
  }
}

function fishX() {
  if (!G.fight) return G.bobber ? G.bobber.x : 700;
  return clamp(320 + G.fight.dist * 27, 360, 1252);
}
function fishY() {
  if (!G.fight) return SURFACE + 90;
  const f = G.fight;
  const base = SURFACE + 44 + f.sp.depth * 238;
  const struggle = Math.sin(G.time * 3.1) * 16 * (0.4 + f.stamina);
  const rise = f.dist < 9 ? (9 - f.dist) * 9 : 0;
  return clamp(base + struggle - rise - f.jump * 120, SURFACE - 70, H - 70);
}

// ---------- update ----------
function update(dt) {
  G.time += dt;
  if (G.messageTimer > 0) G.messageTimer -= dt;
  for (let i = ripples.length - 1; i >= 0; i--) {
    const r = ripples[i];
    r.r += dt * 46; r.a -= dt * 0.5;
    if (r.a <= 0 || r.r > r.max) ripples.splice(i, 1);
  }
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 520 * dt;
    if (p.life <= 0) particles.splice(i, 1);
  }
  for (let i = floaters.length - 1; i >= 0; i--) {
    const f = floaters[i];
    f.life -= dt; f.y -= dt * 34;
    if (f.life <= 0) floaters.splice(i, 1);
  }
  for (let i = coinFx.length - 1; i >= 0; i--) {
    const c = coinFx[i];
    c.t += dt * 1.5;
    if (c.t >= 1) coinFx.splice(i, 1);
  }
  G.shake = Math.max(0, G.shake - dt * 16);
  for (const a of ambient) {
    a.x += a.dir * a.speed * (G.frenzy > 0 ? 2.1 : 1) * dt;
    a.y += Math.sin(G.time * 1.4 + a.phase) * 7 * dt;
    if (a.x > 1270) a.dir = -1;
    if (a.x < 360) a.dir = 1;
    if (rng() < dt * 0.05) a.dir *= -1;
  }
  if (G.state === "title" || G.state === "dayend" || G.overlay) {
    audio.update(0);
    return;
  }

  // The day turns; weather rolls through.
  if (!G.dayEnded) {
    G.dayElapsed += dt;
    if (G.dayElapsed >= DAY_LENGTH) {
      G.dayEnded = true;
      if (G.state === "idle" || G.state === "waiting" || G.state === "charging") {
        G.bobber = null;
        G.state = "idle";
        maybeDayEnd();
      } else {
        say("Night falls — land this one, then the ledger closes.", 3.4);
      }
    }
  }
  G.weatherTimer -= dt;
  if (G.weatherTimer <= 0 && !G.dayEnded) {
    G.weatherTimer = rand(38, 56);
    const next = pick(WEATHERS.filter((w) => w.id !== G.weather.id));
    G.weather = next;
    G.wind = next.id === "breeze" ? (rng() < 0.5 ? -1 : 1) : 0;
    say(`${next.name}. ${next.note}`, 3.6);
  }
  // Feeding frenzies: brief windows where everything bites, and bites rare.
  if (G.frenzy > 0) {
    G.frenzy -= dt;
    if (rng() < dt * 10) ripples.push({ x: rand(380, 1250), y: SURFACE + rand(2, 46), r: 4, max: rand(24, 48), a: 0.5 });
    if (G.frenzy <= 0) say("The frenzy settles. The lake breathes again.", 2.6);
  } else if (!G.dayEnded) {
    G.frenzyTimer -= dt;
    if (G.frenzyTimer <= 0) {
      G.frenzy = 26;
      G.frenzyTimer = rand(55, 85);
      audio.frenzy();
      floater(W / 2, 150, "FEEDING FRENZY!", "#7fe0a8", 36);
      say("Feeding frenzy! Fish bite fast and rare shapes rise — cast now!", 4);
    }
  }
  if (G.weather.id === "rain" && rng() < dt * 7) {
    ripples.push({ x: rand(360, 1260), y: SURFACE + rand(2, 60), r: 3, max: rand(16, 30), a: 0.4 });
  }

  const targetBend = G.state === "fight" ? clamp(G.fight.tension / 115, 0.15, 1)
    : G.state === "charging" ? 0.35 + G.power / 220
    : G.state === "bite" ? 0.55 : 0.08;
  G.bend = lerp(G.bend, targetBend, dt * 7);
  const targetArm = G.state === "charging" ? -0.55 : G.state === "casting" ? 0.75 : 0;
  G.castArm = lerp(G.castArm, targetArm, dt * 9);

  if (G.state === "charging") {
    G.power += G.powerDir * dt * 118;
    if (G.power >= 100) { G.power = 100; G.powerDir = -1; }
    if (G.power <= 0) { G.power = 0; G.powerDir = 1; }
  } else if (G.state === "casting") {
    G.cast.t += dt / 0.95;
    if (G.cast.t >= 1) landBobber();
  } else if (G.state === "waiting") {
    G.waitTimer -= dt;
    G.nibbleTimer -= dt;
    G.bobber.dip = Math.max(0, G.bobber.dip - dt * 3);
    if (G.nibbleTimer <= 0 && G.waitTimer > 0.7) {
      G.nibbleTimer = rand(0.9, 2.0);
      G.bobber.dip = 0.45;
      ripples.push({ x: G.bobber.x, y: SURFACE + 4, r: 4, max: 34, a: 0.45 });
      audio.nibble();
    }
    if (G.waitTimer <= 0) startBite();
  } else if (G.state === "bite") {
    G.bite.ring -= dt / G.bite.window;
    G.bobber.dip = 1;
    if (rng() < dt * 9) splash(G.bobber.x + rand(-16, 16), SURFACE, 3);
    if (G.bite.ring <= 0) {
      G.combo = 0;
      const name = G.bite.sp.name;
      G.bite = null;
      G.bobber = null;
      G.state = "idle";
      audio.escape();
      say(`It slipped away — that was a ${name}. Cast again.`);
      maybeDayEnd();
    }
  } else if (G.state === "fight") {
    updateFight(dt);
  } else if (G.state === "treasure" && G.treasure) {
    G.treasure.t += dt;
    if (rng() < dt * 8) splash(G.treasure.x + rand(-26, 26), SURFACE, 3, "rgba(255,233,168,");
    if (G.treasure.t > 3.4) {
      G.treasure = null; G.bobber = null; G.state = "idle"; maybeDayEnd();
    }
  }
  audio.update(G.state === "fight" ? 0.8 : 0.15);
}

function updateFight(dt) {
  const f = G.fight;
  const lineLv = G.upgrades.line;
  const danger = 86 + lineLv * 4 + (f.perfect ? 5 : 0);
  f.flash = Math.max(0, f.flash - dt * 3);
  f.jump = Math.max(0, f.jump - dt * 1.6);

  // Surge cycle: a shiver of warning, then the fish runs.
  if (f.surge > 0) {
    f.surge -= dt;
    if (rng() < dt * 10) splash(fishX() + rand(-24, 24), SURFACE, 4);
  } else if (f.telegraph > 0) {
    f.telegraph -= dt;
    f.flash = 0.5 + Math.sin(G.time * 26) * 0.5;
    if (f.telegraph <= 0) {
      f.surge = rand(0.9, 1.5) * (0.6 + f.stamina * 0.7);
      if (!f.countered) G.shake = Math.max(G.shake, 2.5);
      audio.surge();
      if (f.dist < 11 && rng() < 0.65) { f.jump = 1; splash(fishX(), SURFACE, 22); audio.splash(true); }
    }
  } else {
    f.surgeTimer -= dt * (0.55 + f.stamina);
    if (f.surgeTimer <= 0) {
      f.telegraph = 0.85;
      f.surgeTimer = rand(2.0, 3.4);
      // The run has a direction: lean against it, or brace for a dive.
      f.runDir = pick([-1, 1, 1, -1, 0]);
      f.countered = false;
      const cue = f.runDir === 0 ? "It dives — BRACE (↓) and ease off!"
        : f.runDir > 0 ? "It runs right — lean LEFT (←)!" : "It runs left — lean RIGHT (→)!";
      say(cue, 1.5);
    }
  }

  const surging = f.surge > 0;
  const surgeBite = surging && !f.countered ? 1 : 0.3;
  if (G.held) {
    const reelRate = (3.1 + G.upgrades.reel * 0.85) * (1.12 - f.stamina * 0.45);
    f.dist -= reelRate * dt * (surging ? (f.countered ? 0.8 : 0.25) : 1);
    f.tension += (24 + f.sp.strength * 13 + (surging ? 52 * surgeBite : 0) - lineLv * 3.5) * dt;
    f.stamina -= dt * (f.tension > 45 && f.tension < danger ? 0.055 : 0.028);
    G.reelClickTimer -= dt;
    if (G.reelClickTimer <= 0) { G.reelClickTimer = 0.09; audio.reelClick(); }
  } else {
    f.tension -= 40 * dt;
    f.dist += (surging ? 2.6 * f.sp.strength * surgeBite : 0.35) * dt;
    f.stamina += dt * 0.012;
  }
  if (surging && !G.held) f.tension += 7 * dt;
  f.tension = clamp(f.tension, 0, 112);
  f.stamina = clamp(f.stamina, 0.08, 1.15);
  f.dist = Math.max(0, f.dist);

  if (f.tension > 96) f.snap += dt * (f.tension - 92) / 14;
  else f.snap = Math.max(0, f.snap - dt * 0.7);
  if (f.tension < 9 && f.dist > 3) f.slack += dt;
  else f.slack = Math.max(0, f.slack - dt * 1.6);

  if (f.snap >= 1) return loseFish("snap");
  if (f.slack >= 2.6) return loseFish("slack");
  if (f.dist > f.startDist + 15) return loseFish("run");
  if (f.dist <= 1.1) return landFish();
}

// Counter a telegraphed run: press the lean opposite the fish's run
// (or brace ↓ for a dive). A clean counter guts its stamina and tension;
// leaning the wrong way hands it line. One counter per surge.
function counterRun(pressDir) {
  const f = G.fight;
  if (!f || G.state !== "fight" || f.countered) return;
  if (f.telegraph <= 0 && f.surge <= 0) return;
  const need = f.runDir === 0 ? 0 : -f.runDir;
  if (pressDir === need) {
    f.countered = true;
    f.counters++;
    G.dayStats.counters++;
    f.stamina = Math.max(0.08, f.stamina - 0.13);
    f.tension = Math.max(6, f.tension - 20);
    f.flash = 1;
    audio.counter();
    floater(fishX(), SURFACE - 110, "COUNTERED!", "#7fe0a8", 28);
    splash(fishX(), SURFACE, 20, "rgba(160,255,200,");
    checkQuests();
  } else {
    f.countered = true;
    f.tension = Math.min(112, f.tension + 13);
    f.dist += 0.8;
    audio.wrongWay();
    floater(fishX(), SURFACE - 110, "Wrong way!", "#ff8a7a", 24);
  }
}

// ---------- input ----------
let buttons = [];
function button(x, y, w, h, label, action, opts = {}) {
  buttons.push({ x, y, w, h, label, action, disabled: !!opts.disabled });
  const hover = mouse.x >= x && mouse.x <= x + w && mouse.y >= y && mouse.y <= y + h;
  ctx.save();
  roundRect(ctx, x, y, w, h, 11);
  ctx.fillStyle = opts.disabled ? "rgba(70,78,104,0.75)"
    : opts.primary ? (hover ? "#e8a33d" : "#d18a26")
    : hover ? "rgba(64,80,130,0.95)" : "rgba(34,44,78,0.92)";
  ctx.fill();
  ctx.strokeStyle = opts.primary ? "#ffe0a3" : "rgba(255,214,150,0.5)";
  ctx.lineWidth = 1.8;
  ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, opts.size || 17,
    opts.disabled ? "#9aa4bd" : opts.primary ? "#2a1a05" : "#f4ead2", "center", 700,
    "system-ui, sans-serif");
  ctx.restore();
}

const mouse = { x: W / 2, y: H / 2, down: false };
function toGame(e) {
  const r = canvas.getBoundingClientRect();
  const scale = Math.min(r.width / W, r.height / H);
  const ox = (r.width - W * scale) / 2, oy = (r.height - H * scale) / 2;
  return { x: (e.clientX - r.left - ox) / scale, y: (e.clientY - r.top - oy) / scale };
}

function press() {
  audio.ensure();
  if (G.overlay) return;
  if (G.state === "title") { startDay(); return; }
  if (G.state === "treasure") {
    G.treasure = null; G.bobber = null; G.state = "idle"; maybeDayEnd(); return;
  }
  if (G.state === "caught") {
    G.state = "idle";
    maybeDayEnd();
    return;
  }
  if (G.state === "dayend") { G.day++; startDay(); return; }
  if (G.state === "idle") beginCharge();
  else if (G.state === "bite") {
    const ring = G.bite.ring;
    if (ring > 0.86) {
      // Struck too early: the fish bolts.
      G.combo = 0;
      G.bite = null; G.bobber = null; G.state = "idle";
      audio.escape();
      say("Too eager! It felt the tug and bolted.");
      maybeDayEnd();
    } else {
      hookFish(ring >= 0.34 && ring <= 0.62);
    }
  } else if (G.state === "waiting") {
    G.bobber = null;
    G.state = "idle";
    say("Reeled in early. The water settles again.", 2);
    maybeDayEnd();
  }
}

function release() {
  if (G.state === "charging") releaseCast();
}

canvas.addEventListener("pointermove", (e) => {
  const p = toGame(e);
  mouse.x = p.x; mouse.y = p.y;
  if ((G.state === "idle" || G.state === "charging") && !G.overlay) {
    G.targetX = clamp(p.x, 400, 1240);
  }
});
canvas.addEventListener("pointerdown", (e) => {
  const p = toGame(e);
  mouse.x = p.x; mouse.y = p.y; mouse.down = true;
  audio.ensure();
  for (let i = buttons.length - 1; i >= 0; i--) {
    const b = buttons[i];
    if (!b.disabled && p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
      audio.ui();
      b.action();
      return;
    }
  }
  G.held = true;
  press();
});
window.addEventListener("pointerup", () => {
  mouse.down = false;
  if (G.held) { G.held = false; release(); }
});

window.addEventListener("keydown", (e) => {
  if (e.repeat) return;
  const k = e.key.toLowerCase();
  audio.ensure();
  if (k === " " || k === "enter") {
    e.preventDefault();
    G.held = true;
    press();
  } else if (k === "arrowleft" || k === "a") {
    if (G.state === "fight") counterRun(-1);
    else G.targetX = clamp(G.targetX - 46, 400, 1240);
  } else if (k === "arrowright" || k === "d") {
    if (G.state === "fight") counterRun(1);
    else G.targetX = clamp(G.targetX + 46, 400, 1240);
  } else if (k === "arrowdown" || k === "s") {
    if (G.state === "fight") counterRun(0);
  } else if (k >= "1" && k <= "5") { G.baitIdx = Number(k) - 1; say(`Bait: ${currentBait().name}. ${currentBait().desc}`, 2.2); }
  else if (k === "t") { G.tutorial = !G.tutorial; say(G.tutorial ? "Guide on." : "Guide off. Good luck, keeper.", 1.6); }
  else if (k === "l") G.overlay = G.overlay === "log" ? null : "log";
  else if (k === "b") G.overlay = G.overlay === "shop" ? null : "shop";
  else if (k === "h" || k === "?") G.overlay = G.overlay === "help" ? null : "help";
  else if (k === "p") G.overlay = G.overlay === "pause" ? null : "pause";
  else if (k === "escape") G.overlay = G.overlay ? null : "pause";
  else if (k === "m") say(audio.toggleMute() ? "Sound off." : "Sound on.", 1.6);
});
window.addEventListener("keyup", (e) => {
  if (e.key === " " || e.key === "Enter") {
    G.held = false;
    release();
  }
});

// ---------- drawing ----------
function drawLineAndBobber(tip) {
  let end = null;
  if (G.state === "casting" && G.cast) {
    const t = G.cast.t;
    const x = lerp(tip.tipX, G.cast.toX, t);
    const y = lerp(tip.tipY, SURFACE + 3, t) - Math.sin(t * Math.PI) * 190;
    end = { x, y };
    ctx.strokeStyle = "rgba(255,255,255,0.75)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(tip.tipX, tip.tipY);
    ctx.quadraticCurveTo((tip.tipX + x) / 2, Math.min(tip.tipY, y) - 60, x, y);
    ctx.stroke();
    drawBobber(x, y, t * 9);
  } else if (G.bobber && (G.state === "waiting" || G.state === "bite")) {
    const bobY = SURFACE + 3 + Math.sin(G.time * 2.6) * 2.4 + G.bobber.dip * 13;
    end = { x: G.bobber.x, y: bobY };
    ctx.strokeStyle = "rgba(255,255,255,0.8)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(tip.tipX, tip.tipY);
    ctx.quadraticCurveTo((tip.tipX + end.x) / 2, Math.min(tip.tipY, end.y) + 46, end.x, end.y - 8);
    ctx.stroke();
    drawBobber(end.x, bobY, 0);
    if (G.state === "bite" && G.bite) {
      const ring = G.bite.ring;
      const r = 16 + ring * 64;
      const gold = ring >= 0.34 && ring <= 0.62;
      ctx.strokeStyle = gold ? "#ffd166" : "rgba(255,255,255,0.85)";
      ctx.lineWidth = gold ? 6 : 3.5;
      ctx.beginPath(); ctx.arc(end.x, SURFACE - 34, r, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = "rgba(255,209,102,0.5)";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(end.x, SURFACE - 34, 16 + 0.48 * 64, 0, Math.PI * 2); ctx.stroke();
      text(ctx, "!", end.x, SURFACE - 96 - Math.sin(G.time * 14) * 5, 52, "#ffd166", "center", 900, "system-ui, sans-serif");
    }
  } else if (G.state === "fight" && G.fight) {
    const fx = fishX(), fy = fishY();
    const strain = G.fight.tension / 112;
    ctx.strokeStyle = strain > 0.82 ? "rgba(255,120,110,0.95)" : "rgba(255,255,255,0.9)";
    ctx.lineWidth = 1.4 + strain * 1.6;
    ctx.beginPath();
    ctx.moveTo(tip.tipX, tip.tipY);
    const sag = (1 - strain) * 90;
    ctx.quadraticCurveTo((tip.tipX + fx) / 2, Math.min(tip.tipY, fy) + sag, fx - fishSize(G.fight.sp, G.fight.kg) * 0.4, fy);
    ctx.stroke();
  } else if (G.state === "idle" || G.state === "charging") {
    // A dangling lure and the cast target on the water.
    const lx = tip.tipX + Math.sin(G.time * 1.7) * 7;
    const ly = tip.tipY + 66;
    ctx.strokeStyle = "rgba(255,255,255,0.65)";
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(tip.tipX, tip.tipY); ctx.lineTo(lx, ly); ctx.stroke();
    drawBobber(lx, ly, Math.sin(G.time * 2) * 0.4);
    const zone = zoneOf(G.targetX);
    const pulse = 1 + Math.sin(G.time * 3.4) * 0.08;
    ctx.strokeStyle = "rgba(255,224,150,0.9)";
    ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.ellipse(G.targetX, SURFACE + 8, 44 * pulse, 11 * pulse, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(G.targetX, SURFACE + 8, 22 * pulse, 6 * pulse, 0, 0, Math.PI * 2); ctx.stroke();
    text(ctx, `${ZONE_NAMES[zone]} · ${metersOf(G.targetX).toFixed(0)} m`, G.targetX, SURFACE - 26, 17, "#ffe9a8", "center", 700, "system-ui, sans-serif");
  }
  return end;
}

function drawBobber(x, y, rot) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot * 0.12);
  ctx.fillStyle = "#f4f1e6";
  ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#d94f3d";
  ctx.beginPath(); ctx.arc(0, -2, 9, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#2c2418";
  ctx.fillRect(-1.6, -20, 3.2, 12);
  ctx.fillStyle = "#ffd166";
  ctx.beginPath(); ctx.arc(0, -21, 3.6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawScene() {
  const pal = palette(dayT());
  const sunPos = drawSky(ctx, pal, dayT(), G.time, stars);
  drawHills(ctx, pal, pines);
  drawWater(ctx, pal, G.time, sunPos, G.weather.id);

  // Zone markers under the surface.
  ctx.fillStyle = "rgba(255,255,255,0.05)";
  ctx.fillRect(950, SURFACE, 330, H - SURFACE);
  text(ctx, "SHALLOWS", 500, H - 52, 15, "rgba(255,255,255,0.34)", "center", 700, "system-ui, sans-serif");
  text(ctx, "MID-WATER", 795, H - 52, 15, "rgba(255,255,255,0.34)", "center", 700, "system-ui, sans-serif");
  text(ctx, "THE DEEP", 1115, H - 52, 15, "rgba(255,220,150,0.45)", "center", 700, "system-ui, sans-serif");

  for (const a of ambient) {
    drawFish(ctx, a.sp, a.x, a.y, a.size, a.dir, G.time * a.sp.speed + a.phase, 0.5);
  }

  // The interested fish nosing toward the bobber.
  if ((G.state === "waiting" || G.state === "bite") && G.bobber) {
    const depthY = SURFACE + 60 + Math.sin(G.time * 2.2) * 12 + (G.state === "bite" ? -18 : 26);
    drawFish(ctx, SPECIES[5], G.bobber.x - 74 + Math.sin(G.time * 1.6) * 18, depthY, 92, 1, G.time * 1.8, 0.78);
  }

  if (G.state === "fight" && G.fight) {
    const f = G.fight;
    const size = fishSize(f.sp, f.kg);
    const fx = fishX(), fy = fishY();
    const tilt = f.jump > 0 ? -0.5 * f.jump : Math.sin(G.time * 3.1) * 0.14;
    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate(tilt);
    ctx.translate(-fx, -fy);
    drawFish(ctx, f.sp, fx, fy, size, -1, G.time * (1.4 + f.stamina), fy < SURFACE ? 1 : 0.94, f.flash);
    ctx.restore();
    if (fy > SURFACE - 26 && rng() < 0.5) {
      ripples.push({ x: fx + rand(-30, 30), y: SURFACE + 5, r: 5, max: rand(30, 56), a: 0.4 });
    }
  }

  if (G.state === "treasure" && G.treasure) {
    const tr = G.treasure;
    const rise = Math.min(1, tr.t * 1.6);
    const cx = tr.x, cy = SURFACE + 26 - rise * 34 + Math.sin(G.time * 3) * 3;
    const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 90);
    glow.addColorStop(0, "rgba(255,220,140,0.55)"); glow.addColorStop(1, "rgba(255,220,140,0)");
    ctx.fillStyle = glow; ctx.fillRect(cx - 95, cy - 95, 190, 190);
    ctx.fillStyle = "#6e4a26"; roundRect(ctx, cx - 34, cy - 8, 68, 34, 6); ctx.fill();
    ctx.fillStyle = "#8a5f30"; roundRect(ctx, cx - 34, cy - 26, 68, 22, 9); ctx.fill();
    ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 3;
    ctx.strokeRect(cx - 34, cy - 26, 68, 52);
    ctx.fillStyle = "#ffd166"; ctx.beginPath(); ctx.arc(cx, cy - 4, 7, 0, Math.PI * 2); ctx.fill();
    text(ctx, tr.kind.name, cx, cy - 52, 19, "#ffe9a8", "center", 800, "system-ui, sans-serif");
  }

  for (const r of ripples) {
    ctx.strokeStyle = `rgba(230,246,255,${Math.max(0, r.a)})`;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r, r.r * 0.26, 0, 0, Math.PI * 2); ctx.stroke();
  }

  drawDock(ctx, pal);
  const tip = drawAngler(ctx, DOCK_X, DOCK_Y, G.bend, G.castArm, G.time);
  drawLineAndBobber(tip);

  for (const p of particles) {
    ctx.fillStyle = p.color + clamp(p.life / p.max, 0, 1) * 0.9 + ")";
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }

  if (pal.night > 0.25) {
    for (const f of fireflies) {
      const x = f.x + Math.sin(G.time * 0.7 + f.p) * 34;
      const y = f.y + Math.cos(G.time * 0.9 + f.p * 2) * 18;
      const a = (0.35 + 0.65 * Math.abs(Math.sin(G.time * 1.8 + f.p))) * pal.night;
      ctx.fillStyle = `rgba(255,236,160,${a})`;
      ctx.beginPath(); ctx.arc(x, y, 2.6, 0, Math.PI * 2); ctx.fill();
    }
  }

  if (G.weather.id === "rain") {
    ctx.strokeStyle = "rgba(190,220,250,0.5)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (const d of rainDrops) {
      d.y += d.v * 0.016; d.x -= 60 * 0.016;
      if (d.y > H) { d.y = -12; d.x = rng() * (W + 120); }
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x - 4, d.y + 15);
    }
    ctx.stroke();
  }
}

function drawHUD() {
  // Top ledger bar.
  ctx.fillStyle = "rgba(12,18,40,0.78)";
  ctx.fillRect(0, 0, W, 58);
  ctx.fillStyle = "rgba(255,214,150,0.4)";
  ctx.fillRect(0, 58, W, 2);
  text(ctx, "Duskwater Ledger", 22, 30, 25, "#ffe9a8", "left", 700);
  const phase = G.dayEnded ? "Night" : phaseName(dayT());
  text(ctx, `Day ${G.day} · ${phase}`, 268, 30, 19, "#dbe7ff", "left", 600, "system-ui, sans-serif");
  // Day arc.
  ctx.strokeStyle = "rgba(255,255,255,0.35)";
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(492, 44, 26, Math.PI, Math.PI * 2); ctx.stroke();
  const ang = Math.PI + dayT() * Math.PI;
  ctx.fillStyle = dayT() > 0.84 ? "#eef2ff" : "#ffd166";
  ctx.beginPath(); ctx.arc(492 + Math.cos(ang) * 26, 44 + Math.sin(ang) * 26, 6, 0, Math.PI * 2); ctx.fill();
  text(ctx, G.weather.name + (G.weather.id === "breeze" ? (G.wind > 0 ? " →" : " ←") : ""), 536, 30, 17, "#bcd2f2", "left", 600, "system-ui, sans-serif");
  // Coins, catches, collection.
  const found = Object.keys(G.collection).length;
  text(ctx, `◉ ${G.coins}`, 700, 30, 21, "#ffd166", "left", 800, "system-ui, sans-serif");
  text(ctx, `Fish today ${G.dayStats.catches}`, 792, 30, 17, "#dbe7ff", "left", 600, "system-ui, sans-serif");
  text(ctx, `Ledger ${found}/18`, 906, 30, 17, "#dbe7ff", "left", 600, "system-ui, sans-serif");
  if (G.combo >= 2 && G.state !== "title") {
    const label = `STREAK ×${G.combo} · +${Math.round((comboMult() - 1) * 100)}% coins`;
    ctx.fillStyle = "rgba(24,66,44,0.92)"; roundRect(ctx, 18, 68, 252, 32, 16); ctx.fill();
    ctx.strokeStyle = "#7fe0a8"; ctx.lineWidth = 1.6; ctx.stroke();
    text(ctx, label, 144, 85, 15, "#c9f5da", "center", 800, "system-ui, sans-serif");
  }
  if (G.frenzy > 0 && G.state !== "title") {
    ctx.fillStyle = "rgba(90,40,20,0.92)"; roundRect(ctx, 282, 68, 252, 32, 16); ctx.fill();
    ctx.strokeStyle = "#ffb37a"; ctx.lineWidth = 1.6; ctx.stroke();
    text(ctx, `FEEDING FRENZY · ${Math.ceil(G.frenzy)}s`, 408, 85, 15, "#ffe2c4", "center", 800, "system-ui, sans-serif");
  }
  button(1032, 11, 72, 37, "Log", () => { G.overlay = G.overlay === "log" ? null : "log"; }, { size: 16 });
  button(1112, 11, 72, 37, "Shop", () => { G.overlay = G.overlay === "shop" ? null : "shop"; }, { size: 16 });
  button(1192, 11, 72, 37, audio.muted ? "Muted" : "Sound", () => { audio.ensure(); audio.toggleMute(); }, { size: 15 });

  // Quests, top right under the bar.
  if (!["title","caught","dayend"].includes(G.state) && !G.overlay) {
    panel(ctx, 972, 72, 292, 34 + G.quests.length * 30, 0.72);
    text(ctx, "Today's quests", 990, 92, 16, "#ffe9a8", "left", 700, "system-ui, sans-serif");
    G.quests.forEach((q, i) => {
      const prog = (q.metric === "kg" ? G.dayStats.kg : G.dayStats[q.metric]) || 0;
      const shown = q.metric === "kg" ? prog.toFixed(1) : prog;
      const done = q.done || prog >= q.targetN;
      const col = done ? "#7fe0a8" : "#e8eefc";
      text(ctx, `${done ? "✓" : "○"} ${q.text(q.targetN)}`, 990, 120 + i * 30, 14.5, col, "left", 600, "system-ui, sans-serif");
      text(ctx, `${shown}/${q.targetN}`, 1246, 120 + i * 30, 14.5, col, "right", 700, "system-ui, sans-serif");
    });
  }

  // Bait chips, bottom left.
  BAITS.forEach((bait, i) => {
    const x = 14 + i * 139, y = H - 62;
    const stock = bait.pack === 0 ? "∞" : String(G.baitStock[bait.id] || 0);
    const selected = G.baitIdx === i;
    ctx.save();
    roundRect(ctx, x, y, 131, 46, 11);
    ctx.fillStyle = selected ? "rgba(122,84,26,0.94)" : "rgba(20,28,56,0.85)";
    ctx.fill();
    ctx.strokeStyle = selected ? "#ffd166" : "rgba(255,214,150,0.4)";
    ctx.lineWidth = selected ? 2.6 : 1.6;
    ctx.stroke();
    ctx.restore();
    text(ctx, `${i + 1}  ${bait.name}`, x + 10, y + 16, 13.5, "#f4ead2", "left", 700, "system-ui, sans-serif");
    text(ctx, `stock ${stock}`, x + 10, y + 34, 13, "#bcd2f2", "left", 600, "system-ui, sans-serif");
    buttons.push({ x, y, w: 131, h: 46, label: bait.name, action: () => { G.baitIdx = i; say(`Bait: ${bait.name}. ${bait.desc}`, 2.2); } });
  });

  // Context prompt + message.
  const prompts = {
    idle: "Aim, then HOLD to charge · release in the gold",
    charging: "Release in the gold band!",
    casting: "",
    waiting: "Wait for the bite… (press to reel in early)",
    bite: "NOW — press when the ring is gold!",
    fight: "HOLD to reel · ←/→ lean against its run · ↓ brace a dive",
    treasure: "The lake gives back! Press Space to keep fishing",
    caught: "Press Space to keep fishing",
    title: "",
    dayend: "Press Space for the next day",
  };
  if (prompts[G.state] && !G.overlay) {
    ctx.fillStyle = "rgba(10,14,34,0.66)";
    roundRect(ctx, 716, H - 58, 550, 40, 12);
    ctx.fill();
    text(ctx, prompts[G.state], 991, H - 37, 15.5, "#f4ead2", "center", 600, "system-ui, sans-serif");
  }
  if (G.messageTimer > 0 && G.message && !G.overlay) {
    ctx.fillStyle = "rgba(10,14,34,0.72)";
    roundRect(ctx, 140, 108, 806, 42, 12);
    ctx.fill();
    text(ctx, G.message, 543, 130, 19, "#ffe9a8", "center", 600, "system-ui, sans-serif");
  }

  if (G.state === "charging") drawPowerMeter();
  if (G.state === "fight" && G.fight) drawFightMeters();

  for (const c of coinFx) {
    if (c.t < 0) continue;
    const t = Math.min(1, c.t);
    const x = lerp(c.sx, 716, t * t);
    const y = lerp(c.sy, 30, t) - Math.sin(t * Math.PI) * 90;
    ctx.fillStyle = "#ffd166";
    ctx.beginPath(); ctx.arc(x, y, 7 - t * 2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#9c6b14"; ctx.lineWidth = 1.6; ctx.stroke();
  }
  if (G.tutorial && !G.overlay && G.state !== "title" && G.state !== "dayend") drawTutorial();
  for (const f of floaters) {
    ctx.globalAlpha = clamp(f.life / 1.2, 0, 1);
    text(ctx, f.str, f.x, f.y, f.size, f.color, "center", 800, "system-ui, sans-serif");
    ctx.globalAlpha = 1;
  }
}

function drawTutorial() {
  const steps = {
    idle: ["1 · Aim", "Move the marker: shallows are safe, the deep is rich.", "Then HOLD Space / mouse to charge your cast."],
    charging: ["2 · Cast", "Release inside the gold band to land on your marker.", "A PERFECT cast makes fish bite fast — and rare."],
    casting: ["2 · Cast", "There it goes…", ""],
    waiting: ["3 · Wait", "Watch the bobber. Little dips are nibbles — ignore them.", "When it plunges, the ring appears."],
    bite: ["4 · Hook!", "Press as the shrinking ring turns GOLD.", "Too early spooks it; too late loses it."],
    fight: ["5 · Fight", "HOLD to reel. Keep tension in the green, never slack.", "It shivers before a run: lean ←/→ against it, ↓ to brace a dive."],
    treasure: ["A find!", "The lake sometimes gives back treasure instead of a fish.", ""],
    caught: ["Sold!", "Coins buy bait and tackle (B). L opens your ledger.", "Land fish back-to-back to build a streak bonus."],
  };
  const s = steps[G.state];
  if (!s) return;
  panel(ctx, 18, 112, 392, 104, 0.88);
  text(ctx, s[0], 38, 140, 19, "#ffd166", "left", 800, "system-ui, sans-serif");
  text(ctx, s[1], 38, 168, 14.5, "#eef2ff", "left", 600, "system-ui, sans-serif");
  if (s[2]) text(ctx, s[2], 38, 192, 14.5, "#bcd2f2", "left", 600, "system-ui, sans-serif");
  text(ctx, "T hides this guide", 390, 140, 12.5, "#8fa2c4", "right", 600, "system-ui, sans-serif");
}

function drawPowerMeter() {
  const x = W / 2 - 320, y = H - 128, w = 640, h = 30;
  panel(ctx, x - 16, y - 40, w + 32, 92, 0.8);
  text(ctx, "CAST POWER", W / 2, y - 20, 16, "#ffe9a8", "center", 800, "system-ui, sans-serif");
  roundRect(ctx, x, y, w, h, 9);
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, "#3d6ea5"); g.addColorStop(0.55, "#57b47e");
  g.addColorStop(0.72, "#ffd166"); g.addColorStop(1, "#d94f3d");
  ctx.fillStyle = g; ctx.fill();
  // Gold band 62–82.
  ctx.fillStyle = "rgba(255,240,190,0.85)";
  ctx.fillRect(x + w * 0.62, y - 5, w * 0.2, 5);
  ctx.fillRect(x + w * 0.62, y + h, w * 0.2, 5);
  const px = x + (G.power / 100) * w;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(px - 3, y - 8, 6, h + 16);
  text(ctx, "short", x + 8, y + h + 18, 13, "#bcd2f2", "left", 600, "system-ui, sans-serif");
  text(ctx, "on the marker", x + w * 0.72, y + h + 18, 13, "#ffd166", "center", 700, "system-ui, sans-serif");
  text(ctx, "long", x + w - 8, y + h + 18, 13, "#bcd2f2", "right", 600, "system-ui, sans-serif");
}

function drawFightMeters() {
  const f = G.fight;
  const x = W / 2 - 330, y = H - 184, w = 660;
  panel(ctx, x - 18, y - 54, w + 36, 162, 0.86);
  const grade = sizeGrade(f.sp, f.kg);
  text(ctx, `${f.sp.name} · ${f.kg.toFixed(2)} kg · ${grade.name}`, x, y - 32, 20, RARITY[f.sp.rarity].color, "left", 800, "system-ui, sans-serif");
  text(ctx, `${f.dist.toFixed(1)} m to the dock`, x + w, y - 32, 18, "#dbe7ff", "right", 700, "system-ui, sans-serif");
  // Tension: three labelled zones — slack (left), safe (green), snap (red).
  const danger = 86 + G.upgrades.line * 4 + (f.perfect ? 5 : 0);
  const slackW = (12 / 112) * w, dangerX = (danger / 112) * w;
  roundRect(ctx, x, y, w, 26, 8);
  ctx.fillStyle = "rgba(255,209,102,0.75)"; ctx.fillRect(x + 2, y + 2, slackW, 22);
  ctx.fillStyle = "rgba(87,180,126,0.9)"; ctx.fillRect(x + slackW, y + 2, dangerX - slackW, 22);
  ctx.fillStyle = "rgba(217,79,61,0.92)"; ctx.fillRect(x + dangerX, y + 2, w - dangerX - 2, 22);
  text(ctx, "SLACK", x + slackW / 2, y + 14, 10.5, "#4a3405", "center", 900, "system-ui, sans-serif");
  text(ctx, "SAFE — KEEP IT SINGING", x + slackW + (dangerX - slackW) / 2, y + 14, 12, "#0c2b18", "center", 900, "system-ui, sans-serif");
  text(ctx, "SNAP!", x + dangerX + (w - dangerX) / 2, y + 14, 12, "#fff", "center", 900, "system-ui, sans-serif");
  const tx = x + (clamp(f.tension, 0, 112) / 112) * w;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.moveTo(tx - 8, y - 12); ctx.lineTo(tx + 8, y - 12); ctx.lineTo(tx, y - 2); ctx.closePath(); ctx.fill();
  ctx.fillRect(tx - 3, y - 4, 6, 38);
  // Status line + counter buttons while a run is telegraphed.
  const cue = f.snap > 0.05 ? ["SNAPPING — RELEASE!", "#ff8a7a"]
    : f.slack > 0.4 ? ["TOO SLACK — REEL!", "#ffd166"]
    : f.telegraph > 0 ? [f.runDir === 0 ? "IT DIVES — BRACE ↓" : f.runDir > 0 ? "RUNS RIGHT — LEAN ←" : "RUNS LEFT — LEAN →", "#ffd166"]
    : f.surge > 0 ? [f.countered ? "COUNTERED — REEL IT IN!" : "IT RUNS! EASE OFF!", f.countered ? "#7fe0a8" : "#ff8a7a"]
    : ["HOLD TO REEL", "#bcd2f2"];
  text(ctx, cue[0], x, y + 46, 16, cue[1], "left", 900, "system-ui, sans-serif");
  if ((f.telegraph > 0 || f.surge > 0) && !f.countered) {
    button(x + w - 316, y + 30, 98, 34, "◀ Lean", () => counterRun(-1), { size: 15 });
    button(x + w - 210, y + 30, 98, 34, "▼ Brace", () => counterRun(0), { size: 15 });
    button(x + w - 104, y + 30, 98, 34, "Lean ▶", () => counterRun(1), { size: 15 });
  }
  // Distance home + fish stamina, both labelled.
  text(ctx, "TO THE DOCK", x, y + 76, 11.5, "#8fa2c4", "left", 800, "system-ui, sans-serif");
  roundRect(ctx, x + 108, y + 66, w - 108, 13, 6);
  ctx.fillStyle = "rgba(255,255,255,0.14)"; ctx.fill();
  ctx.fillStyle = "#6fc3ff";
  ctx.fillRect(x + 110, y + 68, clamp(1 - f.dist / (f.startDist + 6), 0, 1) * (w - 112), 9);
  text(ctx, "FISH STAMINA", x, y + 96, 11.5, "#8fa2c4", "left", 800, "system-ui, sans-serif");
  roundRect(ctx, x + 108, y + 86, w - 108, 13, 6);
  ctx.fillStyle = "rgba(255,255,255,0.14)"; ctx.fill();
  ctx.fillStyle = f.stamina > 0.45 ? "#e08a5a" : "#7fe0a8";
  ctx.fillRect(x + 110, y + 88, clamp(f.stamina, 0, 1) * (w - 112), 9);
}

function drawTitle() {
  ctx.fillStyle = "rgba(8,12,34,0.34)";
  ctx.fillRect(0, 58, W, H - 58);
  panel(ctx, W / 2 - 430, 108, 860, 470, 0.9);
  text(ctx, "DUSKWATER LEDGER", W / 2, 182, 62, "#ffe9a8", "center", 700);
  text(ctx, "a moonrise fishing game", W / 2, 228, 24, "#bcd2f2", "center", 500);
  const lines = [
    "Eighteen strange fish keep this lake, and one ledger keeps score.",
    "Grade your cast, hook on the golden ring, then win the fight:",
    "reel in the green, lean against each telegraphed run, brace for dives.",
    "Chain catches into a streak, chase feeding frenzies and trophy sizes,",
    "and spend the coins on bait and tackle before night closes the book.",
  ];
  lines.forEach((line, i) => text(ctx, line, W / 2, 282 + i * 31, 20, "#eef2ff", "center", 500, "system-ui, sans-serif"));
  const rank = rankOf();
  text(ctx, G.totalCatches > 0
    ? `Welcome back, ${rank.name} · ${Object.keys(G.collection).length}/18 pages · ◉ ${G.coins} · progress saved`
    : "First day on the dock — a short guide will walk your first casts.",
    W / 2, 452, 16.5, "#7fe0a8", "center", 700, "system-ui, sans-serif");
  button(W / 2 - 262, 478, 300, 58, "Cast off  (Space)", () => startDay(), { primary: true, size: 21 });
  button(W / 2 + 62, 478, 200, 58, "How to fish  (H)", () => { G.overlay = "help"; }, { size: 18 });
  text(ctx, "Mouse / touch / Space cast & reel · ←/→ aim & lean · ↓ brace · 1–5 bait · L log · B shop · H help · M mute",
    W / 2, 664, 16, "#9fb4d8", "center", 600, "system-ui, sans-serif");
}

function drawCaught() {
  const c = G.lastCatch;
  if (!c) return;
  ctx.fillStyle = "rgba(8,12,34,0.42)";
  ctx.fillRect(0, 58, W, H - 58);
  panel(ctx, W / 2 - 360, 128, 720, 500, 0.94);
  text(ctx, c.isNew ? "NEW PAGE IN THE LEDGER!" : c.grade === "TROPHY" ? "TROPHY CATCH!" : c.isRecord ? "NEW PERSONAL BEST!" : "CAUGHT!",
    W / 2, 178, 34, c.isNew || c.grade === "TROPHY" ? "#ffd166" : "#ffe9a8", "center", 800, "system-ui, sans-serif");
  // A little tank for the fish.
  roundRect(ctx, W / 2 - 300, 210, 600, 190, 16);
  const g = ctx.createLinearGradient(0, 210, 0, 400);
  g.addColorStop(0, "#2c5f86"); g.addColorStop(1, "#123252");
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = "rgba(255,214,150,0.5)"; ctx.lineWidth = 2; ctx.stroke();
  for (let i = 0; i < 14; i++) {
    const bx = W / 2 - 280 + ((i * 83 + G.time * 22) % 560);
    const by = 390 - ((i * 47 + G.time * 30) % 165);
    ctx.strokeStyle = "rgba(220,242,255,0.5)";
    ctx.beginPath(); ctx.arc(bx, by, 3 + (i % 3) * 2, 0, Math.PI * 2); ctx.stroke();
  }
  drawFish(ctx, c.sp, W / 2, 305 + Math.sin(G.time * 2.2) * 7, clamp(fishSize(c.sp, c.kg) * 1.4, 150, 268), 1, G.time * 1.6, 1);
  text(ctx, c.sp.name, W / 2, 442, 38, RARITY[c.sp.rarity].color, "center", 700);
  text(ctx, `${RARITY[c.sp.rarity].name} · ${c.grade || ""} ${c.kg.toFixed(2)} kg · from ${ZONE_NAMES[c.zone]}${c.perfect ? " · perfect hook +25%" : ""}${c.counters ? ` · ${c.counters} counter${c.counters > 1 ? "s" : ""}` : ""}`,
    W / 2, 482, 17, "#dbe7ff", "center", 600, "system-ui, sans-serif");
  text(ctx, `“${c.sp.blurb}”`, W / 2, 516, 18, "#bcd2f2", "center", 500);
  text(ctx, `Sold for ${c.coins} coins${c.combo >= 2 ? ` (streak ×${c.combo})` : ""}   ·   balance ◉ ${G.coins}   ·   ${rankOf().name}`,
    W / 2, 552, 19, "#ffd166", "center", 700, "system-ui, sans-serif");
  button(W / 2 - 140, 578, 280, 44, G.dayEnded ? "Close the ledger" : "Keep fishing  (Space)",
    () => { G.state = "idle"; maybeDayEnd(); }, { primary: true, size: 18 });
}

function drawLog() {
  ctx.fillStyle = "rgba(8,12,34,0.55)";
  ctx.fillRect(0, 58, W, H - 58);
  panel(ctx, 90, 86, W - 180, H - 150, 0.96);
  text(ctx, "The Ledger — every fish of Duskwater", 130, 128, 32, "#ffe9a8", "left", 700);
  const found = Object.keys(G.collection).length;
  text(ctx, `${found} of 18 pages filled · total catches ${G.totalCatches} · best ${G.bestKg.toFixed(2)} kg · score ${G.score}`,
    130, 164, 17, "#bcd2f2", "left", 600, "system-ui, sans-serif");
  SPECIES.forEach((sp, i) => {
    const col = i % 3, row = (i / 3) | 0;
    const x = 130 + col * 368, y = 186 + row * 79;
    const rec = G.collection[sp.id];
    roundRect(ctx, x, y, 348, 70, 13);
    ctx.fillStyle = rec ? "rgba(38,54,102,0.9)" : "rgba(24,30,58,0.9)";
    ctx.fill();
    ctx.strokeStyle = rec ? RARITY[sp.rarity].color : "rgba(255,255,255,0.16)";
    ctx.lineWidth = 1.8; ctx.stroke();
    if (rec) {
      drawFish(ctx, sp, x + 62, y + 36, 84, 1, G.time * 1.5 + i, 1);
      text(ctx, sp.name, x + 134, y + 20, 17.5, RARITY[sp.rarity].color, "left", 700, "system-ui, sans-serif");
      text(ctx, `${RARITY[sp.rarity].name} · ${ZONE_NAMES[sp.zone]} · ${sp.when}`, x + 134, y + 42, 13.5, "#bcd2f2", "left", 600, "system-ui, sans-serif");
      text(ctx, `caught ×${rec.count} · best ${rec.best.toFixed(2)} kg`, x + 134, y + 60, 13.5, "#e8eefc", "left", 600, "system-ui, sans-serif");
    } else {
      ctx.fillStyle = "rgba(10,16,36,0.85)";
      ctx.beginPath(); ctx.ellipse(x + 70, y + 36, 50, 17, 0, 0, Math.PI * 2); ctx.fill();
      text(ctx, "?", x + 70, y + 37, 26, "#5f6f96", "center", 800, "system-ui, sans-serif");
      text(ctx, "Undiscovered", x + 134, y + 20, 17.5, "#8fa2c4", "left", 700, "system-ui, sans-serif");
      text(ctx, `${RARITY[sp.rarity].name} · ${ZONE_NAMES[sp.zone]} · ${sp.when}`, x + 134, y + 42, 13.5, "#7286ab", "left", 600, "system-ui, sans-serif");
      text(ctx, "The page waits…", x + 134, y + 60, 13.5, "#7286ab", "left", 600, "system-ui, sans-serif");
    }
  });
  button(W / 2 - 110, H - 116, 220, 42, "Close  (L)", () => { G.overlay = null; }, { primary: true, size: 17 });
}

function buyBait(bait) {
  if (G.coins < bait.cost) { say("Not enough coins for that bait."); return; }
  G.coins -= bait.cost;
  G.baitStock[bait.id] = (G.baitStock[bait.id] || 0) + bait.pack;
  audio.buy();
  saveGame();
  say(`Bought ${bait.name} ×${bait.pack}.`);
}
function buyUpgrade(up) {
  const lv = G.upgrades[up.id];
  if (lv >= 3) return;
  const cost = up.costs[lv];
  if (G.coins < cost) { say("Not enough coins for that tackle yet."); return; }
  G.coins -= cost;
  G.upgrades[up.id]++;
  audio.buy();
  saveGame();
  say(`${up.name} is now level ${G.upgrades[up.id]}.`);
}

function drawShop() {
  ctx.fillStyle = "rgba(8,12,34,0.55)";
  ctx.fillRect(0, 58, W, H - 58);
  panel(ctx, 110, 86, W - 220, H - 150, 0.96);
  text(ctx, "Tackle & Bait — what the day was worth", 150, 128, 32, "#ffe9a8", "left", 700);
  text(ctx, `Balance ◉ ${G.coins} · earned today ${G.dayStats.earned} coins · ${G.dayStats.catches} fish · ${G.dayStats.kg.toFixed(1)} kg`,
    150, 164, 17, "#ffd166", "left", 700, "system-ui, sans-serif");
  text(ctx, "BAIT", 150, 204, 17, "#7fe0a8", "left", 800, "system-ui, sans-serif");
  BAITS.slice(1).forEach((bait, i) => {
    const y = 220 + i * 78;
    roundRect(ctx, 150, y, 470, 66, 13);
    ctx.fillStyle = "rgba(38,54,102,0.9)"; ctx.fill();
    ctx.strokeStyle = "rgba(255,214,150,0.4)"; ctx.lineWidth = 1.6; ctx.stroke();
    text(ctx, `${bait.name}  (stock ${G.baitStock[bait.id] || 0})`, 172, y + 24, 19, "#f4ead2", "left", 700, "system-ui, sans-serif");
    text(ctx, bait.desc, 172, y + 50, 14.5, "#bcd2f2", "left", 600, "system-ui, sans-serif");
    button(492, y + 12, 112, 42, `◉ ${bait.cost}`, () => buyBait(bait), { disabled: G.coins < bait.cost, size: 17 });
  });
  text(ctx, "TACKLE", 670, 204, 17, "#7fe0a8", "left", 800, "system-ui, sans-serif");
  UPGRADES.forEach((up, i) => {
    const y = 220 + i * 78;
    const lv = G.upgrades[up.id];
    roundRect(ctx, 670, y, 460, 66, 13);
    ctx.fillStyle = "rgba(38,54,102,0.9)"; ctx.fill();
    ctx.strokeStyle = "rgba(255,214,150,0.4)"; ctx.lineWidth = 1.6; ctx.stroke();
    text(ctx, `${up.name}  ${"●".repeat(lv)}${"○".repeat(3 - lv)}`, 692, y + 24, 19, "#f4ead2", "left", 700, "system-ui, sans-serif");
    text(ctx, up.desc, 692, y + 50, 14.5, "#bcd2f2", "left", 600, "system-ui, sans-serif");
    if (lv >= 3) button(1004, y + 12, 112, 42, "MAX", () => {}, { disabled: true, size: 16 });
    else button(1004, y + 12, 112, 42, `◉ ${up.costs[lv]}`, () => buyUpgrade(up), { disabled: G.coins < up.costs[lv], size: 17 });
  });
  text(ctx, "Tip: rare fish keep office hours — dawn, dusk, night and rain each favour different pages of the ledger.",
    W / 2, 556, 16, "#9fb4d8", "center", 600, "system-ui, sans-serif");
  button(W / 2 - 110, H - 116, 220, 42, "Close  (B)", () => { G.overlay = null; }, { primary: true, size: 17 });
}

function drawHelp() {
  ctx.fillStyle = "rgba(8,12,34,0.6)";
  ctx.fillRect(0, 58, W, H - 58);
  panel(ctx, W / 2 - 420, 96, 840, 560, 0.96);
  text(ctx, "How to fish Duskwater", W / 2, 146, 36, "#ffe9a8", "center", 700);
  const rows = [
    ["Aim", "Mouse, touch, or ← / → move the marker. Shallows are safe, the deep is rich."],
    ["Cast", "HOLD Space / mouse / touch to charge, release in the gold band to land on the marker."],
    ["Hook", "When the bobber plunges, press as the shrinking ring turns gold. Too early spooks it."],
    ["Fight", "HOLD to reel, keep tension in the green. A shiver telegraphs a run."],
    ["Counter", "Lean ←/→ against the run, or brace ↓ for a dive. Clean counters gut its stamina."],
    ["Danger", "Red tension snaps the line. A slack line lets the fish shake free."],
    ["Streak", "Land fish back-to-back: each streak step pays +6% coins. A loss resets it."],
    ["Frenzy", "Feeding frenzies bite fast and rare. Trophy-size fish pay 1.6×."],
    ["Ledger", "18 species, sold and written down. L log · B shop · 1–5 bait · progress saves."],
  ];
  rows.forEach(([k, v], i) => {
    text(ctx, k, W / 2 - 380, 196 + i * 46, 19, "#ffd166", "left", 800, "system-ui, sans-serif");
    text(ctx, v, W / 2 - 268, 196 + i * 46, 16.5, "#eef2ff", "left", 500, "system-ui, sans-serif");
  });
  button(W / 2 - 110, 584, 220, 44, "Back to the dock", () => { G.overlay = null; }, { primary: true, size: 17 });
}

function drawPause() {
  ctx.fillStyle = "rgba(8,12,34,0.6)";
  ctx.fillRect(0, 58, W, H - 58);
  panel(ctx, W / 2 - 260, 220, 520, 330, 0.96);
  text(ctx, "Paused", W / 2, 282, 44, "#ffe9a8", "center", 700);
  text(ctx, "The lake holds its breath.", W / 2, 326, 18, "#bcd2f2", "center", 500, "system-ui, sans-serif");
  button(W / 2 - 140, 362, 280, 48, "Resume  (P)", () => { G.overlay = null; }, { primary: true, size: 18 });
  button(W / 2 - 140, 424, 280, 48, "How to fish  (H)", () => { G.overlay = "help"; }, { size: 18 });
  button(W / 2 - 140, 486, 280, 48, "Restart the day", () => { G.overlay = null; startDay(); }, { size: 18 });
}

function drawDayEnd() {
  ctx.fillStyle = "rgba(6,10,30,0.5)";
  ctx.fillRect(0, 58, W, H - 58);
  panel(ctx, W / 2 - 400, 104, 800, 540, 0.95);
  text(ctx, `Day ${G.day} — the ledger closes`, W / 2, 162, 40, "#ffe9a8", "center", 700);
  const s = G.dayStats;
  const found = Object.keys(G.collection).length;
  const rows = [
    ["Fish landed", `${s.catches}`],
    ["Coins earned", `◉ ${s.earned}`],
    ["Total weight", `${s.kg.toFixed(1)} kg`],
    ["Rare-or-better", `${s.rare}`],
    ["Perfect hooks", `${s.perfect}`],
    ["Escaped / snapped", `${s.escaped} / ${s.snapped}`],
    ["Ledger pages", `${found} of 18`],
    ["Best streak / counters", `×${s.bestCombo} / ${s.counters}`],
    ["Balance", `◉ ${G.coins}`],
  ];
  rows.forEach(([k, v], i) => {
    const col = i % 2, row = (i / 2) | 0;
    const x = W / 2 - 340 + col * 370, y = 226 + row * 56;
    text(ctx, k, x, y, 19, "#bcd2f2", "left", 600, "system-ui, sans-serif");
    text(ctx, v, x + 300, y, 21, "#f4ead2", "right", 800, "system-ui, sans-serif");
  });
  const doneQuests = G.quests.filter((q) => q.done).length;
  const rank = rankOf();
  text(ctx, `Quests ${doneQuests}/${G.quests.length} · score ${G.score} · ${rank.name}${rank.next ? ` (next: ${rank.next.name} at ${rank.next.at})` : ""}`,
    W / 2, 492, 18, "#7fe0a8", "center", 700, "system-ui, sans-serif");
  text(ctx, found >= 18 ? "Every page is filled. The lake salutes you, keeper of the ledger."
    : "Tomorrow the water remembers you. New quests, same eighteen secrets.",
    W / 2, 524, 18, "#bcd2f2", "center", 500, "system-ui, sans-serif");
  button(W / 2 - 160, 552, 320, 54, `Begin day ${G.day + 1}  (Space)`,
    () => { G.day++; startDay(); }, { primary: true, size: 19 });
}

function draw() {
  buttons = [];
  ctx.clearRect(0, 0, W, H);
  drawScene();
  drawHUD();
  if (G.state === "title") drawTitle();
  else if (G.state === "caught") drawCaught();
  else if (G.state === "dayend") drawDayEnd();
  if (G.overlay === "log") drawLog();
  else if (G.overlay === "shop") drawShop();
  else if (G.overlay === "help") drawHelp();
  else if (G.overlay === "pause") drawPause();
}

// ---------- staged scenes for screenshots (?shot=...&seed=...) ----------
// These set up real game states — the same states play reaches — so the
// screenshots in the repo are honest renders of the game's own code.
function stageShot(name) {
  const seedCollection = () => {
    G.collection = {
      minnow: { count: 6, best: 0.36 }, perch: { count: 4, best: 0.88 },
      bream: { count: 3, best: 1.31 }, trout: { count: 2, best: 1.94 },
      catfish: { count: 1, best: 2.4 }, pike: { count: 1, best: 3.8 },
      eel: { count: 1, best: 2.9 }, carp: { count: 1, best: 5.6 },
    };
    G.totalCatches = 19;
    G.bestKg = 5.6;
    G.coins = 286;
    G.score = 940;
    G.dayStats = { catches: 7, earned: 214, rare: 2, kg: 11.4, perfect: 2, deep: 2, escaped: 1, snapped: 0, bestCombo: 6, counters: 3, trophies: 1, treasures: 1, perfectCasts: 2 };
    G.baitStock = { grub: 4, fruit: 2, lure: 1, chum: 2 };
    G.upgrades = { rod: 1, line: 1, reel: 1, lantern: 1 };
    G.collection.dace = { count: 3, best: 0.61 };
    G.collection.sunfish = { count: 2, best: 1.12 };
    G.collection.goby = { count: 1, best: 0.9 };
    G.collection.salmon = { count: 1, best: 4.4 };
    G.tutorial = false;
  };
  if (name === "cover" || name === "fight") {
    seedCollection();
    G.dayElapsed = DAY_LENGTH * 0.8;
    G.weather = WEATHERS[0];
    G.state = "fight";
    G.cast = { t: 1, toX: 980, zone: 2, meters: 25 };
    G.bobber = { x: 980, y: SURFACE, dip: 1 };
    G.fight = {
      sp: SPECIES[9], kg: 4.6, dist: 8.4, startDist: 25, tension: 58,
      stamina: 0.52, surge: 0, surgeTimer: 9, telegraph: 0.8,
      snap: 0, slack: 0, perfect: true, jump: 0.3, flash: 0.4,
      runDir: 1, countered: false, counters: 2,
    };
    G.combo = 6;
    G.frenzy = 18;
    G.dayStats.bestCombo = 6;
    G.bend = 0.72;
    say("It runs right — lean LEFT (←)!", 99);
  } else if (name === "title") {
    G.dayElapsed = DAY_LENGTH * 0.66;
    G.state = "title";
  } else if (name === "log") {
    seedCollection();
    G.dayElapsed = DAY_LENGTH * 0.45;
    G.state = "idle";
    G.overlay = "log";
  } else if (name === "shop") {
    seedCollection();
    G.dayElapsed = DAY_LENGTH * 0.3;
    G.state = "idle";
    G.overlay = "shop";
  } else if (name === "caught") {
    seedCollection();
    G.dayElapsed = DAY_LENGTH * 0.9;
    G.state = "caught";
    G.lastCatch = { sp: SPECIES[11], kg: 22.8, coins: 1486, perfect: true, isNew: true, isRecord: false,
                    zone: 2, grade: "TROPHY", combo: 7, counters: 3, streakBefore: 6 };
    G.collection.leviathan = { count: 1, best: 22.8 };
    G.dayStats.catches = 8;
    G.coins = 1098;
  } else if (name === "bite") {
    seedCollection();
    G.dayElapsed = DAY_LENGTH * 0.14;
    G.state = "bite";
    G.cast = { t: 1, toX: 900, zone: 1, meters: 22 };
    G.bobber = { x: 900, y: SURFACE, dip: 1 };
    G.bite = { sp: SPECIES[5], kg: 3.4, ring: 0.48, window: 0.8 };
    G.bend = 0.55;
  }
}
if (params.get("shot")) stageShot(params.get("shot"));

// ---------- main loop ----------
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
}
window.addEventListener("resize", resize);
resize();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const scale = Math.min(canvas.width / W, canvas.height / H);
  const ox = (canvas.width - W * scale) / 2;
  const oy = (canvas.height - H * scale) / 2;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = "#0b1026";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const shx = G.shake > 0 ? Math.sin(G.time * 71) * G.shake : 0;
  const shy = G.shake > 0 ? Math.cos(G.time * 83) * G.shake * 0.6 : 0;
  ctx.setTransform(scale, 0, 0, scale, ox + shx * scale, oy + shy * scale);
  if (!params.get("shot")) update(dt);
  else { G.time += dt; }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
