#!/usr/bin/env node
/**
 * WEARHOUSE_229 — Générateur autonome de modèles 3D binaires glTF 2.0 (.glb)
 *
 * Génère 8 silhouettes haute-couture procédurales riches en subdivisions,
 * volumes anatomiques, cols, revers, manches courbées, poignets, poches,
 * plis de drapé, boutons et fermetures éclair laiton — sans navigateur,
 * sans Blender, sans DOM/FileReader.
 *
 * Conventions de nœuds/meshes glTF :
 *   - fabric_main      : tissu principal (ciblé dynamiquement par colorHex & PBR)
 *   - fabric_lining    : doublure intérieure visible (col, ourlets, manches)
 *   - collar_trim      : bord-côtes, revers, ceinture ou finitions contrastées
 *   - hardware_buttons : boutons corne, laiton brossé ou nacre
 *   - hardware_zip     : zip central / zips poches et tirettes métal
 *
 * Chaque modèle est centré autour de X=0, Z=0 et posé sur Y=0 (en mètres).
 *
 * Usage : node scripts/generate-garments-glb.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUTPUT_DIR = path.resolve(__dirname, "..", "public", "models");

const TAU = Math.PI * 2;
const PI = Math.PI;

/* -------------------------------------------------------------------------- */
/*                       Mathématiques & Buffer Builder                       */
/* -------------------------------------------------------------------------- */

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function v3Sub(a, b) {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function v3Add(a, b) {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

function v3Scale(a, s) {
  return [a[0] * s, a[1] * s, a[2] * s];
}

function v3Dot(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function v3Cross(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function v3Norm(a) {
  const len = Math.hypot(a[0], a[1], a[2]);
  if (len < 1e-8) return [0, 1, 0];
  return [a[0] / len, a[1] / len, a[2] / len];
}

/**
 * Accumulateur de géométrie indexée (POSITION, NORMAL, TEXCOORD_0, INDICES).
 */
class MeshBuilder {
  constructor(name, materialName) {
    this.name = name;
    this.materialName = materialName;
    this.positions = [];
    this.normals = [];
    this.uvs = [];
    this.indices = [];
  }

  get vertexCount() {
    return this.positions.length / 3;
  }

  addVertex(x, y, z, u = 0, v = 0, nx = 0, ny = 0, nz = 0) {
    const idx = this.vertexCount;
    this.positions.push(x, y, z);
    this.normals.push(nx, ny, nz);
    this.uvs.push(u, v);
    return idx;
  }

  addTri(a, b, c) {
    this.indices.push(a, b, c);
  }

  addQuad(a, b, c, d, flip = false) {
    if (flip) {
      this.indices.push(a, c, b, a, d, c);
    } else {
      this.indices.push(a, b, c, a, c, d);
    }
  }

  /**
   * Fusionne un autre MeshBuilder (ou sous-partie) dans celui-ci.
   */
  merge(other) {
    const offset = this.vertexCount;
    for (let i = 0; i < other.positions.length; i++) this.positions.push(other.positions[i]);
    for (let i = 0; i < other.normals.length; i++) this.normals.push(other.normals[i]);
    for (let i = 0; i < other.uvs.length; i++) this.uvs.push(other.uvs[i]);
    for (let i = 0; i < other.indices.length; i++) this.indices.push(other.indices[i] + offset);
  }

  /**
   * Recalcule des normales lisses pondérées par aire.
   */
  computeSmoothNormals(seamGroups = null) {
    const count = this.vertexCount;
    const acc = new Float64Array(count * 3);
    const p = this.positions;
    const ind = this.indices;

    for (let i = 0; i < ind.length; i += 3) {
      const i0 = ind[i];
      const i1 = ind[i + 1];
      const i2 = ind[i + 2];

      const ax = p[i1 * 3] - p[i0 * 3];
      const ay = p[i1 * 3 + 1] - p[i0 * 3 + 1];
      const az = p[i1 * 3 + 2] - p[i0 * 3 + 2];

      const bx = p[i2 * 3] - p[i0 * 3];
      const by = p[i2 * 3 + 1] - p[i0 * 3 + 1];
      const bz = p[i2 * 3 + 2] - p[i0 * 3 + 2];

      const nx = ay * bz - az * by;
      const ny = az * bx - ax * bz;
      const nz = ax * by - ay * bx;

      acc[i0 * 3] += nx;
      acc[i0 * 3 + 1] += ny;
      acc[i0 * 3 + 2] += nz;

      acc[i1 * 3] += nx;
      acc[i1 * 3 + 1] += ny;
      acc[i1 * 3 + 2] += nz;

      acc[i2 * 3] += nx;
      acc[i2 * 3 + 1] += ny;
      acc[i2 * 3 + 2] += nz;
    }

    if (seamGroups) {
      for (const [a, b] of seamGroups) {
        const sx = acc[a * 3] + acc[b * 3];
        const sy = acc[a * 3 + 1] + acc[b * 3 + 1];
        const sz = acc[a * 3 + 2] + acc[b * 3 + 2];
        acc[a * 3] = sx;
        acc[a * 3 + 1] = sy;
        acc[a * 3 + 2] = sz;
        acc[b * 3] = sx;
        acc[b * 3 + 1] = sy;
        acc[b * 3 + 2] = sz;
      }
    }

    for (let i = 0; i < count; i++) {
      const nx = acc[i * 3];
      const ny = acc[i * 3 + 1];
      const nz = acc[i * 3 + 2];
      const len = Math.hypot(nx, ny, nz);
      if (len > 1e-8) {
        this.normals[i * 3] = nx / len;
        this.normals[i * 3 + 1] = ny / len;
        this.normals[i * 3 + 2] = nz / len;
      } else {
        this.normals[i * 3] = 0;
        this.normals[i * 3 + 1] = 1;
        this.normals[i * 3 + 2] = 0;
      }
    }
  }

  /**
   * Transforme tous les sommets (translation, rotation autour Y/X/Z, scale).
   */
  translate(dx, dy, dz) {
    for (let i = 0; i < this.positions.length; i += 3) {
      this.positions[i] += dx;
      this.positions[i + 1] += dy;
      this.positions[i + 2] += dz;
    }
  }

  /**
   * Génère une coque fermée par lofting de courbes fermées (coupes horizontales/courbes).
   * `rings`: tableau de rangées, chacune contenant `seg` points [x, y, z].
   * Retourne un MeshBuilder neuf avec normales lisses et UV propres (couture soudée).
   */
  static loftClosed(name, materialName, rings, options = {}) {
    const {
      uvScaleU = 1.6,
      uvScaleV = 1.6,
      flip = false,
      addInnerLining = false,
      liningOffset = 0.008,
      capTop = false,
      capBottom = false,
      vOffset = 0,
    } = options;

    const m = new MeshBuilder(name, materialName);
    const numRings = rings.length;
    const seg = rings[0].length;

    // Longueur verticale cumulée pour des UV V uniformes
    const ringV = [vOffset];
    for (let r = 1; r < numRings; r++) {
      let avgDist = 0;
      for (let s = 0; s < seg; s++) {
        const a = rings[r - 1][s];
        const b = rings[r][s];
        avgDist += Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      }
      ringV.push(ringV[r - 1] + (avgDist / seg) * uvScaleV);
    }

    // Longueur circonférentielle moyenne pour UV U
    const ringU = [];
    for (let r = 0; r < numRings; r++) {
      const uArr = [0];
      let total = 0;
      for (let s = 1; s <= seg; s++) {
        const a = rings[r][s - 1];
        const b = rings[r][s % seg];
        total += Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
        uArr.push(total * uvScaleU);
      }
      ringU.push(uArr);
    }

    const baseOffset = m.vertexCount;
    const seamPairs = [];

    for (let r = 0; r < numRings; r++) {
      for (let s = 0; s <= seg; s++) {
        const pt = rings[r][s % seg];
        m.addVertex(pt[0], pt[1], pt[2], ringU[r][s], ringV[r]);
      }
      seamPairs.push([baseOffset + r * (seg + 1), baseOffset + r * (seg + 1) + seg]);
    }

    const stride = seg + 1;
    for (let r = 0; r < numRings - 1; r++) {
      for (let s = 0; s < seg; s++) {
        const a = baseOffset + r * stride + s;
        const b = a + 1;
        const c = a + stride + 1;
        const d = a + stride;
        m.addQuad(a, b, c, d, flip);
      }
    }

    if (capTop) {
      const topRing = rings[numRings - 1];
      let cx = 0, cy = 0, cz = 0;
      for (const p of topRing) { cx += p[0]; cy += p[1]; cz += p[2]; }
      cx /= seg; cy /= seg; cz /= seg;
      const centerIdx = m.addVertex(cx, cy, cz, 0.5, 0.5);
      const topStart = baseOffset + (numRings - 1) * stride;
      for (let s = 0; s < seg; s++) {
        const a = topStart + s;
        const b = topStart + s + 1;
        if (flip) m.addTri(centerIdx, b, a);
        else m.addTri(centerIdx, a, b);
      }
    }

    if (capBottom) {
      const botRing = rings[0];
      let cx = 0, cy = 0, cz = 0;
      for (const p of botRing) { cx += p[0]; cy += p[1]; cz += p[2]; }
      cx /= seg; cy /= seg; cz /= seg;
      const centerIdx = m.addVertex(cx, cy, cz, 0.5, 0.5);
      for (let s = 0; s < seg; s++) {
        const a = baseOffset + s;
        const b = baseOffset + s + 1;
        if (flip) m.addTri(centerIdx, a, b);
        else m.addTri(centerIdx, b, a);
      }
    }

    m.computeSmoothNormals(seamPairs);

    if (addInnerLining) {
      const inner = new MeshBuilder(name + "_inner", materialName);
      for (let i = 0; i < m.vertexCount; i++) {
        const px = m.positions[i * 3];
        const py = m.positions[i * 3 + 1];
        const pz = m.positions[i * 3 + 2];
        const nx = m.normals[i * 3];
        const ny = m.normals[i * 3 + 1];
        const nz = m.normals[i * 3 + 2];
        inner.addVertex(
          px - nx * liningOffset,
          py - ny * liningOffset,
          pz - nz * liningOffset,
          m.uvs[i * 2],
          m.uvs[i * 2 + 1],
          -nx,
          -ny,
          -nz
        );
      }
      for (let i = 0; i < m.indices.length; i += 3) {
        inner.addTri(m.indices[i], m.indices[i + 2], m.indices[i + 1]);
      }
      return { outer: m, inner };
    }

    return m;
  }

  /**
   * Génère une surface ouverte (ex: revers, rabat, col, poche, patte) avec épaisseur.
   * `grid`: tableau [rows][cols] de points [x, y, z].
   */
  static thickenGrid(name, materialName, grid, thickness = 0.008, uvScale = 1.8) {
    const rows = grid.length;
    const cols = grid[0].length;
    const m = new MeshBuilder(name, materialName);

    // Calcule une normale par point sur la grille
    const normals = [];
    for (let r = 0; r < rows; r++) {
      const rowN = [];
      for (let c = 0; c < cols; c++) {
        const pL = grid[r][Math.max(0, c - 1)];
        const pR = grid[r][Math.min(cols - 1, c + 1)];
        const pD = grid[Math.max(0, r - 1)][c];
        const pU = grid[Math.min(rows - 1, r + 1)][c];
        const du = v3Sub(pR, pL);
        const dv = v3Sub(pU, pD);
        rowN.push(v3Norm(v3Cross(du, dv)));
      }
      normals.push(rowN);
    }

    // Coordonnées UV
    const uCoords = new Array(cols).fill(0);
    for (let c = 1; c < cols; c++) {
      let d = 0;
      for (let r = 0; r < rows; r++) {
        const a = grid[r][c - 1];
        const b = grid[r][c];
        d += Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      }
      uCoords[c] = uCoords[c - 1] + (d / rows) * uvScale;
    }

    const vCoords = new Array(rows).fill(0);
    for (let r = 1; r < rows; r++) {
      let d = 0;
      for (let c = 0; c < cols; c++) {
        const a = grid[r - 1][c];
        const b = grid[r][c];
        d += Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      }
      vCoords[r] = vCoords[r - 1] + (d / cols) * uvScale;
    }

    // Face avant (+thickness/2)
    const frontOffset = m.vertexCount;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const p = grid[r][c];
        const n = normals[r][c];
        m.addVertex(
          p[0] + n[0] * thickness * 0.5,
          p[1] + n[1] * thickness * 0.5,
          p[2] + n[2] * thickness * 0.5,
          uCoords[c],
          vCoords[r]
        );
      }
    }

    // Face arrière (-thickness/2)
    const backOffset = m.vertexCount;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const p = grid[r][c];
        const n = normals[r][c];
        m.addVertex(
          p[0] - n[0] * thickness * 0.5,
          p[1] - n[1] * thickness * 0.5,
          p[2] - n[2] * thickness * 0.5,
          uCoords[c],
          vCoords[r]
        );
      }
    }

    for (let r = 0; r < rows - 1; r++) {
      for (let c = 0; c < cols - 1; c++) {
        const a = frontOffset + r * cols + c;
        m.addQuad(a, a + 1, a + cols + 1, a + cols, false);

        const ba = backOffset + r * cols + c;
        m.addQuad(ba, ba + 1, ba + cols + 1, ba + cols, true);
      }
    }

    // Fermeture des 4 bordures
    for (let c = 0; c < cols - 1; c++) {
      // Bas (r = 0)
      const f0 = frontOffset + c;
      const b0 = backOffset + c;
      m.addQuad(b0, b0 + 1, f0 + 1, f0, false);
      // Haut (r = rows - 1)
      const f1 = frontOffset + (rows - 1) * cols + c;
      const b1 = backOffset + (rows - 1) * cols + c;
      m.addQuad(f1, f1 + 1, b1 + 1, b1, false);
    }

    for (let r = 0; r < rows - 1; r++) {
      // Gauche (c = 0)
      const f0 = frontOffset + r * cols;
      const b0 = backOffset + r * cols;
      m.addQuad(f0, f0 + cols, b0 + cols, b0, false);
      // Droite (c = cols - 1)
      const f1 = frontOffset + r * cols + (cols - 1);
      const b1 = backOffset + r * cols + (cols - 1);
      m.addQuad(b1, b1 + cols, f1 + cols, f1, false);
    }

    m.computeSmoothNormals();
    return m;
  }
}

