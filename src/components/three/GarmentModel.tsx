"use client";

import { useEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import type { FabricType } from "@/types";
import {
  FABRIC_PBR_PROFILES,
  createFabricPhysicalMaterial,
} from "@/lib/three/textures";
import { disposeObject3D, prefersReducedMotion } from "@/lib/three/presets";

export interface GarmentBounds {
  width: number;
  height: number;
  depth: number;
  radius: number;
  baseDistance: number;
  center: [number, number, number];
}

export interface GarmentMotionState {
  /** Vitesse angulaire horizontale lissée (rad/s) issue d'OrbitControls. */
  velAzimuth: number;
  /** Vitesse angulaire verticale lissée (rad/s). */
  velPolar: number;
  /** Accélération angulaire instantanée (impulsion lors d'un démarrage/arrêt brusque). */
  accelAzimuth: number;
  /** Intensité globale de mouvement utilisateur. */
  speed: number;
}

export interface GarmentModelProps {
  glbUrl: string;
  fabricType: FabricType;
  colorHex: string;
  scale?: number;
  yOffset?: number;
  animateFabric?: boolean;
  motionRef?: RefObject<GarmentMotionState>;
  onBoundsReady?: (bounds: GarmentBounds) => void;
}

interface DeformableMeshRecord {
  mesh: THREE.Mesh;
  basePositions: Float32Array;
  minY: number;
  height: number;
  halfWidth: number;
  centerX: number;
  shoulderThreshold: number;
}

interface SoftBodyState {
  // Pendule principal (torse / ourlet)
  swayX: number;
  swayZ: number;
  velSwayX: number;
  velSwayZ: number;
  // Force centrifuge (évasement souple lors d'une rotation rapide)
  flare: number;
  velFlare: number;
  // Pendules asymétriques indépendants manche gauche / manche droite
  sleeveLX: number;
  sleeveLZ: number;
  velSleeveLX: number;
  velSleeveLZ: number;
  sleeveRX: number;
  sleeveRZ: number;
  velSleeveRX: number;
  velSleeveRZ: number;
  // Énergie et phase des vagues progressives descendantes
  waveEnergy: number;
  wavePhase: number;
  // Rotation douce globale du groupe suspendu
  tiltZ: number;
  tiltX: number;
  lagYaw: number;
  // Compteur de frame pour limiter computeVertexNormals sur mobile
  frameIndex: number;
  rippleActive: boolean;
}

/**
 * Calibrage soft-body réaliste par matière : fluidité, amplitude de vagues et amortissement.
 */
function getClothDynamics(fabricType: FabricType): {
  softness: number;
  damping: number;
  stiffness: number;
  waveSpeed: number;
} {
  switch (fabricType) {
    case "silk":
      return { softness: 1.38, damping: 3.1, stiffness: 22, waveSpeed: 6.8 };
    case "linen":
      return { softness: 1.15, damping: 3.6, stiffness: 25, waveSpeed: 5.9 };
    case "cashmere":
      return { softness: 1.08, damping: 4.1, stiffness: 26, waveSpeed: 5.1 };
    case "cotton":
      return { softness: 0.98, damping: 4.3, stiffness: 28, waveSpeed: 5.0 };
    case "wool":
      return { softness: 0.94, damping: 4.5, stiffness: 27, waveSpeed: 4.6 };
    case "denim":
      return { softness: 0.9, damping: 4.2, stiffness: 29, waveSpeed: 4.8 };
    case "polyester":
      return { softness: 1.06, damping: 3.9, stiffness: 30, waveSpeed: 5.8 };
    case "leather":
    default:
      return { softness: 0.72, damping: 5.8, stiffness: 38, waveSpeed: 4.4 };
  }
}

function applySoftBodyCloth(
  records: DeformableMeshRecord[],
  sb: SoftBodyState,
  t: number,
  ambientAmp: number,
  waveScale: number,
  recomputeNormals: boolean,
): boolean {
  let anyChanged = false;
  const wavePhase = sb.wavePhase;
  const waveEnergy = sb.waveEnergy;
  const flare = sb.flare;

  for (let r = 0; r < records.length; r += 1) {
    const rec = records[r];
    const pos = rec.mesh.geometry.attributes.position as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    const base = rec.basePositions;
    const invH = 1 / rec.height;
    const invW = 1 / rec.halfWidth;
    const shoulderT = rec.shoulderThreshold;
    const cx = rec.centerX;
    let meshChanged = false;

    const count = pos.count;
    for (let v = 0; v < count; v += 1) {
      const i = v * 3;
      const bx = base[i];
      const by = base[i + 1];
      const bz = base[i + 2];

      // 0 au col/épaules, courbe souple quadratique jusqu'à l'ourlet inférieur
      const hNorm = Math.min(1, Math.max(0, (by - rec.minY) * invH));
      const drop = 1 - hNorm;
      const bend = drop * drop * (0.45 + 0.55 * drop); // courbe en S/quadratique-cubique souple
      const waveMask = Math.pow(drop, 1.28);

      if (bend < 0.004 && ambientAmp < 0.0001) continue;

      // Masques doux manche gauche / manche droite (zones |x - cx| > shoulderThreshold)
      const lx = bx - cx;
      const absX = Math.abs(lx);
      const sleeveBlend = Math.min(1, Math.max(0, (absX - shoulderT) / Math.max(0.08, rec.halfWidth - shoulderT)));
      const isLeft = lx < 0;
      const sleeveX = isLeft ? sb.sleeveLX : sb.sleeveRX;
      const sleeveZ = isLeft ? sb.sleeveLZ : sb.sleeveRZ;

      // Retard inertiel du torse + pendule indépendant des manches
      let dx = sb.swayX * bend + sleeveX * sleeveBlend * (0.45 + 0.75 * drop);
      let dz = sb.swayZ * bend + sleeveZ * sleeveBlend * (0.45 + 0.75 * drop);
      let dy = 0;

      // Évasement centrifuge doux lors d'une rotation rapide à 360°
      if (flare > 0.0002) {
        const radialNorm = Math.hypot(lx, bz);
        if (radialNorm > 0.02) {
          const invR = 1 / radialNorm;
          const flareAmount = flare * (0.35 + 0.85 * waveMask) * (1 + sleeveBlend * 0.42);
          dx += lx * invR * flareAmount;
          dz += bz * invR * flareAmount;
          dy += flareAmount * 0.24; // légère flottaison ascendante sous la force centrifuge
        }
      }

      // Légère courbure en S (torsion douce de la taille vers le bas)
      if (Math.abs(sb.swayX) > 0.0005 || Math.abs(sb.swayZ) > 0.0005) {
        const sCurve = Math.sin(drop * Math.PI * 1.15);
        dz += sb.swayX * sCurve * lx * 1.25;
        dx -= sb.swayZ * sCurve * bz * 0.9;
      }

      // Vagues progressives descendant du col vers l'ourlet (provoquées par l'inertie)
      if (waveEnergy > 0.003) {
        const wAmp = waveEnergy * waveScale * (0.3 + 0.9 * waveMask);
        const w1 = Math.sin(wavePhase - by * 5.6 + lx * 4.4);
        const w2 = Math.cos(wavePhase * 0.82 - by * 8.1 - bz * 4.9) * 0.52;
        const w3 = Math.sin(wavePhase * 1.4 + absX * 7.2 - by * 3.9) * 0.28;
        dx += (w1 * 0.52 + w3 * 0.42) * wAmp;
        dz += (w1 * 0.88 + w2 * 0.72 + w3 * 0.34) * wAmp * 1.22;
        dy += (w2 * 0.22 - Math.abs(w1) * 0.14) * wAmp;
      }

      // Courant d'air organique au repos (évite tout aspect plastique figé)
      if (ambientAmp > 0.0001) {
        const edgeBoost = 1 + Math.min(1, absX * invW) * 0.45;
        const breeze1 = Math.sin(t * 1.35 - by * 3.6 + bz * 2.4 + (isLeft ? 0.0 : 0.7));
        const breeze2 = Math.cos(t * 1.05 + lx * 4.5 - by * 2.9);
        const breeze3 = Math.sin(t * 2.15 + by * 6.2 - lx * 3.1) * 0.28;
        dx += (breeze1 * 0.7 + breeze3) * ambientAmp * waveMask * edgeBoost;
        dz += (breeze2 * 0.95 + breeze1 * 0.35 + breeze3) * ambientAmp * 1.25 * waveMask * edgeBoost;
        dy += breeze2 * ambientAmp * 0.22 * waveMask;
      }

      const tx = bx + dx;
      const ty = by + dy;
      const tz = bz + dz;

      if (
        Math.abs(arr[i] - tx) > 0.00009 ||
        Math.abs(arr[i + 1] - ty) > 0.00009 ||
        Math.abs(arr[i + 2] - tz) > 0.00009
      ) {
        arr[i] = tx;
        arr[i + 1] = ty;
        arr[i + 2] = tz;
        meshChanged = true;
      }
    }

    if (meshChanged) {
      pos.needsUpdate = true;
      if (recomputeNormals) {
        rec.mesh.geometry.computeVertexNormals();
      }
      anyChanged = true;
    }
  }

  return anyChanged;
}

function relaxSoftBodyVertices(
  records: DeformableMeshRecord[],
  relax: number,
  recomputeNormals: boolean,
): boolean {
  let stillMoving = false;
  for (let r = 0; r < records.length; r += 1) {
    const rec = records[r];
    const pos = rec.mesh.geometry.attributes.position as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    const base = rec.basePositions;
    let meshChanged = false;
    const count = pos.count;
    for (let v = 0; v < count; v += 1) {
      const i = v * 3;
      const dx = base[i] - arr[i];
      const dy = base[i + 1] - arr[i + 1];
      const dz = base[i + 2] - arr[i + 2];
      if (Math.abs(dx) > 0.00012 || Math.abs(dy) > 0.00012 || Math.abs(dz) > 0.00012) {
        arr[i] += dx * relax;
        arr[i + 1] += dy * relax;
        arr[i + 2] += dz * relax;
        meshChanged = true;
      } else if (arr[i] !== base[i] || arr[i + 1] !== base[i + 1] || arr[i + 2] !== base[i + 2]) {
        arr[i] = base[i];
        arr[i + 1] = base[i + 1];
        arr[i + 2] = base[i + 2];
        meshChanged = true;
      }
    }
    if (meshChanged) {
      pos.needsUpdate = true;
      if (recomputeNormals) {
        rec.mesh.geometry.computeVertexNormals();
      }
      stillMoving = true;
    }
  }
  return stillMoving;
}

/**
 * Détermine le rôle d'un mesh glTF à partir de son nom ou du nom de son matériau.
 */
function classifyMesh(mesh: THREE.Mesh): {
  isMainFabric: boolean;
  isLining: boolean;
  isTrim: boolean;
  isHardware: boolean;
} {
  const matName = Array.isArray(mesh.material)
    ? mesh.material.map((m) => m.name).join(" ")
    : (mesh.material?.name ?? "");
  const label = `${mesh.name} ${mesh.parent?.name ?? ""} ${matName}`.toLowerCase();

  const isHardware =
    label.includes("hardware_") ||
    label.includes("button") ||
    label.includes("zip") ||
    label.includes("buckle") ||
    label.includes("snap") ||
    label.includes("metal");

  if (isHardware) {
    return { isMainFabric: false, isLining: false, isTrim: false, isHardware: true };
  }

  const isLining = label.includes("fabric_lining") || label.includes("lining");
  const isTrim =
    label.includes("collar_trim") ||
    label.includes("trim") ||
    label.includes("cuff") ||
    label.includes("rib") ||
    label.includes("lapel");
  const isMainFabric =
    label.includes("fabric_main") ||
    label.includes("fabric_") ||
    (!isLining && !isTrim);

  return { isMainFabric, isLining, isTrim, isHardware: false };
}

/**
 * Précharge sélectivement un fichier .glb dans le cache useGLTF.
 */
export function preloadGarmentGLB(glbUrl: string): void {
  if (!glbUrl) return;
  try {
    useGLTF.preload(glbUrl);
  } catch {
    // Préchargement silencieux — géré proprement au rendu si erreur
  }
}

export function GarmentModel({
  glbUrl,
  fabricType,
  colorHex,
  scale = 1,
  yOffset = 0,
  animateFabric = true,
  motionRef,
  onBoundsReady,
}: GarmentModelProps) {
  const { gl } = useThree();
  const groupRef = useRef<THREE.Group>(null);
  const targetColorRef = useRef(new THREE.Color(colorHex));
  const warmWhiteRef = useRef(new THREE.Color("#F5F2EC"));
  const scratchColorRef = useRef(new THREE.Color());
  const gltf = useGLTF(glbUrl);

  const fabricMaterialsRef = useRef<THREE.MeshPhysicalMaterial[]>([]);
  const liningMaterialsRef = useRef<THREE.MeshPhysicalMaterial[]>([]);
  const trimMaterialsRef = useRef<THREE.MeshPhysicalMaterial[]>([]);
  const deformableRef = useRef<DeformableMeshRecord[]>([]);
  const elapsedRef = useRef(0);
  const reducedMotionRef = useRef(false);
  const isMobileRef = useRef(false);
  const softBodyRef = useRef<SoftBodyState>({
    swayX: 0,
    swayZ: 0,
    velSwayX: 0,
    velSwayZ: 0,
    flare: 0,
    velFlare: 0,
    sleeveLX: 0,
    sleeveLZ: 0,
    velSleeveLX: 0,
    velSleeveLZ: 0,
    sleeveRX: 0,
    sleeveRZ: 0,
    velSleeveRX: 0,
    velSleeveRZ: 0,
    waveEnergy: 0,
    wavePhase: 0,
    tiltZ: 0,
    tiltX: 0,
    lagYaw: 0,
    frameIndex: 0,
    rippleActive: false,
  });

  useEffect(() => {
    reducedMotionRef.current = prefersReducedMotion();
    if (typeof window !== "undefined" && window.matchMedia) {
      isMobileRef.current = window.matchMedia("(max-width: 768px)").matches;
    }
  }, []);

  // Clone sécurisé du graphe glTF + géométries isolées pour déformation sans effet de bord
  const { clonedScene, bounds } = useMemo(() => {
    const root = gltf.scene.clone(true);
    const maxAnisotropy = Math.min(gl.capabilities.getMaxAnisotropy(), 4);

    // Clone chaque géométrie et initialise les ombres
    root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;

      mesh.geometry = mesh.geometry.clone();
      mesh.castShadow = true;
      mesh.receiveShadow = true;

      // S'assure que les normales existent pour un éclairage PBR lisse
      if (!mesh.geometry.attributes.normal) {
        mesh.geometry.computeVertexNormals();
      }

      // Préserve la quincaillerie (boutons/zips) avec légères améliorations métalliques
      const role = classifyMesh(mesh);
      if (role.isHardware) {
        const src = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
        if (src && "clone" in src) {
          const hw = src.clone() as THREE.MeshStandardMaterial;
          hw.envMapIntensity = 1.6;
          hw.needsUpdate = true;
          mesh.material = hw;
        }
      }
      // L'anisotropie sera utilisée à la création des matériaux tissu
      mesh.userData.maxAnisotropy = maxAnisotropy;
    });

    // Calcul précis de la boîte englobante en espace local
    root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    // Recentrer X/Z et poser la base à Y=0 (puis appliquer yOffset)
    root.position.set(-center.x, -box.min.y + yOffset, -center.z);
    root.updateMatrixWorld(true);

    const sphere = new THREE.Sphere();
    box.getBoundingSphere(sphere);

    const finalHeight = Math.max(size.y * scale, 0.4);
    const finalWidth = Math.max(size.x * scale, 0.3);
    const finalDepth = Math.max(size.z * scale, 0.2);
    const maxDim = Math.max(finalHeight, finalWidth * 1.15);
    const baseDistance = Math.max(maxDim * 1.78, 1.35);

    const computedBounds: GarmentBounds = {
      width: finalWidth,
      height: finalHeight,
      depth: finalDepth,
      radius: sphere.radius * scale,
      baseDistance,
      center: [0, finalHeight * 0.5, 0],
    };

    return { clonedScene: root, bounds: computedBounds };
  }, [gltf.scene, gl, scale, yOffset]);

  // Enregistre les sommets déformables pour l'animation subtile de drapé
  useEffect(() => {
    const records: DeformableMeshRecord[] = [];
    clonedScene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      const role = classifyMesh(mesh);
      if (role.isHardware || role.isTrim) return;

      const pos = mesh.geometry.attributes.position as THREE.BufferAttribute | undefined;
      if (!pos || pos.count > 22000) return; // Garde-fou perf mobile

      const box = new THREE.Box3().setFromBufferAttribute(pos);
      const height = Math.max(box.max.y - box.min.y, 0.1);
      const halfWidth = Math.max((box.max.x - box.min.x) * 0.5, 0.15);
      const centerX = (box.min.x + box.max.x) * 0.5;
      records.push({
        mesh,
        basePositions: new Float32Array(pos.array as Float32Array),
        minY: box.min.y,
        height,
        halfWidth,
        centerX,
        shoulderThreshold: halfWidth * 0.44,
      });
    });
    deformableRef.current = records;
  }, [clonedScene]);

  // Informe la scène des dimensions dès que le modèle est prêt
  useEffect(() => {
    onBoundsReady?.(bounds);
  }, [bounds, onBoundsReady]);

  // Applique/reconstruit les matériaux PBR textiles uniquement lors du changement de `fabricType`
  useEffect(() => {
    const maxAnisotropy = Math.min(gl.capabilities.getMaxAnisotropy(), 4);
    const mainMat = createFabricPhysicalMaterial(fabricType, colorHex, { maxAnisotropy });
    const liningMat = createFabricPhysicalMaterial(fabricType, colorHex, {
      isLining: true,
      maxAnisotropy,
    });
    const trimMat = createFabricPhysicalMaterial(fabricType, colorHex, {
      isTrim: true,
      maxAnisotropy,
    });

    const created = [mainMat, liningMat, trimMat];
    fabricMaterialsRef.current = [mainMat];
    liningMaterialsRef.current = [liningMat];
    trimMaterialsRef.current = [trimMat];

    clonedScene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      const role = classifyMesh(mesh);
      if (role.isHardware) return;

      if (role.isLining) {
        mesh.material = liningMat;
      } else if (role.isTrim) {
        mesh.material = trimMat;
      } else if (role.isMainFabric) {
        mesh.material = mainMat;
      }
    });

    return () => {
      for (const m of created) {
        m.dispose();
      }
    };
    // colorHex est mis à jour en temps réel dans un effet dédié sans régénérer les textures
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clonedScene, fabricType, gl]);

  // Met à jour la couleur cible instantanément (lerp fluide dans useFrame)
  useEffect(() => {
    targetColorRef.current.set(colorHex);
  }, [colorHex]);

  // Nettoyage mémoire GPU complet au démontage
  useEffect(() => {
    return () => {
      disposeObject3D(clonedScene, { preserveCachedTextures: true });
    };
  }, [clonedScene]);

  // Animation temps réel : transition couleur fluide + drapé léger compatible mobile
  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    elapsedRef.current += delta;
    const t = elapsedRef.current;

    // Interpolation douce de la couleur tissu (zéro allocation GC par frame)
    const profile = FABRIC_PBR_PROFILES[fabricType] ?? FABRIC_PBR_PROFILES.cotton;
    const lerpAlpha = Math.min(1, delta * 9);
    const target = targetColorRef.current;
    const warmWhite = warmWhiteRef.current;
    const scratch = scratchColorRef.current;

    for (const m of fabricMaterialsRef.current) {
      m.color.lerp(target, lerpAlpha);
      if (m.sheenColor) {
        scratch.copy(m.color).lerp(warmWhite, profile.sheenTintMix);
        m.sheenColor.copy(scratch);
      }
    }
    scratch.copy(target).multiplyScalar(0.68);
    for (const m of liningMaterialsRef.current) {
      m.color.lerp(scratch, lerpAlpha);
    }
    scratch.copy(target).multiplyScalar(0.92);
    for (const m of trimMaterialsRef.current) {
      m.color.lerp(scratch, lerpAlpha);
    }

    // Mouvement naturel de drapé suspendu + physique soft-body couplée à la caméra OrbitControls
    const shouldAnimate = animateFabric && !reducedMotionRef.current;
    const sb = softBodyRef.current;
    const dyn = getClothDynamics(fabricType);
    const motion = motionRef?.current;
    const velAz = motion ? THREE.MathUtils.clamp(motion.velAzimuth, -8, 8) : 0;
    const velPol = motion ? THREE.MathUtils.clamp(motion.velPolar, -5, 5) : 0;
    const accelAz = motion ? THREE.MathUtils.clamp(motion.accelAzimuth, -28, 28) : 0;
    const orbitSpeed = motion ? Math.min(8, motion.speed) : 0;

    // 1. Pendule principal du torse/ourlet (retard souple quand on tourne le vêtement)
    const driveX = shouldAnimate ? THREE.MathUtils.clamp(velAz * 0.036 * dyn.softness, -0.14, 0.14) : 0;
    const driveZ = shouldAnimate
      ? THREE.MathUtils.clamp((-velPol * 0.042 + Math.abs(velAz) * 0.012) * dyn.softness, -0.11, 0.11)
      : 0;

    sb.velSwayX += (dyn.stiffness * (driveX - sb.swayX) - dyn.damping * sb.velSwayX) * delta;
    sb.velSwayZ += (dyn.stiffness * (driveZ - sb.swayZ) - dyn.damping * sb.velSwayZ) * delta;
    sb.swayX += sb.velSwayX * delta;
    sb.swayZ += sb.velSwayZ * delta;

    // 2. Force centrifuge douce (l'ourlet & les manches s'écartent quand on pivote vite)
    const targetFlare = shouldAnimate ? Math.min(0.068, Math.abs(velAz) * 0.014 * dyn.softness) : 0;
    sb.velFlare += (24 * (targetFlare - sb.flare) - 4.4 * sb.velFlare) * delta;
    sb.flare = Math.max(0, sb.flare + sb.velFlare * delta);

    // 3. Pendules asymétriques indépendants manche gauche & manche droite
    const slDriveX = shouldAnimate ? THREE.MathUtils.clamp(velAz * 0.048 * dyn.softness + accelAz * 0.0028, -0.16, 0.16) : 0;
    const slDriveZ = shouldAnimate ? THREE.MathUtils.clamp((-velPol * 0.038 + velAz * 0.022) * dyn.softness, -0.14, 0.14) : 0;
    const srDriveX = shouldAnimate ? THREE.MathUtils.clamp(velAz * 0.044 * dyn.softness + accelAz * 0.0022, -0.16, 0.16) : 0;
    const srDriveZ = shouldAnimate ? THREE.MathUtils.clamp((-velPol * 0.035 - velAz * 0.024) * dyn.softness, -0.14, 0.14) : 0;

    // Fréquences légèrement différentes gauche vs droite pour une oscillation asymétrique organique
    sb.velSleeveLX += ((dyn.stiffness * 0.88) * (slDriveX - sb.sleeveLX) - (dyn.damping * 0.82) * sb.velSleeveLX) * delta;
    sb.velSleeveLZ += ((dyn.stiffness * 0.84) * (slDriveZ - sb.sleeveLZ) - (dyn.damping * 0.8) * sb.velSleeveLZ) * delta;
    sb.sleeveLX += sb.velSleeveLX * delta;
    sb.sleeveLZ += sb.velSleeveLZ * delta;

    sb.velSleeveRX += ((dyn.stiffness * 1.03) * (srDriveX - sb.sleeveRX) - (dyn.damping * 0.88) * sb.velSleeveRX) * delta;
    sb.velSleeveRZ += ((dyn.stiffness * 0.96) * (srDriveZ - sb.sleeveRZ) - (dyn.damping * 0.85) * sb.velSleeveRZ) * delta;
    sb.sleeveRX += sb.velSleeveRX * delta;
    sb.sleeveRZ += sb.velSleeveRZ * delta;

    // 4. Vagues progressives descendantes alimentées par la vitesse & accélération du geste
    if (shouldAnimate) {
      const excite = (orbitSpeed * 0.24 + Math.abs(accelAz) * 0.022) * dyn.softness;
      sb.waveEnergy = Math.min(1.25, Math.max(sb.waveEnergy * Math.exp(-delta * 1.65), sb.waveEnergy + excite * delta * 3.8));
      sb.wavePhase += delta * (dyn.waveSpeed + sb.waveEnergy * 5.2);
    } else {
      sb.waveEnergy *= Math.exp(-delta * 5.0);
    }
    if (sb.waveEnergy < 0.002) sb.waveEnergy = 0;

    // 5. Légère inclinaison suspendue globale couplée à l'inertie de rotation
    if (groupRef.current) {
      if (shouldAnimate) {
        const targetTiltZ = THREE.MathUtils.clamp(-velAz * 0.036 * dyn.softness, -0.14, 0.14);
        const targetTiltX = THREE.MathUtils.clamp(velPol * 0.028 * dyn.softness, -0.1, 0.1);
        const targetLagYaw = THREE.MathUtils.clamp(-velAz * 0.055, -0.18, 0.18);
        const k = Math.min(1, delta * 7.5);
        sb.tiltZ = THREE.MathUtils.lerp(sb.tiltZ, targetTiltZ, k);
        sb.tiltX = THREE.MathUtils.lerp(sb.tiltX, targetTiltX, k);
        sb.lagYaw = THREE.MathUtils.lerp(sb.lagYaw, targetLagYaw, k);

        groupRef.current.position.y = Math.sin(t * 0.92) * 0.011 + sb.flare * 0.16;
        groupRef.current.rotation.y = Math.sin(t * 0.36) * 0.038 + sb.lagYaw;
        groupRef.current.rotation.z = sb.tiltZ + Math.sin(t * 0.62) * 0.01;
        groupRef.current.rotation.x = sb.tiltX + Math.cos(t * 0.48) * 0.008;
      } else {
        const k = Math.min(1, delta * 6);
        groupRef.current.position.y = THREE.MathUtils.lerp(groupRef.current.position.y, 0, k);
        groupRef.current.rotation.y = THREE.MathUtils.lerp(groupRef.current.rotation.y, 0, k);
        groupRef.current.rotation.z = THREE.MathUtils.lerp(groupRef.current.rotation.z, 0, k);
        groupRef.current.rotation.x = THREE.MathUtils.lerp(groupRef.current.rotation.x, 0, k);
      }
    }

    // 6. Déformation soft-body multi-zones + recalcul des normales pour accrocher la lumière
    if (deformableRef.current.length > 0) {
      sb.frameIndex += 1;
      const mobileThrottle = isMobileRef.current ? sb.frameIndex % 2 === 0 : true;
      const motionActive =
        sb.waveEnergy > 0.006 ||
        Math.abs(sb.swayX) > 0.002 ||
        Math.abs(sb.swayZ) > 0.002 ||
        Math.abs(sb.sleeveLX) > 0.002 ||
        Math.abs(sb.sleeveRX) > 0.002 ||
        sb.flare > 0.002;

      if (shouldAnimate) {
        const ambientAmp = 0.0135 * dyn.softness;
        const waveScale = 0.028 * dyn.softness;
        const shouldRecompute = motionActive ? mobileThrottle : sb.frameIndex % 3 === 0;
        sb.rippleActive = applySoftBodyCloth(
          deformableRef.current,
          sb,
          t,
          ambientAmp,
          waveScale,
          shouldRecompute,
        );
      } else if (sb.rippleActive) {
        const relax = Math.min(1, delta * 8);
        sb.rippleActive = relaxSoftBodyVertices(deformableRef.current, relax, mobileThrottle);
      }
    }
  });

  return (
    <group ref={groupRef} scale={scale}>
      <primitive object={clonedScene} />
    </group>
  );
}
