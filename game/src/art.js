// Canvas painting for Duskwater Ledger. Everything is drawn with paths and
// gradients at runtime — the game ships no image files at all.

export const W = 1280, H = 800, SURFACE = 428;

function lerp(a, b, t) { return a + (b - a) * t; }
function mix(c1, c2, t) {
  return [0, 1, 2].map((i) => Math.round(lerp(c1[i], c2[i], t)));
}
function css(c, a = 1) { return `rgba(${c[0]},${c[1]},${c[2]},${a})`; }

// Keyframes of one day on the lake: dawn, morning, golden hour, dusk, night.
const SKY = [
  { t: 0.00, top: [58, 74, 138],  mid: [240, 150, 110], low: [255, 205, 150], water: [38, 84, 120], deep: [16, 42, 72],  hill: [44, 66, 96],  sun: [255, 190, 120] },
  { t: 0.30, top: [84, 156, 214], mid: [160, 210, 235], low: [225, 243, 248], water: [36, 116, 150], deep: [14, 58, 92],  hill: [52, 96, 110], sun: [255, 244, 200] },
  { t: 0.62, top: [96, 110, 190], mid: [250, 170, 105], low: [255, 214, 150], water: [44, 96, 138], deep: [18, 48, 84],  hill: [48, 62, 98],  sun: [255, 176, 96] },
  { t: 0.82, top: [38, 42, 96],   mid: [196, 96, 120],  low: [255, 160, 110], water: [30, 62, 104], deep: [10, 30, 62],  hill: [30, 38, 72],  sun: [255, 140, 90] },
  { t: 1.00, top: [8, 12, 40],    mid: [26, 36, 84],    low: [52, 66, 118],   water: [14, 38, 74],  deep: [5, 18, 44],   hill: [14, 22, 48],  sun: [235, 240, 255] },
];

export function palette(dayT) {
  let a = SKY[0], b = SKY[SKY.length - 1];
  for (let i = 0; i < SKY.length - 1; i++) {
    if (dayT >= SKY[i].t && dayT <= SKY[i + 1].t) { a = SKY[i]; b = SKY[i + 1]; break; }
  }
  const t = (dayT - a.t) / Math.max(0.0001, b.t - a.t);
  const out = {};
  for (const k of ["top", "mid", "low", "water", "deep", "hill", "sun"]) out[k] = mix(a[k], b[k], t);
  out.night = Math.max(0, (dayT - 0.78) / 0.22);
  return out;
}

export function phaseName(dayT) {
  if (dayT < 0.16) return "Dawn";
  if (dayT < 0.5) return "Morning";
  if (dayT < 0.68) return "Golden hour";
  if (dayT < 0.86) return "Dusk";
  return "Night";
}

