/**
 * Wearhouse_229 — Extracteur de silhouettes transparentes (cutout RGBA)
 * et générateur de textures dos assorties à partir des 9 vraies photos produits.
 *
 * Stratégie :
 * 1. Échantillonnage de la couleur de fond sur les 4 bords + calcul de la variance.
 * 2. Flood-fill multi-seed depuis le périmètre (protège à 100% le blanc à l'intérieur
 *    des t-shirts blancs comme Florida Rockets, Southside ou Midnight Jack's !).
 * 3. Gestion intelligente des ombres portées au sol sur le fond uni.
 * 4. Anti-aliasing doux de 1.5px sur la bordure alpha + recadrage serré (aspect exact).
 * 5. Génération d'une texture dos textile assortie (corps + manches raglan/ringer
 *    + léger relief maille coton/denim) pour des rotations 360° ultra-réalistes.
 */

import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const ROOT = process.cwd();
const IMG_DIR = path.join(ROOT, "public", "images", "wearhouse");
const OUT_JSON = path.join(ROOT, "src", "data", "wearhouse-assets.json");

const ITEMS = [
  {
    id: "wh-001",
    slug: "tshirt-old-navy-gris",
    file: "old-navy-grey.jpg",
    kind: "tee",
    style: "ringer",
    bgTolerance: 36,
    shadowDarken: 46,
    mode: "warm_stone_vs_charcoal",
    backBodyHex: "#4E5054",
    backAccentHex: "#151618",
    backFabric: "heather",
  },
  {
    id: "wh-002",
    slug: "tshirt-florida-rockets-raglan",
    file: "florida-rockets-raglan.jpg",
    kind: "tee",
    style: "raglan",
    bgTolerance: 18,
    shadowDarken: 20,
    mode: "charcoal_bg_vs_black_raglan",
    backBodyHex: "#F4F5F7",
    backAccentHex: "#171A20",
    backFabric: "cotton",
  },
  {
    id: "wh-003",
    slug: "tshirt-hudson-valley-bleu",
    file: "hudson-valley-blue.jpg",
    kind: "tee",
    style: "ringer",
    bgTolerance: 34,
    shadowDarken: 48,
    mode: "default",
    backBodyHex: "#27437B",
    backAccentHex: "#101E3F",
    backFabric: "cotton",
  },
  {
    id: "wh-004",
    slug: "tshirt-metropolitan-29-bordeaux",
    file: "metropolitan-29-burgundy.jpg",
    kind: "tee",
    style: "ringer",
    bgTolerance: 40,
    shadowDarken: 58,
    mode: "concrete_vs_burgundy",
    backBodyHex: "#6D262B",
    backAccentHex: "#171516",
    backFabric: "cotton",
  },
  {
    id: "wh-005",
    slug: "tshirt-southside-destroyers-blanc",
    file: "southside-destroyers-white.jpg",
    kind: "tee",
    style: "ringer",
    bgTolerance: 36,
    shadowDarken: 46,
    mode: "default",
    backBodyHex: "#F5F6F4",
    backAccentHex: "#1B432F",
    backFabric: "cotton",
  },
  {
    id: "wh-006",
    slug: "tshirt-rio-grande-olive",
    file: "rio-grande-olive.jpg",
    kind: "tee",
    style: "ringer",
    bgTolerance: 44,
    shadowDarken: 62,
    mode: "slate_vs_olive",
    backBodyHex: "#49573D",
    backAccentHex: "#161715",
    backFabric: "cotton",
  },
  {
    id: "wh-007",
    slug: "tshirt-midnight-jacks-blanc",
    file: "midnight-jacks-white.jpg",
    kind: "tee",
    style: "vneck",
    bgTolerance: 28,
    shadowDarken: 34,
    mode: "default",
    backBodyHex: "#F4F5F6",
    backAccentHex: "#15161A",
    backFabric: "cotton",
  },
  {
    id: "wh-008",
    slug: "pantalon-baggy-barrel-camel",
    file: "baggy-barrel-camel.jpg",
    kind: "pants",
    style: "baggy",
    bgTolerance: 32,
    shadowDarken: 42,
    mode: "default",
    backBodyHex: "#9F7249",
    backAccentHex: "#6B4728",
    backFabric: "denim",
  },
  {
    id: "wh-009",
    slug: "tshirt-fighting-bears-marine",
    file: "fighting-68-bears-navy.jpg",
    kind: "tee",
    style: "raglan",
    bgTolerance: 34,
    shadowDarken: 44,
    mode: "default",
    backBodyHex: "#1A233A",
    backAccentHex: "#F2EFE7",
    backFabric: "cotton",
  },
];