/* -------------------------------------------------------------------------- */
/*                     Générateurs de formes anatomiques                      */
/* -------------------------------------------------------------------------- */

/**
 * Coupe transversale superelliptique anatomique (torse réaliste : dos plat,
 * poitrine bombée, côtés arrondis, creux lombaire et omoplates).
 */
function torsoPoint(angle, rx, rzFront, rzBack, y, opts = {}) {
  const {
    squareness = 0.28,
    chestBump = 0,
    spineGroove = 0,
    placketRidge = 0,
    pleatAmp = 0,
    pleatFreq = 6,
    pleatPhase = 0,
    hemWave = 0,
    asymmetryX = 0,
  } = opts;

  const s = Math.sin(angle); // +1 avant (Z+), -1 arrière (Z-)
  const c = Math.cos(angle); // +1 droite (X+), -1 gauche (X-)

  // Superellipse douce pour des épaules/flancs sculptés
  const pow = 1 - clamp(squareness, 0, 0.55);
  const cx = Math.sign(c) * Math.pow(Math.abs(c), pow);
  const sz = Math.sign(s) * Math.pow(Math.abs(s), pow);

  const rz = s >= 0 ? rzFront : rzBack;
  let x = cx * rx + asymmetryX;
  let z = sz * rz;

  // Modelage anatomique poitrine (avant)
  if (s > 0.1 && chestBump !== 0) {
    const chestMask = Math.pow(s, 1.5) * Math.exp(-Math.pow((Math.abs(c) - 0.36) / 0.28, 2));
    z += chestBump * chestMask;
  }

  // Creux subtil colonne vertébrale (dos)
  if (s < -0.2 && spineGroove !== 0) {
    const backMask = Math.exp(-Math.pow(c / 0.22, 2)) * Math.pow(-s, 2);
    z += spineGroove * backMask; // vers +Z (rentre légèrement)
  }

  // Légère surépaisseur patte de boutonnage avant (angle = PI/2)
  if (s > 0.8 && placketRidge !== 0) {
    const placketMask = Math.exp(-Math.pow(c / 0.085, 2));
    z += placketRidge * placketMask;
  }

  // Plis verticaux de drapé fluides
  if (pleatAmp !== 0) {
    const fold =
      Math.sin(angle * pleatFreq + pleatPhase) * 0.65 +
      Math.sin(angle * (pleatFreq * 2 - 1) - pleatPhase * 0.7) * 0.35;
    const radialScale = 1 + pleatAmp * fold;
    x *= radialScale;
    z *= radialScale;
  }

  // Drapé de gravité souple et asymétrique (plis organiques naturels qui rompent l'aspect rigide)
  const asymPhase = y * 4.2;
  const gravityFold =
    Math.sin(angle * 3 + 0.55 + asymPhase * 0.35) * 0.014 +
    Math.sin(angle * 5 - 1.15 - asymPhase * 0.25) * 0.009 +
    Math.cos(angle * 8 + 0.85 + asymPhase * 0.45) * 0.0055;
  // Préserve la netteté de la patte de boutonnage centrale avant
  const frontPlacketQuiet = s > 0.85 ? 1 - Math.exp(-Math.pow(c / 0.14, 2)) * 0.72 : 1;
  // Tombé naturel des épaules / douceur d'ourlet
  const softScale = 1 + gravityFold * frontPlacketQuiet;
  x *= softScale;
  z *= softScale;

  // Légère ondulation verticale asymétrique d'ourlet due à la gravité
  const gravityWaveY =
    (Math.sin(angle * 3 + 0.45) * 0.0038 + Math.cos(angle * 5 - 0.9) * 0.0022) *
    (1 - clamp(y / 1.25, 0, 1));
  const dy = (hemWave !== 0 ? Math.sin(angle * pleatFreq + pleatPhase) * hemWave : 0) + gravityWaveY;

  return [x, y + dy, z];
}

/**
 * Construit un anneau de points autour d'un centre, orienté selon une tangente de manche.
 */
function buildTubeRings(centerFn, radiusFn, seg = 28, steps = 24, ribFn = null) {
  const rings = [];
  const centers = [];
  for (let i = 0; i <= steps; i++) {
    centers.push(centerFn(i / steps));
  }

  // Repère parallèle transporté pour éviter toute torsion
  let prevT = v3Norm(v3Sub(centers[1], centers[0]));
  let ref = Math.abs(prevT[2]) < 0.9 ? [0, 0, 1] : [0, 1, 0];
  let normal = v3Norm(v3Sub(ref, v3Scale(prevT, v3Dot(ref, prevT))));
  let binormal = v3Norm(v3Cross(prevT, normal));

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const c = centers[i];
    const pPrev = centers[Math.max(0, i - 1)];
    const pNext = centers[Math.min(steps, i + 1)];
    const tangent = v3Norm(v3Sub(pNext, pPrev));

    // Transport parallèle
    const axis = v3Cross(prevT, tangent);
    const axisLen = Math.hypot(axis[0], axis[1], axis[2]);
    if (axisLen > 1e-6) {
      const angle = Math.acos(clamp(v3Dot(prevT, tangent), -1, 1));
      const k = v3Scale(axis, 1 / axisLen);
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);
      normal = v3Norm(
        v3Add(
          v3Add(v3Scale(normal, cosA), v3Scale(v3Cross(k, normal), sinA)),
          v3Scale(k, v3Dot(k, normal) * (1 - cosA))
        )
      );
      binormal = v3Norm(v3Cross(tangent, normal));
    }
    prevT = tangent;

    const { rx, rz } = radiusFn(t);
    const ring = [];
    // Plis souples naturels aux coudes/genoux + cassures de poignet/cheville + léger drapé gravitationnel
    const sideSign = c[0] >= 0 ? 1 : -1;
    const elbowMask = Math.exp(-Math.pow((t - 0.47) / 0.15, 2));
    const cuffStackMask = Math.exp(-Math.pow((t - 0.80) / 0.12, 2));
    const hangSagY = -Math.sin(t * PI) * 0.008;
    const hangShiftZ = Math.sin(t * PI) * (sideSign > 0 ? 0.0055 : 0.0025);
    for (let s = 0; s < seg; s++) {
      const a = (s / seg) * TAU;
      const rib = ribFn ? ribFn(t, a) : 1;
      const elbowCrease =
        elbowMask *
        (Math.sin(t * 42 + a * 1.4 + sideSign * 0.7) * 0.024 +
          Math.cos(t * 28 - a * 2.0) * 0.011);
      const cuffStack =
        cuffStackMask *
        Math.sin(t * 54 + a * 1.1 - sideSign * 0.9) *
        0.016;
      const lengthFold =
        Math.sin(a * 4 + sideSign * 0.65 + t * 2.8) * 0.014 * Math.sin(t * PI * 0.9);
      const softMul = 1 + elbowCrease + cuffStack + lengthFold;
      const lx = Math.cos(a) * rx * rib * softMul;
      const lz = Math.sin(a) * rz * rib * softMul;
      ring.push([
        c[0] + binormal[0] * lx + normal[0] * lz,
        c[1] + binormal[1] * lx + normal[1] * lz + hangSagY,
        c[2] + binormal[2] * lx + normal[2] * lz + hangShiftZ,
      ]);
    }
    rings.push(ring);
  }
  return rings;
}

/**
 * Bouton sculpté bombé avec rebord périphérique (corne, laiton ou nacre).
 */
