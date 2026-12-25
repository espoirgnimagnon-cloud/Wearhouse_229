/**
 * MAISON VÉLIN — Générateur procédural de textures PBR textiles (Canvas → Three.js)
 *
 * Produit des maps seamless (normalMap, roughnessMap, aoMap) et des paramètres
 * physiques `MeshPhysicalMaterial` calibrés pour chaque `FabricType` afin
 * d'éviter tout aspect plastique et de révéler le grain réel de chaque matière :
 * coton lourd, denim sergé, cuir pleine fleur, laine brossée, polyester technique,
 * lin européen, soie fluide et cachemire double fil.
 */

import * as THREE from "three";
import type { FabricType } from "@/types";

export interface FabricPBRProfile {
  /** Répétition UV sur le vêtement (en tuiles par unité UV). */
  repeat: [number, number];
  /** Paramètres physiques de base `MeshPhysicalMaterial`. */
  roughness: number;
  metalness: number;
  sheen: number;
  sheenRoughness: number;
  sheenTintMix: number; // 0 = couleur tissu, 1 = éclairci blanc chaud
  normalScale: number;
  aoMapIntensity: number;
  clearcoat: number;
  clearcoatRoughness: number;
  iridescence: number;
  iridescenceIOR: number;
  /** Profondeur d'onde pour l'animation subtile de drapé. */
  drapeStiffness: number;
}

export interface FabricTextureSet {
  fabricType: FabricType;
  albedoMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  aoMap: THREE.CanvasTexture;
  profile: FabricPBRProfile;
  dispose: () => void;
}

/**
 * Profils PBR physiquement plausibles pour les 8 matières du catalogue.
 */
export const FABRIC_PBR_PROFILES: Record<FabricType, FabricPBRProfile> = {
  cotton: {
    repeat: [6, 6],
    roughness: 0.92,
    metalness: 0.0,
    sheen: 0.48,
    sheenRoughness: 0.78,
    sheenTintMix: 0.35,
    normalScale: 0.65,
    aoMapIntensity: 0.42,
    clearcoat: 0.0,
    clearcoatRoughness: 1.0,
    iridescence: 0.0,
    iridescenceIOR: 1.3,
    drapeStiffness: 0.75,
  },
  denim: {
    repeat: [5, 5],
    roughness: 0.87,
    metalness: 0.0,
    sheen: 0.42,
    sheenRoughness: 0.72,
    sheenTintMix: 0.45,
    normalScale: 0.95,
    aoMapIntensity: 0.52,
    clearcoat: 0.0,
    clearcoatRoughness: 1.0,
    iridescence: 0.0,
    iridescenceIOR: 1.3,
    drapeStiffness: 0.45,
  },
  leather: {
    repeat: [4, 4],
    roughness: 0.46,
    metalness: 0.02,
    sheen: 0.16,
    sheenRoughness: 0.55,
    sheenTintMix: 0.25,
    normalScale: 0.82,
    aoMapIntensity: 0.38,
    clearcoat: 0.16,
    clearcoatRoughness: 0.46,
    iridescence: 0.0,
    iridescenceIOR: 1.3,
    drapeStiffness: 0.35,
  },
  wool: {
    repeat: [5, 5],
    roughness: 0.94,
    metalness: 0.0,
    sheen: 0.86,
    sheenRoughness: 0.74,
    sheenTintMix: 0.4,
    normalScale: 0.88,
    aoMapIntensity: 0.56,
    clearcoat: 0.0,
    clearcoatRoughness: 1.0,
    iridescence: 0.0,
    iridescenceIOR: 1.3,
    drapeStiffness: 0.55,
  },
  polyester: {
    repeat: [7, 7],
    roughness: 0.52,
    metalness: 0.04,
    sheen: 0.38,
    sheenRoughness: 0.44,
    sheenTintMix: 0.3,
    normalScale: 0.48,
    aoMapIntensity: 0.32,
    clearcoat: 0.06,
    clearcoatRoughness: 0.62,
    iridescence: 0.04,
    iridescenceIOR: 1.35,
    drapeStiffness: 0.8,
  },
  linen: {
    repeat: [5, 5],
    roughness: 0.91,
    metalness: 0.0,
    sheen: 0.34,
    sheenRoughness: 0.82,
    sheenTintMix: 0.48,
    normalScale: 0.92,
    aoMapIntensity: 0.48,
    clearcoat: 0.0,
    clearcoatRoughness: 1.0,
    iridescence: 0.0,
    iridescenceIOR: 1.3,
    drapeStiffness: 0.88,
  },
  silk: {
    repeat: [7, 7],
    roughness: 0.38,
    metalness: 0.04,
    sheen: 0.82,
    sheenRoughness: 0.32,
    sheenTintMix: 0.5,
    normalScale: 0.32,
    aoMapIntensity: 0.24,
    clearcoat: 0.08,
    clearcoatRoughness: 0.45,
    iridescence: 0.1,
    iridescenceIOR: 1.4,
    drapeStiffness: 1.15,
  },
  cashmere: {
    repeat: [5, 5],
    roughness: 0.96,
    metalness: 0.0,
    sheen: 0.94,
    sheenRoughness: 0.68,
    sheenTintMix: 0.45,
    normalScale: 0.78,
    aoMapIntensity: 0.54,
    clearcoat: 0.0,
    clearcoatRoughness: 1.0,
    iridescence: 0.0,
    iridescenceIOR: 1.3,
    drapeStiffness: 0.72,
  },
};

