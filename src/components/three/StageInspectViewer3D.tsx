"use client";

import {
  Component,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  ContactShadows,
  Environment,
  Lightformer,
  OrbitControls,
} from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";
import {
  Hand,
  Maximize2,
  Minimize2,
  Moon,
  Move,
  Rotate3D,
  RotateCcw,
  Sun,
  Vibrate,
} from "lucide-react";
import type { FabricType, Product3DModel } from "@/types";
import { FABRIC_LABELS } from "@/lib/constants";
import {
  CAMERA_PRESETS,
  CAMERA_PRESET_ORDER,
  type CameraPresetId,
  computePresetPose,
  detectWebGLSupport,
} from "@/lib/three/presets";
import { cn } from "@/lib/utils";
import {
  InteractiveGarmentPhysics,
  type InspectInteractionMode,
  type InteractiveGarmentBounds,
} from "./InteractiveGarmentPhysics";
import { ViewerFallback } from "./ViewerFallback";
import { WearhouseClothScene } from "./WearhouseCloth3D";

export type { InspectInteractionMode };

export interface StageInspectViewer3DProps {
  model: Product3DModel;
  productName: string;
  colorHex?: string;
  fabricType?: FabricType;
  fallbackImageUrl?: string;
  defaultTheme?: "light" | "dark";
  defaultMode?: InspectInteractionMode;
  autoRotate?: boolean;
  compact?: boolean;
  className?: string;
  onModeChange?: (mode: InspectInteractionMode) => void;
}

const MODE_HINTS: Record<InspectInteractionMode, string> = {
  rotate: "Glissez pour faire pivoter à 360°",
  move: "Attrapez et déplacez l'habit librement",
  shake: "Secouez l'habit ou cliquez sur Secouer",
};

const DEFAULT_BOUNDS: InteractiveGarmentBounds = {
  width: 0.78,
  height: 1.0,
  depth: 0.36,
  radius: 0.65,
  baseDistance: 2.02,
  center: [0, 0.5, 0],
};

/* -------------------------------------------------------------------------- */
/*                               ErrorBoundary                                */
/* -------------------------------------------------------------------------- */