function createButton(center, normal, radius = 0.0115, thickness = 0.0042, segments = 14) {
  const n = v3Norm(normal);
  const up = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const u = v3Norm(v3Cross(up, n));
  const v = v3Norm(v3Cross(n, u));

  const profile = [
    [0.0, -thickness * 0.25],
    [0.86, -thickness * 0.25],
    [1.0, 0.0],
    [1.0, thickness * 0.55],
    [0.86, thickness * 0.78],
    [0.64, thickness * 0.62], // légère cuvette centrale couture
    [0.0, thickness * 0.48],
  ];

  const rings = [];
  for (const [rFrac, h] of profile) {
    const r = Math.max(rFrac * radius, 0.0005);
    const ring = [];
    for (let s = 0; s < segments; s++) {
      const a = (s / segments) * TAU;
      const px = center[0] + u[0] * Math.cos(a) * r + v[0] * Math.sin(a) * r + n[0] * h;
      const py = center[1] + u[1] * Math.cos(a) * r + v[1] * Math.sin(a) * r + n[1] * h;
      const pz = center[2] + u[2] * Math.cos(a) * r + v[2] * Math.sin(a) * r + n[2] * h;
      ring.push([px, py, pz]);
    }
    rings.push(ring);
  }

  return MeshBuilder.loftClosed("button", "hardware_buttons", rings, {
    uvScaleU: 6,
    uvScaleV: 6,
    capTop: true,
    capBottom: true,
  });
}

/**
 * Petite boîte chanfreinée/arrondie orientée dans un repère local (tirette zip, boucle, etc.).
 */
function createRoundedBox(center, width, height, depth, dirX = [1, 0, 0], dirY = [0, 1, 0], dirZ = [0, 0, 1]) {
  const toWorld = (lx, ly, lz) => [
    center[0] + dirX[0] * lx + dirY[0] * ly + dirZ[0] * lz,
    center[1] + dirX[1] * lx + dirY[1] * ly + dirZ[1] * lz,
    center[2] + dirX[2] * lx + dirY[2] * ly + dirZ[2] * lz,
  ];
  const hw = width * 0.5;
  const hh = height * 0.5;
  const hd = depth * 0.5;
  const seg = 12;
  const levels = [
    [-hh, 0.84],
    [-hh * 0.72, 1.0],
    [hh * 0.72, 1.0],
    [hh, 0.84],
  ];
  const rings = levels.map(([ly, sc]) => {
    const ring = [];
    for (let s = 0; s < seg; s++) {
      const a = (s / seg) * TAU;
      const c = Math.cos(a);
      const sn = Math.sin(a);
      const lx = Math.sign(c) * Math.pow(Math.abs(c), 0.35) * hw * sc;
      const lz = Math.sign(sn) * Math.pow(Math.abs(sn), 0.35) * hd * sc;
      ring.push(toWorld(lx, ly, lz));
    }
    return ring;
  });
  return MeshBuilder.loftClosed("box", "hardware_zip", rings, {
    uvScaleU: 8,
    uvScaleV: 8,
    capTop: true,
    capBottom: true,
  });
}

/**
 * Fermeture éclair laiton texturée (rail dentelé + curseur + tirette articulée).
 */
function createZipperAlongCurve(curveFn, width = 0.0085, depth = 0.0045, steps = 38, includePull = true) {
  const merged = new MeshBuilder("zip", "hardware_zip");
  const grid = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const { p, right, normal } = curveFn(t);
    const toothRipple = (i % 2 === 0 ? 1 : 0.86);
    const w = width * 0.5 * toothRipple;
    grid.push([
      v3Add(v3Add(p, v3Scale(right, -w)), v3Scale(normal, depth * 0.15)),
      v3Add(p, v3Scale(normal, depth * 0.5)),
      v3Add(v3Add(p, v3Scale(right, w)), v3Scale(normal, depth * 0.15)),
    ]);
  }
  merged.merge(MeshBuilder.thickenGrid("zip_teeth", "hardware_zip", grid, depth, 12));

  if (includePull) {
    const { p, right, tangent, normal } = curveFn(0.94);
    const sliderCenter = v3Add(p, v3Scale(normal, depth * 1.15));
    merged.merge(createRoundedBox(sliderCenter, width * 1.45, 0.017, 0.006, right, tangent, normal));
    const tabCenter = v3Add(
      v3Add(sliderCenter, v3Scale(tangent, -0.021)),
      v3Scale(normal, 0.003)
    );
    merged.merge(createRoundedBox(tabCenter, width * 0.78, 0.024, 0.0028, right, tangent, normal));
  }
  return merged;
}

/**
 * Bandeau / passepoil / poche / rabat collé à la surface du torse.
 */
function createTorsoPatch(torsoPosFn, angleStart, angleEnd, yStart, yEnd, cols = 10, rows = 5, thickness = 0.006, outset = 0.003, pointDrop = 0) {
  const grid = [];
  for (let r = 0; r <= rows; r++) {
    const tv = r / rows;
    const row = [];
    for (let c = 0; c <= cols; c++) {
      const tu = c / cols;
      const a = lerp(angleStart, angleEnd, tu);
      const centerDrop = r === 0 ? Math.sin(tu * PI) * pointDrop : 0;
      const y = lerp(yStart - centerDrop, yEnd, tv);
      const p = torsoPosFn(a, y);
      const radDir = v3Norm([p[0], 0, p[2]]);
      row.push([p[0] + radDir[0] * outset, p[1], p[2] + radDir[2] * outset]);
    }
    grid.push(row);
  }
  return MeshBuilder.thickenGrid("patch", "fabric_main", grid, thickness, 2.0);
}

/**
 * Anneau de col / bord-côtes sculpté.
 */
function createCollarRing(name, materialName, rx, rz, yBase, height, tiltFront = -0.03, flareTop = 0.012, seg = 48, rows = 10, thickness = 0.011, ribCount = 0) {
  const grid = [];
  for (let r = 0; r <= rows; r++) {
    const tv = r / rows;
    const row = [];
    const curl = Math.sin(tv * PI * 0.9) * 0.006 + tv * tv * flareTop;
    for (let c = 0; c <= seg; c++) {
      const a = (c / seg) * TAU;
      const s = Math.sin(a);
      const rib = ribCount > 0 ? 1 + Math.sin(a * ribCount) * 0.022 : 1;
      const cx = Math.cos(a) * (rx + curl) * rib;
      const cz = Math.sin(a) * (rz + curl) * rib;
      const y = yBase + tv * height + Math.max(0, s) * tiltFront;
      row.push([cx, y, cz]);
    }
    grid.push(row);
  }
  return MeshBuilder.thickenGrid(name, materialName, grid, thickness, 3.0);
}

/**
 * Revers cranté sculpté (droite ou gauche) pour manteau croisé / blouson.
 */
function createLapel(side, yTop, yBottom, widthPeak, xNeck, zNeck, curveOutZ = 0.026, notchDepth = 0.028) {
  const rows = 14;
  const cols = 8;
  const grid = [];
  for (let r = 0; r <= rows; r++) {
    const t = r / rows; // 0 = pointe basse vers poitrine, 1 = haut vers col
    const y = lerp(yBottom, yTop, t);
    const innerX = side * lerp(xNeck * 0.25, xNeck, smoothstep(0, 1, t));
    // Forme crantée élégante
    const peakShape = smoothstep(0.0, 0.72, t) * (1 - 0.15 * Math.pow(t - 0.78, 2));
    const notch = t > 0.74 && t < 0.87 ? Math.sin(((t - 0.74) / 0.13) * PI) * notchDepth : 0;
    const w = Math.max(0.012, widthPeak * peakShape - notch);
    const baseZ = lerp(zNeck + 0.022, zNeck - 0.015, Math.pow(t, 1.3));
    const row = [];
    for (let c = 0; c <= cols; c++) {
      const u = c / cols;
      const lx = innerX + side * u * w;
      const roll = Math.sin(u * PI * 0.85) * curveOutZ + Math.pow(u, 2) * (-0.008);
      const lz = baseZ + roll - Math.abs(lx) * 0.14;
      row.push([lx, y + u * 0.015 * t, lz]);
    }
    grid.push(row);
  }
  return MeshBuilder.thickenGrid(`lapel_${side > 0 ? "r" : "l"}`, "collar_trim", grid, 0.009, 2.2);
}

/**
 * Normalise un dictionnaire de MeshBuilders pour que la boîte englobante
 * soit centrée en X=0, Z=0 et posée proprement à Y=0.
 */
function normalizeGarmentParts(parts) {
  let minX = Infinity, maxX = -Infinity;
  let minY = Infinity, maxY = -Infinity;
  let minZ = Infinity, maxZ = -Infinity;

  for (const m of parts) {
    if (!m || m.vertexCount === 0) continue;
    for (let i = 0; i < m.positions.length; i += 3) {
      const x = m.positions[i];
      const y = m.positions[i + 1];
      const z = m.positions[i + 2];
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }
  }

  const dx = -(minX + maxX) * 0.5;
  const dy = -minY;
  const dz = -(minZ + maxZ) * 0.5;

  for (const m of parts) {
    if (!m || m.vertexCount === 0) continue;
    m.translate(dx, dy, dz);
  }

  return {
    width: maxX - minX,
    height: maxY - minY,
    depth: maxZ - minZ,
  };
}

/**
 * Regroupe les MeshBuilders portant le même nom (ex: tous les fabric_main ensemble).
 */
function consolidateByNode(parts) {
  const map = new Map();
  for (const part of parts) {
    if (!part || part.vertexCount === 0) continue;
    if (!map.has(part.name)) {
      map.set(part.name, new MeshBuilder(part.name, part.materialName));
    }
    map.get(part.name).merge(part);
  }
  return Array.from(map.values());
}

function tag(builder, nodeName, materialName = nodeName) {
  builder.name = nodeName;
  builder.materialName = materialName;
  return builder;
}

/* -------------------------------------------------------------------------- */
/*                    8 Silhouettes Haute-Couture Procédurales                */
/* -------------------------------------------------------------------------- */

