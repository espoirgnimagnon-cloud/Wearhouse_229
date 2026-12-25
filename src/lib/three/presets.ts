/**
 * MAISON VÉLIN — Presets caméra, détection WebGL et gestion de la mémoire GPU.
 */

import * as THREE from "three";

export type CameraPresetId = "front" | "back" | "side" | "detail" | "reset";

export interface CameraPreset {
  id: CameraPresetId;
  label: string;
  shortLabel: string;
  /** Direction normalisée depuis la cible vers la caméra. */
  direction: [number, number, number];
  /** Multiplicateur de distance par rapport à la distance idéale de cadrage. */
  distanceFactor: number;
  /** Décalage vertical relatif de la cible (en fraction de la hauteur du modèle). */
  targetYRatio: number;
}

export const CAMERA_PRESETS: Record<CameraPresetId, CameraPreset> = {
  front: {
    id: "front",
    label: "Vue de face",
    shortLabel: "Face",
    direction: [0.16, 0.14, 1.0],
    distanceFactor: 1.0,
    targetYRatio: 0.5,
  },
  back: {
    id: "back",
    label: "Vue de dos",
    shortLabel: "Dos",
    direction: [-0.14, 0.14, -1.0],
    distanceFactor: 1.0,
    targetYRatio: 0.5,
  },
  side: {
    id: "side",
    label: "Vue de profil",
    shortLabel: "Profil",
    direction: [1.0, 0.12, 0.12],
    distanceFactor: 1.02,
    targetYRatio: 0.5,
  },
  detail: {
    id: "detail",
    label: "Détail matière & col",
    shortLabel: "Détail",
    direction: [0.34, 0.22, 0.9],
    distanceFactor: 0.46,
    targetYRatio: 0.72,
  },
  reset: {
    id: "reset",
    label: "Réinitialiser la vue",
    shortLabel: "Reset",
    direction: [0.22, 0.15, 0.96],
    distanceFactor: 1.0,
    targetYRatio: 0.5,
  },
};

export const CAMERA_PRESET_ORDER: readonly CameraPresetId[] = [
  "front",
  "back",
  "side",
  "detail",
  "reset",
] as const;

export interface WebGLSupportResult {
  supported: boolean;
  version: 2 | 1 | 0;
  reason?: string;
}

/**
 * Détecte proprement la disponibilité de WebGL2 / WebGL1 côté client.
 * Libère immédiatement le contexte de test pour ne pas gaspiller de slot GPU.
 */
export function detectWebGLSupport(): WebGLSupportResult {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return { supported: false, version: 0, reason: "ssr" };
  }

  try {
    const canvas = document.createElement("canvas");
    const gl2 = canvas.getContext("webgl2", { failIfMajorPerformanceCaveat: false });
    if (gl2) {
      const loseExt = gl2.getExtension("WEBGL_lose_context");
      loseExt?.loseContext();
      return { supported: true, version: 2 };
    }

    const gl1 =
      canvas.getContext("webgl", { failIfMajorPerformanceCaveat: false }) ||
      canvas.getContext("experimental-webgl");
    if (gl1) {
      const loseExt = (gl1 as WebGLRenderingContext).getExtension("WEBGL_lose_context");
      loseExt?.loseContext();
      return { supported: true, version: 1 };
    }

    return {
      supported: false,
      version: 0,
      reason: "Votre navigateur ne supporte pas WebGL ou l'accélération matérielle est désactivée.",
    };
  } catch {
    return {
      supported: false,
      version: 0,
      reason: "Impossible d'initialiser le contexte graphique WebGL.",
    };
  }
}

/**
 * Calcule la position et la cible idéales pour un preset caméra en fonction
 * de la hauteur/rayon du vêtement chargé.
 */
export function computePresetPose(
  presetId: CameraPresetId,
  options: {
    baseDistance: number;
    modelHeight: number;
    centerOffset?: [number, number, number];
  },
): { position: THREE.Vector3; target: THREE.Vector3 } {
  const preset = CAMERA_PRESETS[presetId] ?? CAMERA_PRESETS.front;
  const cx = options.centerOffset?.[0] ?? 0;
  const cz = options.centerOffset?.[2] ?? 0;
  const targetY = options.modelHeight * preset.targetYRatio;

  const target = new THREE.Vector3(cx, targetY, cz);
  const dir = new THREE.Vector3(
    preset.direction[0],
    preset.direction[1],
    preset.direction[2],
  ).normalize();
  const distance = options.baseDistance * preset.distanceFactor;
  const position = target.clone().addScaledVector(dir, distance);

  return { position, target };
}

/**
 * Libère proprement les géométries, matériaux et textures non partagés d'un Object3D.
 */
export function disposeObject3D(
  object: THREE.Object3D | null | undefined,
  options?: { preserveCachedTextures?: boolean },
): void {
  if (!object) return;
  const preserveCached = options?.preserveCachedTextures ?? true;

  object.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;

    if (mesh.geometry && typeof mesh.geometry.dispose === "function") {
      mesh.geometry.dispose();
    }

    const materials = Array.isArray(mesh.material)
      ? mesh.material
      : mesh.material
        ? [mesh.material]
        : [];

    for (const mat of materials) {
      if (!mat) continue;

      if (!preserveCached || !mat.userData?.isMaisonVelinFabric) {
        const record = mat as unknown as Record<string, unknown>;
        for (const key of Object.keys(record)) {
          const val = record[key];
          if (val instanceof THREE.Texture) {
            val.dispose();
          }
        }
      }

      if (typeof mat.dispose === "function") {
        mat.dispose();
      }
    }
  });
}

/**
 * Vérifie si l'utilisateur préfère les animations réduites (`prefers-reduced-motion`).
 */
export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
