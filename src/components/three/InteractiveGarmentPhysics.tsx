"use client";

import { useCallback, useEffect, useMemo, useRef } from "react";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import type { FabricType } from "@/types";
import {
  FABRIC_PBR_PROFILES,
  createFabricPhysicalMaterial,
} from "@/lib/three/textures";
import { disposeObject3D, prefersReducedMotion } from "@/lib/three/presets";

export type InspectInteractionMode = "rotate" | "move" | "shake";

export interface InteractiveGarmentBounds {
  width: number;
  height: number;
  depth: number;
  radius: number;
  baseDistance: number;
  center: [number, number, number];
}

export interface InteractiveGarmentPhysicsProps {
  glbUrl: string;
  fabricType: FabricType;
  colorHex: string;
  scale?: number;
  yOffset?: number;
  interactionMode: InspectInteractionMode;
  /** Incrémenter ce compteur déclenche immédiatement une impulsion de secousse. */
  shakeImpulseTrigger?: number;
  /** Incrémenter ce compteur ramène proprement position, angle et inertie à l'origine. */
  resetTrigger?: number;
  animateFabric?: boolean;
  onBoundsReady?: (bounds: InteractiveGarmentBounds) => void;
  onDragStateChange?: (isDragging: boolean) => void;
  onUserInteract?: () => void;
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

interface PhysicsState {
  // Position de translation X/Y relative à l'origine
  posX: number;
  posY: number;
  velX: number;
  velY: number;
  targetX: number;
  targetY: number;

  // Rotation pendulaire et inertielle autour du pivot d'épaule/buste
  rotX: number;
  rotY: number;
  rotZ: number;
  angVelX: number;
  angVelY: number;
  angVelZ: number;

  // Courbure retardée torse/ourlet (soft-body quadratic/cubic bend)
  bendX: number;
  bendZ: number;
  velBendX: number;
  velBendZ: number;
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

  // Suivi automatique de la vitesse angulaire caméra (fonctionne en mode rotate sans prop externe)
  camReady: boolean;
  prevCamAz: number;
  prevCamPol: number;
  camVelAz: number;
  camVelPol: number;

  // Énergie et phases de secousse / vagues descendantes multi-fréquence
  shakeEnergy: number;
  shakePhaseA: number;
  shakePhaseB: number;
  shakePhaseC: number;
  shakeDirX: number;
  shakeDirY: number;
  lastShakeImpulse: number;
  lastResetTrigger: number;