function buildManteauLaine() {
  const parts = [];
  const seg = 56;
  const rows = 42;
  const yMin = 0.0;
  const yMax = 1.16;

  const profileAt = (t) => {
    // t=0 ourlet bas, t=1 épaule/encolure
    const flare = Math.pow(1 - t, 1.35) * 0.085;
    const waist = -Math.exp(-Math.pow((t - 0.56) / 0.16, 2)) * 0.032;
    const chest = Math.exp(-Math.pow((t - 0.78) / 0.14, 2)) * 0.035;
    const shoulder = smoothstep(0.75, 0.93, t) * 0.032 * (1 - smoothstep(0.92, 1.0, t));
    const neckTaper = smoothstep(0.90, 1.0, t);

    const rx = lerp(0.245 + flare + waist + chest + shoulder, 0.095, neckTaper);
    const rzFront = lerp(0.145 + flare * 0.7 + waist * 0.6 + chest * 0.8, 0.078, neckTaper);
    const rzBack = lerp(0.145 + flare * 0.8 + waist * 0.5 + chest * 0.45, 0.076, neckTaper);
    const squareness = lerp(0.16, 0.42, smoothstep(0.55, 0.92, t)) * (1 - neckTaper);
    const pleatAmp = Math.pow(1 - t, 1.45) * 0.048;
    const chestBump = Math.exp(-Math.pow((t - 0.77) / 0.11, 2)) * 0.016;
    const spineGroove = Math.exp(-Math.pow((t - 0.62) / 0.25, 2)) * 0.012;
    const placketRidge = t < 0.72 ? 0.009 : 0;

    return { rx, rzFront, rzBack, squareness, pleatAmp, chestBump, spineGroove, placketRidge };
  };

  const torsoPos = (angle, y) => {
    const t = clamp((y - yMin) / (yMax - yMin), 0, 1);
    const pr = profileAt(t);
    const pt = torsoPoint(angle, pr.rx, pr.rzFront, pr.rzBack, y, {
      squareness: pr.squareness,
      chestBump: pr.chestBump,
      spineGroove: pr.spineGroove,
      placketRidge: pr.placketRidge,
      pleatAmp: pr.pleatAmp,
      pleatFreq: 7,
      pleatPhase: 0.4,
      hemWave: t < 0.18 ? (1 - t / 0.18) * 0.009 : 0,
    });
    // Découpe subtile fente arrière centrale bas de manteau
    if (Math.sin(angle) < -0.92 && t < 0.3) {
      pt[2] -= (1 - t / 0.3) * 0.014;
    }
    return pt;
  };

  const rings = [];
  for (let r = 0; r <= rows; r++) {
    const t = r / rows;
    const y = lerp(yMin, yMax, t);
    const ring = [];
    for (let s = 0; s < seg; s++) {
      ring.push(torsoPos((s / seg) * TAU, y));
    }
    rings.push(ring);
  }

  const body = MeshBuilder.loftClosed("fabric_main", "fabric_main", rings, {
    uvScaleU: 1.5,
    uvScaleV: 1.5,
    addInnerLining: true,
    liningOffset: 0.011,
  });
  parts.push(tag(body.outer, "fabric_main"));
  parts.push(tag(body.inner, "fabric_lining"));

  // Manches tailleur deux-pièces courbées
  for (const side of [-1, 1]) {
    const sleeveRings = buildTubeRings(
      (t) => [
        side * (0.215 + smoothstep(0, 0.35, t) * 0.068 + t * 0.048),
        1.03 - t * 0.56,
        -0.005 + Math.sin(t * PI) * 0.025 + t * 0.045,
      ],
      (t) => ({
        rx: lerp(0.088, 0.062, t) * (1 - 0.04 * Math.sin(t * PI)),
        rz: lerp(0.095, 0.066, t),
      }),
      26,
      26,
      (t, a) => 1 + Math.sin(a * 4 + t * 8) * 0.012 * Math.sin(t * PI)
    );
    const sl = MeshBuilder.loftClosed("fabric_main", "fabric_main", sleeveRings, {
      uvScaleU: 2.0,
      uvScaleV: 2.0,
      addInnerLining: true,
      liningOffset: 0.008,
      capTop: true,
    });
    parts.push(tag(sl.outer, "fabric_main"));
    parts.push(tag(sl.inner, "fabric_lining"));

    // Pattes de serrage poignet (posées sur la face externe du poignet)
    const cuffY = 0.50;
    const strapCenter = [side * 0.386, cuffY, 0.042];
    const strap = createRoundedBox(
      strapCenter,
      0.014,
      0.028,
      0.092,
      [side, 0, 0],
      [0, 1, 0],
      [0, 0, 1]
    );
    parts.push(tag(strap, "collar_trim"));
    parts.push(tag(createButton([side * 0.396, cuffY, 0.070], [side, 0, 0.25], 0.0085, 0.004, 10), "hardware_buttons"));
    parts.push(tag(createButton([side * 0.396, cuffY, 0.044], [side, 0, 0.25], 0.0085, 0.004, 10), "hardware_buttons"));
  }

  // Col officier roulé haut + doublure visible
  parts.push(tag(createCollarRing("collar_trim", "collar_trim", 0.096, 0.082, 1.11, 0.09, -0.028, 0.022, 44, 9, 0.014), "collar_trim"));

  // Revers crantés double-boutonnage
  parts.push(tag(createLapel(1, 1.13, 0.72, 0.115, 0.088, 0.115, 0.032, 0.03), "collar_trim"));
  parts.push(tag(createLapel(-1, 1.13, 0.72, 0.115, 0.088, 0.115, 0.032, 0.03), "collar_trim"));

  // 6 boutons corne (croisé 2 x 3)
  for (const bx of [-0.056, 0.056]) {
    for (const by of [0.73, 0.61, 0.49]) {
      const ang = PI / 2 - bx * 2.2;
      const p = torsoPos(ang, by);
      const n = v3Norm([p[0] * 0.4, 0.05, 1]);
      parts.push(tag(createButton([p[0], p[1], p[2] + 0.005], n, 0.0155, 0.0052, 14), "hardware_buttons"));
    }
  }

  // 2 poches passepoilées hanches
  parts.push(tag(createTorsoPatch(torsoPos, 0.88, 1.24, 0.45, 0.49, 10, 4, 0.011, 0.007), "collar_trim"));
  parts.push(tag(createTorsoPatch(torsoPos, 1.90, 2.26, 0.45, 0.49, 10, 4, 0.011, 0.007), "collar_trim"));

  // Martingale dos (patte arrière structurée)
  parts.push(tag(createTorsoPatch(torsoPos, -PI / 2 - 0.58, -PI / 2 + 0.58, 0.62, 0.68, 12, 4, 0.011, 0.007), "collar_trim"));

  // Normalisation & regroupement
  const normalized = consolidateByNode(parts);
  const dims = normalizeGarmentParts(normalized);
  return { name: "manteau-laine", parts: normalized, dims, defaultMaterial: {
    fabric_main: { color: [0.58, 0.45, 0.34, 1], roughness: 0.90, metallic: 0.0 },
    fabric_lining: { color: [0.22, 0.18, 0.15, 1], roughness: 0.48, metallic: 0.0 },
    collar_trim: { color: [0.54, 0.41, 0.30, 1], roughness: 0.88, metallic: 0.0 },
    hardware_buttons: { color: [0.16, 0.12, 0.09, 1], roughness: 0.32, metallic: 0.08 },
  }};
}

function buildVesteDenim() {
  const parts = [];
  const seg = 52;
  const rows = 32;
  const yMin = 0.04;
  const yMax = 0.66;

  const torsoPos = (angle, y) => {
    const t = clamp((y - yMin) / (yMax - yMin), 0, 1);
    const chest = Math.exp(-Math.pow((t - 0.70) / 0.22, 2)) * 0.025;
    const taper = (1 - t) * -0.022;
    const neckTaper = smoothstep(0.86, 1.0, t);
    const rx = lerp(0.228 + chest + taper, 0.094, neckTaper);
    const rzFront = lerp(0.132 + chest * 0.7 + taper * 0.4, 0.076, neckTaper);
    const rzBack = lerp(0.130 + chest * 0.5 + taper * 0.4, 0.074, neckTaper);

    const pt = torsoPoint(angle, rx, rzFront, rzBack, y, {
      squareness: lerp(0.24, 0.34, t) * (1 - neckTaper),
      chestBump: Math.exp(-Math.pow((t - 0.68) / 0.18, 2)) * 0.015,
      placketRidge: 0.011,
      pleatAmp: Math.pow(1 - t, 1.25) * 0.022 + 0.008 * Math.sin(t * PI),
      pleatFreq: 7,
      pleatPhase: 0.35,
      hemWave: t < 0.22 ? (1 - t / 0.22) * 0.0055 : 0,
    });
    // Découpe V avant caractéristique veste trucker
    const c = Math.cos(angle);
    if (Math.sin(angle) > 0.6 && Math.abs(Math.abs(c) - 0.28) < 0.06 && t > 0.15 && t < 0.68) {
      pt[2] += 0.006;
    }
    return pt;
  };

  const rings = [];
  for (let r = 0; r <= rows; r++) {
    const y = lerp(yMin, yMax, r / rows);
    const ring = [];
    for (let s = 0; s < seg; s++) ring.push(torsoPos((s / seg) * TAU, y));
    rings.push(ring);
  }

  const body = MeshBuilder.loftClosed("fabric_main", "fabric_main", rings, {
    uvScaleU: 2.2,
    uvScaleV: 2.2,
    addInnerLining: true,
    liningOffset: 0.009,
  });
  parts.push(tag(body.outer, "fabric_main"));
  parts.push(tag(body.inner, "fabric_lining"));

  // Ceinture basse structurée
  const beltGrid = [];
  for (let r = 0; r <= 3; r++) {
    const y = lerp(0.0, 0.055, r / 3);
    const row = [];
    for (let s = 0; s <= seg; s++) {
      const p = torsoPos((s / seg) * TAU, 0.04);
      const rad = v3Norm([p[0], 0, p[2]]);
      row.push([p[0] + rad[0] * 0.003, y, p[2] + rad[2] * 0.003]);
    }
    beltGrid.push(row);
  }
  parts.push(tag(MeshBuilder.thickenGrid("collar_trim", "collar_trim", beltGrid, 0.011, 2.4), "collar_trim"));

  // Manches denim structurées avec poignets boutonnés
  for (const side of [-1, 1]) {
    const sleeveRings = buildTubeRings(
      (t) => [
        side * (0.21 + smoothstep(0, 0.35, t) * 0.068 + t * 0.042),
        0.55 - t * 0.46,
        -0.005 + Math.sin(t * PI) * 0.022 + t * 0.036,
      ],
      (t) => ({
        rx: lerp(0.084, 0.056, t),
        rz: lerp(0.089, 0.058, t),
      }),
      26,
      22,
      (t, a) => 1 + Math.sin(a * 6 + t * 12) * 0.014 * Math.sin(t * PI)
    );
    const sl = MeshBuilder.loftClosed("fabric_main", "fabric_main", sleeveRings, {
      uvScaleU: 2.3,
      uvScaleV: 2.3,
      addInnerLining: true,
      liningOffset: 0.008,
      capTop: true,
    });
    parts.push(tag(sl.outer, "fabric_main"));
    parts.push(tag(sl.inner, "fabric_lining"));

    // Poignet rapporté
    const cuff = createCollarRing("collar_trim", "collar_trim", 0.058, 0.060, 0.065, 0.052, 0, 0, 26, 4, 0.010);
    cuff.translate(side * 0.319, 0.0, 0.030);
    parts.push(tag(cuff, "collar_trim"));
    parts.push(tag(createButton([side * 0.376, 0.092, 0.042], [side, 0, 0.3], 0.0075, 0.0038, 10), "hardware_buttons"));
  }

  // Col chemise rabattu
  parts.push(tag(createCollarRing("collar_trim", "collar_trim", 0.098, 0.082, 0.618, 0.072, -0.024, 0.040, 44, 8, 0.012), "collar_trim"));

  // Patte de boutonnage centrale + 6 boutons laiton
  parts.push(tag(createTorsoPatch(torsoPos, PI / 2 - 0.14, PI / 2 + 0.14, 0.04, 0.60, 6, 12, 0.009, 0.005), "fabric_main"));
  for (let i = 0; i < 6; i++) {
    const by = lerp(0.085, 0.56, i / 5);
    const p = torsoPos(PI / 2, by);
    parts.push(tag(createButton([p[0], p[1], p[2] + 0.010], [0, 0.04, 1], 0.0115, 0.0046, 12), "hardware_buttons"));
  }

  // 2 poches poitrine à rabat pointu + boutons laiton
  for (const [a0, a1] of [[0.82, 1.24], [1.90, 2.32]]) {
    parts.push(tag(createTorsoPatch(torsoPos, a0, a1, 0.36, 0.48, 8, 5, 0.009, 0.005), "fabric_main"));
    parts.push(tag(createTorsoPatch(torsoPos, a0 - 0.015, a1 + 0.015, 0.445, 0.505, 8, 4, 0.011, 0.009, 0.025), "collar_trim"));
    const amid = (a0 + a1) * 0.5;
    const bp = torsoPos(amid, 0.455);
    const n = v3Norm([bp[0], 0.05, bp[2]]);
    parts.push(tag(createButton(v3Add(bp, v3Scale(n, 0.014)), n, 0.0095, 0.004, 12), "hardware_buttons"));
  }

  const normalized = consolidateByNode(parts);
  const dims = normalizeGarmentParts(normalized);
  return { name: "veste-denim", parts: normalized, dims, defaultMaterial: {
    fabric_main: { color: [0.16, 0.24, 0.37, 1], roughness: 0.86, metallic: 0.0 },
    fabric_lining: { color: [0.12, 0.17, 0.27, 1], roughness: 0.88, metallic: 0.0 },
    collar_trim: { color: [0.14, 0.21, 0.33, 1], roughness: 0.85, metallic: 0.0 },
    hardware_buttons: { color: [0.76, 0.58, 0.28, 1], roughness: 0.28, metallic: 0.90 },
  }};
}