/* -------------------------------------------------------------------------- */
/*                  Bruit déterministe tuilable sans couture                  */
/* -------------------------------------------------------------------------- */

function hash2D(ix: number, iy: number, period: number, seed: number): number {
  const x = ((ix % period) + period) % period;
  const y = ((iy % period) + period) % period;
  let n = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
  n = (n ^ (n >>> 13)) * 1274126177;
  n = n ^ (n >>> 16);
  return (n >>> 0) / 4294967295;
}

function tileableValueNoise(
  u: number,
  v: number,
  period: number,
  seed: number,
): number {
  const x = u * period;
  const y = v * period;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);

  const n00 = hash2D(ix, iy, period, seed);
  const n10 = hash2D(ix + 1, iy, period, seed);
  const n01 = hash2D(ix, iy + 1, period, seed);
  const n11 = hash2D(ix + 1, iy + 1, period, seed);

  const nx0 = n00 + (n10 - n00) * sx;
  const nx1 = n01 + (n11 - n01) * sx;
  return nx0 + (nx1 - nx0) * sy;
}

function fbmTileable(
  u: number,
  v: number,
  basePeriod: number,
  octaves: number,
  seed: number,
): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let period = basePeriod;
  for (let i = 0; i < octaves; i += 1) {
    sum += tileableValueNoise(u, v, period, seed + i * 31) * amp;
    norm += amp;
    period *= 2;
    amp *= 0.5;
  }
  return sum / norm;
}

/**
 * Motif cellulaire tuilable (idéal pour le grain du cuir pleine fleur).
 */
function tileableWorley(
  u: number,
  v: number,
  cells: number,
  seed: number,
): number {
  const px = u * cells;
  const py = v * cells;
  const ix = Math.floor(px);
  const iy = Math.floor(py);

  let d1 = 10;
  let d2 = 10;
  for (let oy = -1; oy <= 1; oy += 1) {
    for (let ox = -1; ox <= 1; ox += 1) {
      const cx = ix + ox;
      const cy = iy + oy;
      const rx = hash2D(cx, cy, cells, seed);
      const ry = hash2D(cx, cy, cells, seed + 17);
      const dx = cx + rx - px;
      const dy = cy + ry - py;
      const dist = Math.hypot(dx, dy);
      if (dist < d1) {
        d2 = d1;
        d1 = dist;
      } else if (dist < d2) {
        d2 = dist;
      }
    }
  }
  return Math.min(1, Math.max(0, d2 - d1));
}