interface ErrorBoundaryProps {
  fallback: ReactNode;
  resetKey: string | number;
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

class StageErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false });
    }
  }

  componentDidCatch() {
    // Fallback photographique affiché sans interrompre la navigation
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

/* -------------------------------------------------------------------------- */
/*                            Skeleton de chargement                          */
/* -------------------------------------------------------------------------- */

function StageSkeleton({
  theme,
  productName,
}: {
  theme: "light" | "dark";
  productName: string;
}) {
  const isDark = theme === "dark";
  return (
    <div
      className={cn(
        "flex h-full w-full flex-col items-center justify-center gap-4 px-6 text-center",
        isDark ? "bg-[#0F1A2B] text-slate-200" : "bg-[#E6EAF0] text-slate-600",
      )}
      role="status"
      aria-live="polite"
    >
      <div className="relative h-28 w-20">
        <div
          className={cn(
            "absolute inset-0 animate-pulse rounded-t-[40%] rounded-b-sm",
            isDark ? "bg-stone-800/90" : "bg-stone-300/75",
          )}
        />
        <div
          className={cn(
            "absolute -left-5 top-4 h-16 w-5 -rotate-6 animate-pulse rounded-sm",
            isDark ? "bg-stone-800/70" : "bg-stone-300/55",
          )}
        />
        <div
          className={cn(
            "absolute -right-5 top-4 h-16 w-5 rotate-6 animate-pulse rounded-sm",
            isDark ? "bg-stone-800/70" : "bg-stone-300/55",
          )}
        />
      </div>
      <div className="space-y-1">
        <p className="text-[10px] font-medium uppercase tracking-[0.22em]">
          Préparation de la scène 3D (.glb)
        </p>
        <p className="text-xs opacity-70">{productName}</p>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                        Scène 3D interactive interne                        */
/* -------------------------------------------------------------------------- */

interface InspectSceneProps {
  glbUrl: string;
  fabricType: FabricType;
  colorHex: string;
  scale: number;
  yOffset: number;
  studioTheme: "light" | "dark";
  interactionMode: InspectInteractionMode;
  shakeImpulseTrigger: number;
  resetTrigger: number;
  activePreset: CameraPresetId;
  presetTrigger: number;
  autoRotate: boolean;
  onModelLoaded: () => void;
  onDragStateChange: (dragging: boolean) => void;
  onUserInteract: () => void;
}

function InspectScene({
  glbUrl,
  fabricType,
  colorHex,
  scale,
  yOffset,
  studioTheme,
  interactionMode,
  shakeImpulseTrigger,
  resetTrigger,
  activePreset,
  presetTrigger,
  autoRotate,
  onModelLoaded,
  onDragStateChange,
  onUserInteract,
}: InspectSceneProps) {
  const { camera } = useThree();
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const [bounds, setBounds] = useState<InteractiveGarmentBounds>(DEFAULT_BOUNDS);

  const isTransitioningRef = useRef(false);
  const hasInitialPoseRef = useRef(false);
  const goalPosRef = useRef(new THREE.Vector3(0.42, 0.78, 2.02));
  const goalTargetRef = useRef(new THREE.Vector3(0, 0.5, 0));

  const isDark = studioTheme === "dark";
  const bgColor = isDark ? "#0F1A2B" : "#E6EAF0";

  const handleBoundsReady = useCallback(
    (computed: InteractiveGarmentBounds) => {
      setBounds(computed);
      onModelLoaded();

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

  // Réinitialise le cadrage lors du changement de fichier .glb
  useEffect(() => {
    hasInitialPoseRef.current = false;
  }, [glbUrl]);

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
        args={[bgColor, bounds.baseDistance * 3.2, bounds.baseDistance * 7.8]}
      />

      {/* Éclairage 3 points galerie luxe */}
      <ambientLight intensity={isDark ? 0.28 : 0.42} color="#F7F4EE" />

      {/* Key Light — chaude et sculptante */}
      <directionalLight
        position={[2.5, 3.6, 2.9]}
        intensity={isDark ? 2.15 : 1.85}
        color="#FFF8EC"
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
        shadow-normalBias={0.025}
      />

      {/* Fill Light — froide architecturale */}
      <directionalLight
        position={[-2.9, 1.9, 1.6]}
        intensity={isDark ? 0.72 : 0.68}
        color="#DFE6F2"
      />

      {/* Rim Light — détoure les épaules et le volume */}
      <directionalLight
        position={[0.4, 2.5, -3.2]}
        intensity={isDark ? 1.6 : 0.98}
        color="#F6EDE0"
      />

      <hemisphereLight
        args={[
          isDark ? "#E9E4DC" : "#FFFFFF",
          isDark ? "#23201C" : "#C9C0B3",
          isDark ? 0.46 : 0.56,
        ]}
      />

      {/* Environnement HDR procédural autonome (zéro réseau externe) */}
      <Environment
        resolution={256}
        frames={1}
        environmentIntensity={isDark ? 0.8 : 0.7}
      >
        <Lightformer
          form="rect"
          intensity={2.6}
          color="#FFF7EA"
          position={[4, 3, 4]}
          rotation={[0, -Math.PI / 4, 0]}
          scale={[5, 6, 1]}
        />
        <Lightformer
          form="rect"
          intensity={1.75}
          color="#DCE4F0"
          position={[-5, 2, 1]}
          rotation={[0, Math.PI / 2, 0]}
          scale={[3, 7, 1]}
        />
        <Lightformer
          form="ring"
          intensity={1.35}
          color="#FFFFFF"
          position={[0, 6, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={8}
        />
        <Lightformer
          form="rect"
          intensity={2.25}
          color="#F5E4CA"
          position={[0, 2.5, -5]}
          rotation={[0, 0, 0]}
          scale={[6, 4, 1]}
        />
        <Lightformer
          form="rect"
          intensity={0.48}
          color={isDark ? "#2C2822" : "#D6CFC3"}
          position={[0, -3, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[10, 10, 1]}
        />
      </Environment>

      {/* Modèle 3D réel (.glb) avec moteur physique ressort-amortisseur */}
      <InteractiveGarmentPhysics
        glbUrl={glbUrl}
        fabricType={fabricType}
        colorHex={colorHex}
        scale={scale}
        yOffset={yOffset}
        interactionMode={interactionMode}
        shakeImpulseTrigger={shakeImpulseTrigger}
        resetTrigger={resetTrigger}
        animateFabric
        onBoundsReady={handleBoundsReady}
        onDragStateChange={onDragStateChange}
        onUserInteract={onUserInteract}
      />

      {/* Ombre de contact douce ancrant visuellement la scène sans figer l'habit */}
      <ContactShadows
        key={`${glbUrl}-${studioTheme}`}
        frames={1}
        position={[0, -0.05, 0]}
        opacity={isDark ? 0.56 : 0.36}
        scale={Math.max(bounds.width * 3.8, 2.8)}
        blur={2.8}
        far={2.6}
        resolution={256}
        color={isDark ? "#000000" : "#3B342B"}
      />

      {/* Disque minéral subtil sous l'habit détaché */}
      <mesh position={[0, -0.052, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[Math.max(bounds.width * 1.25, 0.8), 64]} />
        <meshStandardMaterial
          color={isDark ? "#1F1D1A" : "#E1DCD2"}
          roughness={0.94}
          metalness={0.02}
          transparent
          opacity={isDark ? 0.62 : 0.55}
        />
      </mesh>

      {/* OrbitControls actif uniquement en mode Tourner (évite tout conflit avec drag/shake) */}
      <OrbitControls
        ref={controlsRef}
        makeDefault
        enabled={interactionMode === "rotate"}
        enableDamping
        dampingFactor={0.065}
        enablePan={false}
        rotateSpeed={0.74}
        zoomSpeed={0.82}
        autoRotate={autoRotate && interactionMode === "rotate"}
        autoRotateSpeed={0.72}
        minDistance={Math.max(bounds.baseDistance * 0.36, 0.6)}
        maxDistance={bounds.baseDistance * 2.2}
        minPolarAngle={Math.PI * 0.12}
        maxPolarAngle={Math.PI * 0.58}
        onStart={cancelTransition}
      />
    </>
  );
}

/* -------------------------------------------------------------------------- */
/*                            Composant public                                */
/* -------------------------------------------------------------------------- */

const emptySubscribe = () => () => {};
let cachedWebGLSupport: ReturnType<typeof detectWebGLSupport> | null = null;
function getWebGLSnapshot(): ReturnType<typeof detectWebGLSupport> {
  if (cachedWebGLSupport === null) {
    cachedWebGLSupport = detectWebGLSupport();
  }
  return cachedWebGLSupport;
}

export function StageInspectViewer3D({
  model,
  productName,
  colorHex,
  fabricType,
  fallbackImageUrl,
  defaultTheme = "light",
  defaultMode = "rotate",
  autoRotate = false,
  compact = false,
  className,
  onModeChange,
}: StageInspectViewer3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const pulseTimerRef = useRef<number | null>(null);

  const webglStatus = useSyncExternalStore(
    emptySubscribe,
    getWebGLSnapshot,
    () => null,
  );
  const webglReady = webglStatus ? webglStatus.supported : null;
  const webglReason = webglStatus?.reason;

  const [contextLost, setContextLost] = useState(false);
  const [modelLoaded, setModelLoaded] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  const [studioTheme, setStudioTheme] = useState<"light" | "dark">(defaultTheme);
  const [interactionMode, setInteractionMode] =
    useState<InspectInteractionMode>(defaultMode);
  const [activePreset, setActivePreset] = useState<CameraPresetId>("front");
  const [presetTrigger, setPresetTrigger] = useState(0);
  const [shakeImpulseTrigger, setShakeImpulseTrigger] = useState(0);
  const [resetTrigger, setResetTrigger] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isDraggingGarment, setIsDraggingGarment] = useState(false);
  const [isShakePulsing, setIsShakePulsing] = useState(false);

  const isPhotoCloth = Boolean(model.frontCutoutUrl);
  const resolvedColor = colorHex || model.defaultColorHex || "#6B5B4E";
  const resolvedFabric: FabricType = fabricType || model.fabricType || "wool";
  const fabricLabel = FABRIC_LABELS[resolvedFabric];

  // Nettoie le timer d'animation visuelle du bouton Secouer
  useEffect(() => {
    return () => {
      if (pulseTimerRef.current !== null) {
        window.clearTimeout(pulseTimerRef.current);
      }
    };
  }, []);

  // Synchronise le plein écran natif + touche Escape
  useEffect(() => {
    const handleFsChange = () => {
      if (!document.fullscreenElement) {
        setIsFullscreen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isFullscreen && !document.fullscreenElement) {
        setIsFullscreen(false);
      }
    };
    document.addEventListener("fullscreenchange", handleFsChange);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("fullscreenchange", handleFsChange);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isFullscreen]);

  // Verrouille le scroll de page en mode plein écran mobile/iOS
  useEffect(() => {
    if (!isFullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isFullscreen]);

  const handleToggleFullscreen = useCallback(async () => {
    const el = containerRef.current;
    if (!el) return;

    if (isFullscreen) {
      if (document.fullscreenElement) {
        try {
          await document.exitFullscreen();
        } catch {
          // Fallback CSS iOS
        }
      }
      setIsFullscreen(false);
      return;
    }

    setIsFullscreen(true);
    if (typeof el.requestFullscreen === "function") {
      try {
        await el.requestFullscreen();
      } catch {
        // Fallback CSS modal plein écran actif
      }
    }
  }, [isFullscreen]);

  const setMode = useCallback(
    (nextMode: InspectInteractionMode) => {
      setInteractionMode(nextMode);
      onModeChange?.(nextMode);
    },
    [onModeChange],
  );

  const handleTriggerShake = useCallback(() => {
    setMode("shake");
    setShakeImpulseTrigger((n) => n + 1);
    setIsShakePulsing(true);
    if (pulseTimerRef.current !== null) {
      window.clearTimeout(pulseTimerRef.current);
    }
    pulseTimerRef.current = window.setTimeout(() => {
      setIsShakePulsing(false);
    }, 420);
  }, [setMode]);

  const handleSelectPreset = useCallback((preset: CameraPresetId) => {
    if (preset === "reset") {
      setActivePreset("reset");
      setPresetTrigger((n) => n + 1);
      setResetTrigger((n) => n + 1);
      return;
    }
    setActivePreset(preset);
    setPresetTrigger((n) => n + 1);
  }, []);

  const handleRetry = useCallback(() => {
    setContextLost(false);
    setModelLoaded(false);
    setRetryCount((n) => n + 1);
  }, []);

  const handleModelLoaded = useCallback(() => {
    setModelLoaded(true);
  }, []);

  const handleUserInteract = useCallback(() => {
    // Point d'extension discret (ex: analytics / focus)
  }, []);

  const isDark = studioTheme === "dark";
  const surfaceClass = isDark
    ? "border-slate-700/80 bg-[#0F1A2B]/84 text-slate-100"
    : "border-slate-300/85 bg-[#F4F6FA]/88 text-[#0F1A2B]";
  const subtleBtn = isDark
    ? "text-slate-300 hover:bg-slate-800/90 hover:text-white"
    : "text-slate-600 hover:bg-slate-200/80 hover:text-[#0F1A2B]";
  const activeBtn = isDark
    ? "bg-white text-[#0F1A2B]"
    : "bg-[#0F1A2B] text-white";

  if (webglReady === false || contextLost) {
    return (
      <div className={cn("relative aspect-[4/5] w-full", className)}>
        <ViewerFallback
          imageUrl={fallbackImageUrl}
          productName={productName}
          reason={
            contextLost
              ? "Le contexte graphique WebGL a été interrompu par le navigateur."
              : webglReason
          }
          variant={studioTheme}
          onRetry={handleRetry}
        />
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={cn(
        "group relative select-none overflow-hidden rounded-sm border transition-colors duration-300",
        isDark
          ? "border-slate-700/80 bg-[#0F1A2B]"
          : "border-slate-300/80 bg-[#E6EAF0]",
        isFullscreen
          ? "fixed inset-0 z-[120] h-[100dvh] w-screen rounded-none border-0"
          : "aspect-[4/5] w-full",
        className,
      )}
    >
      {/* Scène WebGL R3F unique */}
      {webglReady === null ? (
        <StageSkeleton theme={studioTheme} productName={productName} />
      ) : (
        <StageErrorBoundary
          resetKey={`${model.glbUrl}-${retryCount}`}
          fallback={
            <ViewerFallback
              imageUrl={fallbackImageUrl}
              productName={productName}
              reason="Le fichier 3D (.glb) n'a pas pu être chargé pour cette pièce."
              variant={studioTheme}
              onRetry={handleRetry}
            />
          }
        >
          <Suspense
            fallback={
              <StageSkeleton theme={studioTheme} productName={productName} />
            }
          >
            <Canvas
              key={`${isPhotoCloth ? model.frontCutoutUrl : model.glbUrl}-${retryCount}`}
              shadows
              dpr={[1, 1.5]}
              camera={{
                fov: 36,
                near: 0.1,
                far: 40,
                position: [0.36, 0.72, 1.92],
              }}
              gl={{
                antialias: true,
                powerPreference: "high-performance",
                toneMapping: THREE.ACESFilmicToneMapping,
                toneMappingExposure: isPhotoCloth ? 1.02 : 1.06,
                outputColorSpace: THREE.SRGBColorSpace,
                preserveDrawingBuffer: false,
              }}
              onCreated={({ gl }) => {
                const canvas = gl.domElement;
                const onLost = (e: Event) => {
                  e.preventDefault();
                  setContextLost(true);
                };
                const onRestored = () => {
                  setContextLost(false);
                };
                canvas.addEventListener("webglcontextlost", onLost, false);
                canvas.addEventListener("webglcontextrestored", onRestored, false);
              }}
              className={cn(
                "h-full w-full touch-none",
                isDraggingGarment
                  ? "cursor-grabbing"
                  : interactionMode === "move"
                    ? "cursor-grab"
                    : interactionMode === "shake"
                      ? "cursor-pointer"
                      : "cursor-grab active:cursor-grabbing",
              )}
              aria-label={`Studio d'inspection et manipulation physique 3D de ${productName}`}
            >
              {isPhotoCloth && model.frontCutoutUrl ? (
                <WearhouseClothScene
                  frontCutoutUrl={model.frontCutoutUrl}
                  backTextureUrl={model.backTextureUrl}
                  aspect={model.aspect}
                  fabricType={resolvedFabric}
                  garmentKind={model.garmentKind}
                  edgeColorHex={resolvedColor}
                  studioTheme={studioTheme}
                  interactionMode={interactionMode}
                  shakeImpulseTrigger={shakeImpulseTrigger}
                  resetTrigger={resetTrigger}
                  animateFabric
                  activePreset={activePreset}
                  presetTrigger={presetTrigger}
                  autoRotate={autoRotate}
                  onModelLoaded={handleModelLoaded}
                  onDragStateChange={setIsDraggingGarment}
                  onUserInteract={handleUserInteract}
                />
              ) : (
                <InspectScene
                  glbUrl={model.glbUrl}
                  fabricType={resolvedFabric}
                  colorHex={resolvedColor}
                  scale={model.scale ?? 1}
                  yOffset={model.yOffset ?? 0}
                  studioTheme={studioTheme}
                  interactionMode={interactionMode}
                  shakeImpulseTrigger={shakeImpulseTrigger}
                  resetTrigger={resetTrigger}
                  activePreset={activePreset}
                  presetTrigger={presetTrigger}
                  autoRotate={autoRotate}
                  onModelLoaded={handleModelLoaded}
                  onDragStateChange={setIsDraggingGarment}
                  onUserInteract={handleUserInteract}
                />
              )}
            </Canvas>
          </Suspense>
        </StageErrorBoundary>
      )}

      {/* Interface luxe minimaliste superposée */}
      <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-3 sm:p-4">
        {/* Barre supérieure : badge transparent + thème + plein écran */}
        <div className="flex items-start justify-between gap-2">
          <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
            {isPhotoCloth ? (
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.15em] backdrop-blur-md",
                  surfaceClass,
                )}
                title="Photographie réelle détourée mappée sur maillage 3D soft-body double-face"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Vraie photo mappée en 3D souple
              </span>
            ) : model.isProceduralDemo ? (
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.16em] backdrop-blur-md",
                  surfaceClass,
                )}
                title="Géométrie procédurale haute-couture au format binaire glTF 2.0 (.glb)"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#B08D57]" />
                Modèle 3D démo (.glb)
              </span>
            ) : (
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.16em] backdrop-blur-md",
                  surfaceClass,
                )}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                Modèle 3D studio (.glb)
              </span>
            )}

            {fabricLabel ? (
              <span
                className={cn(
                  "hidden rounded-sm border px-2.5 py-1 text-[10px] uppercase tracking-[0.15em] backdrop-blur-md sm:inline-flex",
                  isDark
                    ? "border-stone-700/60 bg-[#171614]/65 text-stone-300"
                    : "border-stone-300/70 bg-[#F5F2EC]/72 text-stone-600",
                )}
              >
                {fabricLabel}
              </span>
            ) : null}
          </div>

          <div
            className={cn(
              "pointer-events-auto flex items-center gap-0.5 rounded-sm border p-0.5 backdrop-blur-md",
              surfaceClass,
            )}
          >
            <button
              type="button"
              onClick={() =>
                setStudioTheme((prev) => (prev === "light" ? "dark" : "light"))
              }
              aria-label={
                isDark ? "Passer au studio clair" : "Passer au studio sombre"
              }
              aria-pressed={isDark}
              title={isDark ? "Studio clair" : "Studio sombre"}
              className={cn(
                "flex h-8 w-8 items-center justify-center rounded-sm transition-colors",
                subtleBtn,
              )}
            >
              {isDark ? (
                <Sun className="h-3.5 w-3.5" strokeWidth={1.6} />
              ) : (
                <Moon className="h-3.5 w-3.5" strokeWidth={1.6} />
              )}
            </button>

            <button
              type="button"
              onClick={handleToggleFullscreen}
              aria-label={
                isFullscreen ? "Quitter le plein écran" : "Ouvrir en plein écran"
              }
              aria-pressed={isFullscreen}
              title={isFullscreen ? "Quitter le plein écran" : "Plein écran"}
              className={cn(
                "flex h-8 w-8 items-center justify-center rounded-sm transition-colors",
                subtleBtn,
              )}
            >
              {isFullscreen ? (
                <Minimize2 className="h-3.5 w-3.5" strokeWidth={1.6} />
              ) : (
                <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.6} />
              )}
            </button>
          </div>
        </div>

        {/* Barre inférieure : micro-indice dynamique + modes interactifs + presets caméra */}
        <div className="flex flex-col items-center gap-2">
          {/* Micro-indice contextuel selon le mode actif */}
          <div
            className={cn(
              "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1 text-[10px] tracking-[0.06em] backdrop-blur-md transition-opacity duration-300",
              modelLoaded ? "opacity-100" : "opacity-0",
              isDark
                ? "border-stone-700/60 bg-[#171614]/72 text-stone-300"
                : "border-stone-300/75 bg-[#F5F2EC]/80 text-stone-600",
            )}
            role="status"
            aria-live="polite"
          >
            <Hand className="h-3 w-3 shrink-0" strokeWidth={1.6} />
            <span>{MODE_HINTS[interactionMode]}</span>
          </div>

          {/* Sélecteur de mode physique : Tourner · Bouger · Secouer */}
          <div
            className={cn(
              "pointer-events-auto inline-flex max-w-full items-center gap-0.5 rounded-sm border p-1 backdrop-blur-md",
              surfaceClass,
            )}
            role="group"
            aria-label="Modes de manipulation 3D"
          >
            <button
              type="button"
              onClick={() => setMode("rotate")}
              aria-pressed={interactionMode === "rotate"}
              aria-label="Mode Tourner à 360°"
              className={cn(
                "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-sm px-2.5 text-[10px] font-medium uppercase tracking-[0.14em] transition-colors sm:px-3.5",
                interactionMode === "rotate" ? activeBtn : subtleBtn,
              )}
            >
              <Rotate3D className="h-3.5 w-3.5" strokeWidth={1.6} />
              <span>Tourner</span>
            </button>

            <button
              type="button"
              onClick={() => setMode("move")}
              aria-pressed={interactionMode === "move"}
              aria-label="Mode Bouger l'habit librement"
              className={cn(
                "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-sm px-2.5 text-[10px] font-medium uppercase tracking-[0.14em] transition-colors sm:px-3.5",
                interactionMode === "move" ? activeBtn : subtleBtn,
              )}
            >
              <Move className="h-3.5 w-3.5" strokeWidth={1.6} />
              <span>Bouger</span>
            </button>

            <button
              type="button"
              onClick={handleTriggerShake}
              aria-pressed={interactionMode === "shake"}
              aria-label="Secouer le vêtement et activer le mode Secouer"
              className={cn(
                "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-sm px-2.5 text-[10px] font-medium uppercase tracking-[0.14em] transition-all sm:px-3.5",
                interactionMode === "shake" ? activeBtn : subtleBtn,
                isShakePulsing ? "scale-[0.96] ring-1 ring-[#B08D57]" : "",
              )}
            >
              <Vibrate
                className={cn(
                  "h-3.5 w-3.5 transition-transform",
                  isShakePulsing ? "animate-pulse" : "",
                )}
                strokeWidth={1.6}
              />
              <span>Secouer</span>
            </button>
          </div>

          {/* Presets caméra compacts */}
          <div
            className={cn(
              "pointer-events-auto inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-sm border p-1 backdrop-blur-md",
              surfaceClass,
            )}
            role="toolbar"
            aria-label="Angles de caméra et réinitialisation"
          >
            {CAMERA_PRESET_ORDER.map((presetId) => {
              const preset = CAMERA_PRESETS[presetId];
              const isReset = presetId === "reset";
              const isActive = !isReset && activePreset === presetId;

              return (
                <button
                  key={presetId}
                  type="button"
                  onClick={() => handleSelectPreset(presetId)}
                  aria-label={isReset ? "Réinitialiser la position et la vue" : preset.label}
                  aria-pressed={isReset ? undefined : isActive}
                  title={isReset ? "Réinitialiser la vue et l'habit" : preset.label}
                  className={cn(
                    "inline-flex h-7 shrink-0 items-center gap-1.5 rounded-sm px-2 text-[10px] font-medium uppercase tracking-[0.14em] transition-colors sm:px-2.5",
                    isActive ? activeBtn : subtleBtn,
                  )}
                >
                  {isReset ? (
                    <>
                      <RotateCcw className="h-3 w-3" strokeWidth={1.6} />
                      {!compact ? (
                        <span className="hidden sm:inline">Réinitialiser</span>
                      ) : null}
                    </>
                  ) : (
                    preset.shortLabel
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