function buildBlousonCuir() {
  const parts = [];
  const seg = 52;
  const rows = 34;
  const yMin = 0.03;
  const yMax = 0.65;

  const torsoPos = (angle, y) => {
    const t = clamp((y - yMin) / (yMax - yMin), 0, 1);
    const chest = Math.exp(-Math.pow((t - 0.72) / 0.20, 2)) * 0.034;
    const waist = -(1 - t) * 0.030;
    const shoulder = smoothstep(0.76, 0.92, t) * 0.018;
    const neckTaper = smoothstep(0.87, 1.0, t);

    const rx = lerp(0.232 + chest + waist + shoulder, 0.095, neckTaper);
    const rzFront = lerp(0.136 + chest * 0.8 + waist * 0.4, 0.078, neckTaper);
    const rzBack = lerp(0.130 + chest * 0.5 + waist * 0.4, 0.074, neckTaper);

    return torsoPoint(angle, rx, rzFront, rzBack, y, {
      squareness: lerp(0.28, 0.44, t) * (1 - neckTaper),
      chestBump: Math.exp(-Math.pow((t - 0.71) / 0.15, 2)) * 0.018,
      spineGroove: 0.011 * Math.sin(t * PI),
      pleatAmp: 0.010 * (1 - t) * Math.sin(t * PI * 2),
      pleatFreq: 10,
    });
  };

  const rings = [];
  for (let r = 0; r <= rows; r++) {
    const y = lerp(yMin, yMax, r / rows);
    const ring = [];
    for (let s = 0; s < seg; s++) ring.push(torsoPos((s / seg) * TAU, y));
    rings.push(ring);
  }

  const body = MeshBuilder.loftClosed("fabric_main", "fabric_main", rings, {
    uvScaleU: 2.0,
    uvScaleV: 2.0,
    addInnerLining: true,
    liningOffset: 0.010,
  });
  parts.push(tag(body.outer, "fabric_main"));
  parts.push(tag(body.inner, "fabric_lining"));

  // Ceinture élastiquée / bandeau bas en cuir
  const hemBand = [];
  for (let r = 0; r <= 3; r++) {
    const y = lerp(0.0, 0.048, r / 3);
    const row = [];
    for (let s = 0; s <= seg; s++) {
      const p = torsoPos((s / seg) * TAU, 0.03);
      const rad = v3Norm([p[0], 0, p[2]]);
      row.push([p[0] + rad[0] * 0.002, y, p[2] + rad[2] * 0.002]);
    }
    hemBand.push(row);
  }
  parts.push(tag(MeshBuilder.thickenGrid("collar_trim", "collar_trim", hemBand, 0.012, 2.2), "collar_trim"));

  // Manches cuir sculptées avec plis coudes et zip poignet
  for (const side of [-1, 1]) {
    const sleeveRings = buildTubeRings(
      (t) => [
        side * (0.215 + smoothstep(0, 0.3, t) * 0.072 + t * 0.045),
        0.54 - t * 0.46,
        -0.004 + Math.sin(t * PI) * 0.028 + t * 0.042,
      ],
      (t) => ({
        rx: lerp(0.088, 0.054, t),
        rz: lerp(0.092, 0.056, t),
      }),
      26,
      26,
      (t, a) => 1 + (Math.exp(-Math.pow((t - 0.5) / 0.14, 2)) * Math.sin(t * 50) * 0.022 + Math.sin(a * 5) * 0.006)
    );
    const sl = MeshBuilder.loftClosed("fabric_main", "fabric_main", sleeveRings, {
      uvScaleU: 2.0,
      uvScaleV: 2.0,
      addInnerLining: true,
      liningOffset: 0.008,
      capTop: true,
    });
    parts.push(tag(sl.outer, "fabric_main"));
    parts.push(tag(sl.inner, "fabric_lining"));

    // Zip poignet laiton
    parts.push(
      tag(
        createZipperAlongCurve(
          (t) => ({
            p: [side * 0.332 + side * 0.049, lerp(0.07, 0.18, t), 0.036 + t * 0.006],
            right: [0, 0, 1],
            tangent: [0, 1, 0],
            normal: [side, 0, 0],
          }),
          0.0065,
          0.004,
          12,
          false
        ),
        "hardware_zip"
      )
    );
    parts.push(tag(createButton([side * 0.376, 0.086, 0.040], [side, 0, 0.25], 0.0068, 0.0032, 10), "hardware_buttons"));
  }

  // Col rabattu moto + revers
  parts.push(tag(createCollarRing("collar_trim", "collar_trim", 0.096, 0.082, 0.612, 0.068, -0.025, 0.038, 44, 8, 0.013), "collar_trim"));
  parts.push(tag(createLapel(1, 0.635, 0.44, 0.092, 0.085, 0.115, 0.026, 0.022), "collar_trim"));
  parts.push(tag(createLapel(-1, 0.635, 0.44, 0.092, 0.085, 0.115, 0.026, 0.022), "collar_trim"));

  // Pressions métal sur pointes de col
  parts.push(tag(createButton([0.086, 0.56, 0.132], [0.25, 0.08, 1], 0.0072, 0.0032, 10), "hardware_buttons"));
  parts.push(tag(createButton([-0.086, 0.56, 0.132], [-0.25, 0.08, 1], 0.0072, 0.0032, 10), "hardware_buttons"));

  // Fermeture éclair centrale laiton brossé
  parts.push(
    tag(
      createZipperAlongCurve(
        (t) => {
          const y = lerp(0.015, 0.59, t);
          const p = torsoPos(PI / 2, Math.max(0.03, y));
          return {
            p: [p[0], y, p[2] + 0.003],
            right: [1, 0, 0],
            tangent: [0, 1, 0],
            normal: [0, 0.04, 1],
          };
        },
        0.011,
        0.006,
        42,
        true
      ),
      "hardware_zip"
    )
  );

  // 2 poches latérales zippées en biais
  for (const side of [-1, 1]) {
    parts.push(
      tag(
        createZipperAlongCurve(
          (t) => {
            const ang = PI / 2 - side * lerp(0.42, 0.72, t);
            const y = lerp(0.14, 0.25, t);
            const p = torsoPos(ang, y);
            const n = v3Norm([p[0], 0, p[2]]);
            return {
              p: v3Add(p, v3Scale(n, 0.004)),
              right: [0, 1, 0],
              tangent: [side * 0.65, 0.75, 0],
              normal: n,
            };
          },
          0.0075,
          0.0045,
          16,
          true
        ),
        "hardware_zip"
      )
    );
  }

  // Poche poitrine zippée asymétrique
  parts.push(
    tag(
      createZipperAlongCurve(
        (t) => {
          const ang = PI / 2 + lerp(0.32, 0.68, t);
          const y = lerp(0.40, 0.43, t);
          const p = torsoPos(ang, y);
          const n = v3Norm([p[0], 0, p[2]]);
          return {
            p: v3Add(p, v3Scale(n, 0.004)),
            right: [0, 1, 0],
            tangent: [-1, 0.2, 0],
            normal: n,
          };
        },
        0.0065,
        0.004,
        14,
        false
      ),
      "hardware_zip"
    )
  );

  const normalized = consolidateByNode(parts);
  const dims = normalizeGarmentParts(normalized);
  return { name: "blouson-cuir", parts: normalized, dims, defaultMaterial: {
    fabric_main: { color: [0.10, 0.09, 0.085, 1], roughness: 0.42, metallic: 0.0 },
    fabric_lining: { color: [0.16, 0.14, 0.13, 1], roughness: 0.55, metallic: 0.0 },
    collar_trim: { color: [0.09, 0.08, 0.075, 1], roughness: 0.38, metallic: 0.0 },
    hardware_zip: { color: [0.80, 0.64, 0.34, 1], roughness: 0.24, metallic: 0.94 },
    hardware_buttons: { color: [0.78, 0.62, 0.32, 1], roughness: 0.26, metallic: 0.92 },
  }};
}

