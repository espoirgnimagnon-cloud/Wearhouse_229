"use client";

import {
  Maximize2,
  Minimize2,
  Moon,
  RotateCcw,
  Sun,
  Wind,
} from "lucide-react";
import {
  CAMERA_PRESETS,
  CAMERA_PRESET_ORDER,
  type CameraPresetId,
} from "@/lib/three/presets";
import { cn } from "@/lib/utils";

export interface ViewerControlsProps {
  activePreset: CameraPresetId;
  onSelectPreset: (preset: CameraPresetId) => void;
  animateFabric: boolean;
  onToggleAnimate: () => void;
  studioTheme: "light" | "dark";
  onToggleTheme: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  isProceduralDemo?: boolean;
  fabricLabel?: string;
  compact?: boolean;
  className?: string;
}

export function ViewerControls({
  activePreset,
  onSelectPreset,
  animateFabric,
  onToggleAnimate,
  studioTheme,
  onToggleTheme,
  isFullscreen,
  onToggleFullscreen,
  isProceduralDemo = false,
  fabricLabel,
  compact = false,
  className,
}: ViewerControlsProps) {
  const isDark = studioTheme === "dark";

  const surfaceClass = isDark
    ? "border-stone-700/70 bg-[#171614]/78 text-stone-100"
    : "border-stone-300/80 bg-[#F5F2EC]/82 text-stone-900";

  const subtleBtn = isDark
    ? "text-stone-300 hover:bg-stone-800/90 hover:text-white"
    : "text-stone-600 hover:bg-stone-200/80 hover:text-stone-950";

  const activeBtn = isDark
    ? "bg-stone-100 text-stone-950"
    : "bg-stone-900 text-[#F5F2EC]";

  return (
    <div
      className={cn(
        "pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-3 sm:p-4",
        className,
      )}
    >
      {/* Ligne supérieure : badge transparent démo / matière + actions rapides */}
      <div className="flex items-start justify-between gap-2">
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
          {isProceduralDemo ? (
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.16em] backdrop-blur-md",
                surfaceClass,
              )}
              title="Géométrie haute-couture procédurale générée au format binaire glTF 2.0 (.glb)"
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
                  : "border-stone-300/70 bg-[#F5F2EC]/70 text-stone-600",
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
            onClick={onToggleAnimate}
            aria-label={
              animateFabric
                ? "Désactiver le mouvement du tissu"
                : "Activer le mouvement du tissu"
            }
            aria-pressed={animateFabric}
            title={animateFabric ? "Drapé vivant actif" : "Drapé figé"}
            className={cn(
              "flex h-8 w-8 items-center justify-center rounded-sm transition-colors",
              animateFabric ? activeBtn : subtleBtn,
            )}
          >
            <Wind className="h-3.5 w-3.5" strokeWidth={1.6} />
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={
              isDark ? "Passer au studio clair" : "Passer au studio sombre"
            }
            aria-pressed={isDark}
            title={isDark ? "Fond minéral clair" : "Fond studio sombre"}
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
            onClick={onToggleFullscreen}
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

      {/* Ligne inférieure : presets caméra minimalistes */}
      <div className="flex flex-col items-center gap-2">
        <div
          className={cn(
            "pointer-events-auto inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-sm border p-1 backdrop-blur-md",
            surfaceClass,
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
                onClick={() => onSelectPreset(presetId)}
                aria-label={preset.label}
                aria-pressed={isReset ? undefined : isActive}
                title={preset.label}
                className={cn(
                  "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-sm px-2.5 text-[10px] font-medium uppercase tracking-[0.14em] transition-colors sm:px-3",
                  compact && isReset ? "px-2" : "",
                  isActive ? activeBtn : subtleBtn,
                )}
              >
                {isReset ? (
                  <>
                    <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.6} />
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
  );
}
