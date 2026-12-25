"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from "react";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import {
  ContactShadows,
  Environment,
  Lightformer,
  OrbitControls,
} from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";
import type { FabricType } from "@/types";
import { getFabricTextureSet } from "@/lib/three/textures";
import {
  type CameraPresetId,
  computePresetPose,
  prefersReducedMotion,
} from "@/lib/three/presets";
import wearhouseAssets from "@/data/wearhouse-assets.json";
import type { InspectInteractionMode } from "./InteractiveGarmentPhysics";

/* -------------------------------------------------------------------------- */
/*                               Types publics                                */
/* -------------------------------------------------------------------------- */

export interface WearhouseClothBounds {
  width: number;
  height: number;
  depth: number;
  radius: number;
  baseDistance: number;
  center: [number, number, number];
}

export interface WearhouseCloth3DProps {
  frontCutoutUrl: string;
  backTextureUrl?: string;
  aspect?: number;
  fabricType?: FabricType;
  garmentKind?: "tee" | "pants" | "jacket" | "coat" | "shirt" | "sweater" | "dress";
  edgeColorHex?: string;
  interactionMode?: InspectInteractionMode;
  shakeImpulseTrigger?: number;
  resetTrigger?: number;
  animateFabric?: boolean;
  controlsRef?: RefObject<OrbitControlsImpl | null>;
  onBoundsReady?: (bounds: WearhouseClothBounds) => void;
  onDragStateChange?: (isDragging: boolean) => void;
  onUserInteract?: () => void;
}

export interface WearhouseClothSceneProps {
  frontCutoutUrl: string;
  backTextureUrl?: string;
  aspect?: number;
  fabricType?: FabricType;
  garmentKind?: "tee" | "pants" | "jacket" | "coat" | "shirt" | "sweater" | "dress";
  edgeColorHex?: string;
  studioTheme: "light" | "dark";
  interactionMode: InspectInteractionMode;
  shakeImpulseTrigger?: number;
  resetTrigger?: number;
  animateFabric?: boolean;
  activePreset: CameraPresetId;
  presetTrigger: number;
  autoRotate?: boolean;
  onModelLoaded?: (bounds: WearhouseClothBounds) => void;
  onDragStateChange?: (isDragging: boolean) => void;
  onUserInteract?: () => void;
}

/* -------------------------------------------------------------------------- */
/*                         Lookup couleur de tranche                          */
/* -------------------------------------------------------------------------- */

interface AssetEntry {
  cutoutUrl: string;
  backBodyHex: string;
  aspect: number;
  kind: string;
}

const ASSET_BY_CUTOUT = new Map<string, AssetEntry>();
for (const value of Object.values(wearhouseAssets as Record<string, AssetEntry>)) {
  if (value?.cutoutUrl) {
    ASSET_BY_CUTOUT.set(value.cutoutUrl, value);
  }
}