export function drawSky(ctx, pal, dayT, time, stars) {
  const g = ctx.createLinearGradient(0, 0, 0, SURFACE);
  g.addColorStop(0, css(pal.top));
  g.addColorStop(0.62, css(pal.mid));
  g.addColorStop(1, css(pal.low));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, SURFACE);

  if (pal.night > 0.05) {
    for (const s of stars) {
      const tw = 0.5 + 0.5 * Math.sin(time * 2 + s.p);
      ctx.fillStyle = `rgba(255,255,240,${(0.25 + 0.65 * tw) * pal.night})`;
      ctx.fillRect(s.x, s.y, s.r, s.r);
    }
  }

  // Sun arcs down; the moon takes its place after dusk.
  const sunX = lerp(180, 1060, Math.min(1, dayT / 0.86));
  const sunY = 330 - Math.sin(Math.min(1, dayT / 0.86) * Math.PI) * 240;
  if (dayT < 0.9) {
    const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 150);
    glow.addColorStop(0, css(pal.sun, 0.85));
    glow.addColorStop(1, css(pal.sun, 0));
    ctx.fillStyle = glow;
    ctx.fillRect(sunX - 160, sunY - 160, 320, 320);
    ctx.fillStyle = css(pal.sun);
    ctx.beginPath(); ctx.arc(sunX, sunY, 34, 0, Math.PI * 2); ctx.fill();
  }
  if (dayT > 0.72) {
    const mx = lerp(880, 760, (dayT - 0.72) / 0.28);
    const my = lerp(215, 110, (dayT - 0.72) / 0.28);
    const glow = ctx.createRadialGradient(mx, my, 6, mx, my, 110);
    glow.addColorStop(0, "rgba(220,232,255,0.55)");
    glow.addColorStop(1, "rgba(220,232,255,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(mx - 120, my - 120, 240, 240);
    ctx.fillStyle = "#eef2ff";
    ctx.beginPath(); ctx.arc(mx, my, 27, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = css(mix(pal.top, pal.mid, 0.35), 0.55);
    ctx.beginPath(); ctx.arc(mx + 19, my - 9, 21, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(190,205,235,0.5)";
    for (const [cx, cy, cr] of [[-9, 6, 4.5], [2, -11, 3.4], [-14, -5, 2.8]]) {
      ctx.beginPath(); ctx.arc(mx + cx, my + cy, cr, 0, Math.PI * 2); ctx.fill();
    }
  }
  return { sunX, sunY };
}

function ridge(ctx, baseY, amp, seed, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, SURFACE);
  for (let x = 0; x <= W; x += 16) {
    const y = baseY
      - Math.abs(Math.sin(x * 0.004 + seed)) * amp
      - Math.sin(x * 0.013 + seed * 2.7) * amp * 0.28;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W, SURFACE);
  ctx.closePath();
  ctx.fill();
}

function pine(ctx, x, y, s, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x - 2 * s, y - 14 * s, 4 * s, 14 * s);
  for (let i = 0; i < 3; i++) {
    const wdt = (26 - i * 6) * s, top = y - (16 + i * 17) * s;
    ctx.beginPath();
    ctx.moveTo(x - wdt / 2, top + 22 * s);
    ctx.lineTo(x, top);
    ctx.lineTo(x + wdt / 2, top + 22 * s);
    ctx.closePath(); ctx.fill();
  }
}

export function drawHills(ctx, pal, pines) {
  ridge(ctx, 372, 150, 1.7, css(mix(pal.hill, pal.mid, 0.45), 0.75));
  ridge(ctx, 404, 96, 4.2, css(mix(pal.hill, pal.mid, 0.18), 0.92));
  for (const p of pines) pine(ctx, p.x, p.y, p.s, css(mix(pal.hill, [6, 14, 20], 0.45)));
}