function buildChemiseLin() {
  const parts = [];
  const seg = 52;
  const rows = 36;
  const yMin = 0.04;
  const yMax = 0.74;

  const torsoPos = (angle, y) => {
    const t = clamp((y - yMin) / (yMax - yMin), 0, 1);
    const flare = (1 - t) * 0.022;
    const chest = Math.exp(-Math.pow((t - 0.72) / 0.18, 2)) * 0.020;
    const neckTaper = smoothstep(0.86, 1.0, t);

    const rx = lerp(0.214 + flare + chest, 0.088, neckTaper);
    const rzFront = lerp(0.122 + flare * 0.6 + chest * 0.7, 0.074, neckTaper);
    const rzBack = lerp(0.128 + flare * 0.7 + chest * 0.5, 0.072, neckTaper);

    // Ourlet liquette arrondi (plus court sur les côtés)
    const sideCut = Math.pow(Math.abs(Math.cos(angle)), 3) * (1 - smoothstep(0, 0.22, t)) * 0.055;
    const backTail = Math.sin(angle) < 0 ? Math.abs(Math.sin(angle)) * (1 - smoothstep(0, 0.2, t)) * -0.022 : 0;

    return torsoPoint(angle, rx, rzFront, rzBack, y + sideCut + backTail, {
      squareness: lerp(0.18, 0.34, t) * (1 - neckTaper),
      chestBump: Math.exp(-Math.pow((t - 0.70) / 0.16, 2)) * 0.012,
      placketRidge: 0.008,
      pleatAmp: (1 - t * 0.75) * 0.022,
      pleatFreq: 9,
      pleatPhase: 0.9,
      hemWave: t < 0.25 ? (1 - t / 0.25) * 0.006 : 0,
    });
  };

  const rings = [];
  for (let r = 0; r <= rows; r++) {
    const y = lerp(yMin, yMax, r / rows);
    const ring = [];
    for (let s = 0; s < seg; s++) ring.push(torsoPos((s / seg) * TAU, y));
    rings.push(ring);
  }

  const body = MeshBuilder.loftClosed("fabric_main", "fabric_main", rings, {
    uvScaleU: 2.0,
    uvScaleV: 2.0,
    addInnerLining: true,
    liningOffset: 0.006,
  });
  parts.push(tag(body.outer, "fabric_main"));
  parts.push(tag(body.inner, "fabric_lining"));

  // Manches fluides + poignets boutonnés
  for (const side of [-1, 1]) {
    const sleeveRings = buildTubeRings(
      (t) => [
        side * (0.205 + smoothstep(0, 0.35, t) * 0.068 + t * 0.044),
        0.63 - t * 0.48,
        -0.004 + Math.sin(t * PI) * 0.018 + t * 0.032,
      ],
      (t) => ({
        rx: lerp(0.080, 0.056, t) * (t > 0.88 ? 0.86 : 1),
        rz: lerp(0.084, 0.058, t) * (t > 0.88 ? 0.86 : 1),
      }),
      26,
      24,
      (t, a) => 1 + Math.sin(a * 6 + t * 10) * 0.018 * Math.sin(t * PI)
    );
    const sl = MeshBuilder.loftClosed("fabric_main", "fabric_main", sleeveRings, {
      uvScaleU: 2.2,
      uvScaleV: 2.2,
      addInnerLining: true,
      liningOffset: 0.006,
      capTop: true,
    });
    parts.push(tag(sl.outer, "fabric_main"));
    parts.push(tag(sl.inner, "fabric_lining"));

    const cuff = createCollarRing("collar_trim", "collar_trim", 0.052, 0.054, 0.125, 0.056, 0, 0, 26, 4, 0.008);
    cuff.translate(side * 0.315, 0, 0.028);
    parts.push(tag(cuff, "collar_trim"));
    parts.push(tag(createButton([side * 0.368, 0.152, 0.038], [side, 0, 0.25], 0.0062, 0.0028, 10), "hardware_buttons"));
  }

  // Col souple ouvert en V
  parts.push(tag(createCollarRing("collar_trim", "collar_trim", 0.090, 0.076, 0.70, 0.068, -0.022, 0.030, 44, 8, 0.009), "collar_trim"));

  // Patte de boutonnage nacre + 7 boutons nacrés
  parts.push(tag(createTorsoPatch(torsoPos, PI / 2 - 0.11, PI / 2 + 0.11, 0.06, 0.69, 6, 14, 0.007, 0.004), "fabric_main"));
  for (let i = 0; i < 7; i++) {
    const by = lerp(0.11, 0.64, i / 6);
    const p = torsoPos(PI / 2, by);
    parts.push(tag(createButton([p[0], p[1], p[2] + 0.008], [0, 0.04, 1], 0.0072, 0.0028, 12), "hardware_buttons"));
  }

  // Poche poitrine minimaliste gauche
  parts.push(tag(createTorsoPatch(torsoPos, 1.88, 2.24, 0.44, 0.56, 8, 6, 0.006, 0.004), "fabric_main"));

  const normalized = consolidateByNode(parts);
  const dims = normalizeGarmentParts(normalized);
  return { name: "chemise-lin", parts: normalized, dims, defaultMaterial: {
    fabric_main: { color: [0.92, 0.89, 0.83, 1], roughness: 0.90, metallic: 0.0 },
    fabric_lining: { color: [0.89, 0.86, 0.79, 1], roughness: 0.92, metallic: 0.0 },
    collar_trim: { color: [0.91, 0.88, 0.81, 1], roughness: 0.89, metallic: 0.0 },
    hardware_buttons: { color: [0.94, 0.92, 0.88, 1], roughness: 0.22, metallic: 0.05 },
  }};
}

function buildPullMerinos() {
  const parts = [];
  const seg = 60;
  const rows = 36;
  const yMin = 0.055;
  const yMax = 0.69;

  const torsoPos = (angle, y) => {
    const t = clamp((y - yMin) / (yMax - yMin), 0, 1);
    const blouse = Math.exp(-Math.pow((t - 0.16) / 0.14, 2)) * 0.018;
    const chest = Math.exp(-Math.pow((t - 0.72) / 0.22, 2)) * 0.030;
    const neckTaper = smoothstep(0.84, 1.0, t);

    const rx = lerp(0.222 + blouse + chest, 0.106, neckTaper);
    const rzFront = lerp(0.132 + blouse * 0.8 + chest * 0.8, 0.088, neckTaper);
    const rzBack = lerp(0.128 + blouse * 0.7 + chest * 0.5, 0.086, neckTaper);

    // Subtil tricot côtelé vertical sur toute la maille
    const fineRib = Math.sin(angle * 40) * 0.004;

    return torsoPoint(angle, rx, rzFront, rzBack, y, {
      squareness: lerp(0.22, 0.30, t) * (1 - neckTaper),
      chestBump: Math.exp(-Math.pow((t - 0.70) / 0.18, 2)) * 0.015,
      pleatAmp: 0.012 * Math.sin(t * PI) + fineRib,
      pleatFreq: 7,
      pleatPhase: 0.2,
    });
  };

  const rings = [];
  for (let r = 0; r <= rows; r++) {
    const y = lerp(yMin, yMax, r / rows);
    const ring = [];
    for (let s = 0; s < seg; s++) ring.push(torsoPos((s / seg) * TAU, y));
    rings.push(ring);
  }

  const body = MeshBuilder.loftClosed("fabric_main", "fabric_main", rings, {
    uvScaleU: 2.0,
    uvScaleV: 2.0,
    addInnerLining: true,
    liningOffset: 0.011,
  });
  parts.push(tag(body.outer, "fabric_main"));
  parts.push(tag(body.inner, "fabric_lining"));

  // Bord-côtes bas épais
  const hemRib = createCollarRing("collar_trim", "collar_trim", 0.214, 0.128, 0.0, 0.072, 0, -0.004, 64, 6, 0.015, 42);
  parts.push(tag(hemRib, "collar_trim"));

  // Col rond bord-côtes épais
  const neckRib = createCollarRing("collar_trim", "collar_trim", 0.104, 0.088, 0.655, 0.050, -0.012, -0.004, 52, 7, 0.017, 36);
  parts.push(tag(neckRib, "collar_trim"));

  // Manches épaules tombantes + poignets bord-côtes
  for (const side of [-1, 1]) {
    const sleeveRings = buildTubeRings(
      (t) => [
        side * (0.215 + smoothstep(0, 0.35, t) * 0.076 + t * 0.042),
        0.555 - t * 0.46,
        -0.004 + Math.sin(t * PI) * 0.022 + t * 0.036,
      ],
      (t) => ({
        rx: lerp(0.092, 0.058, t) + Math.exp(-Math.pow((t - 0.85) / 0.12, 2)) * 0.011,
        rz: lerp(0.096, 0.060, t) + Math.exp(-Math.pow((t - 0.85) / 0.12, 2)) * 0.011,
      }),
      28,
      24,
      (t, a) => 1 + Math.sin(a * 22) * 0.008 + Math.sin(t * 20) * 0.007 * Math.sin(t * PI)
    );
    const sl = MeshBuilder.loftClosed("fabric_main", "fabric_main", sleeveRings, {
      uvScaleU: 2.1,
      uvScaleV: 2.1,
      addInnerLining: true,
      liningOffset: 0.009,
      capTop: true,
    });
    parts.push(tag(sl.outer, "fabric_main"));
    parts.push(tag(sl.inner, "fabric_lining"));

    const cuffRib = createCollarRing("collar_trim", "collar_trim", 0.054, 0.056, 0.065, 0.062, 0, -0.003, 36, 5, 0.013, 28);
    cuffRib.translate(side * 0.332, 0, 0.032);
    parts.push(tag(cuffRib, "collar_trim"));
  }

  const normalized = consolidateByNode(parts);
  const dims = normalizeGarmentParts(normalized);
  return { name: "pull-merinos", parts: normalized, dims, defaultMaterial: {
    fabric_main: { color: [0.34, 0.33, 0.30, 1], roughness: 0.94, metallic: 0.0 },
    fabric_lining: { color: [0.29, 0.28, 0.25, 1], roughness: 0.95, metallic: 0.0 },
    collar_trim: { color: [0.31, 0.30, 0.27, 1], roughness: 0.93, metallic: 0.0 },
  }};
}