  // État d'ondulation vertex + compteur normals mobile
  frameIndex: number;
  rippleActive: boolean;
  elapsed: number;
}

/**
 * Calibrage soft-body réaliste par matière : fluidité, amplitude de vagues et amortissement.
 */
function getInspectClothDynamics(fabricType: FabricType): {
  softness: number;
  damping: number;
  stiffness: number;
  waveSpeed: number;
} {
  switch (fabricType) {
    case "silk":
      return { softness: 1.42, damping: 3.0, stiffness: 21, waveSpeed: 7.4 };
    case "linen":
      return { softness: 1.18, damping: 3.5, stiffness: 24, waveSpeed: 6.3 };
    case "cashmere":
      return { softness: 1.12, damping: 3.9, stiffness: 26, waveSpeed: 5.5 };
    case "cotton":
      return { softness: 1.0, damping: 4.1, stiffness: 28, waveSpeed: 5.2 };
    case "wool":
      return { softness: 0.96, damping: 4.4, stiffness: 27, waveSpeed: 4.8 };
    case "denim":
      return { softness: 0.92, damping: 4.1, stiffness: 29, waveSpeed: 5.0 };
    case "polyester":
      return { softness: 1.08, damping: 3.8, stiffness: 30, waveSpeed: 6.0 };
    case "leather":
    default:
      return { softness: 0.74, damping: 5.6, stiffness: 37, waveSpeed: 4.6 };
  }
}

interface DragState {
  active: boolean;
  pointerId: number;
  lastClientX: number;
  lastClientY: number;
  lastTime: number;
  grabOffsetX: number;
  grabOffsetY: number;
  lastWorldX: number;
  lastWorldY: number;
  smoothedSpeed: number;
}

/**
 * Classifie chaque mesh du fichier `.glb` selon les conventions WEARHOUSE_229
 * (`fabric_*`, `hardware_*`, `lining`, `trim`).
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
 * Applique en direct la déformation soft-body multi-zones (torse courbé en S,
 * manches gauche/droite indépendantes, évasement centrifuge, vagues descendantes
 * et recalcul des normales pour accrocher la lumière sur chaque pli mou).
 */
function updateFabricVertices(
  records: DeformableMeshRecord[],
  p: PhysicsState,
  t: number,
  drapeAmp: number,
  shakeAmp: number,
  recomputeNormals: boolean,
): boolean {
  let anyChanged = false;
  const lagX = THREE.MathUtils.clamp(-p.velX * 0.016, -0.075, 0.075);
  const lagY = THREE.MathUtils.clamp(-p.velY * 0.011, -0.045, 0.045);
  const flare = p.flare;

  for (let r = 0; r < records.length; r += 1) {
    const rec = records[r];
    const pos = rec.mesh.geometry.attributes.position as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    const base = rec.basePositions;
    const invH = 1 / rec.height;
    const invW = 1 / rec.halfWidth;
    const cx = rec.centerX;
    const shoulderT = rec.shoulderThreshold;
    let meshChanged = false;

    const count = pos.count;
    for (let v = 0; v < count; v += 1) {
      const i = v * 3;
      const bx = base[i];
      const by = base[i + 1];
      const bz = base[i + 2];

      const lx = bx - cx;
      const absX = Math.abs(lx);
      const isLeft = lx < 0;

      // Ancrage souple aux épaules/col (0), courbe quadratique-cubique maximale vers l'ourlet
      const hNorm = Math.min(1, Math.max(0, (by - rec.minY) * invH));
      const drop = 1 - hNorm;
      const bend = drop * drop * (0.45 + 0.55 * drop);
      const waveMask = Math.pow(drop, 1.3);
      const edgeNorm = Math.min(1, absX * invW);
      const weight = Math.min(1.38, waveMask + edgeNorm * waveMask * 0.42);
      const sleeveBlend = Math.min(
        1,
        Math.max(0, (absX - shoulderT) / Math.max(0.08, rec.halfWidth - shoulderT)),
      );

      if (weight > 0.006 || bend > 0.004) {
        const sleeveX = isLeft ? p.sleeveLX : p.sleeveRX;
        const sleeveZ = isLeft ? p.sleeveLZ : p.sleeveRZ;

        // 1. Retard quadratique/cubique torse + pendules asymétriques manches gauche/droite
        let dx = p.bendX * bend + sleeveX * sleeveBlend * (0.48 + 0.8 * drop);
        let dz = p.bendZ * bend + sleeveZ * sleeveBlend * (0.48 + 0.8 * drop);
        let dy = 0;

        // 2. Courbure en S subtile selon la vitesse latérale et de rotation
        const sCurve = Math.sin(drop * Math.PI * 1.15);
        dz += p.bendX * sCurve * lx * 1.35;
        dx -= p.bendZ * sCurve * bz * 0.95;

        // 3. Évasement centrifuge doux (en rotation ou secousse vive)
        if (flare > 0.0002) {
          const rLen = Math.hypot(lx, bz);
          if (rLen > 0.02) {
            const invR = 1 / rLen;
            const flareAmt = flare * (0.35 + 0.9 * waveMask) * (1 + sleeveBlend * 0.48);
            dx += lx * invR * flareAmt;
            dz += bz * invR * flareAmt;
            dy += flareAmt * 0.28;
          }
        }

        // 4. Courant d'air organique au repos (jamais figé comme du plastique)
        if (drapeAmp > 0.0001) {
          const breeze1 = Math.sin(t * 1.32 - by * 3.5 + bz * 2.2 + (isLeft ? 0.0 : 0.75));
          const breeze2 = Math.cos(t * 1.02 + lx * 4.4 - by * 2.8);
          const breeze3 = Math.sin(t * 2.05 + by * 5.8 - lx * 3.0) * 0.28;
          dx += (breeze1 * 0.72 + breeze3) * drapeAmp * waveMask * (1 + edgeNorm * 0.4);
          dz += (breeze2 * 0.95 + breeze1 * 0.32 + breeze3) * drapeAmp * 1.24 * waveMask * (1 + edgeNorm * 0.4);
          dy += breeze2 * drapeAmp * 0.22 * waveMask;
        }

        // 5. Ondes progressives multi-fréquence descendant du col vers l'ourlet
        if (shakeAmp > 0.0001) {
          const wave1 = Math.sin(p.shakePhaseA - by * 6.0 + lx * 4.1);
          const wave2 = Math.cos(p.shakePhaseB - by * 9.2 + bz * 5.4) * 0.56;
          const wave3 = Math.sin(p.shakePhaseA * 1.62 + absX * 7.8 - by * 4.6) * 0.34;
          const sleeveWhip = 1 + sleeveBlend * 0.48;

          dx += (wave1 * 0.64 + wave3 * 0.52 + p.shakeDirX * wave2 * 0.42) * shakeAmp * weight * sleeveWhip;
          dy += (wave2 * 0.36 - Math.abs(wave1) * 0.18) * shakeAmp * waveMask;
          dz += (wave1 * 0.95 + wave2 * 0.72 + wave3 * 0.4) * shakeAmp * 1.24 * weight * sleeveWhip;
        }

        // 6. Traînée directe lors d'un déplacement X/Y rapide
        dx += lagX * weight;
        dy += lagY * waveMask * 0.7;
        dz += Math.sin(lx * 2.8) * lagX * 0.36 * weight;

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

/**
 * Ramène progressivement les sommets du tissu à leur tombé d'origine.
 */
function relaxFabricVertices(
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

      if (
        Math.abs(dx) > 0.00012 ||
        Math.abs(dy) > 0.00012 ||
        Math.abs(dz) > 0.00012
      ) {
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
 * Précharge sélectivement un modèle `.glb` dans le cache `useGLTF`.
 */
export function preloadInspectGarmentGLB(glbUrl: string): void {
  if (!glbUrl) return;
  try {
    useGLTF.preload(glbUrl);
  } catch {
    // Préchargement silencieux
  }
}

export function InteractiveGarmentPhysics({
  glbUrl,
  fabricType,
  colorHex,
  scale = 1,
  yOffset = 0,
  interactionMode,
  shakeImpulseTrigger = 0,
  resetTrigger = 0,
  animateFabric = true,
  onBoundsReady,
  onDragStateChange,
  onUserInteract,
}: InteractiveGarmentPhysicsProps) {
  const { gl, camera } = useThree();
  const pivotRef = useRef<THREE.Group>(null);
  const gltf = useGLTF(glbUrl);

  const fabricMaterialsRef = useRef<THREE.MeshPhysicalMaterial[]>([]);
  const liningMaterialsRef = useRef<THREE.MeshPhysicalMaterial[]>([]);
  const trimMaterialsRef = useRef<THREE.MeshPhysicalMaterial[]>([]);
  const deformableRef = useRef<DeformableMeshRecord[]>([]);

  // Couleurs pré-allouées (zéro GC dans useFrame)
  const targetColorRef = useRef(new THREE.Color(colorHex));
  const warmWhiteRef = useRef(new THREE.Color("#F5F2EC"));
  const scratchColorRef = useRef(new THREE.Color());

  // Objets mathématiques pré-alloués pour le raycast/plane drag
  const dragPlaneRef = useRef(new THREE.Plane());
  const planeNormalRef = useRef(new THREE.Vector3());
  const planePointRef = useRef(new THREE.Vector3());
  const raycasterRef = useRef(new THREE.Raycaster());
  const ndcRef = useRef(new THREE.Vector2());
  const hitPointRef = useRef(new THREE.Vector3());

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

  // Suivi dynamique de prefers-reduced-motion + détection mobile pour throttle normales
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

  // État physique mutable (zéro re-render React pendant l'animation)
  const physicsRef = useRef<PhysicsState>({
    posX: 0,
    posY: 0,
    velX: 0,
    velY: 0,
    targetX: 0,
    targetY: 0,

    rotX: 0,
    rotY: 0,
    rotZ: 0,
    angVelX: 0,
    angVelY: 0,
    angVelZ: 0,

    bendX: 0,
    bendZ: 0,
    velBendX: 0,
    velBendZ: 0,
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

    camReady: false,
    prevCamAz: 0,
    prevCamPol: 0,
    camVelAz: 0,
    camVelPol: 0,

    shakeEnergy: 0,
    shakePhaseA: 0,
    shakePhaseB: 1.4,
    shakePhaseC: 2.7,
    shakeDirX: 1,
    shakeDirY: 0.4,
    lastShakeImpulse: shakeImpulseTrigger,
    lastResetTrigger: resetTrigger,

    frameIndex: 0,
    rippleActive: false,
    elapsed: 0,
  });

  const dragRef = useRef<DragState>({
    active: false,
    pointerId: -1,
    lastClientX: 0,
    lastClientY: 0,
    lastTime: 0,
    grabOffsetX: 0,
    grabOffsetY: 0,
    lastWorldX: 0,
    lastWorldY: 0,
    smoothedSpeed: 0,
  });

  // Clone isolé du graphe glTF + géométries clonées pour déformation sans effet de bord
  const { clonedScene, bounds, pivotY } = useMemo(() => {
    const root = gltf.scene.clone(true);
    const maxAnisotropy = Math.min(gl.capabilities.getMaxAnisotropy(), 4);

    root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;

      mesh.geometry = mesh.geometry.clone();
      mesh.castShadow = true;
      mesh.receiveShadow = true;

      if (!mesh.geometry.attributes.normal) {
        mesh.geometry.computeVertexNormals();
      }

      const role = classifyMesh(mesh);
      if (role.isHardware) {
        const src = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
        if (src && "clone" in src) {
          const hw = src.clone() as THREE.MeshStandardMaterial;
          hw.envMapIntensity = 1.65;
          hw.needsUpdate = true;
          mesh.material = hw;
        }
      }
      mesh.userData.maxAnisotropy = maxAnisotropy;
    });

    root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    // Centre localement X/Z et positionne le point de pivot vers les épaules/haut du buste
    // afin que le balancement et les secousses paraissent suspendus et naturels.
    const computedHeight = Math.max(size.y * scale, 0.4);
    const computedWidth = Math.max(size.x * scale, 0.3);
    const computedDepth = Math.max(size.z * scale, 0.2);
    const pivotHeightLocal = size.y * 0.58;
    const pivotHeightWorld = computedHeight * 0.58;

    root.position.set(
      -center.x,
      -box.min.y - pivotHeightLocal + yOffset / Math.max(scale, 0.001),
      -center.z,
    );
    root.updateMatrixWorld(true);

    const sphere = new THREE.Sphere();
    box.getBoundingSphere(sphere);
    const maxDim = Math.max(computedHeight, computedWidth * 1.15);
    const baseDistance = Math.max(maxDim * 1.9, 1.48);

    const computedBounds: InteractiveGarmentBounds = {
      width: computedWidth,
      height: computedHeight,
      depth: computedDepth,
      radius: sphere.radius * scale,
      baseDistance,
      center: [0, computedHeight * 0.5, 0],
    };

    return {
      clonedScene: root,
      bounds: computedBounds,
      pivotY: pivotHeightWorld,
    };
  }, [gltf.scene, gl, scale, yOffset]);

  // Enregistre les sommets des meshes tissu déformables (garde-fou perf mobile)
  useEffect(() => {
    const records: DeformableMeshRecord[] = [];
    clonedScene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      const role = classifyMesh(mesh);
      if (role.isHardware || role.isTrim) return;

      const pos = mesh.geometry.attributes.position as THREE.BufferAttribute | undefined;
      if (!pos || pos.count > 22000) return;

      const box = new THREE.Box3().setFromBufferAttribute(pos);
      const height = Math.max(box.max.y - box.min.y, 0.1);
      const halfWidth = Math.max((box.max.x - box.min.x) * 0.5, 0.12);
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

  // Informe le wrapper des dimensions dès que le modèle est prêt
  useEffect(() => {
    onBoundsReady?.(bounds);
  }, [bounds, onBoundsReady]);

  // Applique les matériaux PBR textiles uniquement lors du changement de `fabricType`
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
      for (const mat of created) {
        mat.dispose();
      }
    };
    // colorHex est interpolé en temps réel dans useFrame sans recréer les textures GPU
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clonedScene, fabricType, gl]);

  // Met à jour la couleur cible temps réel
  useEffect(() => {
    targetColorRef.current.set(colorHex);
  }, [colorHex]);

  // Nettoyage mémoire GPU complet au démontage ou changement de `.glb`
  useEffect(() => {
    return () => {
      disposeObject3D(clonedScene, { preserveCachedTextures: true });
    };
  }, [clonedScene]);

  // Déclenche une impulsion physique multi-fréquence quand `shakeImpulseTrigger` augmente
  useEffect(() => {
    const p = physicsRef.current;
    if (shakeImpulseTrigger === p.lastShakeImpulse) return;
    p.lastShakeImpulse = shakeImpulseTrigger;
    if (shakeImpulseTrigger <= 0) return;

    const rmScale = reducedMotionRef.current ? 0.14 : 1.0;
    const sign = shakeImpulseTrigger % 2 === 0 ? 1 : -1;

    p.shakeEnergy = Math.min(1.45, Math.max(p.shakeEnergy, 0) + 1.05 * rmScale);
    p.shakeDirX = sign;
    p.shakeDirY = (shakeImpulseTrigger % 3 === 0 ? -1 : 1) * 0.55;
    p.rippleActive = true;

    // Impulsion cinétique initiale (tanguage, lacet, secousse latérale et verticale)
    p.velX += sign * 2.15 * rmScale;
    p.velY += 1.35 * rmScale;
    p.angVelZ += -sign * 4.4 * rmScale;
    p.angVelY += sign * 3.1 * rmScale;
    p.angVelX += 2.6 * rmScale;
  }, [shakeImpulseTrigger]);

  // Réinitialise proprement la position, l'angle et l'inertie
  useEffect(() => {
    const p = physicsRef.current;
    if (resetTrigger === p.lastResetTrigger) return;
    p.lastResetTrigger = resetTrigger;
    if (resetTrigger <= 0) return;

    p.targetX = 0;
    p.targetY = 0;
    p.velX *= 0.2;
    p.velY *= 0.2;
    p.angVelX *= 0.15;
    p.angVelY *= 0.15;
    p.angVelZ *= 0.15;
    p.shakeEnergy = 0;
  }, [resetTrigger]);

  // Projette les coordonnées client sur le plan face caméra passant par le pivot de l'habit
  const projectPointerToPlane = useCallback(
    (clientX: number, clientY: number, out: THREE.Vector3): boolean => {
      const rect = gl.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return false;

      const ndc = ndcRef.current;
      ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;

      const raycaster = raycasterRef.current;
      raycaster.setFromCamera(ndc, camera);
      const hit = raycaster.ray.intersectPlane(dragPlaneRef.current, out);
      return hit !== null;
    },
    [camera, gl],
  );

  // Listeners globaux pointermove / pointerup pendant un glisser actif (desktop + tactile)
  const endDrag = useCallback(() => {
    if (!dragRef.current.active) return;
    const pointerId = dragRef.current.pointerId;
    dragRef.current.active = false;
    dragRef.current.pointerId = -1;
    dragRef.current.smoothedSpeed = 0;

    if (
      pointerId >= 0 &&
      typeof gl.domElement.hasPointerCapture === "function" &&
      gl.domElement.hasPointerCapture(pointerId)
    ) {
      try {
        gl.domElement.releasePointerCapture(pointerId);
      } catch {
        // Ignore les erreurs silencieuses de release
      }
    }
    onDragStateChangeRef.current?.(false);
  }, [gl]);

  useEffect(() => {
    const dom = gl.domElement;

    const handlePointerMove = (e: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag.active || e.pointerId !== drag.pointerId) return;

      const mode = modeRef.current;
      if (mode === "rotate") {
        endDrag();
        return;
      }

      const now = performance.now();
      const dt = Math.max(0.004, Math.min(0.05, (now - drag.lastTime) / 1000));
      const p = physicsRef.current;
      const hit = hitPointRef.current;

      if (!projectPointerToPlane(e.clientX, e.clientY, hit)) return;

      const worldX = hit.x;
      const worldY = hit.y;
      const moveDX = worldX - drag.lastWorldX;
      const moveDY = worldY - drag.lastWorldY;
      const instVelX = THREE.MathUtils.clamp(moveDX / dt, -14, 14);
      const instVelY = THREE.MathUtils.clamp(moveDY / dt, -14, 14);
      const speed = Math.hypot(instVelX, instVelY);

      drag.smoothedSpeed = drag.smoothedSpeed * 0.65 + speed * 0.35;
      drag.lastWorldX = worldX;
      drag.lastWorldY = worldY;
      drag.lastClientX = e.clientX;
      drag.lastClientY = e.clientY;
      drag.lastTime = now;

      const maxX = Math.max(bounds.width * 1.45, 1.15);
      const maxY = Math.max(bounds.height * 0.68, 0.58);
      const minY = -0.14;

      if (mode === "move") {
        p.targetX = THREE.MathUtils.clamp(worldX + drag.grabOffsetX, -maxX, maxX);
        p.targetY = THREE.MathUtils.clamp(worldY + drag.grabOffsetY, minY, maxY);

        // Balancement d'inertie immédiat lié à la vitesse du déplacement
        const rmScale = reducedMotionRef.current ? 0.2 : 1.0;
        p.angVelZ = THREE.MathUtils.clamp(p.angVelZ - instVelX * 0.14 * rmScale, -6, 6);
        p.angVelX = THREE.MathUtils.clamp(p.angVelX + instVelY * 0.1 * rmScale, -4.5, 4.5);
        p.angVelY = THREE.MathUtils.clamp(p.angVelY + instVelX * 0.08 * rmScale, -4.5, 4.5);

        if (speed > 1.8 && !reducedMotionRef.current) {
          p.shakeEnergy = Math.min(0.68, p.shakeEnergy + (speed - 1.8) * 0.018);
          p.rippleActive = true;
        }
      } else if (mode === "shake") {
        const rmScale = reducedMotionRef.current ? 0.16 : 1.0;
        // Secousse directe : suit souplement le mouvement et amplifie l'énergie oscillatoire
        p.targetX = THREE.MathUtils.clamp((worldX + drag.grabOffsetX) * 0.48, -maxX * 0.45, maxX * 0.45);
        p.targetY = THREE.MathUtils.clamp((worldY + drag.grabOffsetY) * 0.36, -0.16, maxY * 0.45);

        const energyBoost = Math.min(0.32, (drag.smoothedSpeed * 0.048) * rmScale);
        p.shakeEnergy = Math.min(1.45, p.shakeEnergy + energyBoost);
        p.rippleActive = true;

        if (Math.abs(moveDX) > 0.002) {
          p.shakeDirX = moveDX > 0 ? 1 : -1;
        }
        p.velX += instVelX * 0.22 * rmScale;
        p.velY += instVelY * 0.16 * rmScale;
        p.angVelZ -= instVelX * 0.34 * rmScale;
        p.angVelY += instVelX * 0.24 * rmScale;
        p.angVelX += instVelY * 0.22 * rmScale;
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (dragRef.current.active && e.pointerId === dragRef.current.pointerId) {
        // En mode shake, relâcher recentre l'habit naturellement tout en conservant le rebond !
        if (modeRef.current === "shake") {
          physicsRef.current.targetX = 0;
          physicsRef.current.targetY = 0;
        }
        endDrag();
      }
    };

    const handlePointerCancel = (e: PointerEvent) => {
      if (dragRef.current.active && e.pointerId === dragRef.current.pointerId) {
        if (modeRef.current === "shake") {
          physicsRef.current.targetX = 0;
          physicsRef.current.targetY = 0;
        }
        endDrag();
      }
    };

    dom.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerCancel);

    return () => {
      dom.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerCancel);
      endDrag();
    };
  }, [bounds.height, bounds.width, endDrag, gl, projectPointerToPlane]);

  // Démarrage du glisser sur l'habit (uniquement en mode `move` ou `shake`)
  const handleGarmentPointerDown = useCallback(
    (e: ThreeEvent<PointerEvent>) => {
      const mode = modeRef.current;
      onUserInteractRef.current?.();
      if (mode === "rotate") return;

      e.stopPropagation();

      const p = physicsRef.current;
      const normal = planeNormalRef.current;
      camera.getWorldDirection(normal).negate().normalize();
      planePointRef.current.set(p.posX, pivotY + p.posY, 0);
      dragPlaneRef.current.setFromNormalAndCoplanarPoint(normal, planePointRef.current);

      const hit = hitPointRef.current;
      if (!projectPointerToPlane(e.clientX, e.clientY, hit)) return;

      dragRef.current = {
        active: true,
        pointerId: e.pointerId,
        lastClientX: e.clientX,
        lastClientY: e.clientY,
        lastTime: performance.now(),
        grabOffsetX: p.posX - hit.x,
        grabOffsetY: p.posY - hit.y,
        lastWorldX: hit.x,
        lastWorldY: hit.y,
        smoothedSpeed: 0,
      };

      if (typeof gl.domElement.setPointerCapture === "function") {
        try {
          gl.domElement.setPointerCapture(e.pointerId);
        } catch {
          // Ignore les erreurs silencieuses iOS
        }
      }

      if (mode === "shake") {
        const rmScale = reducedMotionRef.current ? 0.14 : 1.0;
        p.shakeEnergy = Math.min(1.45, Math.max(p.shakeEnergy, 0.35 * rmScale));
        p.angVelZ += (Math.random() > 0.5 ? 1 : -1) * 1.4 * rmScale;
        p.rippleActive = true;
      }

      onDragStateChangeRef.current?.(true);
    },
    [camera, gl, pivotY, projectPointerToPlane],
  );

  // Boucle temps réel sans allocation GC : couleur + ressort-amortisseur + ripple vertex
  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.04);
    const p = physicsRef.current;
    p.elapsed += delta;
    const t = p.elapsed;

    // 1. Interpolation fluide de la couleur PBR tissu
    const profile = FABRIC_PBR_PROFILES[fabricType] ?? FABRIC_PBR_PROFILES.cotton;
    const colorAlpha = Math.min(1, delta * 9);
    const target = targetColorRef.current;
    const warmWhite = warmWhiteRef.current;
    const scratch = scratchColorRef.current;

    for (let i = 0; i < fabricMaterialsRef.current.length; i += 1) {
      const m = fabricMaterialsRef.current[i];
      m.color.lerp(target, colorAlpha);
      if (m.sheenColor) {
        scratch.copy(m.color).lerp(warmWhite, profile.sheenTintMix);
        m.sheenColor.copy(scratch);
      }
    }
    scratch.copy(target).multiplyScalar(0.68);
    for (let i = 0; i < liningMaterialsRef.current.length; i += 1) {
      liningMaterialsRef.current[i].color.lerp(scratch, colorAlpha);
    }
    scratch.copy(target).multiplyScalar(0.92);
    for (let i = 0; i < trimMaterialsRef.current.length; i += 1) {
      trimMaterialsRef.current[i].color.lerp(scratch, colorAlpha);
    }

    // 2. Suivi de la vitesse angulaire caméra (pour rendre l'habit souple même en mode rotate)
    const isReduced = reducedMotionRef.current;
    const isDragging = dragRef.current.active;
    const dyn = getInspectClothDynamics(fabricType);

    const camX = camera.position.x;
    const camY = camera.position.y - pivotY;
    const camZ = camera.position.z;
    const camAz = Math.atan2(camX, camZ);
    const camHoriz = Math.max(0.001, Math.hypot(camX, camZ));
    const camPol = Math.atan2(camHoriz, camY);
    if (!p.camReady) {
      p.camReady = true;
      p.prevCamAz = camAz;
      p.prevCamPol = camPol;
    } else if (delta > 0.0005) {
      const dAz = Math.atan2(Math.sin(camAz - p.prevCamAz), Math.cos(camAz - p.prevCamAz));
      const dPol = camPol - p.prevCamPol;
      const smooth = 1 - Math.exp(-delta * 13);
      p.camVelAz = THREE.MathUtils.lerp(
        p.camVelAz,
        THREE.MathUtils.clamp(dAz / delta, -9, 9),
        smooth,
      );
      p.camVelPol = THREE.MathUtils.lerp(
        p.camVelPol,
        THREE.MathUtils.clamp(dPol / delta, -5, 5),
        smooth,
      );
      p.prevCamAz = camAz;
      p.prevCamPol = camPol;
    }
    const camSpeed = Math.hypot(p.camVelAz, p.camVelPol);

    // 3. Décroissance de l'énergie de secousse / vagues & oscillateurs multi-fréquence
    const dampingRate = isDragging ? 1.35 : 1.72;
    p.shakeEnergy *= Math.exp(-delta * dampingRate);
    if (!isReduced && camSpeed > 0.15) {
      p.shakeEnergy = Math.min(
        1.15,
        Math.max(p.shakeEnergy, p.shakeEnergy + camSpeed * 0.22 * dyn.softness * delta),
      );
    }
    if (p.shakeEnergy < 0.002) {
      p.shakeEnergy = 0;
    }

    if (p.shakeEnergy > 0) {
      p.shakePhaseA += delta * (12.5 + p.shakeEnergy * 4.5 + dyn.waveSpeed * 0.5);
      p.shakePhaseB += delta * (18.2 + p.shakeEnergy * 5.2 + dyn.waveSpeed * 0.6);
      p.shakePhaseC += delta * (9.0 + p.shakeEnergy * 2.8);
    }

    // 4. Moteur ressort-amortisseur (translation X/Y)
    const kPos = isDragging && modeRef.current === "move" ? 165 : 54;
    const cPos = isDragging && modeRef.current === "move" ? 19 : 7.8;

    const shakeForceX =
      p.shakeEnergy > 0
        ? (Math.sin(p.shakePhaseA) * 5.4 + Math.cos(p.shakePhaseC) * 2.8) * p.shakeEnergy * (modeRef.current === "rotate" ? 0.3 : 1)
        : 0;
    const shakeForceY =
      p.shakeEnergy > 0
        ? (Math.sin(p.shakePhaseB * 0.85) * 3.1 + Math.cos(p.shakePhaseA * 0.7) * 1.4) * p.shakeEnergy * (modeRef.current === "rotate" ? 0.24 : 1)
        : 0;

    const accX = kPos * (p.targetX - p.posX) - cPos * p.velX + shakeForceX;
    const accY = kPos * (p.targetY - p.posY) - cPos * p.velY + shakeForceY;
    p.velX += accX * delta;
    p.velY += accY * delta;
    p.posX += p.velX * delta;
    p.posY += p.velY * delta;

    // 5. Moteur ressort-amortisseur (rotation pendulaire X/Y/Z couplée à l'inertie linéaire & rotation caméra)
    const kRot = 40;
    const cRot = 5.6;

    const inertiaTargetZ = THREE.MathUtils.clamp((-p.velX * 0.1 - p.camVelAz * 0.042) * dyn.softness, -0.36, 0.36);
    const inertiaTargetX = THREE.MathUtils.clamp((p.velY * 0.07 + p.camVelPol * 0.032) * dyn.softness, -0.24, 0.24);
    const inertiaTargetY = THREE.MathUtils.clamp((p.velX * 0.08 - p.camVelAz * 0.055) * dyn.softness, -0.3, 0.3);

    const rotTorqueScale = modeRef.current === "rotate" ? 0.35 : 1;
    const shakeTorqueX =
      p.shakeEnergy > 0
        ? (Math.cos(p.shakePhaseC * 1.15) * 6.2 + Math.sin(p.shakePhaseB * 0.75) * 3.4) * p.shakeEnergy * rotTorqueScale
        : 0;
    const shakeTorqueY =
      p.shakeEnergy > 0
        ? (Math.sin(p.shakePhaseA * 0.78) * 7.8 + Math.cos(p.shakePhaseB * 0.55) * 3.2) * p.shakeEnergy * rotTorqueScale
        : 0;
    const shakeTorqueZ =
      p.shakeEnergy > 0
        ? (Math.sin(p.shakePhaseA * 1.05) * 8.6 + Math.cos(p.shakePhaseC * 1.35) * 3.9) * p.shakeEnergy * rotTorqueScale
        : 0;

    const angAccX = kRot * (inertiaTargetX - p.rotX) - cRot * p.angVelX + shakeTorqueX;
    const angAccY = kRot * (inertiaTargetY - p.rotY) - cRot * p.angVelY + shakeTorqueY;
    const angAccZ = kRot * (inertiaTargetZ - p.rotZ) - cRot * p.angVelZ + shakeTorqueZ;

    p.angVelX += angAccX * delta;
    p.angVelY += angAccY * delta;
    p.angVelZ += angAccZ * delta;
    p.rotX += p.angVelX * delta;
    p.rotY += p.angVelY * delta;
    p.rotZ += p.angVelZ * delta;

    // 6. Soft-body multi-zones : retard quadratique torse + pendules asymétriques manches + force centrifuge
    const bendTargetX = THREE.MathUtils.clamp((-p.velX * 0.036 + p.camVelAz * 0.038) * dyn.softness, -0.17, 0.17);
    const bendTargetZ = THREE.MathUtils.clamp((-p.velY * 0.025 - p.camVelPol * 0.036 + Math.abs(p.camVelAz) * 0.014) * dyn.softness, -0.14, 0.14);

    p.velBendX += (dyn.stiffness * (bendTargetX - p.bendX) - dyn.damping * p.velBendX) * delta;
    p.velBendZ += (dyn.stiffness * (bendTargetZ - p.bendZ) - dyn.damping * p.velBendZ) * delta;
    p.bendX += p.velBendX * delta;
    p.bendZ += p.velBendZ * delta;

    const flareTarget = !isReduced
      ? Math.min(0.088, (Math.abs(p.camVelAz) * 0.016 + Math.hypot(p.velX, p.velY) * 0.008 + p.shakeEnergy * 0.036) * dyn.softness)
      : 0;
    p.velFlare += (24 * (flareTarget - p.flare) - 4.2 * p.velFlare) * delta;
    p.flare = Math.max(0, p.flare + p.velFlare * delta);

    const sleeveDriveLX = THREE.MathUtils.clamp((bendTargetX * 1.35 + p.shakeEnergy * Math.sin(p.shakePhaseA * 0.9) * 0.045), -0.2, 0.2);
    const sleeveDriveLZ = THREE.MathUtils.clamp((bendTargetZ * 1.25 + p.camVelAz * 0.025 + p.shakeEnergy * Math.cos(p.shakePhaseB * 0.72) * 0.05), -0.18, 0.18);
    const sleeveDriveRX = THREE.MathUtils.clamp((bendTargetX * 1.28 - p.shakeEnergy * Math.cos(p.shakePhaseA * 0.85) * 0.048), -0.2, 0.2);
    const sleeveDriveRZ = THREE.MathUtils.clamp((bendTargetZ * 1.18 - p.camVelAz * 0.028 + p.shakeEnergy * Math.sin(p.shakePhaseB * 0.68) * 0.052), -0.18, 0.18);

    // Manche gauche et manche droite oscillent à des fréquences propres légèrement distinctes
    p.velSleeveLX += ((dyn.stiffness * 0.84) * (sleeveDriveLX - p.sleeveLX) - (dyn.damping * 0.78) * p.velSleeveLX) * delta;
    p.velSleeveLZ += ((dyn.stiffness * 0.82) * (sleeveDriveLZ - p.sleeveLZ) - (dyn.damping * 0.76) * p.velSleeveLZ) * delta;
    p.sleeveLX += p.velSleeveLX * delta;
    p.sleeveLZ += p.velSleeveLZ * delta;

    p.velSleeveRX += ((dyn.stiffness * 1.04) * (sleeveDriveRX - p.sleeveRX) - (dyn.damping * 0.86) * p.velSleeveRX) * delta;
    p.velSleeveRZ += ((dyn.stiffness * 0.97) * (sleeveDriveRZ - p.sleeveRZ) - (dyn.damping * 0.84) * p.velSleeveRZ) * delta;
    p.sleeveRX += p.velSleeveRX * delta;
    p.sleeveRZ += p.velSleeveRZ * delta;

    // 7. Respiration éditoriale subtile (active hors reduced-motion)
    const shouldBreathe = animateFabric && !isReduced;
    const floatY = shouldBreathe ? Math.sin(t * 0.94) * 0.012 + p.flare * 0.14 : 0;
    const floatYaw = shouldBreathe ? Math.sin(t * 0.36) * 0.036 : 0;

    if (pivotRef.current) {
      pivotRef.current.position.set(p.posX, pivotY + p.posY + floatY, 0);
      pivotRef.current.rotation.set(p.rotX, p.rotY + floatYaw, p.rotZ);
    }

    // 8. Ondulation soft-body temps réel du tissu + recalcul des normales pour la lumière
    if (deformableRef.current.length > 0) {
      p.frameIndex += 1;
      const mobileThrottle = isMobileRef.current ? p.frameIndex % 2 === 0 : true;
      const drapeAmp = shouldBreathe ? 0.014 * dyn.softness : 0;
      const shakeAmp =
        p.shakeEnergy > 0
          ? p.shakeEnergy * 0.042 * dyn.softness * (isReduced ? 0.25 : 1)
          : 0;
      const activeMotion =
        shakeAmp > 0.0005 ||
        Math.hypot(p.velX, p.velY) > 0.08 ||
        Math.abs(p.bendX) > 0.002 ||
        Math.abs(p.sleeveLX) > 0.002 ||
        Math.abs(p.sleeveRX) > 0.002 ||
        p.flare > 0.002;

      if (drapeAmp > 0.0001 || activeMotion) {
        const shouldRecompute = activeMotion ? mobileThrottle : p.frameIndex % 3 === 0;
        p.rippleActive = updateFabricVertices(
          deformableRef.current,
          p,
          t,
          drapeAmp,
          shakeAmp,
          shouldRecompute,
        );
      } else if (p.rippleActive) {
        const relax = Math.min(1, delta * 9);
        p.rippleActive = relaxFabricVertices(deformableRef.current, relax, mobileThrottle);
      }
    }
  });

  // Hit-box invisible légèrement élargie pour rendre la prise tactile ultra-confortable sur mobile
  const hitWidth = Math.max(bounds.width * 1.15, 0.72) / Math.max(scale, 0.001);
  const hitHeight = Math.max(bounds.height * 1.05, 0.92) / Math.max(scale, 0.001);
  const hitDepth = Math.max(bounds.depth * 1.4, 0.48) / Math.max(scale, 0.001);

  return (
    <group
      ref={pivotRef}
      position={[0, pivotY, 0]}
      scale={scale}
      onPointerDown={handleGarmentPointerDown}
    >
      <primitive object={clonedScene} />

      {/* Volume de préhension invisible (visible=true + opacity=0 pour le raycast Three.js) */}
      {interactionMode !== "rotate" ? (
        <mesh position={[0, -0.05 * hitHeight, 0]}>
          <boxGeometry args={[hitWidth, hitHeight, hitDepth]} />
          <meshBasicMaterial
            transparent
            opacity={0}
            depthWrite={false}
            colorWrite={false}
          />
        </mesh>
      ) : null}
    </group>
  );
}