export function drawWater(ctx, pal, time, sunPos, weather) {
  const g = ctx.createLinearGradient(0, SURFACE, 0, H);
  g.addColorStop(0, css(pal.water));
  g.addColorStop(0.35, css(mix(pal.water, pal.deep, 0.55)));
  g.addColorStop(1, css(pal.deep));
  ctx.fillStyle = g;
  ctx.fillRect(0, SURFACE, W, H - SURFACE);

  // Sun / moon glitter path.
  const gx = sunPos.sunX;
  for (let i = 0; i < 46; i++) {
    const y = SURFACE + 8 + i * 7.6;
    const wob = Math.sin(time * 2.2 + i * 1.7) * (6 + i * 0.55);
    const len = 14 + i * 2.4 + Math.sin(time * 3 + i) * 8;
    ctx.fillStyle = css(pal.sun, Math.max(0, 0.34 - i * 0.006));
    ctx.fillRect(gx - len / 2 + wob, y, len, 2.4);
  }

  // Drifting surface lines.
  ctx.strokeStyle = "rgba(255,255,255,0.16)";
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 26; i++) {
    const y = SURFACE + 10 + ((i * 53) % 330);
    const x = ((i * 211 + time * (9 + i % 5 * 3)) % (W + 160)) - 80;
    const len = 34 + (i % 4) * 22;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + len / 2, y - 3, x + len, y);
    ctx.stroke();
  }

  // Light rays slanting into the depths.
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 5; i++) {
    const x = 420 + i * 190 + Math.sin(time * 0.4 + i) * 26;
    const rg = ctx.createLinearGradient(x, SURFACE, x + 130, H);
    rg.addColorStop(0, css(pal.sun, 0.10));
    rg.addColorStop(1, css(pal.sun, 0));
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.moveTo(x, SURFACE); ctx.lineTo(x + 54, SURFACE);
    ctx.lineTo(x + 210, H); ctx.lineTo(x + 90, H);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();

  // Lakebed, stones and weed.
  ctx.fillStyle = css(mix(pal.deep, [8, 20, 26], 0.55));
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 32) ctx.lineTo(x, H - 26 - Math.sin(x * 0.01) * 12 - (x % 96 === 0 ? 8 : 0));
  ctx.lineTo(W, H);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(90,190,150,0.5)";
  ctx.lineWidth = 3;
  for (let i = 0; i < 30; i++) {
    const x = 340 + i * 32 + (i % 3) * 7;
    const sway = Math.sin(time * 1.6 + i * 1.3) * 7;
    ctx.beginPath();
    ctx.moveTo(x, H - 30);
    ctx.quadraticCurveTo(x + sway, H - 66, x + sway * 1.7, H - 92 - (i % 4) * 14);
    ctx.stroke();
  }

  if (weather === "mist") {
    for (let i = 0; i < 4; i++) {
      const y = SURFACE - 26 + i * 30;
      const off = Math.sin(time * 0.22 + i * 2) * 60;
      const mg = ctx.createLinearGradient(0, y - 26, 0, y + 26);
      mg.addColorStop(0, "rgba(230,238,250,0)");
      mg.addColorStop(0.5, "rgba(230,238,250,0.20)");
      mg.addColorStop(1, "rgba(230,238,250,0)");
      ctx.fillStyle = mg;
      ctx.fillRect(off - 80, y - 26, W + 160, 52);
    }
  }
}

export function drawDock(ctx, pal) {
  const dark = css(mix(pal.hill, [24, 16, 10], 0.55));
  const wood = css(mix([122, 84, 52], pal.hill, 0.35));
  const woodTop = css(mix([168, 118, 74], pal.hill, 0.25));
  // posts
  ctx.fillStyle = dark;
  for (const x of [36, 150, 268]) ctx.fillRect(x, SURFACE - 6, 16, 150);
  // planks
  for (let i = 0; i < 9; i++) {
    ctx.fillStyle = i % 2 ? wood : woodTop;
    ctx.fillRect(i * 38, SURFACE - 26, 36, 18);
  }
  ctx.fillStyle = dark;
  ctx.fillRect(0, SURFACE - 8, 344, 7);
  // crate, bucket and the ledger on a stool
  ctx.fillStyle = wood; ctx.fillRect(28, SURFACE - 62, 44, 36);
  ctx.strokeStyle = dark; ctx.lineWidth = 3; ctx.strokeRect(28, SURFACE - 62, 44, 36);
  ctx.beginPath(); ctx.moveTo(28, SURFACE - 62); ctx.lineTo(72, SURFACE - 26); ctx.stroke();
  ctx.fillStyle = "#7d8aa0";
  ctx.beginPath();
  ctx.moveTo(88, SURFACE - 52); ctx.lineTo(122, SURFACE - 52);
  ctx.lineTo(117, SURFACE - 26); ctx.lineTo(93, SURFACE - 26);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#bcd8e8"; ctx.fillRect(90, SURFACE - 54, 30, 5);
  // lantern post
  ctx.fillStyle = dark; ctx.fillRect(316, SURFACE - 128, 7, 104);
  ctx.fillRect(300, SURFACE - 132, 40, 6);
  const lg = ctx.createRadialGradient(306, SURFACE - 112, 2, 306, SURFACE - 112, 64);
  lg.addColorStop(0, "rgba(255,205,110,0.85)");
  lg.addColorStop(1, "rgba(255,205,110,0)");
  ctx.fillStyle = lg; ctx.fillRect(238, SURFACE - 180, 136, 136);
  ctx.fillStyle = "#2c2418"; ctx.fillRect(296, SURFACE - 126, 20, 28);
  ctx.fillStyle = "#ffd98a"; ctx.fillRect(300, SURFACE - 121, 12, 18);
  // reeds at the dock edge
  ctx.strokeStyle = css(mix([64, 120, 84], pal.hill, 0.3));
  ctx.lineWidth = 4;
  for (let i = 0; i < 7; i++) {
    const x = 356 + i * 13;
    ctx.beginPath();
    ctx.moveTo(x, SURFACE + 44);
    ctx.quadraticCurveTo(x + 4, SURFACE - 30, x + (i % 3 - 1) * 12, SURFACE - 66 - (i % 3) * 16);
    ctx.stroke();
  }
}