function colorDist(r1, g1, b1, r2, g2, b2) {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  // Distance perceptuelle simple
  return Math.sqrt(dr * dr * 0.299 + dg * dg * 0.587 + db * db * 0.114) * 1.732;
}

function rgbDist(r1, g1, b1, r2, g2, b2) {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

function hexToRgb(hex) {
  const h = hex.replace("#", "");
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ];
}

function sampleBorderStats(data, w, h) {
  const rs = [];
  const gs = [];
  const bs = [];
  const margin = Math.max(4, Math.floor(Math.min(w, h) * 0.02));
  const step = Math.max(2, Math.floor(Math.min(w, h) / 140));

  for (let x = 0; x < w; x += step) {
    for (const y of [margin, h - 1 - margin]) {
      const i = (y * w + x) * 4;
      rs.push(data[i]);
      gs.push(data[i + 1]);
      bs.push(data[i + 2]);
    }
  }
  for (let y = 0; y < h; y += step) {
    for (const x of [margin, w - 1 - margin]) {
      const i = (y * w + x) * 4;
      rs.push(data[i]);
      gs.push(data[i + 1]);
      bs.push(data[i + 2]);
    }
  }
  const med = (arr) => {
    const s = [...arr].sort((a, b) => a - b);
    return s[Math.floor(s.length / 2)];
  };
  return [med(rs), med(gs), med(bs)];
}

/**
 * Flood-fill depuis les bords en comparant au fond médian ET en détectant les ombres
 * neutres / dégradés doux (chroma proche du fond + légèrement plus sombre).
 */
function buildBackgroundMask(data, w, h, bgRgb, tol, shadowDarken, mode = "default") {
  const [br, bg, bb] = bgRgb;
  const bgLum = 0.299 * br + 0.587 * bg + 0.114 * bb;
  const bgChromaMax = Math.max(br, bg, bb) - Math.min(br, bg, bb);
  // Ratio chroma du fond (utile pour les fonds béton / ardoise / kaki uni)
  const safeBgSum = br + bg + bb + 1;
  const brN = br / safeBgSum;
  const bgN = bg / safeBgSum;
  const bbN = bb / safeBgSum;

  const isBgLike = (idx) => {
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;

    if (mode === "warm_stone_vs_charcoal") {
      // Le fond granit chaud a lum > 118 et (r - b) positif ; le t-shirt gris chiné est plus froid/sombre
      return (lum > 116 && r - b >= 4) || (lum > 105 && r - b >= 9) || lum > 175;
    }

    if (mode === "concrete_vs_burgundy") {
      // Le béton gris n'a aucune dominante rouge ; le t-shirt bordeaux a (r - g) net, le col noir a lum < 45
      const redExcess = r - Math.max(g, b);
      return redExcess < 16 && lum > 58;
    }

    if (mode === "slate_vs_olive") {
      // L'ardoise froide a b >= g - 3 et lum > 44 ; le t-shirt olive a g nettement > b (+6) et les bords noirs lum < 45
      const greenVsBlue = g - b;
      const greenVsRed = g - r;
      if (lum < 46 && Math.max(r, g, b) - Math.min(r, g, b) < 18) return false; // col et bords noirs protégés
      if (greenVsBlue > 6 && greenVsRed > -3) return false; // tissu olive protégé
      // Etiquette blanche dans le col
      if (lum > 155) return false;
      return true;
    }

    if (mode === "charcoal_bg_vs_black_raglan") {
      // Fond gris charbon homogène ~rgb(53,53,53) vs manches raglan noires plus sombres (lum < 34)
      const d = rgbDist(r, g, b, br, bg, bb);
      const isNeutral = Math.max(r, g, b) - Math.min(r, g, b) < 10;
      return isNeutral && lum >= 36 && lum <= 85 && d <= 26;
    }

    const d = rgbDist(r, g, b, br, bg, bb);
    if (d <= tol) return true;

    // Détection d'ombre douce de même teinte (studio fond plat)
    const sum = r + g + b + 1;
    const chromaDiff =
      Math.abs(r / sum - brN) +
      Math.abs(g / sum - bgN) +
      Math.abs(b / sum - bbN);
    const cMax = Math.max(r, g, b) - Math.min(r, g, b);
    if (
      lum < bgLum + 10 &&
      lum > bgLum - shadowDarken &&
      chromaDiff < 0.085 &&
      Math.abs(cMax - bgChromaMax) < 26
    ) {
      return true;
    }
    return false;
  };

  const bgMask = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  const tryPush = (x, y) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const p = y * w + x;
    if (bgMask[p]) return;
    if (isBgLike(p * 4)) {
      bgMask[p] = 1;
      queue[tail++] = p;
    }
  };

  for (let x = 0; x < w; x++) {
    tryPush(x, 0);
    tryPush(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    tryPush(0, y);
    tryPush(w - 1, y);
  }

  while (head < tail) {
    const p = queue[head++];
    const x = p % w;
    const y = (p - x) / w;
    // Connexité 4 (évite de traverser une fine couture)
    if (x > 0) {
      const n = p - 1;
      if (!bgMask[n] && isBgLike(n * 4)) {
        bgMask[n] = 1;
        queue[tail++] = n;
      }
    }
    if (x < w - 1) {
      const n = p + 1;
      if (!bgMask[n] && isBgLike(n * 4)) {
        bgMask[n] = 1;
        queue[tail++] = n;
      }
    }
    if (y > 0) {
      const n = p - w;
      if (!bgMask[n] && isBgLike(n * 4)) {
        bgMask[n] = 1;
        queue[tail++] = n;
      }
    }
    if (y < h - 1) {
      const n = p + w;
      if (!bgMask[n] && isBgLike(n * 4)) {
        bgMask[n] = 1;
        queue[tail++] = n;
      }
    }
  }

  // Petite sécurité anti-îlots de fond isolés très proches (ex: entre les jambes du pantalon)
  // On garde intact tout ce qui diffère nettement du fond.
  return { bgMask, bgLum };
}