function clamp01(value: number): number {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

/* -------------------------------------------------------------------------- */
/*              Champs de hauteur & rugosité propres par matière              */
/* -------------------------------------------------------------------------- */

function sampleFabricHeightAndRough(
  type: FabricType,
  u: number,
  v: number,
): { height: number; rough: number; ao: number; albedo: number } {
  const TAU = Math.PI * 2;

  switch (type) {
    case "denim": {
      // Vraie armure sergé 3×1 diagonale : fils de chaîne sombres vs trame coton claire + slubs + délavage doux
      const warpFreq = 64;
      const twillPhase = ((u * warpFreq + v * warpFreq) % 4 + 4) % 4;
      const isWarp = twillPhase < 2.85;
      const twillRidge = isWarp ? Math.sin((twillPhase / 2.85) * Math.PI) : -0.32;
      const warpThread = Math.sin(u * warpFreq * TAU) * 0.16;
      const weftThread = Math.sin(v * warpFreq * TAU) * 0.22;
      const slubWarp = tileableValueNoise(u * 1.8, v * 0.45, 24, 103);
      const slubWeft = tileableValueNoise(u * 0.45, v * 1.8, 28, 107);
      const wash = fbmTileable(u, v, 6, 3, 101);
      const micro = tileableValueNoise(u, v, 48, 109);
      const height = clamp01(
        0.5 + twillRidge * 0.30 + weftThread * 0.16 + warpThread * 0.08 + (slubWarp - 0.5) * 0.22 + (wash - 0.5) * 0.16,
      );
      const rough = clamp01(0.76 + (1 - height) * 0.20 + (wash - 0.5) * 0.06);
      const ao = clamp01(0.56 + height * 0.44);
      // Albedo neutre haute-fidélité : chaîne légèrement plus dense, trame coton lumineuse, patine vintage subtile
      const weftSpeck = !isWarp ? 0.11 : -0.06;
      const albedo = clamp01(
        0.84 + weftSpeck + (twillRidge * 0.065) + (slubWeft - 0.5) * 0.09 + (slubWarp - 0.5) * 0.08 + (wash - 0.5) * 0.09 + (micro - 0.5) * 0.04,
      );
      return { height, rough, ao, albedo };
    }

    case "leather": {
      // Grain pleine fleur organique (pebble) + creux doux sombres + veines naturelles souples
      const pebble = tileableWorley(u, v, 22, 211);
      const fineGrain = tileableWorley(u, v, 44, 223);
      const crease = fbmTileable(u, v, 5, 3, 229);
      const veinField = Math.abs(fbmTileable(u * 1.2, v * 1.2, 4, 3, 241) - 0.5);
      const vein = Math.exp(-Math.pow(veinField / 0.055, 2));
      const height = clamp01(
        Math.pow(pebble, 0.72) * 0.54 + fineGrain * 0.18 + crease * 0.24 - vein * 0.08,
      );
      const rough = clamp01(0.34 + (1 - pebble) * 0.30 + (1 - crease) * 0.12 + vein * 0.08);
      const ao = clamp01(0.60 + height * 0.40);
      // Sommets du grain légèrement satinés et plus clairs, pores & veines délicatement assombris
      const albedo = clamp01(
        0.89 + (Math.pow(pebble, 0.8) - 0.55) * 0.14 + (crease - 0.5) * 0.07 - vein * 0.06,
      );
      return { height, rough, ao, albedo };
    }

    case "wool": {
      // Drap de laine vierge brossée : effet chiné mélange à deux tons + micro-fibres feutrées
      const weaveX = Math.sin(u * 42 * TAU);
      const weaveY = Math.sin(v * 42 * TAU);
      const twill = Math.sin((u * 32 + v * 32) * TAU) * 0.22;
      const fuzz = fbmTileable(u, v, 16, 4, 307);
      const brushed = tileableValueNoise(u * 0.5, v * 2.5, 28, 313);
      const melange = fbmTileable(u, v, 20, 3, 317);
      const height = clamp01(
        0.5 + (weaveX * weaveY) * 0.12 + twill * 0.22 + (fuzz - 0.5) * 0.44 + (brushed - 0.5) * 0.22,
      );
      const rough = clamp01(0.88 + (1 - height) * 0.12);
      const ao = clamp01(0.54 + height * 0.46);
      const albedo = clamp01(
        0.89 + (melange - 0.5) * 0.16 + (brushed - 0.5) * 0.08 + twill * 0.04,
      );
      return { height, rough, ao, albedo };
    }

    case "cashmere": {
      // Maille jersey / côtelée aérienne avec chiné doux deux tons & halo duveteux
      const rib = Math.sin(u * 28 * TAU) * 0.30;
      const knitV = Math.sin(v * 46 * TAU + Math.abs(Math.sin(u * 28 * Math.PI)) * 1.1) * 0.15;
      const halo = fbmTileable(u, v, 12, 4, 401);
      const melange = tileableValueNoise(u * 1.4, v * 1.4, 36, 409);
      const height = clamp01(0.5 + rib * 0.35 + knitV * 0.25 + (halo - 0.5) * 0.34);
      const rough = clamp01(0.90 + (1 - height) * 0.1);
      const ao = clamp01(0.58 + height * 0.42);
      const albedo = clamp01(
        0.91 + (melange - 0.5) * 0.11 + (halo - 0.5) * 0.08 + rib * 0.045,
      );
      return { height, rough, ao, albedo };
    }

    case "linen": {
      // Lin européen irrégulier : trame croisée organique & fils slub lumineux
      const slubX = 0.60 + tileableValueNoise(u, 0.25, 18, 503) * 0.85;
      const slubY = 0.60 + tileableValueNoise(0.25, v, 18, 509) * 0.85;
      const warp = Math.sin(u * 40 * TAU) * slubX;
      const weft = Math.sin(v * 40 * TAU) * slubY;
      const basket = Math.max(warp, weft) * 0.55 + (warp * weft) * 0.25;
      const organic = fbmTileable(u, v, 10, 3, 521);
      const slubBandX = tileableValueNoise(u * 3, v * 0.3, 16, 523);
      const slubBandY = tileableValueNoise(u * 0.3, v * 3, 16, 541);
      const height = clamp01(0.5 + basket * 0.30 + (organic - 0.5) * 0.26);
      const rough = clamp01(0.83 + (1 - height) * 0.16);
      const ao = clamp01(0.52 + height * 0.48);
      const albedo = clamp01(
        0.90 + (slubBandX - 0.5) * 0.11 + (slubBandY - 0.5) * 0.11 + (basket * 0.045) + (organic - 0.5) * 0.05,
      );
      return { height, rough, ao, albedo };
    }

    case "silk": {
      // Micro-texture satinée ultra-douce aux ondulations lumineuses
      const satin = Math.sin((u * 68 + v * 34) * TAU) * 0.14;
      const sheenWave = fbmTileable(u, v, 6, 2, 601) * 0.18;
      const height = clamp01(0.5 + satin * 0.28 + (sheenWave - 0.09) * 0.34);
      const rough = clamp01(0.26 + (1 - height) * 0.24);
      const ao = clamp01(0.84 + height * 0.16);
      const albedo = clamp01(0.95 + satin * 0.04 + (sheenWave - 0.09) * 0.06);
      return { height, rough, ao, albedo };
    }

    case "polyester": {
      // Armure technique micro-ripstop discrète
      const gridX = Math.pow(Math.abs(Math.sin(u * 26 * Math.PI)), 8);
      const gridY = Math.pow(Math.abs(Math.sin(v * 26 * Math.PI)), 8);
      const ripstop = Math.max(gridX, gridY) * 0.34;
      const fine = Math.sin((u * 74 + v * 74) * TAU) * 0.08;
      const micro = fbmTileable(u, v, 16, 2, 701) * 0.1;
      const height = clamp01(0.42 + ripstop + fine + micro);
      const rough = clamp01(0.41 + (1 - height) * 0.20);
      const ao = clamp01(0.70 + height * 0.30);
      const albedo = clamp01(0.92 + ripstop * 0.08 + fine * 0.05 + (micro - 0.05) * 0.06);
      return { height, rough, ao, albedo };
    }

    case "cotton":
    default: {
      // Fine maille jersey / piqué naturelle mate et souple
      const warp = Math.cos(u * 56 * TAU);
      const weft = Math.cos(v * 56 * TAU);
      const pique = Math.sin(u * 28 * TAU + (Math.round(v * 28) % 2) * Math.PI) * 0.12;
      const weave = (warp * weft) * 0.22 + (warp + weft) * 0.09 + pique;
      const fiber = fbmTileable(u, v, 14, 3, 809);
      const height = clamp01(0.5 + weave * 0.42 + (fiber - 0.5) * 0.26);
      const rough = clamp01(0.86 + (1 - height) * 0.14);
      const ao = clamp01(0.62 + height * 0.38);
      const albedo = clamp01(0.92 + weave * 0.045 + (fiber - 0.5) * 0.08);
      return { height, rough, ao, albedo };
    }
  }
}

/* -------------------------------------------------------------------------- */
/*                     Génération CanvasTexture & Cache                       */
/* -------------------------------------------------------------------------- */

const TEXTURE_CACHE = new Map<string, FabricTextureSet>();

function configureTexture(
  canvas: HTMLCanvasElement,
  repeat: [number, number],
  maxAnisotropy: number,
  channel = 0,
  colorSpace: THREE.ColorSpace = THREE.NoColorSpace,
): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeat[0], repeat[1]);
  texture.colorSpace = colorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.channel = channel;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Construit (ou retourne depuis le cache) l'ensemble PBR complet pour une matière.
 * Taille adaptée mobile/desktop (256px mobile, 512px desktop).
 */