// A fish, drawn facing +x, `size` is its length in px. `t` animates the tail.
export function drawFish(ctx, sp, x, y, size, dir, t, alpha = 1, flash = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  ctx.globalAlpha = alpha;
  const L = size, Hh = size * 0.36;
  const wag = Math.sin(t * 9) * size * 0.10;

  // tail
  ctx.fillStyle = sp.fin;
  ctx.beginPath();
  ctx.moveTo(-L * 0.38, 0);
  ctx.lineTo(-L * 0.62, -Hh * 0.85 + wag);
  ctx.lineTo(-L * 0.56, wag * 0.6);
  ctx.lineTo(-L * 0.62, Hh * 0.85 + wag);
  ctx.closePath(); ctx.fill();
  // dorsal + pectoral fins
  ctx.beginPath();
  ctx.moveTo(-L * 0.12, -Hh * 0.42);
  ctx.quadraticCurveTo(L * 0.08, -Hh * 1.05, L * 0.26, -Hh * 0.4);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(L * 0.1, Hh * 0.28);
  ctx.quadraticCurveTo(L * 0.0, Hh * 0.95, -L * 0.16, Hh * 0.6);
  ctx.closePath(); ctx.fill();

  // body
  const bg = ctx.createLinearGradient(0, -Hh / 2, 0, Hh / 2);
  bg.addColorStop(0, sp.body);
  bg.addColorStop(0.62, sp.body);
  bg.addColorStop(1, sp.belly);
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.moveTo(-L * 0.44, 0);
  ctx.quadraticCurveTo(-L * 0.1, -Hh * 0.72, L * 0.28, -Hh * 0.42);
  ctx.quadraticCurveTo(L * 0.52, -Hh * 0.12, L * 0.52, 0);
  ctx.quadraticCurveTo(L * 0.52, Hh * 0.16, L * 0.28, Hh * 0.44);
  ctx.quadraticCurveTo(-L * 0.1, Hh * 0.72, -L * 0.44, 0);
  ctx.closePath(); ctx.fill();

  ctx.save();
  ctx.clip();
  if (sp.pattern === "bars" || sp.pattern === "rings") {
    ctx.fillStyle = sp.fin;
    ctx.globalAlpha = alpha * 0.55;
    for (let i = 0; i < 4; i++) ctx.fillRect(-L * 0.3 + i * L * 0.17, -Hh, L * 0.07, Hh * 2);
  } else if (sp.pattern === "spots" || sp.pattern === "stars") {
    ctx.fillStyle = sp.pattern === "stars" ? "#fff6c9" : sp.fin;
    for (let i = 0; i < 14; i++) {
      const px = -L * 0.36 + ((i * 37) % 80) / 100 * L * 0.85;
      const py = -Hh * 0.34 + ((i * 53) % 60) / 100 * Hh * 0.75;
      ctx.beginPath(); ctx.arc(px, py, Math.max(1.6, size * 0.028), 0, Math.PI * 2); ctx.fill();
    }
  } else if (sp.pattern === "stripe" || sp.pattern === "ribbon" || sp.pattern === "comet") {
    ctx.strokeStyle = sp.pattern === "comet" ? "#fff3cf" : sp.fin;
    ctx.lineWidth = Math.max(2, size * 0.05);
    ctx.beginPath();
    ctx.moveTo(-L * 0.44, Hh * 0.05);
    ctx.quadraticCurveTo(0, -Hh * 0.3, L * 0.5, -Hh * 0.05);
    ctx.stroke();
    if (sp.pattern === "comet") {
      ctx.strokeStyle = "rgba(255,240,200,0.6)";
      ctx.beginPath();
      ctx.moveTo(-L * 0.44, Hh * 0.22);
      ctx.quadraticCurveTo(0, 0, L * 0.5, Hh * 0.12);
      ctx.stroke();
    }
  } else if (sp.pattern === "scales") {
    ctx.strokeStyle = sp.fin;
    ctx.globalAlpha = alpha * 0.5;
    ctx.lineWidth = 1.6;
    for (let r = 0; r < 3; r++) {
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.arc(-L * 0.32 + i * L * 0.13 + (r % 2) * 6, -Hh * 0.3 + r * Hh * 0.3, size * 0.07, 0.2, Math.PI - 0.2);
        ctx.stroke();
      }
    }
  } else if (sp.pattern === "ink") {
    ctx.fillStyle = "rgba(16,20,38,0.75)";
    for (let i = 0; i < 7; i++) {
      const px = -L * 0.34 + ((i * 41) % 72) / 100 * L * 0.9;
      const py = -Hh * 0.3 + ((i * 59) % 55) / 100 * Hh * 0.8;
      ctx.beginPath(); ctx.ellipse(px, py, size * (0.05 + (i % 3) * 0.02), size * 0.04, i, 0, Math.PI * 2); ctx.fill();
    }
  } else if (sp.pattern === "crown") {
    ctx.fillStyle = "#ffd166";
    for (let i = 0; i < 5; i++) {
      const px = L * 0.02 + i * L * 0.085;
      ctx.beginPath();
      ctx.moveTo(px, -Hh * 0.34); ctx.lineTo(px + L * 0.04, -Hh * 0.78); ctx.lineTo(px + L * 0.08, -Hh * 0.34);
      ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = "rgba(255,209,102,0.85)"; ctx.lineWidth = Math.max(2, size * 0.035);
    ctx.beginPath(); ctx.moveTo(-L * 0.44, Hh * 0.08);
    ctx.quadraticCurveTo(0, -Hh * 0.24, L * 0.5, -Hh * 0.02); ctx.stroke();
  } else if (sp.pattern === "glow") {
    const gg = ctx.createRadialGradient(L * 0.42, Hh * 0.3, 1, L * 0.42, Hh * 0.3, size * 0.3);
    gg.addColorStop(0, "rgba(190,255,220,0.95)");
    gg.addColorStop(1, "rgba(190,255,220,0)");
    ctx.fillStyle = gg;
    ctx.fillRect(0, -Hh, L * 0.7, Hh * 2);
  }
  ctx.restore();

  if (sp.pattern === "whiskers") {
    ctx.strokeStyle = sp.belly;
    ctx.lineWidth = Math.max(1.6, size * 0.022);
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(L * 0.46, Hh * 0.12 * s);
      ctx.quadraticCurveTo(L * 0.72, Hh * 0.3 * s, L * 0.86, Hh * 0.05 * s + wag * 0.3);
      ctx.stroke();
    }
  }

  // gill + eye + mouth
  ctx.strokeStyle = "rgba(20,30,40,0.35)";
  ctx.lineWidth = Math.max(1.6, size * 0.024);
  ctx.beginPath();
  ctx.arc(L * 0.26, 0, Hh * 0.42, -1.1, 1.1);
  ctx.stroke();
  ctx.fillStyle = "#10161f";
  ctx.beginPath(); ctx.arc(L * 0.36, -Hh * 0.16, Math.max(2, size * 0.045), 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.arc(L * 0.375, -Hh * 0.2, Math.max(0.8, size * 0.016), 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(20,30,40,0.55)";
  ctx.beginPath();
  ctx.arc(L * 0.5, Hh * 0.08, size * 0.045, 0.4, 2.4);
  ctx.stroke();

  if (flash > 0) {
    ctx.globalAlpha = flash * 0.55;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.ellipse(0, 0, L * 0.52, Hh * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// The angler on the dock. `bend` 0..1 flexes the rod; `castArm` swings it.
export function drawAngler(ctx, x, y, bend, castArm, time) {
  const bob = Math.sin(time * 1.8) * 1.6;
  ctx.save();
  ctx.translate(x, y + bob);
  // legs + boots
  ctx.strokeStyle = "#31405c"; ctx.lineWidth = 11; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(-4, -52); ctx.lineTo(-10, -4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(8, -52); ctx.lineTo(16, -4); ctx.stroke();
  ctx.fillStyle = "#22304a";
  ctx.fillRect(-18, -8, 20, 8); ctx.fillRect(10, -8, 20, 8);
  // coat
  ctx.fillStyle = "#b5542f";
  ctx.beginPath();
  ctx.moveTo(-17, -108);
  ctx.quadraticCurveTo(0, -118, 17, -108);
  ctx.lineTo(14, -48); ctx.lineTo(-14, -48);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#8f3f20"; ctx.fillRect(-15, -66, 30, 6);
  ctx.fillStyle = "#e8c87a"; ctx.fillRect(-4, -67, 9, 8);
  // scarf
  ctx.fillStyle = "#e8c87a";
  ctx.fillRect(-13, -116, 26, 10);
  ctx.beginPath();
  ctx.moveTo(-12, -108); ctx.lineTo(-26 - Math.sin(time * 2.4) * 4, -82); ctx.lineTo(-8, -84);
  ctx.closePath(); ctx.fill();
  // head + hat
  ctx.fillStyle = "#eebd93";
  ctx.beginPath(); ctx.arc(2, -128, 15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#3d5a44";
  ctx.beginPath(); ctx.ellipse(2, -140, 24, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-13, -140); ctx.quadraticCurveTo(2, -162, 17, -140);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#20301f";
  ctx.beginPath(); ctx.arc(11, -128, 2.2, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#b57a52"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(9, -120, 5, 0.3, 1.9); ctx.stroke();
  // arms to the rod grip
  const gripX = 34, gripY = -96 + castArm * 14;
  ctx.strokeStyle = "#a34a28"; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(10, -104); ctx.lineTo(gripX, gripY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(6, -98); ctx.lineTo(gripX - 12, gripY + 10); ctx.stroke();
  ctx.fillStyle = "#eebd93";
  ctx.beginPath(); ctx.arc(gripX, gripY, 6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // Rod: a quadratic curve whose tip drops as the line loads up.
  const baseX = x + gripX - 6, baseY = y + bob + gripY + 4;
  const ang = -0.72 + castArm * 0.95 + bend * 0.38;
  const len = 238;
  const tipX = baseX + Math.cos(ang) * len;
  const tipY = baseY + Math.sin(ang) * len + bend * 58;
  const midX = baseX + Math.cos(ang) * len * 0.55;
  const midY = baseY + Math.sin(ang) * len * 0.55 + bend * 16;
  ctx.strokeStyle = "#5a4030"; ctx.lineWidth = 5; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(baseX, baseY); ctx.quadraticCurveTo(midX, midY, tipX, tipY); ctx.stroke();
  ctx.strokeStyle = "#8a6844"; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(midX, midY); ctx.quadraticCurveTo((midX + tipX) / 2, (midY + tipY) / 2, tipX, tipY); ctx.stroke();
  // reel
  ctx.fillStyle = "#c8a24a";
  ctx.beginPath(); ctx.arc(baseX + 4, baseY + 12, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#7a5c1e";
  ctx.beginPath(); ctx.arc(baseX + 4, baseY + 12, 4, 0, Math.PI * 2); ctx.fill();
  return { tipX, tipY, baseX, baseY };
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function panel(ctx, x, y, w, h, alpha = 0.88) {
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.45)";
  ctx.shadowBlur = 24; ctx.shadowOffsetY = 8;
  roundRect(ctx, x, y, w, h, 18);
  ctx.fillStyle = `rgba(16,22,44,${alpha})`;
  ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.strokeStyle = "rgba(255,214,150,0.55)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

export function text(ctx, str, x, y, size, color = "#f4ead2", align = "left", weight = 600, font = "Georgia, 'Times New Roman', serif") {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillText(str, x, y);
}