function buildPantalonLaine() {
  const parts = [];
  const seg = 52;

  // Bassin taille haute -> fourche (0.71 à 1.00)
  const pelvisRings = [];
  const pRows = 16;
  for (let r = 0; r <= pRows; r++) {
    const t = r / pRows;
    const y = lerp(0.71, 0.99, t);
    const hipCurve = Math.exp(-Math.pow((t - 0.32) / 0.35, 2)) * 0.042;
    const rx = lerp(0.195 + hipCurve, 0.168, t);
    const rzF = lerp(0.122 + hipCurve * 0.65, 0.106, t);
    const rzB = lerp(0.132 + hipCurve * 0.72, 0.110, t);

    const ring = [];
    for (let s = 0; s < seg; s++) {
      const a = (s / seg) * TAU;
      const pt = torsoPoint(a, rx, rzF, rzB, y, {
        squareness: 0.25,
        pleatAmp: (1 - t * 0.3) * 0.024,
        pleatFreq: 8,
        pleatPhase: 1.57,
      });
      // Pinces doubles tailleur marquées à l'avant
      if (Math.sin(a) > 0.6) {
        const c = Math.cos(a);
        const p1 = Math.exp(-Math.pow((Math.abs(c) - 0.38) / 0.055, 2));
        const p2 = Math.exp(-Math.pow((Math.abs(c) - 0.58) / 0.055, 2));
        pt[2] += (p1 * 0.014 + p2 * 0.010) * (1 - Math.abs(t - 0.5) * 1.1);
      }
      ring.push(pt);
    }
    pelvisRings.push(ring);
  }
  const pelvis = MeshBuilder.loftClosed("fabric_main", "fabric_main", pelvisRings, {
    uvScaleU: 1.8,
    uvScaleV: 1.8,
    addInnerLining: true,
    liningOffset: 0.009,
  });
  parts.push(tag(pelvis.outer, "fabric_main"));
  parts.push(tag(pelvis.inner, "fabric_lining"));

  // Ceinture haute structurée
  const waistBand = createCollarRing("collar_trim", "collar_trim", 0.172, 0.112, 0.975, 0.052, 0, 0, 48, 5, 0.013);
  parts.push(tag(waistBand, "collar_trim"));

  // 6 passants ceinture (enveloppent proprement l'extérieur de la ceinture)
  for (const ang of [0.65, 1.18, 1.96, 2.49, -0.95, -2.19]) {
    const cx = Math.cos(ang) * 0.181;
    const cz = Math.sin(ang) * 0.121;
    const n = v3Norm([cx, 0, cz]);
    const right = [-n[2], 0, n[0]];
    parts.push(tag(createRoundedBox([cx + n[0] * 0.005, 1.001, cz + n[2] * 0.005], 0.013, 0.056, 0.010, right, [0, 1, 0], n), "fabric_main"));
  }

  // Bouton ceinture + braguette zip discrète
  parts.push(tag(createButton([0.008, 1.001, 0.123], [0, 0, 1], 0.011, 0.0042, 12), "hardware_buttons"));
  parts.push(
    tag(
      createZipperAlongCurve(
        (t) => ({
          p: [0, lerp(0.80, 0.96, t), 0.125 + Math.sin(t * PI) * 0.006],
          right: [1, 0, 0],
          tangent: [0, 1, 0],
          normal: [0, 0, 1],
        }),
        0.006,
        0.003,
        14,
        false
      ),
      "hardware_zip"
    )
  );

  // Deux jambes larges plissées à pli cassé net devant/derrière
  for (const side of [-1, 1]) {
    const legRings = [];
    const lRows = 32;
    const lSeg = 36;
    for (let r = 0; r <= lRows; r++) {
      const t = r / lRows;
      const y = lerp(0.04, 0.77, t);
      const cx = side * lerp(0.116, 0.104, t);
      const cz = lerp(0.008, 0.002, t);
      const rx = lerp(0.108, 0.114, t) + Math.sin(t * PI) * 0.006;
      const rz = lerp(0.112, 0.126, t);

      const ring = [];
      for (let s = 0; s < lSeg; s++) {
        const a = (s / lSeg) * TAU;
        const c = Math.cos(a);
        const sn = Math.sin(a);
        // Pli tailleur pressé avant & arrière
        const crease = Math.exp(-Math.pow(c / 0.12, 2)) * 0.012;
        const drape = Math.sin(a * 5 + side) * 0.006 * (1 - t);
        ring.push([
          cx + c * rx * (1 + drape),
          y,
          cz + sn * (rz + crease),
        ]);
      }
      legRings.push(ring);
    }
    const leg = MeshBuilder.loftClosed("fabric_main", "fabric_main", legRings, {
      uvScaleU: 1.9,
      uvScaleV: 1.9,
      addInnerLining: true,
      liningOffset: 0.008,
    });
    parts.push(tag(leg.outer, "fabric_main"));
    parts.push(tag(leg.inner, "fabric_lining"));

    // Revers bas structuré (turn-up cuff)
    const turnUp = createCollarRing("collar_trim", "collar_trim", 0.112, 0.118, 0.0, 0.050, 0, 0, 36, 4, 0.012);
    turnUp.translate(side * 0.116, 0.0, 0.008);
    parts.push(tag(turnUp, "collar_trim"));
  }

  const normalized = consolidateByNode(parts);
  const dims = normalizeGarmentParts(normalized);
  return { name: "pantalon-laine", parts: normalized, dims, defaultMaterial: {
    fabric_main: { color: [0.18, 0.18, 0.19, 1], roughness: 0.89, metallic: 0.0 },
    fabric_lining: { color: [0.14, 0.14, 0.15, 1], roughness: 0.56, metallic: 0.0 },
    collar_trim: { color: [0.17, 0.17, 0.18, 1], roughness: 0.88, metallic: 0.0 },
    hardware_buttons: { color: [0.12, 0.10, 0.09, 1], roughness: 0.30, metallic: 0.08 },
    hardware_zip: { color: [0.68, 0.65, 0.60, 1], roughness: 0.30, metallic: 0.88 },
  }};
}

function buildTshirtCoton() {
  const parts = [];
  const seg = 52;
  const rows = 30;
  const yMin = 0.025;
  const yMax = 0.70;

  const torsoPos = (angle, y) => {
    const t = clamp((y - yMin) / (yMax - yMin), 0, 1);
    const boxyFlare = (1 - t) * 0.008;
    const chest = Math.exp(-Math.pow((t - 0.70) / 0.25, 2)) * 0.018;
    const neckTaper = smoothstep(0.84, 1.0, t);

    const rx = lerp(0.242 + boxyFlare + chest, 0.106, neckTaper);
    const rzFront = lerp(0.132 + boxyFlare * 0.5 + chest * 0.6, 0.086, neckTaper);
    const rzBack = lerp(0.130 + boxyFlare * 0.5 + chest * 0.4, 0.084, neckTaper);

    return torsoPoint(angle, rx, rzFront, rzBack, y, {
      squareness: lerp(0.28, 0.36, t) * (1 - neckTaper),
      chestBump: Math.exp(-Math.pow((t - 0.70) / 0.18, 2)) * 0.012,
      pleatAmp: (1 - t) * 0.012,
      pleatFreq: 8,
      pleatPhase: 0.6,
      hemWave: t < 0.2 ? (1 - t / 0.2) * 0.004 : 0,
    });
  };

  const rings = [];
  for (let r = 0; r <= rows; r++) {
    const y = lerp(yMin, yMax, r / rows);
    const ring = [];
    for (let s = 0; s < seg; s++) ring.push(torsoPos((s / seg) * TAU, y));
    rings.push(ring);
  }

  const body = MeshBuilder.loftClosed("fabric_main", "fabric_main", rings, {
    uvScaleU: 2.1,
    uvScaleV: 2.1,
    addInnerLining: true,
    liningOffset: 0.007,
  });
  parts.push(tag(body.outer, "fabric_main"));
  parts.push(tag(body.inner, "fabric_lining"));

  // Ourlet bas double surpiqûre
  const hem = createCollarRing("collar_trim", "collar_trim", 0.248, 0.136, 0.0, 0.032, 0, 0, 52, 3, 0.009);
  parts.push(tag(hem, "collar_trim"));

  // Col rond côtelé épais
  parts.push(tag(createCollarRing("collar_trim", "collar_trim", 0.106, 0.088, 0.665, 0.038, -0.015, -0.004, 48, 5, 0.013, 36), "collar_trim"));

  // Manches amples mi-biceps dropped shoulder
  for (const side of [-1, 1]) {
    const sleeveRings = buildTubeRings(
      (t) => [
        side * (0.228 + t * 0.128),
        0.575 - t * 0.185,
        -0.002 + t * 0.010,
      ],
      (t) => ({
        rx: lerp(0.098, 0.088, t),
        rz: lerp(0.102, 0.092, t),
      }),
      26,
      14,
      (t, a) => 1 + Math.sin(a * 5 + t * 6) * 0.008 * t
    );
    const sl = MeshBuilder.loftClosed("fabric_main", "fabric_main", sleeveRings, {
      uvScaleU: 2.1,
      uvScaleV: 2.1,
      addInnerLining: true,
      liningOffset: 0.007,
      capTop: true,
    });
    parts.push(tag(sl.outer, "fabric_main"));
    parts.push(tag(sl.inner, "fabric_lining"));
  }

  const normalized = consolidateByNode(parts);
  const dims = normalizeGarmentParts(normalized);
  return { name: "tshirt-coton", parts: normalized, dims, defaultMaterial: {
    fabric_main: { color: [0.95, 0.94, 0.91, 1], roughness: 0.91, metallic: 0.0 },
    fabric_lining: { color: [0.92, 0.91, 0.88, 1], roughness: 0.92, metallic: 0.0 },
    collar_trim: { color: [0.94, 0.93, 0.90, 1], roughness: 0.90, metallic: 0.0 },
  }};
}