export function getFabricTextureSet(
  fabricType: FabricType,
  options?: { size?: number; maxAnisotropy?: number },
): FabricTextureSet | null {
  if (typeof document === "undefined") {
    return null;
  }

  const size = options?.size ?? 256;
  const maxAnisotropy = options?.maxAnisotropy ?? 4;
  const cacheKey = `${fabricType}:${size}`;
  const cached = TEXTURE_CACHE.get(cacheKey);
  if (cached) {
    return cached;
  }

  const profile = FABRIC_PBR_PROFILES[fabricType] ?? FABRIC_PBR_PROFILES.cotton;
  const heights = new Float32Array(size * size);
  const roughs = new Float32Array(size * size);
  const aos = new Float32Array(size * size);
  const albedos = new Float32Array(size * size);

  for (let y = 0; y < size; y += 1) {
    const v = y / size;
    for (let x = 0; x < size; x += 1) {
      const u = x / size;
      const sample = sampleFabricHeightAndRough(fabricType, u, v);
      const idx = y * size + x;
      heights[idx] = sample.height;
      roughs[idx] = sample.rough;
      aos[idx] = sample.ao;
      albedos[idx] = sample.albedo;
    }
  }

  // Albedo map (niveaux neutres chauds #DCDCDC–#FFFFFF pour multiplier proprement avec colorHex)
  const albedoCanvas = document.createElement("canvas");
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const albedoCtx = albedoCanvas.getContext("2d");

  // Normal map (opérateur de Sobel tuilable)
  const normalCanvas = document.createElement("canvas");
  normalCanvas.width = size;
  normalCanvas.height = size;
  const normalCtx = normalCanvas.getContext("2d");

  const roughCanvas = document.createElement("canvas");
  roughCanvas.width = size;
  roughCanvas.height = size;
  const roughCtx = roughCanvas.getContext("2d");

  const aoCanvas = document.createElement("canvas");
  aoCanvas.width = size;
  aoCanvas.height = size;
  const aoCtx = aoCanvas.getContext("2d");

  if (!albedoCtx || !normalCtx || !roughCtx || !aoCtx) {
    return null;
  }

  const albedoImg = albedoCtx.createImageData(size, size);
  const normalImg = normalCtx.createImageData(size, size);
  const roughImg = roughCtx.createImageData(size, size);
  const aoImg = aoCtx.createImageData(size, size);

  const sampleH = (x: number, y: number) => {
    const wx = ((x % size) + size) % size;
    const wy = ((y % size) + size) % size;
    return heights[wy * size + wx];
  };

  const strength = 3.5;

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const idx = y * size + x;
      const p = idx * 4;

      // Teinte chaude extrêmement subtile (+1% R, -1% B) pour éviter un gris synthétique
      const alb = clamp01(albedos[idx]);
      albedoImg.data[p] = Math.round(clamp01(alb * 1.01) * 255);
      albedoImg.data[p + 1] = Math.round(alb * 255);
      albedoImg.data[p + 2] = Math.round(clamp01(alb * 0.99) * 255);
      albedoImg.data[p + 3] = 255;

      const tl = sampleH(x - 1, y - 1);
      const t = sampleH(x, y - 1);
      const tr = sampleH(x + 1, y - 1);
      const l = sampleH(x - 1, y);
      const r = sampleH(x + 1, y);
      const bl = sampleH(x - 1, y + 1);
      const b = sampleH(x, y + 1);
      const br = sampleH(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.hypot(dx, dy, dz);

      normalImg.data[p] = Math.round(((-dx * invLen) * 0.5 + 0.5) * 255);
      normalImg.data[p + 1] = Math.round(((-dy * invLen) * 0.5 + 0.5) * 255);
      normalImg.data[p + 2] = Math.round(((dz * invLen) * 0.5 + 0.5) * 255);
      normalImg.data[p + 3] = 255;

      const rByte = Math.round(clamp01(roughs[idx]) * 255);
      roughImg.data[p] = rByte;
      roughImg.data[p + 1] = rByte;
      roughImg.data[p + 2] = rByte;
      roughImg.data[p + 3] = 255;

      const aByte = Math.round(clamp01(aos[idx]) * 255);
      aoImg.data[p] = aByte;
      aoImg.data[p + 1] = aByte;
      aoImg.data[p + 2] = aByte;
      aoImg.data[p + 3] = 255;
    }
  }

  albedoCtx.putImageData(albedoImg, 0, 0);
  normalCtx.putImageData(normalImg, 0, 0);
  roughCtx.putImageData(roughImg, 0, 0);
  aoCtx.putImageData(aoImg, 0, 0);

  const albedoMap = configureTexture(
    albedoCanvas,
    profile.repeat,
    maxAnisotropy,
    0,
    THREE.SRGBColorSpace,
  );
  const normalMap = configureTexture(normalCanvas, profile.repeat, maxAnisotropy, 0);
  const roughnessMap = configureTexture(roughCanvas, profile.repeat, maxAnisotropy, 0);
  // Canal 0 : lit directement TEXCOORD_0 du .glb sans UV secondaire requis
  const aoMap = configureTexture(aoCanvas, profile.repeat, maxAnisotropy, 0);

  const set: FabricTextureSet = {
    fabricType,
    albedoMap,
    normalMap,
    roughnessMap,
    aoMap,
    profile,
    dispose: () => {
      albedoMap.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
      aoMap.dispose();
      TEXTURE_CACHE.delete(cacheKey);
    },
  };

  TEXTURE_CACHE.set(cacheKey, set);
  return set;
}