function resolveEdgeHex(frontCutoutUrl: string, fallbackHex?: string): string {
  const entry = ASSET_BY_CUTOUT.get(frontCutoutUrl);
  if (entry?.backBodyHex) return entry.backBodyHex;
  if (fallbackHex && /^#[0-9a-fA-F]{6}$/.test(fallbackHex)) return fallbackHex;
  return "#5B6472";
}

/* -------------------------------------------------------------------------- */
/*             Paramètres physiques Verlet selon la vraie matière             */
/* -------------------------------------------------------------------------- */

interface ClothPhysicsProfile {
  halfThickness: number;
  edgeThickness: number;
  gravity: number;
  damping: number;
  homeStiffness: number;
  structStiffness: number;
  shearStiffness: number;
  bendStiffness: number;
  breezeStrength: number;
  shakeStrength: number;
  normalScale: number;
  sheen: number;
  roughness: number;
}

function getClothProfile(
  fabricType: FabricType,
  garmentKind: WearhouseCloth3DProps["garmentKind"],
): ClothPhysicsProfile {
  const isPants = garmentKind === "pants";
  switch (fabricType) {
    case "denim":
      return {
        halfThickness: isPants ? 0.056 : 0.048,
        edgeThickness: 0.011,
        gravity: isPants ? 1.55 : 1.35,
        damping: 0.925,
        homeStiffness: isPants ? 0.058 : 0.052,
        structStiffness: 0.78,
        shearStiffness: 0.56,
        bendStiffness: 0.2,
        breezeStrength: 0.42,
        shakeStrength: 0.78,
        normalScale: 0.3,
        sheen: 0.36,
        roughness: 0.9,
      };
    case "silk":
      return {
        halfThickness: 0.042,
        edgeThickness: 0.008,
        gravity: 1.1,
        damping: 0.94,
        homeStiffness: 0.042,
        structStiffness: 0.74,
        shearStiffness: 0.48,
        bendStiffness: 0.14,
        breezeStrength: 0.85,
        shakeStrength: 0.96,
        normalScale: 0.16,
        sheen: 0.78,
        roughness: 0.42,
      };
    case "linen":
      return {
        halfThickness: 0.046,
        edgeThickness: 0.009,
        gravity: 1.25,
        damping: 0.934,
        homeStiffness: 0.048,
        structStiffness: 0.76,
        shearStiffness: 0.52,
        bendStiffness: 0.16,
        breezeStrength: 0.72,
        shakeStrength: 0.88,
        normalScale: 0.28,
        sheen: 0.34,
        roughness: 0.91,
      };
    case "wool":
    case "cashmere":
      return {
        halfThickness: 0.054,
        edgeThickness: 0.011,
        gravity: 1.5,
        damping: 0.928,
        homeStiffness: 0.054,
        structStiffness: 0.78,
        shearStiffness: 0.55,
        bendStiffness: 0.19,
        breezeStrength: 0.52,
        shakeStrength: 0.82,
        normalScale: 0.28,
        sheen: 0.72,
        roughness: 0.94,
      };
    case "cotton":
    default:
      return {
        halfThickness: isPants ? 0.054 : 0.048,
        edgeThickness: 0.01,
        gravity: isPants ? 1.45 : 1.28,
        damping: 0.932,
        homeStiffness: 0.05,
        structStiffness: 0.76,
        shearStiffness: 0.52,
        bendStiffness: 0.16,
        breezeStrength: 0.62,
        shakeStrength: 0.86,
        normalScale: 0.24,
        sheen: 0.48,
        roughness: 0.92,
      };
  }
}

/* -------------------------------------------------------------------------- */
/*     Construction maillage double-face sculpté & gonflé par alpha PNG       */
/* -------------------------------------------------------------------------- */

interface ConstraintRecord {
  a: number;
  b: number;
  restLen: number;
  stiffness: number;
}

interface BuiltClothData {
  frontGeo: THREE.BufferGeometry;
  backGeo: THREE.BufferGeometry;
  rimGeo: THREE.BufferGeometry;
  bounds: WearhouseClothBounds;

  // Données de simulation Verlet (tableaux typés plats, zéro GC)
  nodeCount: number;
  restX: Float32Array;
  restY: Float32Array;
  restZ: Float32Array;
  posX: Float32Array;
  posY: Float32Array;
  posZ: Float32Array;
  prevX: Float32Array;
  prevY: Float32Array;
  prevZ: Float32Array;
  halfZFront: Float32Array;
  halfZBack: Float32Array;
  homeWeight: Float32Array;
  hNorm: Float32Array;
  xNorm: Float32Array;
  grabWeight: Float32Array;
  nodeIsBoundary: Uint8Array;
  constraints: ConstraintRecord[];

  // Mapping vertices front/back/rim -> index de nœud de simulation
  rimNodeA: Int32Array; // 2 sommets (front/back) par paire d'arête
  rimCount: number;
  // Normales temporaires calculées pour décaler proprement front/back sans effondrement d'épaisseur
  nrmX: Float32Array;
  nrmY: Float32Array;
  nrmZ: Float32Array;
}

function sampleAlphaGridFromImage(
  image: HTMLImageElement | ImageBitmap,
  gridX: number,
  gridY: number,
): Float32Array | null {
  if (typeof document === "undefined") return null;
  const sampleW = 192;
  const sampleH = 192;
  const canvas = document.createElement("canvas");
  canvas.width = sampleW;
  canvas.height = sampleH;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;

  ctx.clearRect(0, 0, sampleW, sampleH);
  ctx.drawImage(image as CanvasImageSource, 0, 0, sampleW, sampleH);
  const data = ctx.getImageData(0, 0, sampleW, sampleH).data;

  const alpha = new Float32Array((gridX + 1) * (gridY + 1));
  for (let gy = 0; gy <= gridY; gy += 1) {
    // v = 0 en bas (Y min), v = 1 en haut (Y max) → inversé en coordonnées image
    const pyCenter = Math.round((1 - gy / gridY) * (sampleH - 1));
    for (let gx = 0; gx <= gridX; gx += 1) {
      const pxCenter = Math.round((gx / gridX) * (sampleW - 1));
      let sum = 0;
      let count = 0;
      for (let oy = -2; oy <= 2; oy += 1) {
        const py = Math.max(0, Math.min(sampleH - 1, pyCenter + oy));
        for (let ox = -2; ox <= 2; ox += 1) {
          const px = Math.max(0, Math.min(sampleW - 1, pxCenter + ox));
          sum += data[(py * sampleW + px) * 4 + 3] / 255;
          count += 1;
        }
      }
      alpha[gy * (gridX + 1) + gx] = sum / count;
    }
  }
  return alpha;
}

/**
 * Construit le maillage 3D double-face gonflé, découpé selon la silhouette alpha
 * réelle du vêtement, avec tranche cousue fermée et graphe Verlet prêt à simuler.
 */
function buildSculptedCloth(
  image: HTMLImageElement | ImageBitmap,
  aspect: number,
  profile: ClothPhysicsProfile,
  garmentKind: WearhouseCloth3DProps["garmentKind"],
): BuiltClothData | null {
  const gridX = 38;
  const gridY = 42;
  const cols = gridX + 1;
  const rows = gridY + 1;
  const alphaGrid = sampleAlphaGridFromImage(image, gridX, gridY);
  if (!alphaGrid) return null;

  const isPants = garmentKind === "pants";
  const targetHeight = isPants ? 1.18 : 1.02;
  const safeAspect = Number.isFinite(aspect) && aspect > 0.25 && aspect < 3 ? aspect : 1.05;
  const width = targetHeight * safeAspect;
  const height = targetHeight;

  const alphaThreshold = 0.28;
  const cellActive = new Uint8Array(gridX * gridY);

  // Détermine les cellules actives appartenant au vêtement réel (zéro carré invisible)
  for (let cy = 0; cy < gridY; cy += 1) {
    for (let cx = 0; cx < gridX; cx += 1) {
      const a00 = alphaGrid[cy * cols + cx];
      const a10 = alphaGrid[cy * cols + cx + 1];
      const a01 = alphaGrid[(cy + 1) * cols + cx];
      const a11 = alphaGrid[(cy + 1) * cols + cx + 1];
      const avg = (a00 + a10 + a01 + a11) * 0.25;
      const opaqueCount =
        (a00 > alphaThreshold ? 1 : 0) +
        (a10 > alphaThreshold ? 1 : 0) +
        (a01 > alphaThreshold ? 1 : 0) +
        (a11 > alphaThreshold ? 1 : 0);
      if (avg > 0.22 || opaqueCount >= 2) {
        cellActive[cy * gridX + cx] = 1;
      }
    }
  }

  // Distance transform 2 passes (Chanfrein) depuis les cellules vides pour sculpter un gonflement organique doux
  const INF = 1e6;
  const dist = new Float32Array(cols * rows);
  for (let gy = 0; gy < rows; gy += 1) {
    for (let gx = 0; gx < cols; gx += 1) {
      let inside = true;
      // Un sommet de bord est celui qui touche au moins une cellule vide ou le bord grille
      const cSW = gx > 0 && gy > 0 ? cellActive[(gy - 1) * gridX + (gx - 1)] : 0;
      const cSE = gx < gridX && gy > 0 ? cellActive[(gy - 1) * gridX + gx] : 0;
      const cNW = gx > 0 && gy < gridY ? cellActive[gy * gridX + (gx - 1)] : 0;
      const cNE = gx < gridX && gy < gridY ? cellActive[gy * gridX + gx] : 0;
      if (cSW + cSE + cNW + cNE < 4) inside = false;
      dist[gy * cols + gx] = inside ? INF : 0;
    }
  }

  for (let gy = 0; gy < rows; gy += 1) {
    for (let gx = 0; gx < cols; gx += 1) {
      const idx = gy * cols + gx;
      let d = dist[idx];
      if (gx > 0) d = Math.min(d, dist[idx - 1] + 1);
      if (gy > 0) d = Math.min(d, dist[idx - cols] + 1);
      if (gx > 0 && gy > 0) d = Math.min(d, dist[idx - cols - 1] + 1.414);
      if (gx < gridX && gy > 0) d = Math.min(d, dist[idx - cols + 1] + 1.414);
      dist[idx] = d;
    }
  }
  for (let gy = rows - 1; gy >= 0; gy -= 1) {
    for (let gx = cols - 1; gx >= 0; gx -= 1) {
      const idx = gy * cols + gx;
      let d = dist[idx];
      if (gx < gridX) d = Math.min(d, dist[idx + 1] + 1);
      if (gy < gridY) d = Math.min(d, dist[idx + cols] + 1);
      if (gx < gridX && gy < gridY) d = Math.min(d, dist[idx + cols + 1] + 1.414);
      if (gx > 0 && gy < gridY) d = Math.min(d, dist[idx + cols - 1] + 1.414);
      dist[idx] = d;
    }
  }

  let maxDist = 1;
  for (let i = 0; i < dist.length; i += 1) {
    if (dist[i] < INF && dist[i] > maxDist) maxDist = dist[i];
  }

  // Compaction : ne crée des nœuds Verlet que pour les sommets touchant une cellule active
  const gridToNode = new Int32Array(cols * rows).fill(-1);
  const nodeGridX: number[] = [];
  const nodeGridY: number[] = [];
  const tempBoundary: number[] = [];

  for (let gy = 0; gy < rows; gy += 1) {
    for (let gx = 0; gx < cols; gx += 1) {
      const cSW = gx > 0 && gy > 0 ? cellActive[(gy - 1) * gridX + (gx - 1)] : 0;
      const cSE = gx < gridX && gy > 0 ? cellActive[(gy - 1) * gridX + gx] : 0;
      const cNW = gx > 0 && gy < gridY ? cellActive[gy * gridX + (gx - 1)] : 0;
      const cNE = gx < gridX && gy < gridY ? cellActive[gy * gridX + gx] : 0;
      const touchCount = cSW + cSE + cNW + cNE;
      if (touchCount > 0) {
        const nodeIdx = nodeGridX.length;
        gridToNode[gy * cols + gx] = nodeIdx;
        nodeGridX.push(gx);
        nodeGridY.push(gy);
        tempBoundary.push(touchCount < 4 ? 1 : 0);
      }
    }
  }

  const nodeCount = nodeGridX.length;
  if (nodeCount < 16) return null;

  const restX = new Float32Array(nodeCount);
  const restY = new Float32Array(nodeCount);
  const restZ = new Float32Array(nodeCount);
  const posX = new Float32Array(nodeCount);
  const posY = new Float32Array(nodeCount);
  const posZ = new Float32Array(nodeCount);
  const prevX = new Float32Array(nodeCount);
  const prevY = new Float32Array(nodeCount);
  const prevZ = new Float32Array(nodeCount);
  const halfZFront = new Float32Array(nodeCount);
  const halfZBack = new Float32Array(nodeCount);
  const homeWeight = new Float32Array(nodeCount);
  const hNormArr = new Float32Array(nodeCount);
  const xNormArr = new Float32Array(nodeCount);
  const grabWeight = new Float32Array(nodeCount);
  const nodeIsBoundary = new Uint8Array(tempBoundary);
  const uvs = new Float32Array(nodeCount * 2);

  let minY = Infinity;
  let maxY = -Infinity;
  let minX = Infinity;
  let maxX = -Infinity;

  for (let n = 0; n < nodeCount; n += 1) {
    const gx = nodeGridX[n];
    const gy = nodeGridY[n];
    const u = gx / gridX;
    const v = gy / gridY;
    const x = (u - 0.5) * width;
    const y = v * height;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
  }

  const actualH = Math.max(0.2, maxY - minY);
  const actualW = Math.max(0.2, maxX - minX);
  const midX = (minX + maxX) * 0.5;

  for (let n = 0; n < nodeCount; n += 1) {
    const gx = nodeGridX[n];
    const gy = nodeGridY[n];
    const u = gx / gridX;
    const v = gy / gridY;
    const rawX = (u - 0.5) * width - midX;
    const rawY = v * height - minY;
    const hN = Math.min(1, Math.max(0, rawY / actualH));
    const xN = Math.min(1, Math.max(-1, rawX / (actualW * 0.5)));

    // Épaisseur organique douce (bombé au torse/poitrine/cuisses, fin & arrondi sur ourlets/col/manches)
    const rawD = Math.min(1, dist[gy * cols + gx] / Math.max(1, maxDist * 0.85));
    const pillow = Math.pow(Math.sin(rawD * Math.PI * 0.5), 0.72);
    const chestBoost = isPants
      ? 0.92 + Math.exp(-Math.pow((hN - 0.58) / 0.34, 2)) * 0.16
      : 0.88 + Math.exp(-Math.pow((hN - 0.66) / 0.25, 2)) * 0.2;
    const halfT = profile.edgeThickness + (profile.halfThickness - profile.edgeThickness) * pillow * chestBoost;

    // Légers plis de drapé sculptés directement dans le Z de repos (aspect volumineux dès l'ouverture)
    const naturalWaveZ =
      (Math.sin(u * 13.5 + 0.4) * 0.009 +
        Math.cos(u * 23.0 - v * 5.0) * 0.0045) *
      Math.pow(1 - hN, 0.85) *
      pillow;

    restX[n] = rawX;
    restY[n] = rawY;
    restZ[n] = naturalWaveZ;
    posX[n] = rawX;
    posY[n] = rawY;
    posZ[n] = naturalWaveZ;
    prevX[n] = rawX;
    prevY[n] = rawY;
    prevZ[n] = naturalWaveZ;

    // Légère asymétrie anatomique avant/arrière (torse/cuisses légèrement plus ronds devant)
    halfZFront[n] = halfT * 1.1;
    halfZBack[n] = halfT * 0.92;
    hNormArr[n] = hN;
    xNormArr[n] = xN;

    // Ressort de rappel doux : ferme près des épaules/ceinture pour tenir debout,
    // TRÈS souple vers l'ourlet, les manches et les jambes baggy pour un tomber mou ultra-naturel !
    const shoulderMask = isPants
      ? Math.pow(Math.max(0, hN - 0.72) / 0.28, 1.8)
      : Math.pow(Math.max(0, hN - 0.68) / 0.32, 1.75) * (1 - Math.max(0, Math.abs(xN) - 0.46) * 0.9);
    const hemSoftness = 0.28 + 0.72 * Math.pow(hN, 1.6);
    homeWeight[n] = Math.min(1, Math.max(0.14, hemSoftness + shoulderMask * 0.85));

    uvs[n * 2] = u;
    uvs[n * 2 + 1] = v;
  }

  // Indices triangles faces avant & arrière
  const frontIndices: number[] = [];
  const backIndices: number[] = [];
  for (let cy = 0; cy < gridY; cy += 1) {
    for (let cx = 0; cx < gridX; cx += 1) {
      if (!cellActive[cy * gridX + cx]) continue;
      const a = gridToNode[cy * cols + cx];
      const b = gridToNode[cy * cols + cx + 1];
      const c = gridToNode[(cy + 1) * cols + cx + 1];
      const d = gridToNode[(cy + 1) * cols + cx];
      if (a < 0 || b < 0 || c < 0 || d < 0) continue;

      // Face avant (+Z)
      frontIndices.push(a, b, c, a, c, d);
      // Face arrière (-Z, winding inversé)
      backIndices.push(a, c, b, a, d, c);
    }
  }

  // Fermeture complète de la tranche (couture continue entre front et back sur chaque arête frontière)
  const rimEdgeNodes: number[] = [];
  const pushRimEdge = (a: number, b: number) => {
    if (a >= 0 && b >= 0) {
      rimEdgeNodes.push(a, b);
    }
  };
  for (let cy = 0; cy < gridY; cy += 1) {
    for (let cx = 0; cx < gridX; cx += 1) {
      if (!cellActive[cy * gridX + cx]) continue;
      const a = gridToNode[cy * cols + cx];
      const b = gridToNode[cy * cols + cx + 1];
      const c = gridToNode[(cy + 1) * cols + cx + 1];
      const d = gridToNode[(cy + 1) * cols + cx];

      // Bord bas (cy - 1 vide)
      if (cy === 0 || !cellActive[(cy - 1) * gridX + cx]) pushRimEdge(b, a);
      // Bord haut (cy + 1 vide)
      if (cy === gridY - 1 || !cellActive[(cy + 1) * gridX + cx]) pushRimEdge(d, c);
      // Bord gauche (cx - 1 vide)
      if (cx === 0 || !cellActive[cy * gridX + (cx - 1)]) pushRimEdge(a, d);
      // Bord droit (cx + 1 vide)
      if (cx === gridX - 1 || !cellActive[cy * gridX + (cx + 1)]) pushRimEdge(c, b);
    }
  }

  const rimCount = rimEdgeNodes.length / 2;
  const rimNodeA = new Int32Array(rimEdgeNodes);
  const rimPos = new Float32Array(rimCount * 4 * 3);
  const rimIdx = new Uint32Array(rimCount * 6);
  for (let e = 0; e < rimCount; e += 1) {
    const vBase = e * 4;
    const iBase = e * 6;
    rimIdx[iBase] = vBase;
    rimIdx[iBase + 1] = vBase + 1;
    rimIdx[iBase + 2] = vBase + 3;
    rimIdx[iBase + 3] = vBase;
    rimIdx[iBase + 4] = vBase + 3;
    rimIdx[iBase + 5] = vBase + 2;
  }

  // Construction des contraintes Verlet : structurelles + cisaillement (shear) + flexion (bend)
  const constraints: ConstraintRecord[] = [];
  const addConstraint = (a: number, b: number, stiffness: number) => {
    if (a < 0 || b < 0 || a === b) return;
    const dx = restX[b] - restX[a];
    const dy = restY[b] - restY[a];
    const dz = restZ[b] - restZ[a];
    const restLen = Math.hypot(dx, dy, dz);
    if (restLen > 1e-4) {
      constraints.push({ a, b, restLen, stiffness });
    }
  };

  for (let gy = 0; gy < rows; gy += 1) {
    for (let gx = 0; gx < cols; gx += 1) {
      const a = gridToNode[gy * cols + gx];
      if (a < 0) continue;
      // Structurelles (1 pas H / V)
      if (gx + 1 < cols) addConstraint(a, gridToNode[gy * cols + gx + 1], profile.structStiffness);
      if (gy + 1 < rows) addConstraint(a, gridToNode[(gy + 1) * cols + gx], profile.structStiffness);
      // Shear (diagonales 1 pas — empêche le logo de se déformer vilainement)
      if (gx + 1 < cols && gy + 1 < rows) {
        addConstraint(a, gridToNode[(gy + 1) * cols + gx + 1], profile.shearStiffness);
        addConstraint(
          gridToNode[gy * cols + gx + 1],
          gridToNode[(gy + 1) * cols + gx],
          profile.shearStiffness,
        );
      }
      // Bend (2 pas H / V — contrôle le moelleux réel des plis !)
      if (gx + 2 < cols) addConstraint(a, gridToNode[gy * cols + gx + 2], profile.bendStiffness);
      if (gy + 2 < rows) addConstraint(a, gridToNode[(gy + 2) * cols + gx], profile.bendStiffness);
    }
  }

  // Buffers géométriques initiaux
  const frontPos = new Float32Array(nodeCount * 3);
  const backPos = new Float32Array(nodeCount * 3);
  const nrmX = new Float32Array(nodeCount);
  const nrmY = new Float32Array(nodeCount);
  const nrmZ = new Float32Array(nodeCount).fill(1);

  for (let n = 0; n < nodeCount; n += 1) {
    const i = n * 3;
    frontPos[i] = posX[n];
    frontPos[i + 1] = posY[n];
    frontPos[i + 2] = posZ[n] + halfZFront[n];
    backPos[i] = posX[n];
    backPos[i + 1] = posY[n];
    backPos[i + 2] = posZ[n] - halfZBack[n];
  }

  for (let e = 0; e < rimCount; e += 1) {
    const na = rimNodeA[e * 2];
    const nb = rimNodeA[e * 2 + 1];
    const o = e * 12;
    const ia = na * 3;
    const ib = nb * 3;
    rimPos[o] = frontPos[ia];
    rimPos[o + 1] = frontPos[ia + 1];
    rimPos[o + 2] = frontPos[ia + 2];
    rimPos[o + 3] = frontPos[ib];
    rimPos[o + 4] = frontPos[ib + 1];
    rimPos[o + 5] = frontPos[ib + 2];
    rimPos[o + 6] = backPos[ia];
    rimPos[o + 7] = backPos[ia + 1];
    rimPos[o + 8] = backPos[ia + 2];
    rimPos[o + 9] = backPos[ib];
    rimPos[o + 10] = backPos[ib + 1];
    rimPos[o + 11] = backPos[ib + 2];
  }

  const frontGeo = new THREE.BufferGeometry();
  frontGeo.setAttribute("position", new THREE.BufferAttribute(frontPos, 3));
  frontGeo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  frontGeo.setIndex(frontIndices);
  frontGeo.computeVertexNormals();

  const backGeo = new THREE.BufferGeometry();
  backGeo.setAttribute("position", new THREE.BufferAttribute(backPos, 3));
  backGeo.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uvs), 2));
  backGeo.setIndex(backIndices);
  backGeo.computeVertexNormals();

  const rimGeo = new THREE.BufferGeometry();
  rimGeo.setAttribute("position", new THREE.BufferAttribute(rimPos, 3));
  rimGeo.setIndex(new THREE.BufferAttribute(rimIdx, 1));
  rimGeo.computeVertexNormals();

  const maxDim = Math.max(actualH, actualW * 1.1);
  const baseDistance = Math.max(maxDim * 1.72, 1.48);

  return {
    frontGeo,
    backGeo,
    rimGeo,
    bounds: {
      width: actualW,
      height: actualH,
      depth: profile.halfThickness * 2.1,
      radius: Math.hypot(actualW, actualH) * 0.52,
      baseDistance,
      center: [0, actualH * 0.5, 0],
    },
    nodeCount,
    restX,
    restY,
    restZ,
    posX,
    posY,
    posZ,
    prevX,
    prevY,
    prevZ,
    halfZFront,
    halfZBack,
    homeWeight,
    hNorm: hNormArr,
    xNorm: xNormArr,
    grabWeight,
    nodeIsBoundary,
    constraints,
    rimNodeA,
    rimCount,
    nrmX,
    nrmY,
    nrmZ,
  };
}