function refineAlphaAndDefringe(data, bgMask, w, h, bgRgb, tol) {
  const alpha = new Uint8Array(w * h);
  for (let p = 0; p < w * h; p++) {
    alpha[p] = bgMask[p] ? 0 : 255;
  }

  // Nettoyage 1px des poussières de bord isolées
  const eroded = new Uint8Array(alpha);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const p = y * w + x;
      if (alpha[p] === 255) {
        const bgNeighbors =
          (alpha[p - 1] === 0 ? 1 : 0) +
          (alpha[p + 1] === 0 ? 1 : 0) +
          (alpha[p - w] === 0 ? 1 : 0) +
          (alpha[p + w] === 0 ? 1 : 0);
        if (bgNeighbors >= 3) eroded[p] = 0;
      }
    }
  }

  // Anti-aliasing 2 passes doux sur le contour (box blur léger uniquement près de la frontière)
  const outAlpha = new Uint8Array(eroded);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const p = y * w + x;
      const a = eroded[p];
      let sum = 0;
      let hasZero = false;
      let hasFull = false;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const v = eroded[(y + dy) * w + (x + dx)];
          sum += v;
          if (v === 0) hasZero = true;
          if (v === 255) hasFull = true;
        }
      }
      if (hasZero && hasFull) {
        const avg = Math.round(sum / 9);
        outAlpha[p] = a === 255 ? Math.max(avg, 120) : Math.min(avg, 96);
        // Légère décontamination couleur sur la bordure translucide
        if (outAlpha[p] > 0 && outAlpha[p] < 245) {
          const i = p * 4;
          const d = colorDist(data[i], data[i + 1], data[i + 2], bgRgb[0], bgRgb[1], bgRgb[2]);
          if (d < tol * 0.9) {
            outAlpha[p] = Math.round(outAlpha[p] * (d / (tol * 0.9)));
          }
        }
      }
    }
  }

  for (let p = 0; p < w * h; p++) {
    data[p * 4 + 3] = outAlpha[p];
  }
  return outAlpha;
}