/**
 * Construit un `MeshPhysicalMaterial` calibré pour une matière et une couleur.
 */
export function createFabricPhysicalMaterial(
  fabricType: FabricType,
  colorHex: string,
  options?: { isLining?: boolean; isTrim?: boolean; maxAnisotropy?: number },
): THREE.MeshPhysicalMaterial {
  const isMobile =
    typeof window !== "undefined" &&
    window.matchMedia("(max-width: 768px)").matches;
  const textureSet = getFabricTextureSet(fabricType, {
    size: isMobile ? 256 : 512,
    maxAnisotropy: options?.maxAnisotropy ?? (isMobile ? 2 : 4),
  });

  const baseColor = new THREE.Color(colorHex);
  if (options?.isLining) {
    baseColor.multiplyScalar(0.68);
  } else if (options?.isTrim) {
    baseColor.multiplyScalar(0.92);
  }

  const profile = textureSet?.profile ?? FABRIC_PBR_PROFILES[fabricType];
  const sheenColor = baseColor.clone().lerp(new THREE.Color("#F5F2EC"), profile.sheenTintMix);

  const material = new THREE.MeshPhysicalMaterial({
    color: baseColor,
    map: textureSet?.albedoMap ?? null,
    roughness: options?.isLining ? Math.max(0.42, profile.roughness - 0.16) : profile.roughness,
    metalness: profile.metalness,
    normalMap: textureSet?.normalMap ?? null,
    normalScale: new THREE.Vector2(
      profile.normalScale * (options?.isLining ? 0.45 : 1),
      profile.normalScale * (options?.isLining ? 0.45 : 1),
    ),
    roughnessMap: textureSet?.roughnessMap ?? null,
    aoMap: textureSet?.aoMap ?? null,
    aoMapIntensity: options?.isLining ? profile.aoMapIntensity * 0.65 : profile.aoMapIntensity,
    sheen: options?.isLining ? profile.sheen * 0.5 : profile.sheen,
    sheenRoughness: profile.sheenRoughness,
    sheenColor,
    clearcoat: options?.isLining ? 0 : profile.clearcoat,
    clearcoatRoughness: profile.clearcoatRoughness,
    iridescence: options?.isLining ? 0 : profile.iridescence,
    iridescenceIOR: profile.iridescenceIOR,
    side: THREE.DoubleSide,
    envMapIntensity: fabricType === "leather" || fabricType === "silk" ? 1.15 : 0.72,
  });

  material.userData.isMaisonVelinFabric = true;
  material.userData.fabricType = fabricType;
  return material;
}

/**
 * Libère l'intégralité du cache GPU des textures procédurales.
 */
export function disposeFabricTextureCache(): void {
  for (const set of Array.from(TEXTURE_CACHE.values())) {
    set.albedoMap.dispose();
    set.normalMap.dispose();
    set.roughnessMap.dispose();
    set.aoMap.dispose();
  }
  TEXTURE_CACHE.clear();
}