/* -------------------------------------------------------------------------- */
/*              Composant R3F WearhouseCloth3D (soft-body Verlet)             */
/* -------------------------------------------------------------------------- */

export function WearhouseCloth3D({
  frontCutoutUrl,
  backTextureUrl,
  aspect = 1.05,
  fabricType = "cotton",
  garmentKind = "tee",
  edgeColorHex,
  interactionMode = "rotate",
  shakeImpulseTrigger = 0,
  resetTrigger = 0,
  animateFabric = true,
  controlsRef,
  onBoundsReady,
  onDragStateChange,
  onUserInteract,
}: WearhouseCloth3DProps) {
  const { gl, camera } = useThree();
  const groupRef = useRef<THREE.Group>(null);

  const [textures, setTextures] = useState<{
    front: THREE.Texture;
    back: THREE.Texture;
    image: HTMLImageElement | ImageBitmap;
  } | null>(null);

  const reducedMotionRef = useRef(false);
  const isMobileRef = useRef(false);
  const modeRef = useRef<InspectInteractionMode>(interactionMode);
  const onDragStateChangeRef = useRef(onDragStateChange);
  const onUserInteractRef = useRef(onUserInteract);

  useEffect(() => {
    modeRef.current = interactionMode;
  }, [interactionMode]);
  useEffect(() => {
    onDragStateChangeRef.current = onDragStateChange;
  }, [onDragStateChange]);
  useEffect(() => {
    onUserInteractRef.current = onUserInteract;
  }, [onUserInteract]);

  useEffect(() => {
    reducedMotionRef.current = prefersReducedMotion();
    if (typeof window === "undefined" || !window.matchMedia) return;
    isMobileRef.current = window.matchMedia("(max-width: 768px)").matches;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const handleChange = (e: MediaQueryListEvent) => {
      reducedMotionRef.current = e.matches;
    };
    mq.addEventListener?.("change", handleChange);
    return () => {
      mq.removeEventListener?.("change", handleChange);
    };
  }, []);

  // Charge les vraies textures photo détourées (front + back assorti)
  useEffect(() => {
    let cancelled = false;
    const loader = new THREE.TextureLoader();
    const backSrc = backTextureUrl || frontCutoutUrl;

    let loadedFront: THREE.Texture | null = null;
    let loadedBack: THREE.Texture | null = null;

    const finalize = () => {
      if (cancelled || !loadedFront || !loadedBack) return;
      loadedFront.colorSpace = THREE.SRGBColorSpace;
      loadedFront.anisotropy = Math.min(gl.capabilities.getMaxAnisotropy(), 8);
      loadedFront.flipY = true;
      loadedFront.wrapS = THREE.ClampToEdgeWrapping;
      loadedFront.wrapT = THREE.ClampToEdgeWrapping;
      loadedFront.needsUpdate = true;

      loadedBack.colorSpace = THREE.SRGBColorSpace;
      loadedBack.anisotropy = Math.min(gl.capabilities.getMaxAnisotropy(), 8);
      loadedBack.flipY = true;
      loadedBack.wrapS = THREE.ClampToEdgeWrapping;
      loadedBack.wrapT = THREE.ClampToEdgeWrapping;
      loadedBack.needsUpdate = true;

      setTextures({
        front: loadedFront,
        back: loadedBack,
        image: loadedFront.image as HTMLImageElement | ImageBitmap,
      });
    };

    loader.load(
      frontCutoutUrl,
      (tex) => {
        if (cancelled) {
          tex.dispose();
          return;
        }
        loadedFront = tex;
        finalize();
      },
      undefined,
      () => {
        // Silencieux — ErrorBoundary/fallback gère l'affichage
      },
    );

    loader.load(
      backSrc,
      (tex) => {
        if (cancelled) {
          tex.dispose();
          return;
        }
        loadedBack = tex;
        finalize();
      },
      undefined,
      () => {
        if (cancelled) return;
        if (loadedFront) {
          loadedBack = loadedFront.clone();
          finalize();
        }
      },
    );

    return () => {
      cancelled = true;
      if (loadedFront) loadedFront.dispose();
      if (loadedBack && loadedBack !== loadedFront) loadedBack.dispose();
    };
  }, [frontCutoutUrl, backTextureUrl, gl]);

  const profile = useMemo(
    () => getClothProfile(fabricType, garmentKind),
    [fabricType, garmentKind],
  );

  // Construit le maillage 3D double-face gonflé dès que le cutout est prêt
  const cloth = useMemo(() => {
    if (!textures) return null;
    const effectiveAspect =
      aspect ||
      (ASSET_BY_CUTOUT.get(frontCutoutUrl)?.aspect ??
        (textures.image.width && textures.image.height
          ? textures.image.width / textures.image.height
          : 1.05));
    return buildSculptedCloth(textures.image, effectiveAspect, profile, garmentKind);
  }, [textures, aspect, frontCutoutUrl, profile, garmentKind]);

  // Stocke l'état mutable de simulation Verlet dans une ref (conforme React 19)
  const clothRef = useRef<BuiltClothData | null>(null);

  // Libère proprement les géométries GPU lors d'un changement ou démontage
  useEffect(() => {
    clothRef.current = cloth;
    if (!cloth) return;
    onBoundsReady?.(cloth.bounds);
    return () => {
      if (clothRef.current === cloth) {
        clothRef.current = null;
      }
      cloth.frontGeo.dispose();
      cloth.backGeo.dispose();
      cloth.rimGeo.dispose();
    };
  }, [cloth, onBoundsReady]);

  // Matériaux PBR textiles haute fidélité (vraie photo + relief micro-fibres procédural)
  const resolvedEdgeHex = useMemo(
    () => resolveEdgeHex(frontCutoutUrl, edgeColorHex),
    [frontCutoutUrl, edgeColorHex],
  );

  const materials = useMemo(() => {
    if (!textures) return null;
    const isMobile =
      typeof window !== "undefined" &&
      window.matchMedia("(max-width: 768px)").matches;
    const fabricSet = getFabricTextureSet(fabricType, {
      size: isMobile ? 256 : 512,
      maxAnisotropy: isMobile ? 2 : 4,
    });

    const normalScale = new THREE.Vector2(profile.normalScale, profile.normalScale);
    const sheenColor = new THREE.Color("#F6F4F0");

    const frontMat = new THREE.MeshPhysicalMaterial({
      map: textures.front,
      normalMap: fabricSet?.normalMap ?? null,
      normalScale,
      roughnessMap: fabricSet?.roughnessMap ?? null,
      roughness: profile.roughness,
      metalness: 0.0,
      sheen: profile.sheen,
      sheenRoughness: 0.82,
      sheenColor,
      alphaTest: 0.35,
      transparent: false,
      side: THREE.FrontSide,
      envMapIntensity: 0.56,
    });

    const backMat = new THREE.MeshPhysicalMaterial({
      map: textures.back,
      normalMap: fabricSet?.normalMap ?? null,
      normalScale,
      roughnessMap: fabricSet?.roughnessMap ?? null,
      roughness: profile.roughness,
      metalness: 0.0,
      sheen: profile.sheen,
      sheenRoughness: 0.82,
      sheenColor,
      alphaTest: 0.35,
      transparent: false,
      side: THREE.FrontSide,
      envMapIntensity: 0.54,
    });

    const rimMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(resolvedEdgeHex),
      normalMap: fabricSet?.normalMap ?? null,
      normalScale: new THREE.Vector2(profile.normalScale * 0.7, profile.normalScale * 0.7),
      roughness: Math.min(0.96, profile.roughness + 0.02),
      metalness: 0.0,
      sheen: profile.sheen * 0.85,
      sheenRoughness: 0.85,
      sheenColor,
      side: THREE.DoubleSide,
      envMapIntensity: 0.45,
    });

    return { frontMat, backMat, rimMat };
  }, [textures, fabricType, profile, resolvedEdgeHex]);

  useEffect(() => {
    return () => {
      if (materials) {
        materials.frontMat.dispose();
        materials.backMat.dispose();
        materials.rimMat.dispose();
      }
    };
  }, [materials]);

  // État dynamique de manipulation & ondes (zéro re-render React)
  const simRef = useRef({
    elapsed: 0,
    frameIndex: 0,
    accumulator: 0,
    anchorOffsetX: 0,
    anchorOffsetY: 0,
    shakeEnergy: 0,
    shakePhase: 0,
    shakeDirX: 1,
    pendingImpulseX: 0,
    pendingImpulseY: 0,
    lastShakeTrigger: shakeImpulseTrigger,
    lastResetTrigger: resetTrigger,
    camReady: false,
    prevCamAz: 0,
    prevCamPol: 0,
    camVelAz: 0,
    camVelPol: 0,
  });

  const grabRef = useRef({
    active: false,
    pointerId: -1,
    grabWorldX: 0,
    grabWorldY: 0,
    grabWorldZ: 0,
    lastWorldX: 0,
    lastWorldY: 0,
    lastTime: 0,
    smoothedSpeed: 0,
  });

  const dragPlaneRef = useRef(new THREE.Plane());
  const planeNormalRef = useRef(new THREE.Vector3());
  const planePointRef = useRef(new THREE.Vector3());
  const raycasterRef = useRef(new THREE.Raycaster());
  const ndcRef = useRef(new THREE.Vector2());
  const hitPointRef = useRef(new THREE.Vector3());

  // Déclenchement d'impulsion de secousse (bouton Secouer) — borné et anti-empilement
  useEffect(() => {
    const s = simRef.current;
    const c = clothRef.current;
    if (shakeImpulseTrigger === s.lastShakeTrigger) return;
    s.lastShakeTrigger = shakeImpulseTrigger;
    if (shakeImpulseTrigger <= 0 || !c) return;

    const rm = reducedMotionRef.current ? 0.16 : 1.0;
    const sign = shakeImpulseTrigger % 2 === 0 ? 1 : -1;
    // Cap strict à 1.0 : même en cliquant 20 fois d'affilée, l'amplitude reste contrôlée et réaliste !
    s.shakeEnergy = Math.min(1.0, Math.max(s.shakeEnergy * 0.55 + 0.68 * rm, 0.72 * rm));
    s.shakeDirX = sign;
    s.pendingImpulseX = THREE.MathUtils.clamp(s.pendingImpulseX + sign * 0.011 * rm, -0.016, 0.016);
  }, [shakeImpulseTrigger]);

  // Réinitialisation complète position, inertie et forme
  useEffect(() => {
    const s = simRef.current;
    const c = clothRef.current;
    if (resetTrigger === s.lastResetTrigger) return;
    s.lastResetTrigger = resetTrigger;
    if (resetTrigger <= 0 || !c) return;

    s.anchorOffsetX = 0;
    s.anchorOffsetY = 0;
    s.shakeEnergy = 0;
    s.pendingImpulseX = 0;
    s.pendingImpulseY = 0;
    s.accumulator = 0;
    for (let n = 0; n < c.nodeCount; n += 1) {
      c.grabWeight[n] = 0;
      c.posX[n] = c.restX[n];
      c.posY[n] = c.restY[n];
      c.posZ[n] = c.restZ[n];
      c.prevX[n] = c.restX[n];
      c.prevY[n] = c.restY[n];
      c.prevZ[n] = c.restZ[n];
    }
  }, [resetTrigger]);

  // Projection pointeur -> plan face caméra
  const projectToDragPlane = useCallback(
    (clientX: number, clientY: number, out: THREE.Vector3): boolean => {
      const rect = gl.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return false;
      const ndc = ndcRef.current;
      ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycasterRef.current.setFromCamera(ndc, camera);
      return raycasterRef.current.ray.intersectPlane(dragPlaneRef.current, out) !== null;
    },
    [camera, gl],
  );

  const releaseGrab = useCallback(() => {
    if (!grabRef.current.active) return;
    const pid = grabRef.current.pointerId;
    grabRef.current.active = false;
    grabRef.current.pointerId = -1;
    grabRef.current.smoothedSpeed = 0;

    const c = clothRef.current;
    if (c) {
      c.grabWeight.fill(0);
    }

    if (
      pid >= 0 &&
      typeof gl.domElement.hasPointerCapture === "function" &&
      gl.domElement.hasPointerCapture(pid)
    ) {
      try {
        gl.domElement.releasePointerCapture(pid);
      } catch {
        // Silencieux sur iOS
      }
    }
    onDragStateChangeRef.current?.(false);
  }, [gl]);

  // Listeners globaux pointermove / pointerup pendant le maintien d'un coin ou d'une secousse
  useEffect(() => {
    const dom = gl.domElement;

    const handleMove = (e: PointerEvent) => {
      const g = grabRef.current;
      const c = clothRef.current;
      if (!g.active || e.pointerId !== g.pointerId || !c) return;

      const mode = modeRef.current;
      if (mode === "rotate") {
        releaseGrab();
        return;
      }

      const hit = hitPointRef.current;
      if (!projectToDragPlane(e.clientX, e.clientY, hit)) return;

      const now = performance.now();
      const dt = Math.max(0.004, Math.min(0.04, (now - g.lastTime) / 1000));
      const dx = hit.x - g.lastWorldX;
      const dy = hit.y - g.lastWorldY;
      const dz = hit.z - g.grabWorldZ;
      const speed = Math.hypot(dx, dy) / dt;

      g.smoothedSpeed = g.smoothedSpeed * 0.6 + speed * 0.4;
      g.lastWorldX = hit.x;
      g.lastWorldY = hit.y;
      g.grabWorldX = hit.x;
      g.grabWorldY = hit.y;
      g.grabWorldZ = hit.z;
      g.lastTime = now;

      const s = simRef.current;
      const rm = reducedMotionRef.current ? 0.18 : 1.0;

      if (mode === "move") {
        // Déplacement doux borné (évite tout étirement explosif sur souris 1000Hz)
        const sDx = THREE.MathUtils.clamp(dx, -0.06, 0.06);
        const sDy = THREE.MathUtils.clamp(dy, -0.06, 0.06);
        const sDz = THREE.MathUtils.clamp(dz, -0.04, 0.04);
        const maxMoveX = Math.max(c.bounds.width * 0.72, 0.65);
        const maxMoveY = Math.max(c.bounds.height * 0.42, 0.42);
        s.anchorOffsetX = THREE.MathUtils.clamp(s.anchorOffsetX + sDx * 0.48, -maxMoveX, maxMoveX);
        s.anchorOffsetY = THREE.MathUtils.clamp(s.anchorOffsetY + sDy * 0.48, -0.18, maxMoveY);

        for (let n = 0; n < c.nodeCount; n += 1) {
          const gw = c.grabWeight[n];
          if (gw > 0.01) {
            c.posX[n] += sDx * gw * 0.62;
            c.posY[n] += sDy * gw * 0.62;
            c.posZ[n] += sDz * gw * 0.25;
          }
        }

        if (g.smoothedSpeed > 1.2) {
          s.shakeEnergy = Math.min(0.75, s.shakeEnergy + (g.smoothedSpeed - 1.2) * 0.018 * rm);
        }
      } else if (mode === "shake") {
        // Accumule l'impulsion pour une consommation UNIQUE par pas physique dans useFrame
        // (corrige l'explosion de vitesse sur les souris à fort taux de rafraîchissement !)
        const sDx = THREE.MathUtils.clamp(dx, -0.045, 0.045);
        const sDy = THREE.MathUtils.clamp(dy, -0.045, 0.045);
        s.shakeEnergy = Math.min(1.0, s.shakeEnergy + Math.min(0.18, g.smoothedSpeed * 0.03 * rm));
        if (Math.abs(sDx) > 0.002) s.shakeDirX = sDx > 0 ? 1 : -1;
        s.pendingImpulseX = THREE.MathUtils.clamp(s.pendingImpulseX + sDx * 0.22 * rm, -0.018, 0.018);
        s.pendingImpulseY = THREE.MathUtils.clamp(s.pendingImpulseY + sDy * 0.16 * rm, -0.012, 0.012);
      }
    };

    const handleUp = (e: PointerEvent) => {
      if (grabRef.current.active && e.pointerId === grabRef.current.pointerId) {
        releaseGrab();
      }
    };

    dom.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUp);
    window.addEventListener("pointercancel", handleUp);

    return () => {
      dom.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
      window.removeEventListener("pointercancel", handleUp);
      releaseGrab();
    };
  }, [gl, projectToDragPlane, releaseGrab]);

  // Saisie précise à l'endroit cliqué/touché sur le vêtement !
  const handleClothPointerDown = useCallback(
    (e: ThreeEvent<PointerEvent>) => {
      const mode = modeRef.current;
      const c = clothRef.current;
      onUserInteractRef.current?.();
      if (mode === "rotate" || !c) return;

      e.stopPropagation();

      // Plan de glisser face caméra passant par le point d'impact exact
      planeNormalRef.current.copy(camera.getWorldDirection(planeNormalRef.current)).negate().normalize();
      planePointRef.current.copy(e.point);
      dragPlaneRef.current.setFromNormalAndCoplanarPoint(planeNormalRef.current, planePointRef.current);

      const hitX = e.point.x;
      const hitY = e.point.y;
      const hitZ = e.point.z;

      // Calcule une zone de prise douce gaussienne autour de l'endroit attrapé (comme pincer le tissu entre deux doigts)
      const grabRadius = Math.max(0.16, c.bounds.width * 0.24);
      const invR2 = 1 / (grabRadius * grabRadius);
      for (let n = 0; n < c.nodeCount; n += 1) {
        const dx = c.posX[n] - hitX;
        const dy = c.posY[n] - hitY;
        const d2 = dx * dx + dy * dy;
        c.grabWeight[n] = d2 < grabRadius * grabRadius * 4 ? Math.exp(-d2 * invR2 * 2.2) : 0;
      }

      grabRef.current = {
        active: true,
        pointerId: e.pointerId,
        grabWorldX: hitX,
        grabWorldY: hitY,
        grabWorldZ: hitZ,
        lastWorldX: hitX,
        lastWorldY: hitY,
        lastTime: performance.now(),
        smoothedSpeed: 0,
      };

      if (typeof gl.domElement.setPointerCapture === "function") {
        try {
          gl.domElement.setPointerCapture(e.pointerId);
        } catch {
          // Silencieux iOS
        }
      }

      if (mode === "shake") {
        const rm = reducedMotionRef.current ? 0.16 : 1.0;
        simRef.current.shakeEnergy = Math.min(1.0, Math.max(simRef.current.shakeEnergy, 0.38 * rm));
      }

      onDragStateChangeRef.current?.(true);
    },
    [camera, gl],
  );

  // Boucle de simulation Verlet soft-body durcie :
  // - Pas fixe 1/60 s (comportement identique sur 60Hz, 120Hz, 144Hz et mobile)
  // - Clamp strict des vitesses et des dérives (IMPOSSIBLE d'exploser ou de se chiffonner !)
  // - Épaisseur front/back calculée avec une normale positive-Z stable (ZÉRO inversion de face !)
  // - Auto-réparation NaN/Inf garantie
  useFrame((_, rawDelta) => {
    const activeCloth = clothRef.current;
    if (!activeCloth) return;
    const frameDt = Math.min(rawDelta, 0.033);
    const s = simRef.current;
    s.elapsed += frameDt;
    s.frameIndex += 1;
    const t = s.elapsed;
    const isReduced = reducedMotionRef.current;
    const isGrabbing = grabRef.current.active;

    // 1. Capture la vitesse angulaire réelle de la caméra (OrbitControls)
    const cx = camera.position.x;
    const cy = camera.position.y - activeCloth.bounds.center[1];
    const cz = camera.position.z;
    const az = Math.atan2(cx, cz);
    const horiz = Math.max(0.001, Math.hypot(cx, cz));
    const pol = Math.atan2(horiz, cy);

    if (!s.camReady) {
      s.camReady = true;
      s.prevCamAz = az;
      s.prevCamPol = pol;
    } else if (frameDt > 0.0005) {
      const dAz = Math.atan2(Math.sin(az - s.prevCamAz), Math.cos(az - s.prevCamAz));
      const dPol = pol - s.prevCamPol;
      const smooth = 1 - Math.exp(-frameDt * 12);
      s.camVelAz = THREE.MathUtils.lerp(
        s.camVelAz,
        THREE.MathUtils.clamp(dAz / frameDt, -7, 7),
        smooth,
      );
      s.camVelPol = THREE.MathUtils.lerp(
        s.camVelPol,
        THREE.MathUtils.clamp(dPol / frameDt, -4, 4),
        smooth,
      );
      s.prevCamAz = az;
      s.prevCamPol = pol;
    }

    const camSpeed = Math.hypot(s.camVelAz, s.camVelPol);
    if (controlsRef?.current && controlsRef.current.enabled && camSpeed > 0.35 && !isReduced) {
      s.shakeEnergy = Math.min(0.85, Math.max(s.shakeEnergy, camSpeed * 0.14));
    }

    // 2. Pas fixe Verlet (max 2 sous-pas par frame pour fluidité mobile garantie)
    const FIXED_DT = 1 / 60;
    const FIXED_DT2 = FIXED_DT * FIXED_DT;
    s.accumulator = Math.min(s.accumulator + frameDt, FIXED_DT * 2.2);

    const nCount = activeCloth.nodeCount;
    const posX = activeCloth.posX;
    const posY = activeCloth.posY;
    const posZ = activeCloth.posZ;
    const prevX = activeCloth.prevX;
    const prevY = activeCloth.prevY;
    const prevZ = activeCloth.prevZ;
    const restX = activeCloth.restX;
    const restY = activeCloth.restY;
    const restZ = activeCloth.restZ;
    const homeW = activeCloth.homeWeight;
    const grabW = activeCloth.grabWeight;
    const hNorm = activeCloth.hNorm;
    const xNorm = activeCloth.xNorm;
    const constraints = activeCloth.constraints;
    const iterations = isMobileRef.current ? 3 : 4;

    const MAX_VEL = 0.026; // vitesse max par pas physique (impossible d'exploser)
    const MAX_DRIFT_X = Math.max(activeCloth.bounds.width * 0.24, 0.2);
    const MAX_DRIFT_Y = Math.max(activeCloth.bounds.height * 0.22, 0.18);
    const MAX_DRIFT_Z = 0.14;
    const MAX_CORR = 0.022;

    const damping = isReduced ? 0.85 : profile.damping;
    const grav = isReduced ? 0 : -profile.gravity * (isGrabbing ? 0.95 : 0.28);
    const breeze = animateFabric && !isReduced ? profile.breezeStrength : 0;
    const axOff = s.anchorOffsetX;
    const ayOff = s.anchorOffsetY;
    const rotLagX = !isReduced ? THREE.MathUtils.clamp(-s.camVelAz * 0.55, -3.2, 3.2) : 0;
    const rotLagZ = !isReduced ? THREE.MathUtils.clamp(s.camVelPol * 0.45, -2.2, 2.2) : 0;
    const flareForce = !isReduced ? Math.min(1.6, Math.abs(s.camVelAz) * 0.24) : 0;

    let maxStepMotion = 0;

    while (s.accumulator >= FIXED_DT) {
      s.accumulator -= FIXED_DT;

      // Décroissance douce et vitesse d'onde stable (aucune haute fréquence chaotique)
      s.shakeEnergy *= Math.exp(-FIXED_DT * (isGrabbing ? 1.8 : 2.15));
      if (s.shakeEnergy < 0.002) s.shakeEnergy = 0;
      s.shakePhase += FIXED_DT * (8.6 + s.shakeEnergy * 3.8);

      const shakePow = s.shakeEnergy * profile.shakeStrength * (isReduced ? 0.16 : 1.0);
      const impX = s.pendingImpulseX;
      const impY = s.pendingImpulseY;
      s.pendingImpulseX = 0;
      s.pendingImpulseY = 0;

      // 3. Intégration Verlet bornée + auto-guérison NaN
      for (let n = 0; n < nCount; n += 1) {
        const gw = isGrabbing ? grabW[n] : 0;
        if (gw > 0.72) {
          prevX[n] = posX[n];
          prevY[n] = posY[n];
          prevZ[n] = posZ[n];
          continue;
        }

        let px = posX[n];
        let py = posY[n];
        let pz = posZ[n];
        let ox = prevX[n];
        let oy = prevY[n];
        let oz = prevZ[n];

        if (
          !Number.isFinite(px) ||
          !Number.isFinite(py) ||
          !Number.isFinite(pz) ||
          !Number.isFinite(ox) ||
          !Number.isFinite(oy) ||
          !Number.isFinite(oz)
        ) {
          px = ox = restX[n] + axOff;
          py = oy = restY[n] + ayOff;
          pz = oz = restZ[n];
        }

        let vx = (px - ox) * damping;
        let vy = (py - oy) * damping;
        let vz = (pz - oz) * damping;

        // Clamp strict de la vélocité par nœud
        if (vx > MAX_VEL) vx = MAX_VEL;
        else if (vx < -MAX_VEL) vx = -MAX_VEL;
        if (vy > MAX_VEL) vy = MAX_VEL;
        else if (vy < -MAX_VEL) vy = -MAX_VEL;
        if (vz > MAX_VEL) vz = MAX_VEL;
        else if (vz < -MAX_VEL) vz = -MAX_VEL;

        prevX[n] = px;
        prevY[n] = py;
        prevZ[n] = pz;

        const drop = 1 - hNorm[n];
        const flex = 0.14 + 0.86 * Math.pow(drop, 1.35);

        // Forces externes douces
        let fx = 0;
        let fy = grav * flex;
        let fz = 0;

        if (breeze > 0) {
          const w1 = Math.sin(t * 1.4 - py * 3.8 + xNorm[n] * 2.1);
          const w2 = Math.cos(t * 1.0 + px * 4.2 - py * 2.7);
          fx += w1 * 0.2 * breeze * flex;
          fz += (w2 * 0.34 + w1 * 0.15) * breeze * flex;
        }

        if (Math.abs(rotLagX) > 0.02 || Math.abs(rotLagZ) > 0.02) {
          const edgeBoost = 1 + Math.abs(xNorm[n]) * 0.42;
          fx += rotLagX * flex * edgeBoost * 0.58;
          fz += (rotLagZ * flex + xNorm[n] * rotLagX * 0.32 * Math.sin(drop * Math.PI)) * 0.6;
          if (flareForce > 0.05) {
            fx += xNorm[n] * flareForce * flex * 0.32;
            fy += flareForce * flex * 0.06;
          }
        }

        // Onde de secousse fluide et cohérente (jamais destructrice pour le maillage)
        if (shakePow > 0.01) {
          const p1 = Math.sin(s.shakePhase - drop * 4.6 + xNorm[n] * 1.9);
          const p2 = Math.cos(s.shakePhase * 1.25 - drop * 6.2);
          fx += (p1 * 1.15 + s.shakeDirX * 0.35 * Math.sin(s.shakePhase)) * shakePow * flex;
          fy += p2 * 0.32 * shakePow * flex;
          fz += (p1 * 1.45 + p2 * 0.85) * shakePow * flex;
        }

        let nx = px + vx + fx * FIXED_DT2;
        let ny = py + vy + fy * FIXED_DT2;
        let nz = pz + vz + fz * FIXED_DT2;

        // Consomme l'impulsion souris UNE SEULE FOIS par pas physique
        if (impX !== 0 || impY !== 0) {
          const impW = flex * (0.45 + gw * 0.55);
          nx += impX * impW;
          ny += impY * impW;
          nz += (Math.abs(impX) + Math.abs(impY)) * Math.sin(s.shakePhase - drop * 4.2) * 0.42 * flex;
        }

        // Rappel élastique TOUJOURS présent (min 65 % même à secousse maximale !)
        const targetX = restX[n] + axOff;
        const targetY = restY[n] + ayOff;
        const targetZ = restZ[n];
        const homeMul = isGrabbing
          ? homeW[n] * (0.48 * (1 - gw * 0.85))
          : homeW[n] * (1 - Math.min(0.35, s.shakeEnergy * 0.28));
        const pull = profile.homeStiffness * homeMul;

        nx += (targetX - nx) * pull;
        ny += (targetY - ny) * pull;
        nz += (targetZ - nz) * (pull * 1.35);

        // Enveloppe anti-déformation et plancher de sécurité
        const relX = nx - targetX;
        const relY = ny - targetY;
        const relZ = nz - targetZ;
        if (relX > MAX_DRIFT_X) nx = targetX + MAX_DRIFT_X;
        else if (relX < -MAX_DRIFT_X) nx = targetX - MAX_DRIFT_X;
        if (relY > MAX_DRIFT_Y) ny = targetY + MAX_DRIFT_Y;
        else if (relY < -MAX_DRIFT_Y) ny = targetY - MAX_DRIFT_Y;
        if (relZ > MAX_DRIFT_Z) nz = targetZ + MAX_DRIFT_Z;
        else if (relZ < -MAX_DRIFT_Z) nz = targetZ - MAX_DRIFT_Z;
        if (ny < 0.015) ny = 0.015;

        const stepDist = Math.abs(nx - px) + Math.abs(ny - py) + Math.abs(nz - pz);
        if (stepDist > maxStepMotion) maxStepMotion = stepDist;

        posX[n] = nx;
        posY[n] = ny;
        posZ[n] = nz;
      }

      // 4. Contraintes Gauss-Seidel stabilité renforcée (correction strictement bornée)
      for (let it = 0; it < iterations; it += 1) {
        for (let c = 0; c < constraints.length; c += 1) {
          const con = constraints[c];
          const a = con.a;
          const b = con.b;
          const dx = posX[b] - posX[a];
          const dy = posY[b] - posY[a];
          const dz = posZ[b] - posZ[a];
          const dist = Math.hypot(dx, dy, dz);
          if (dist < 1e-5) continue;
          const rawCorr = ((dist - con.restLen) / dist) * 0.45 * con.stiffness;
          const clampedCorr = THREE.MathUtils.clamp(rawCorr, -0.28, 0.28);
          const wA = isGrabbing ? 1 - grabW[a] * 0.8 : 1;
          const wB = isGrabbing ? 1 - grabW[b] * 0.8 : 1;
          const wSum = wA + wB;
          if (wSum < 1e-4) continue;
          const kA = (wA / wSum) * 2 * clampedCorr;
          const kB = (wB / wSum) * 2 * clampedCorr;
          const mx = THREE.MathUtils.clamp(dx * kA, -MAX_CORR, MAX_CORR);
          const my = THREE.MathUtils.clamp(dy * kA, -MAX_CORR, MAX_CORR);
          const mz = THREE.MathUtils.clamp(dz * kA, -MAX_CORR, MAX_CORR);
          const nxB = THREE.MathUtils.clamp(dx * kB, -MAX_CORR, MAX_CORR);
          const nyB = THREE.MathUtils.clamp(dy * kB, -MAX_CORR, MAX_CORR);
          const nzB = THREE.MathUtils.clamp(dz * kB, -MAX_CORR, MAX_CORR);
          posX[a] += mx;
          posY[a] += my;
          posZ[a] += mz;
          posX[b] -= nxB;
          posY[b] -= nyB;
          posZ[b] -= nzB;
        }
      }
    }

    // 5. Propagation ultra-sûre aux 3 buffers frontGeo / backGeo / rimGeo :
    //    la normale d'épaisseur est biaisée strictement vers +Z (nz >= 0.88) à partir
    //    du déplacement relatif lissé — JAMAIS de boucle de rétroaction instable !
    const frontAttr = activeCloth.frontGeo.attributes.position as THREE.BufferAttribute;
    const backAttr = activeCloth.backGeo.attributes.position as THREE.BufferAttribute;
    const rimAttr = activeCloth.rimGeo.attributes.position as THREE.BufferAttribute;
    const fArr = frontAttr.array as Float32Array;
    const bArr = backAttr.array as Float32Array;
    const rArr = rimAttr.array as Float32Array;

    const invH = 1 / Math.max(0.2, activeCloth.bounds.height);
    for (let n = 0; n < nCount; n += 1) {
      const i = n * 3;
      const px = posX[n];
      const py = posY[n];
      const pz = posZ[n];
      const zf = activeCloth.halfZFront[n];
      const zb = activeCloth.halfZBack[n];

      // Inclinaison douce calculée uniquement depuis l'écart au repos (garantit nz >= 0.89)
      const tiltX = THREE.MathUtils.clamp((px - (restX[n] + axOff)) * invH * 0.9, -0.32, 0.32);
      const tiltY = THREE.MathUtils.clamp((pz - restZ[n]) * 2.2, -0.32, 0.32);
      const safeZ = Math.sqrt(Math.max(0.01, 1 - tiltX * tiltX - tiltY * tiltY));

      fArr[i] = px + tiltX * zf;
      fArr[i + 1] = py + tiltY * zf;
      fArr[i + 2] = pz + safeZ * zf;

      bArr[i] = px - tiltX * zb;
      bArr[i + 1] = py - tiltY * zb;
      bArr[i + 2] = pz - safeZ * zb;
    }

    const rimCount = activeCloth.rimCount;
    const rimNodeA = activeCloth.rimNodeA;
    for (let e = 0; e < rimCount; e += 1) {
      const na = rimNodeA[e * 2];
      const nb = rimNodeA[e * 2 + 1];
      const o = e * 12;
      const ia = na * 3;
      const ib = nb * 3;
      rArr[o] = fArr[ia];
      rArr[o + 1] = fArr[ia + 1];
      rArr[o + 2] = fArr[ia + 2];
      rArr[o + 3] = fArr[ib];
      rArr[o + 4] = fArr[ib + 1];
      rArr[o + 5] = fArr[ib + 2];
      rArr[o + 6] = bArr[ia];
      rArr[o + 7] = bArr[ia + 1];
      rArr[o + 8] = bArr[ia + 2];
      rArr[o + 9] = bArr[ib];
      rArr[o + 10] = bArr[ib + 1];
      rArr[o + 11] = bArr[ib + 2];
    }

    frontAttr.needsUpdate = true;
    backAttr.needsUpdate = true;
    rimAttr.needsUpdate = true;

    // Recalcul des normales uniquement quand le vêtement bouge (gain massif de FPS au repos & mobile)
    const isMoving = maxStepMotion > 0.00018 || s.shakeEnergy > 0.005 || isGrabbing;
    const shouldRecompute = isMoving && (isMobileRef.current ? s.frameIndex % 2 === 0 : true);
    if (shouldRecompute) {
      activeCloth.frontGeo.computeVertexNormals();
      activeCloth.backGeo.computeVertexNormals();
      if (s.frameIndex % 4 === 0) {
        activeCloth.rimGeo.computeVertexNormals();
      }
    }
  });

  if (!cloth || !materials) {
    return null;
  }

  return (
    <group ref={groupRef} onPointerDown={handleClothPointerDown}>
      {/* Face avant : vraie photo haute définition mappée + volume 3D gonflé */}
      <mesh
        geometry={cloth.frontGeo}
        material={materials.frontMat}
        castShadow
        receiveShadow
      />
      {/* Face arrière : vraie texture textile dos assortie (ringer / raglan / baggy) */}
      <mesh
        geometry={cloth.backGeo}
        material={materials.backMat}
        castShadow
        receiveShadow
      />
      {/* Tranche textile cousue continue (zéro feuille plate à 90°) */}
      <mesh
        geometry={cloth.rimGeo}
        material={materials.rimMat}
        castShadow
        receiveShadow
      />
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/*          Scène complète prête à monter dans n'importe quel <Canvas>        */
/* -------------------------------------------------------------------------- */

const DEFAULT_SCENE_BOUNDS: WearhouseClothBounds = {
  width: 0.95,
  height: 1.02,
  depth: 0.12,
  radius: 0.72,
  baseDistance: 1.82,
  center: [0, 0.51, 0],
};

export function WearhouseClothScene({
  frontCutoutUrl,
  backTextureUrl,
  aspect,
  fabricType = "cotton",
  garmentKind = "tee",
  edgeColorHex,
  studioTheme,
  interactionMode,
  shakeImpulseTrigger = 0,
  resetTrigger = 0,
  animateFabric = true,
  activePreset,
  presetTrigger,
  autoRotate = false,
  onModelLoaded,
  onDragStateChange,
  onUserInteract,
}: WearhouseClothSceneProps) {
  const { camera } = useThree();
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const [bounds, setBounds] = useState<WearhouseClothBounds>(DEFAULT_SCENE_BOUNDS);

  const isTransitioningRef = useRef(false);
  const hasInitialPoseRef = useRef(false);
  const goalPosRef = useRef(new THREE.Vector3(0.32, 0.72, 1.82));
  const goalTargetRef = useRef(new THREE.Vector3(0, 0.51, 0));

  const isDark = studioTheme === "dark";
  // Palette Wearhouse_229 : studio clair ardoise-glace / studio sombre marine profond
  const bgColor = isDark ? "#0F1A2B" : "#E6EAF0";

  const handleBoundsReady = useCallback(
    (computed: WearhouseClothBounds) => {
      setBounds(computed);
      onModelLoaded?.(computed);

      const pose = computePresetPose(activePreset, {
        baseDistance: computed.baseDistance,
        modelHeight: computed.height,
        centerOffset: computed.center,
      });

      if (!hasInitialPoseRef.current) {
        hasInitialPoseRef.current = true;
        camera.position.copy(pose.position);
        if (controlsRef.current) {
          controlsRef.current.target.copy(pose.target);
          controlsRef.current.update();
        } else {
          camera.lookAt(pose.target);
        }
        goalPosRef.current.copy(pose.position);
        goalTargetRef.current.copy(pose.target);
        isTransitioningRef.current = false;
      } else {
        goalPosRef.current.copy(pose.position);
        goalTargetRef.current.copy(pose.target);
        isTransitioningRef.current = true;
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [onModelLoaded],
  );

  // Transition fluide vers le preset caméra sélectionné
  useEffect(() => {
    if (!hasInitialPoseRef.current) return;
    const pose = computePresetPose(activePreset, {
      baseDistance: bounds.baseDistance,
      modelHeight: bounds.height,
      centerOffset: bounds.center,
    });
    goalPosRef.current.copy(pose.position);
    goalTargetRef.current.copy(pose.target);
    isTransitioningRef.current = true;
  }, [activePreset, presetTrigger, bounds]);

  useEffect(() => {
    hasInitialPoseRef.current = false;
  }, [frontCutoutUrl]);

  useFrame((_, rawDelta) => {
    if (!isTransitioningRef.current) return;
    const delta = Math.min(rawDelta, 0.05);
    const alpha = 1 - Math.exp(-delta * 6.5);

    camera.position.lerp(goalPosRef.current, alpha);
    if (controlsRef.current) {
      controlsRef.current.target.lerp(goalTargetRef.current, alpha);
      controlsRef.current.update();
      const posDist = camera.position.distanceTo(goalPosRef.current);
      const tgtDist = controlsRef.current.target.distanceTo(goalTargetRef.current);
      if (posDist < 0.006 && tgtDist < 0.004) {
        camera.position.copy(goalPosRef.current);
        controlsRef.current.target.copy(goalTargetRef.current);
        controlsRef.current.update();
        isTransitioningRef.current = false;
      }
    } else {
      camera.lookAt(goalTargetRef.current);
      if (camera.position.distanceTo(goalPosRef.current) < 0.006) {
        camera.position.copy(goalPosRef.current);
        isTransitioningRef.current = false;
      }
    }
  });

  const cancelTransition = useCallback(() => {
    isTransitioningRef.current = false;
  }, []);

  return (
    <>
      <color attach="background" args={[bgColor]} />
      <fog
        attach="fog"
        args={[bgColor, bounds.baseDistance * 3.2, bounds.baseDistance * 8.0]}
      />

      {/* Éclairage 3 points galerie haute-fidélité pour préserver les vraies couleurs des logos */}
      <ambientLight intensity={isDark ? 0.45 : 0.62} color="#F7F9FC" />

      <directionalLight
        position={[2.4, 3.2, 3.2]}
        intensity={isDark ? 1.85 : 1.48}
        color="#FFFBF5"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-near={0.5}
        shadow-camera-far={10}
        shadow-camera-left={-1.6}
        shadow-camera-right={1.6}
        shadow-camera-top={2.2}
        shadow-camera-bottom={-0.6}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      />

      <directionalLight
        position={[-2.6, 1.8, 1.8]}
        intensity={isDark ? 0.78 : 0.68}
        color="#DCE7F5"
      />

      <directionalLight
        position={[0.4, 2.2, -3.2]}
        intensity={isDark ? 1.55 : 1.05}
        color="#F0F4FA"
      />

      <hemisphereLight
        args={[
          isDark ? "#DCE4F0" : "#FFFFFF",
          isDark ? "#132036" : "#C6CEDB",
          isDark ? 0.48 : 0.58,
        ]}
      />

      <Environment
        resolution={256}
        frames={1}
        environmentIntensity={isDark ? 0.65 : 0.55}
      >
        <Lightformer
          form="rect"
          intensity={2.2}
          color="#FFFFFF"
          position={[4, 3, 4]}
          rotation={[0, -Math.PI / 4, 0]}
          scale={[6, 6, 1]}
        />
        <Lightformer
          form="rect"
          intensity={1.55}
          color="#D6E2F2"
          position={[-5, 2, 1]}
          rotation={[0, Math.PI / 2, 0]}
          scale={[3, 7, 1]}
        />
        <Lightformer
          form="ring"
          intensity={1.2}
          color="#FFFFFF"
          position={[0, 6, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={8}
        />
        <Lightformer
          form="rect"
          intensity={1.85}
          color="#EEF3FA"
          position={[0, 2.2, -5]}
          rotation={[0, 0, 0]}
          scale={[6, 4, 1]}
        />
      </Environment>

      <WearhouseCloth3D
        frontCutoutUrl={frontCutoutUrl}
        backTextureUrl={backTextureUrl}
        aspect={aspect}
        fabricType={fabricType}
        garmentKind={garmentKind}
        edgeColorHex={edgeColorHex}
        interactionMode={interactionMode}
        shakeImpulseTrigger={shakeImpulseTrigger}
        resetTrigger={resetTrigger}
        animateFabric={animateFabric}
        controlsRef={controlsRef}
        onBoundsReady={handleBoundsReady}
        onDragStateChange={onDragStateChange}
        onUserInteract={onUserInteract}
      />

      {/* Ombre de contact douce sous le vêtement suspendu */}
      <ContactShadows
        key={`${frontCutoutUrl}-${studioTheme}`}
        frames={1}
        position={[0, -0.02, 0]}
        opacity={isDark ? 0.58 : 0.34}
        scale={Math.max(bounds.width * 3.4, 2.6)}
        blur={2.8}
        far={2.4}
        resolution={256}
        color={isDark ? "#050A12" : "#253042"}
      />

      {/* Disque ardoise-glace / marine discret */}
      <mesh position={[0, -0.022, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[Math.max(bounds.width * 1.15, 0.76), 64]} />
        <meshStandardMaterial
          color={isDark ? "#132136" : "#DCE2EA"}
          roughness={0.94}
          metalness={0.02}
          transparent
          opacity={isDark ? 0.65 : 0.58}
        />
      </mesh>

      <OrbitControls
        ref={controlsRef}
        makeDefault
        enabled={interactionMode === "rotate"}
        enableDamping
        dampingFactor={0.065}
        enablePan={false}
        rotateSpeed={0.78}
        zoomSpeed={0.85}
        autoRotate={autoRotate && interactionMode === "rotate"}
        autoRotateSpeed={0.68}
        minDistance={Math.max(bounds.baseDistance * 0.42, 0.65)}
        maxDistance={bounds.baseDistance * 2.15}
        minPolarAngle={Math.PI * 0.14}
        maxPolarAngle={Math.PI * 0.58}
        onStart={cancelTransition}
      />
    </>
  );
}
