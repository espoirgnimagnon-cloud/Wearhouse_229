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
import { Canvas } from "@react-three/fiber";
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
  Wind,
} from "lucide-react";
import type { FabricType, Product3DModel } from "@/types";
import { FABRIC_LABELS } from "@/lib/constants";
import {
  CAMERA_PRESETS,
  CAMERA_PRESET_ORDER,
  detectWebGLSupport,
  type CameraPresetId,
} from "@/lib/three/presets";
import { cn } from "@/lib/utils";
import { GarmentScene } from "./GarmentScene";
import type { InspectInteractionMode } from "./InteractiveGarmentPhysics";
import { ViewerControls } from "./ViewerControls";
import { ViewerFallback } from "./ViewerFallback";
import { WearhouseClothScene } from "./WearhouseCloth3D";

export interface GarmentViewer3DProps {
  model: Product3DModel;
  productName: string;
  colorHex?: string;
  fabricType?: FabricType;
  fallbackImageUrl?: string;
  defaultTheme?: "light" | "dark";
  autoRotate?: boolean;
  compact?: boolean;
  className?: string;
}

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

class ViewerErrorBoundary extends Component<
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
    // Erreur gérée visuellement par ViewerFallback sans casser la page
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

function ViewerSkeleton({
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
            isDark ? "bg-stone-800/90" : "bg-stone-300/70",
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
          Chargement du modèle 3D (.glb)
        </p>
        <p className="text-xs opacity-70">{productName}</p>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                            Composant principal                             */
/* -------------------------------------------------------------------------- */

const emptySubscribe = () => () => {};
let cachedWebGLSupport: ReturnType<typeof detectWebGLSupport> | null = null;
function getWebGLSnapshot(): ReturnType<typeof detectWebGLSupport> {
  if (cachedWebGLSupport === null) {
    cachedWebGLSupport = detectWebGLSupport();
  }
  return cachedWebGLSupport;
}

export function GarmentViewer3D({
  model,
  productName,
  colorHex,
  fabricType,
  fallbackImageUrl,
  defaultTheme = "light",
  autoRotate = false,
  compact = false,
  className,
}: GarmentViewer3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);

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
  const [animateFabric, setAnimateFabric] = useState(true);
  const [activePreset, setActivePreset] = useState<CameraPresetId>("front");
  const [presetTrigger, setPresetTrigger] = useState(0);
  const [interactionMode, setInteractionMode] =
    useState<InspectInteractionMode>("rotate");
  const [shakeImpulseTrigger, setShakeImpulseTrigger] = useState(0);
  const [resetTrigger, setResetTrigger] = useState(0);
  const [isDraggingCloth, setIsDraggingCloth] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [hasInteracted, setHasInteracted] = useState(false);

  const isPhotoCloth = Boolean(model.frontCutoutUrl);
  const resolvedColor = colorHex || model.defaultColorHex || "#6B5B4E";
  const resolvedFabric: FabricType = fabricType || model.fabricType || "wool";
  const fabricLabel = FABRIC_LABELS[resolvedFabric];

  // Synchronise l'état plein écran natif + touche Escape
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

  // Verrouille le scroll arrière-plan en mode overlay plein écran mobile/iOS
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
          // Ignore les erreurs silencieuses iOS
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
        // Fallback CSS modal plein écran reste actif sur iOS Safari
      }
    }
  }, [isFullscreen]);

  const handleSelectPreset = useCallback((preset: CameraPresetId) => {
    setActivePreset(preset);
    setPresetTrigger((n) => n + 1);
    if (preset === "reset") {
      setResetTrigger((n) => n + 1);
    }
    setHasInteracted(true);
  }, []);

  const handleTriggerShake = useCallback(() => {
    setInteractionMode("shake");
    setShakeImpulseTrigger((n) => n + 1);
    setHasInteracted(true);
  }, []);

  const handleRetry = useCallback(() => {
    setContextLost(false);
    setModelLoaded(false);
    setRetryCount((n) => n + 1);
  }, []);

  const handleModelLoaded = useCallback(() => {
    setModelLoaded(true);
  }, []);

  const isDark = studioTheme === "dark";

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
      onPointerDown={() => {
        if (!hasInteracted) setHasInteracted(true);
      }}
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
      {webglReady === null ? (
        <ViewerSkeleton theme={studioTheme} productName={productName} />
      ) : (
        <ViewerErrorBoundary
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
              <ViewerSkeleton theme={studioTheme} productName={productName} />
            }
          >
            <Canvas
              key={`${isPhotoCloth ? model.frontCutoutUrl : model.glbUrl}-${retryCount}`}
              shadows
              dpr={[1, 1.5]}
              camera={{ fov: 36, near: 0.1, far: 40, position: [0.36, 0.72, 1.88] }}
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
                isDraggingCloth
                  ? "cursor-grabbing"
                  : isPhotoCloth && interactionMode === "move"
                    ? "cursor-grab"
                    : isPhotoCloth && interactionMode === "shake"
                      ? "cursor-pointer"
                      : "cursor-grab active:cursor-grabbing",
              )}
              aria-label={`Visualiseur 3D interactif de ${productName}`}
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
                  animateFabric={animateFabric}
                  activePreset={activePreset}
                  presetTrigger={presetTrigger}
                  autoRotate={autoRotate}
                  onModelLoaded={handleModelLoaded}
                  onDragStateChange={setIsDraggingCloth}
                  onUserInteract={() => setHasInteracted(true)}
                />
              ) : (
                <GarmentScene
                  glbUrl={model.glbUrl}
                  fabricType={resolvedFabric}
                  colorHex={resolvedColor}
                  scale={model.scale ?? 1}
                  yOffset={model.yOffset ?? 0}
                  studioTheme={studioTheme}
                  animateFabric={animateFabric}
                  activePreset={activePreset}
                  presetTrigger={presetTrigger}
                  autoRotate={autoRotate}
                  onModelLoaded={handleModelLoaded}
                />
              )}
            </Canvas>
          </Suspense>
        </ViewerErrorBoundary>
      )}

      {/* Contrôles flottants : UI épurée dédiée photo-3D souple OU ViewerControls (.glb) */}
      {isPhotoCloth ? (
        <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-3 sm:p-4">
          <div className="flex items-start justify-between gap-2">
            <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.14em] backdrop-blur-md",
                  isDark
                    ? "border-slate-600/80 bg-[#0F1A2B]/84 text-slate-100"
                    : "border-slate-300/85 bg-[#F4F6FA]/88 text-[#0F1A2B]",
                )}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Vraie photo mappée en 3D souple
              </span>
              {fabricLabel ? (
                <span
                  className={cn(
                    "hidden rounded-sm border px-2.5 py-1 text-[10px] uppercase tracking-[0.14em] backdrop-blur-md sm:inline-flex",
                    isDark
                      ? "border-slate-700/70 bg-[#0F1A2B]/72 text-slate-300"
                      : "border-slate-300/75 bg-[#F4F6FA]/78 text-slate-600",
                  )}
                >
                  {fabricLabel}
                </span>
              ) : null}
            </div>

            <div
              className={cn(
                "pointer-events-auto flex items-center gap-0.5 rounded-sm border p-0.5 backdrop-blur-md",
                isDark
                  ? "border-slate-700/80 bg-[#0F1A2B]/84 text-slate-100"
                  : "border-slate-300/85 bg-[#F4F6FA]/88 text-[#0F1A2B]",
              )}
            >
              <button
                type="button"
                onClick={() => setAnimateFabric((v) => !v)}
                aria-label={animateFabric ? "Figer le tissu" : "Animer le tissu"}
                aria-pressed={animateFabric}
                className={cn(
                  "flex h-8 w-8 items-center justify-center rounded-sm transition-colors",
                  animateFabric
                    ? isDark
                      ? "bg-white text-[#0F1A2B]"
                      : "bg-[#0F1A2B] text-white"
                    : isDark
                      ? "text-slate-300 hover:bg-slate-800/80"
                      : "text-slate-600 hover:bg-slate-200/80",
                )}
              >
                <Wind className="h-3.5 w-3.5" strokeWidth={1.6} />
              </button>
              <button
                type="button"
                onClick={() =>
                  setStudioTheme((prev) => (prev === "light" ? "dark" : "light"))
                }
                aria-label={isDark ? "Studio clair" : "Studio sombre"}
                className={cn(
                  "flex h-8 w-8 items-center justify-center rounded-sm transition-colors",
                  isDark
                    ? "text-slate-300 hover:bg-slate-800/80"
                    : "text-slate-600 hover:bg-slate-200/80",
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
                aria-label={isFullscreen ? "Quitter le plein écran" : "Plein écran"}
                className={cn(
                  "flex h-8 w-8 items-center justify-center rounded-sm transition-colors",
                  isDark
                    ? "text-slate-300 hover:bg-slate-800/80"
                    : "text-slate-600 hover:bg-slate-200/80",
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

          <div className="flex flex-col items-center gap-1.5">
            {/* Micro-indice tactile */}
            <div
              className={cn(
                "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1 text-[10px] tracking-[0.06em] backdrop-blur-md transition-opacity duration-500",
                hasInteracted || !modelLoaded ? "opacity-0" : "opacity-100",
                isDark
                  ? "border-slate-700/70 bg-[#0F1A2B]/78 text-slate-200"
                  : "border-slate-300/80 bg-[#F4F6FA]/86 text-slate-600",
              )}
            >
              <Hand className="h-3 w-3 shrink-0" strokeWidth={1.6} />
              <span>Attrapez un coin, faites tourner ou secouez le tissu</span>
            </div>

            {/* Modes Tourner / Bouger / Secouer */}
            <div
              className={cn(
                "pointer-events-auto inline-flex items-center gap-0.5 rounded-sm border p-0.5 backdrop-blur-md",
                isDark
                  ? "border-slate-700/80 bg-[#0F1A2B]/84 text-slate-100"
                  : "border-slate-300/85 bg-[#F4F6FA]/88 text-[#0F1A2B]",
              )}
              role="group"
              aria-label="Manipulation physique du tissu"
            >
              <button
                type="button"
                onClick={() => {
                  setInteractionMode("rotate");
                  setHasInteracted(true);
                }}
                aria-pressed={interactionMode === "rotate"}
                className={cn(
                  "inline-flex h-7 items-center gap-1 rounded-sm px-2.5 text-[10px] font-medium uppercase tracking-[0.12em] transition-colors",
                  interactionMode === "rotate"
                    ? isDark
                      ? "bg-white text-[#0F1A2B]"
                      : "bg-[#0F1A2B] text-white"
                    : isDark
                      ? "text-slate-300 hover:bg-slate-800/80"
                      : "text-slate-600 hover:bg-slate-200/80",
                )}
              >
                <Rotate3D className="h-3 w-3" strokeWidth={1.7} />
                <span>Tourner</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setInteractionMode("move");
                  setHasInteracted(true);
                }}
                aria-pressed={interactionMode === "move"}
                className={cn(
                  "inline-flex h-7 items-center gap-1 rounded-sm px-2.5 text-[10px] font-medium uppercase tracking-[0.12em] transition-colors",
                  interactionMode === "move"
                    ? isDark
                      ? "bg-white text-[#0F1A2B]"
                      : "bg-[#0F1A2B] text-white"
                    : isDark
                      ? "text-slate-300 hover:bg-slate-800/80"
                      : "text-slate-600 hover:bg-slate-200/80",
                )}
              >
                <Move className="h-3 w-3" strokeWidth={1.7} />
                <span>Bouger</span>
              </button>
              <button
                type="button"
                onClick={handleTriggerShake}
                aria-pressed={interactionMode === "shake"}
                className={cn(
                  "inline-flex h-7 items-center gap-1 rounded-sm px-2.5 text-[10px] font-medium uppercase tracking-[0.12em] transition-colors",
                  interactionMode === "shake"
                    ? isDark
                      ? "bg-white text-[#0F1A2B]"
                      : "bg-[#0F1A2B] text-white"
                    : isDark
                      ? "text-slate-300 hover:bg-slate-800/80"
                      : "text-slate-600 hover:bg-slate-200/80",
                )}
              >
                <Vibrate className="h-3 w-3" strokeWidth={1.7} />
                <span>Secouer</span>
              </button>
            </div>

            {/* Presets caméra */}
            <div
              className={cn(
                "pointer-events-auto inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-sm border p-0.5 backdrop-blur-md",
                isDark
                  ? "border-slate-700/80 bg-[#0F1A2B]/84 text-slate-100"
                  : "border-slate-300/85 bg-[#F4F6FA]/88 text-[#0F1A2B]",
              )}
              role="toolbar"
              aria-label="Angles de caméra 3D"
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
                    aria-label={preset.label}
                    aria-pressed={isReset ? undefined : isActive}
                    className={cn(
                      "inline-flex h-7 shrink-0 items-center gap-1 rounded-sm px-2 text-[10px] font-medium uppercase tracking-[0.12em] transition-colors sm:px-2.5",
                      isActive
                        ? isDark
                          ? "bg-white text-[#0F1A2B]"
                          : "bg-[#0F1A2B] text-white"
                        : isDark
                          ? "text-slate-300 hover:bg-slate-800/80"
                          : "text-slate-600 hover:bg-slate-200/80",
                    )}
                  >
                    {isReset ? (
                      <>
                        <RotateCcw className="h-3 w-3" strokeWidth={1.6} />
                        {!compact ? (
                          <span className="hidden sm:inline">{preset.shortLabel}</span>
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
      ) : (
        <>
          <ViewerControls
            activePreset={activePreset}
            onSelectPreset={handleSelectPreset}
            animateFabric={animateFabric}
            onToggleAnimate={() => setAnimateFabric((v) => !v)}
            studioTheme={studioTheme}
            onToggleTheme={() =>
              setStudioTheme((prev) => (prev === "light" ? "dark" : "light"))
            }
            isFullscreen={isFullscreen}
            onToggleFullscreen={handleToggleFullscreen}
            isProceduralDemo={model.isProceduralDemo}
            fabricLabel={fabricLabel}
            compact={compact}
          />

          <div
            className={cn(
              "pointer-events-none absolute bottom-14 left-1/2 z-10 -translate-x-1/2 transition-opacity duration-500 sm:bottom-16",
              hasInteracted || !modelLoaded ? "opacity-0" : "opacity-100",
            )}
          >
            <div
              className={cn(
                "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1 text-[10px] tracking-[0.08em] backdrop-blur-md",
                isDark
                  ? "border-slate-700/70 bg-[#0F1A2B]/78 text-slate-200"
                  : "border-slate-300/80 bg-[#F4F6FA]/85 text-slate-600",
              )}
            >
              <Hand className="h-3 w-3 shrink-0" strokeWidth={1.6} />
              <span>Glisser pour pivoter à 360° · Pincer pour zoomer</span>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