function buildRobeDrapee() {
  const parts = [];
  const seg = 64;
  const rows = 52;
  const yMin = 0.0;
  const yMax = 1.22;

  const torsoPos = (angle, y) => {
    const t = clamp((y - yMin) / (yMax - yMin), 0, 1);

    // Silhouette sablier sculpturale évasée vers un midi asymétrique
    const skirtFlare = Math.pow(Math.max(0, 1 - t / 0.66), 1.35) * 0.145;
    const waistCinch = -Math.exp(-Math.pow((t - 0.64) / 0.10, 2)) * 0.045;
    const bust = Math.exp(-Math.pow((t - 0.82) / 0.10, 2)) * 0.030;
    const hipCurve = Math.exp(-Math.pow((t - 0.48) / 0.15, 2)) * 0.036;
    const topTaper = smoothstep(0.90, 1.0, t);

    const rx = lerp(0.185 + skirtFlare + waistCinch + bust + hipCurve, 0.112, topTaper);
    const rzFront = lerp(0.125 + skirtFlare * 0.72 + waistCinch * 0.65 + bust * 0.9 + hipCurve * 0.55, 0.072, topTaper);
    const rzBack = lerp(0.132 + skirtFlare * 0.82 + waistCinch * 0.6 + hipCurve * 0.95, 0.070, topTaper);

    // Asymétrie sculpturale : ourlet plus bas côté gauche, encolure haute asymétrique épaule gauche
    const cosA = Math.cos(angle);
    const asymHem = (1 - smoothstep(0, 0.35, t)) * (cosA * 0.055);
    const asymNeck = t > 0.86 ? smoothstep(0.86, 1.0, t) * (-cosA * 0.048) : 0;

    // Drapés verticaux riches sur la jupe + légers plis diagonaux taille
    const skirtPleat = Math.pow(Math.max(0, 1 - t / 0.72), 1.2) * 0.068;
    const twistPhase = t * 1.4;

    return torsoPoint(angle, rx, rzFront, rzBack, y + asymHem + asymNeck, {
      squareness: 0.08,
      chestBump: Math.exp(-Math.pow((t - 0.81) / 0.09, 2)) * 0.022,
      spineGroove: 0.015 * Math.sin(t * PI),
      pleatAmp: skirtPleat + Math.exp(-Math.pow((t - 0.66) / 0.12, 2)) * 0.018,
      pleatFreq: 8,
      pleatPhase: twistPhase,
      hemWave: t < 0.2 ? (1 - t / 0.2) * 0.016 : 0,
      asymmetryX: Math.sin(t * PI) * 0.012,
    });
  };

  const rings = [];
  for (let r = 0; r <= rows; r++) {
    const y = lerp(yMin, yMax, r / rows);
    const ring = [];
    for (let s = 0; s < seg; s++) ring.push(torsoPos((s / seg) * TAU, y));
    rings.push(ring);
  }

  const body = MeshBuilder.loftClosed("fabric_main", "fabric_main", rings, {
    uvScaleU: 1.6,
    uvScaleV: 1.6,
    addInnerLining: true,
    liningOffset: 0.006,
  });
  parts.push(tag(body.outer, "fabric_main"));
  parts.push(tag(body.inner, "fabric_lining"));

  // Ceinture drapée torsadée à la taille
  const sashRows = 9;
  const sashCols = 52;
  const sashGrid = [];
  for (let r = 0; r <= sashRows; r++) {
    const tv = r / sashRows;
    const row = [];
    for (let c = 0; c <= sashCols; c++) {
      const a = (c / sashCols) * TAU;
      const diag = Math.sin(a) * 0.018 + Math.cos(a) * 0.022;
      const y = lerp(0.74, 0.815, tv) + diag;
      const p = torsoPos(a, y);
      const n = v3Norm([p[0], 0, p[2]]);
      const twist = Math.sin(tv * PI) * 0.011 + Math.sin(tv * 16 + a * 3) * 0.004;
      row.push([p[0] + n[0] * (0.006 + twist), y, p[2] + n[2] * (0.006 + twist)]);
    }
    sashGrid.push(row);
  }
  parts.push(tag(MeshBuilder.thickenGrid("collar_trim", "collar_trim", sashGrid, 0.008, 2.5), "collar_trim"));

  // Drapé cascade épaule gauche asymétrique
  const capeRows = 16;
  const capeCols = 14;
  const capeGrid = [];
  for (let r = 0; r <= capeRows; r++) {
    const tv = r / capeRows;
    const row = [];
    for (let c = 0; c <= capeCols; c++) {
      const tu = c / capeCols;
      const a = lerp(PI * 0.65, PI * 1.38, tu);
      const y = lerp(0.84, 1.24, tv) - Math.sin(tu * PI) * 0.03 * (1 - tv);
      const p = torsoPos(a, Math.min(yMax, y));
      const n = v3Norm([p[0], 0.15, p[2]]);
      const fold = Math.sin(tv * PI * 3.5 + tu * 4) * 0.008 + Math.sin(tv * PI) * 0.020;
      row.push([
        p[0] + n[0] * (0.012 + fold) - 0.025 * Math.sin(tv * PI),
        y,
        p[2] + n[2] * (0.012 + fold),
      ]);
    }
    capeGrid.push(row);
  }
  parts.push(tag(MeshBuilder.thickenGrid("fabric_main", "fabric_main", capeGrid, 0.006, 2.0), "fabric_main"));

  // Zip dos invisible métal fin
  parts.push(
    tag(
      createZipperAlongCurve(
        (t) => {
          const y = lerp(0.68, 1.15, t);
          const p = torsoPos(-PI / 2, y);
          return {
            p: [p[0], y, p[2] - 0.003],
            right: [-1, 0, 0],
            tangent: [0, 1, 0],
            normal: [0, 0, -1],
          };
        },
        0.0048,
        0.0025,
        24,
        true
      ),
      "hardware_zip"
    )
  );

  const normalized = consolidateByNode(parts);
  const dims = normalizeGarmentParts(normalized);
  return { name: "robe-drapee", parts: normalized, dims, defaultMaterial: {
    fabric_main: { color: [0.46, 0.15, 0.18, 1], roughness: 0.42, metallic: 0.0 },
    fabric_lining: { color: [0.36, 0.12, 0.15, 1], roughness: 0.48, metallic: 0.0 },
    collar_trim: { color: [0.42, 0.13, 0.16, 1], roughness: 0.36, metallic: 0.0 },
    hardware_zip: { color: [0.80, 0.65, 0.36, 1], roughness: 0.25, metallic: 0.92 },
  }};
}

/* -------------------------------------------------------------------------- */
/*                       Encodeur binaire glTF 2.0 (.glb)                     */
/* -------------------------------------------------------------------------- */

function padBuffer4(buf, fillByte = 0x00) {
  const rem = buf.length % 4;
  if (rem === 0) return buf;
  const pad = Buffer.alloc(4 - rem, fillByte);
  return Buffer.concat([buf, pad]);
}

function encodeGLB(garment) {
  const { name, parts, defaultMaterial } = garment;
  const binChunks = [];
  let binOffset = 0;

  const bufferViews = [];
  const accessors = [];
  const materials = [];
  const materialIndexMap = new Map();
  const meshes = [];
  const nodes = [];

  const pushBinary = (typedArray, target) => {
    const raw = Buffer.from(typedArray.buffer, typedArray.byteOffset, typedArray.byteLength);
    const aligned = padBuffer4(raw, 0x00);
    const viewIndex = bufferViews.length;
    bufferViews.push({
      buffer: 0,
      byteOffset: binOffset,
      byteLength: raw.byteLength,
      ...(target ? { target } : {}),
    });
    binChunks.push(aligned);
    binOffset += aligned.length;
    return viewIndex;
  };

  for (const part of parts) {
    // Matériau PBR metallicRoughness propre
    if (!materialIndexMap.has(part.materialName)) {
      const def = defaultMaterial[part.materialName] ?? {
        color: [0.75, 0.72, 0.68, 1],
        roughness: 0.85,
        metallic: 0.0,
      };
      materialIndexMap.set(part.materialName, materials.length);
      materials.push({
        name: part.materialName,
        pbrMetallicRoughness: {
          baseColorFactor: def.color,
          roughnessFactor: def.roughness,
          metallicFactor: def.metallic,
        },
        doubleSided: part.materialName.startsWith("fabric_") || part.materialName === "collar_trim",
      });
    }

    const matIdx = materialIndexMap.get(part.materialName);

    const posArr = new Float32Array(part.positions);
    const normArr = new Float32Array(part.normals);
    const uvArr = new Float32Array(part.uvs);

    // Min/max obligatoires pour l'accesseur POSITION (spec glTF 2.0)
    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    for (let i = 0; i < posArr.length; i += 3) {
      const x = posArr[i], y = posArr[i + 1], z = posArr[i + 2];
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
      if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
    }

    const posView = pushBinary(posArr, 34962); // ARRAY_BUFFER
    const posAcc = accessors.length;
    accessors.push({
      bufferView: posView,
      componentType: 5126, // FLOAT
      count: part.vertexCount,
      type: "VEC3",
      min: [minX, minY, minZ],
      max: [maxX, maxY, maxZ],
    });

    const normView = pushBinary(normArr, 34962);
    const normAcc = accessors.length;
    accessors.push({
      bufferView: normView,
      componentType: 5126,
      count: part.vertexCount,
      type: "VEC3",
    });

    const uvView = pushBinary(uvArr, 34962);
    const uvAcc = accessors.length;
    accessors.push({
      bufferView: uvView,
      componentType: 5126,
      count: part.vertexCount,
      type: "VEC2",
    });

    const useUint32 = part.vertexCount > 65535;
    const idxArr = useUint32 ? new Uint32Array(part.indices) : new Uint16Array(part.indices);
    const idxView = pushBinary(idxArr, 34963); // ELEMENT_ARRAY_BUFFER
    const idxAcc = accessors.length;
    accessors.push({
      bufferView: idxView,
      componentType: useUint32 ? 5125 : 5123, // UNSIGNED_INT / UNSIGNED_SHORT
      count: idxArr.length,
      type: "SCALAR",
    });

    const meshIdx = meshes.length;
    meshes.push({
      name: part.name,
      primitives: [
        {
          attributes: {
            POSITION: posAcc,
            NORMAL: normAcc,
            TEXCOORD_0: uvAcc,
          },
          indices: idxAcc,
          material: matIdx,
          mode: 4, // TRIANGLES
        },
      ],
    });

    nodes.push({
      name: part.name,
      mesh: meshIdx,
    });
  }

  // Nœud racine englobant
  const childIndices = nodes.map((_, i) => i);
  const rootNodeIdx = nodes.length;
  nodes.push({
    name: `garment_${name.replace(/-/g, "_")}`,
    children: childIndices,
  });

  const gltfJson = {
    asset: {
      version: "2.0",
      generator: "WEARHOUSE_229 Procedural glTF 2.0 Generator",
      copyright: "WEARHOUSE_229",
    },
    scene: 0,
    scenes: [{ name: name, nodes: [rootNodeIdx] }],
    nodes,
    meshes,
    materials,
    accessors,
    bufferViews,
    buffers: [{ byteLength: binOffset }],
  };

  const jsonBytesRaw = Buffer.from(JSON.stringify(gltfJson), "utf8");
  const jsonBytes = padBuffer4(jsonBytesRaw, 0x20); // Espace ASCII pour padding chunk JSON
  const binBytes = Buffer.concat(binChunks); // déjà aligné sur 4 octets

  const totalLength = 12 + 8 + jsonBytes.length + 8 + binBytes.length;
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0); // magic "glTF"
  header.writeUInt32LE(2, 4); // version 2
  header.writeUInt32LE(totalLength, 8);

  const jsonHeader = Buffer.alloc(8);
  jsonHeader.writeUInt32LE(jsonBytes.length, 0);
  jsonHeader.writeUInt32LE(0x4e4f534a, 4); // chunkType "JSON"

  const binHeader = Buffer.alloc(8);
  binHeader.writeUInt32LE(binBytes.length, 0);
  binHeader.writeUInt32LE(0x004e4942, 4); // chunkType "BIN\0"

  return Buffer.concat([header, jsonHeader, jsonBytes, binHeader, binBytes]);
}

/* -------------------------------------------------------------------------- */
/*                                 Exécution                                  */
/* -------------------------------------------------------------------------- */

function main() {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });

  const builders = [
    buildManteauLaine,
    buildVesteDenim,
    buildBlousonCuir,
    buildChemiseLin,
    buildPullMerinos,
    buildPantalonLaine,
    buildTshirtCoton,
    buildRobeDrapee,
  ];

  console.log(`\nWEARHOUSE_229 — Génération de ${builders.length} modèles glTF 2.0 (.glb)\n`);

  for (const build of builders) {
    const garment = build();
    const glb = encodeGLB(garment);
    const outPath = path.join(OUTPUT_DIR, `${garment.name}.glb`);
    fs.writeFileSync(outPath, glb);

    const totalVerts = garment.parts.reduce((s, p) => s + p.vertexCount, 0);
    const totalTris = garment.parts.reduce((s, p) => s + p.indices.length / 3, 0);
    const kb = (glb.length / 1024).toFixed(1);
    const nodeList = garment.parts.map((p) => p.name).join(", ");
    console.log(
      `✓ ${garment.name}.glb — ${kb} Ko | ${totalVerts} sommets | ${totalTris} triangles | ${garment.dims.width.toFixed(2)}×${garment.dims.height.toFixed(2)}×${garment.dims.depth.toFixed(2)}m | nœuds: [${nodeList}]`
    );
  }
  console.log(`\nTerminé → ${OUTPUT_DIR}\n`);
}

main();