/**
 * Pour la vue dos 360°, on copie la silhouette exacte (canal alpha) du cutout frontal
 * et on la peint avec la vraie couleur du corps + manches raglan/col/bord-côtes +
 * micro-texture maille coton ou sergé denim + ombrage doux de volume !
 */
async function generateBackTexture(cutoutRgba, cw, ch, item) {
  const buf = Buffer.alloc(cw * ch * 4);
  const [br, bg, bb] = hexToRgb(item.backBodyHex);
  const [ar, ag, ab] = hexToRgb(item.backAccentHex);

  // Détermine les bornes horizontales par ligne (pour les manches raglan / ringer)
  const rowMinX = new Int32Array(ch).fill(cw);
  const rowMaxX = new Int32Array(ch).fill(-1);
  let topY = ch;
  let botY = -1;
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      if (cutoutRgba[(y * cw + x) * 4 + 3] > 32) {
        if (x < rowMinX[y]) rowMinX[y] = x;
        if (x > rowMaxX[y]) rowMaxX[y] = x;
        if (y < topY) topY = y;
        if (y > botY) botY = y;
      }
    }
  }
  const gh = Math.max(1, botY - topY);

  // Mesure largeur du torse à y=65%
  const midY = Math.min(ch - 1, Math.floor(topY + gh * 0.65));
  const torsoHalfW = Math.max(1, (rowMaxX[midY] - rowMinX[midY]) * 0.5);
  const centerX = (rowMinX[midY] + rowMaxX[midY]) * 0.5;

  // Petit PRNG déterministe pour micro-grain textile réaliste
  let seed = 1337 + item.slug.length * 91;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296 - 0.5;
  };

  for (let y = 0; y < ch; y++) {
    const yn = (y - topY) / gh;
    const minX = rowMinX[y];
    const maxX = rowMaxX[y];
    const rw = Math.max(1, maxX - minX);

    for (let x = 0; x < cw; x++) {
      const p = y * cw + x;
      const i = p * 4;
      const a = cutoutRgba[i + 3];
      if (a === 0) continue;

      const dx = x - centerX;
      const absDx = Math.abs(dx);

      let r = br;
      let g = bg;
      let b = bb;

      if (item.style === "raglan") {
        // Coutures diagonales raglan courbées depuis le col vers l'aisselle (~yn=0.35)
        const collarHalf = torsoHalfW * 0.34;
        const raglanLine = collarHalf + Math.pow(Math.max(0, yn) / 0.36, 0.92) * (torsoHalfW * 0.78);
        if (yn < 0.048 && absDx < collarHalf) {
          r = ar;
          g = ag;
          b = ab;
        } else if (yn < 0.42 && absDx > raglanLine) {
          r = ar;
          g = ag;
          b = ab;
        }
      } else if (item.style === "ringer" || item.style === "vneck") {
        // Bord-côte du col arrière
        if (yn < 0.048 && absDx < torsoHalfW * 0.44) {
          r = ar;
          g = ag;
          b = ab;
        }
        // Bords de manches contrastés (extrémités gauche/droite dans le haut)
        if (yn > 0.08 && yn < 0.47 && absDx > torsoHalfW * 1.04) {
          const distEdge = Math.min(x - minX, maxX - x);
          if (distEdge < rw * 0.036) {
            r = ar;
            g = ag;
            b = ab;
          }
          // Doubles bandes style varsity sur Midnight Jack's
          if (item.style === "vneck" && (Math.abs(distEdge - rw * 0.085) < rw * 0.014 || Math.abs(distEdge - rw * 0.125) < rw * 0.014)) {
            r = ar;
            g = ag;
            b = ab;
          }
        }
      } else if (item.kind === "pants") {
        // Empiècement dos en V doux + deux poches plaquées arrière discrètes
        const yokeY = 0.11 + (1 - Math.min(1, absDx / torsoHalfW)) * 0.042;
        if (Math.abs(yn - yokeY) < 0.004) {
          r = Math.round(r * 0.8 + ar * 0.2);
          g = Math.round(g * 0.8 + ag * 0.2);
          b = Math.round(b * 0.8 + ab * 0.2);
        }
        // Couture verticale centrale
        if (yn > 0.08 && yn < 0.35 && absDx < 2.2) {
          r = Math.round(r * 0.83);
          g = Math.round(g * 0.83);
          b = Math.round(b * 0.83);
        }
        // Deux poches arrière symétriques
        for (const side of [-1, 1]) {
          const px = (x - (centerX + side * torsoHalfW * 0.46)) / (torsoHalfW * 0.28);
          const py = (yn - 0.205) / 0.068;
          const inPocketTop = Math.abs(px) < 1 && Math.abs(py + 1) < 0.08;
          const inPocketSide = Math.abs(py) < 1 && Math.abs(Math.abs(px) - 1) < 0.055;
          const inPocketBot = Math.abs(px) < 1 && Math.abs(py - (1 + (1 - Math.abs(px)) * 0.26)) < 0.08;
          if (inPocketTop || inPocketSide || inPocketBot) {
            r = Math.round(r * 0.82 + ar * 0.18);
            g = Math.round(g * 0.82 + ag * 0.18);
            b = Math.round(b * 0.82 + ab * 0.18);
          }
        }
      }

      // Grain textile réaliste
      const grain =
        item.backFabric === "heather"
          ? (Math.sin(x * 0.9 + y * 0.12) * 5 + rand() * 18)
          : item.backFabric === "denim"
            ? (Math.sin((x + y) * 0.85) * 4.5 + rand() * 10)
            : (Math.sin(x * 1.4) * 1.5 + Math.sin(y * 1.4) * 1.2 + rand() * 6);

      // Ombrage doux continu basé sur centerX/torsoHalfW (ZÉRO couture horizontale aux aisselles !)
      const bodyNorm = Math.max(-1.6, Math.min(1.6, dx / Math.max(1, torsoHalfW)));
      const bodyShade = 0.89 + 0.12 * Math.cos(bodyNorm * 1.15);
      const fold = 1 + 0.028 * Math.sin(bodyNorm * Math.PI * 2.2 + yn * 1.4) * Math.min(1, yn * 1.2);
      const mult = bodyShade * fold;

      buf[i] = Math.max(0, Math.min(255, Math.round(r * mult + grain)));
      buf[i + 1] = Math.max(0, Math.min(255, Math.round(g * mult + grain)));
      buf[i + 2] = Math.max(0, Math.min(255, Math.round(b * mult + grain)));
      buf[i + 3] = a;
    }
  }

  return sharp(buf, { raw: { width: cw, height: ch, channels: 4 } })
    .png({ compressionLevel: 9 })
    .toBuffer();
}

async function main() {
  const manifest = {};

  for (const item of ITEMS) {
    const srcPath = path.join(IMG_DIR, item.file);
    if (!fs.existsSync(srcPath)) {
      throw new Error(`Missing source photo: ${srcPath}`);
    }

    // Travail en max 1024px pour vitesse + netteté WebGL
    const { data, info } = await sharp(srcPath)
      .resize({ width: 960, height: 960, fit: "inside", withoutEnlargement: true })
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });

    const { width: w, height: h } = info;
    const rgba = new Uint8Array(data);
    const bgRgb = sampleBorderStats(rgba, w, h);
    const { bgMask } = buildBackgroundMask(rgba, w, h, bgRgb, item.bgTolerance, item.shadowDarken, item.mode);

    // Garde uniquement le plus grand îlot de premier plan (supprime 100% des grains de poussière isolés !)
    const visited = new Uint8Array(w * h);
    const compQueue = new Int32Array(w * h);
    let bestSize = 0;
    let bestComp = null;
    for (let start = 0; start < w * h; start++) {
      if (bgMask[start] || visited[start]) continue;
      let head = 0;
      let tail = 0;
      visited[start] = 1;
      compQueue[tail++] = start;
      while (head < tail) {
        const p = compQueue[head++];
        const x = p % w;
        if (x > 0 && !bgMask[p - 1] && !visited[p - 1]) { visited[p - 1] = 1; compQueue[tail++] = p - 1; }
        if (x < w - 1 && !bgMask[p + 1] && !visited[p + 1]) { visited[p + 1] = 1; compQueue[tail++] = p + 1; }
        if (p >= w && !bgMask[p - w] && !visited[p - w]) { visited[p - w] = 1; compQueue[tail++] = p - w; }
        if (p + w < w * h && !bgMask[p + w] && !visited[p + w]) { visited[p + w] = 1; compQueue[tail++] = p + w; }
      }
      if (tail > bestSize) {
        bestSize = tail;
        bestComp = compQueue.slice(0, tail);
      }
    }
    if (bestComp) {
      bgMask.fill(1);
      for (let i = 0; i < bestComp.length; i++) bgMask[bestComp[i]] = 0;
    }

    // Bouche les petits trous internes enfermés à l'intérieur de la silhouette (ex: reflets de col)
    const extBg = new Uint8Array(w * h);
    const eQ = new Int32Array(w * h);
    let eH = 0, eT = 0;
    const pushExt = (p) => {
      if (!extBg[p] && bgMask[p]) { extBg[p] = 1; eQ[eT++] = p; }
    };
    for (let x = 0; x < w; x++) { pushExt(x); pushExt((h - 1) * w + x); }
    for (let y = 0; y < h; y++) { pushExt(y * w); pushExt(y * w + (w - 1)); }
    while (eH < eT) {
      const p = eQ[eH++];
      const x = p % w;
      if (x > 0) pushExt(p - 1);
      if (x < w - 1) pushExt(p + 1);
      if (p >= w) pushExt(p - w);
      if (p + w < w * h) pushExt(p + w);
    }
    if (item.kind !== "pants") {
      // Sur un t-shirt, tout pixel enfermé (non connecté aux bords) appartient au vêtement
      for (let p = 0; p < w * h; p++) {
        if (bgMask[p] && !extBg[p]) bgMask[p] = 0;
      }
    }

    const outAlpha = refineAlphaAndDefringe(rgba, bgMask, w, h, bgRgb, item.bgTolerance);

    // Bounding box serré de la silhouette
    let minX = w, minY = h, maxX = -1, maxY = -1;
    let opaqueCount = 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (outAlpha[y * w + x] > 16) {
          opaqueCount++;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    if (maxX <= minX || maxY <= minY) {
      throw new Error(`Empty cutout for ${item.file}`);
    }

    const pad = 16;
    const left = Math.max(0, minX - pad);
    const top = Math.max(0, minY - pad);
    const cw = Math.min(w - left, maxX - minX + 1 + pad * 2);
    const ch = Math.min(h - top, maxY - minY + 1 + pad * 2);

    const cutoutRaw = await sharp(Buffer.from(rgba), {
      raw: { width: w, height: h, channels: 4 },
    })
      .extract({ left, top, width: cw, height: ch })
      .raw()
      .toBuffer();

    const cutoutName = `cutout-${item.slug}.png`;
    const backName = `back-${item.slug}.png`;

    await sharp(cutoutRaw, { raw: { width: cw, height: ch, channels: 4 } })
      .png({ compressionLevel: 9 })
      .toFile(path.join(IMG_DIR, cutoutName));

    const backBuf = await generateBackTexture(cutoutRaw, cw, ch, item);
    fs.writeFileSync(path.join(IMG_DIR, backName), backBuf);

    // Image studio recadrée propre en PNG/WEBP? On garde aussi les JPG originaux et stocke l'aspect exact
    const fillPct = ((opaqueCount / (w * h)) * 100).toFixed(1);
    manifest[item.slug] = {
      id: item.id,
      slug: item.slug,
      originalUrl: `/images/wearhouse/${item.file}`,
      cutoutUrl: `/images/wearhouse/${cutoutName}`,
      backUrl: `/images/wearhouse/${backName}`,
      width: cw,
      height: ch,
      aspect: Number((cw / ch).toFixed(4)),
      kind: item.kind,
      style: item.style,
      backBodyHex: item.backBodyHex,
      backAccentHex: item.backAccentHex,
      coveragePct: Number(fillPct),
    };

    console.log(
      `OK ${item.slug.padEnd(36)} ${cw}x${ch} (aspect ${(cw / ch).toFixed(3)}) coverage=${fillPct}% bg=rgb(${bgRgb.join(",")})`,
    );
  }

  fs.mkdirSync(path.dirname(OUT_JSON), { recursive: true });
  fs.writeFileSync(OUT_JSON, JSON.stringify(manifest, null, 2));
  console.log(`\nWrote manifest: ${OUT_JSON}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
