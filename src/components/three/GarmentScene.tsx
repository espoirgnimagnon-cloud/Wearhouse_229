"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  ContactShadows,
  Environment,
  Lightformer,
  OrbitControls,
} from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";
import type { FabricType } from "@/types";
import {
  type CameraPresetId,
  computePresetPose,
} from "@/lib/three/presets";
import {
  GarmentModel,
  type GarmentBounds,
  type GarmentMotionState,
} from "./GarmentModel";

export interface GarmentSceneProps {
  glbUrl: string;
  fabricType: FabricType;
  colorHex: string;
  scale?: number;
  yOffset?: number;
  studioTheme: "light" | "dark";
  animateFabric: boolean;
  activePreset: CameraPresetId;
  presetTrigger: number;
  autoRotate?: boolean;
  onModelLoaded?: (bounds: GarmentBounds) => void;
}

const DEFAULT_BOUNDS: GarmentBounds = {
  width: 0.78,
  height: 1.0,
  depth: 0.36,
  radius: 0.65,
  baseDistance: 1.95,
  center: [0, 0.5, 0],
};

export function GarmentScene({
  glbUrl,
  fabricType,
  colorHex,
  scale = 1,
  yOffset = 0,
  studioTheme,
  animateFabric,
  activePreset,
  presetTrigger,
  autoRotate = false,
  onModelLoaded,
}: GarmentSceneProps) {
  const { camera } = useThree();
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const [bounds, setBounds] = useState<GarmentBounds>(DEFAULT_BOUNDS);

  const isTransitioningRef = useRef(false);
  const hasInitialPoseRef = useRef(false);
  const goalPosRef = useRef(new THREE.Vector3(0.42, 0.78, 1.92));
  const goalTargetRef = useRef(new THREE.Vector3(0, 0.5, 0));

  // Ref partagée zéro re-render : mesure le couple angulaire OrbitControls → tissu souple
  const motionRef = useRef<GarmentMotionState>({
    velAzimuth: 0,
    velPolar: 0,
    accelAzimuth: 0,
    speed: 0,
  });
  const prevAnglesRef = useRef<{
    ready: boolean;
    azimuth: number;
    polar: number;
    prevVelAz: number;
  }>({
    ready: false,
    azimuth: 0,
    polar: 0,
    prevVelAz: 0,
  });

  const isDark = studioTheme === "dark";
  const bgColor = isDark ? "#171614" : "#EAE6DE";

  const handleBoundsReady = useCallback(
    (computed: GarmentBounds) => {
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

  // Déclenche une transition caméra fluide à chaque clic sur un preset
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

  // Réinitialise le cadrage si l'URL du modèle change
  useEffect(() => {
    hasInitialPoseRef.current = false;
  }, [glbUrl]);

  // Mesure la vitesse angulaire OrbitControls + interpolation fluide caméra vers le preset
  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);

    if (controlsRef.current) {
      const az = controlsRef.current.getAzimuthalAngle();
      const pol = controlsRef.current.getPolarAngle();
      const prev = prevAnglesRef.current;

      if (!prev.ready) {
        prev.ready = true;
        prev.azimuth = az;
        prev.polar = pol;
        prev.prevVelAz = 0;
      } else if (delta > 0.0005) {
        const rawDAz = Math.atan2(Math.sin(az - prev.azimuth), Math.cos(az - prev.azimuth));
        const rawDPol = pol - prev.polar;
        const instVelAz = THREE.MathUtils.clamp(rawDAz / delta, -10, 10);
        const instVelPol = THREE.MathUtils.clamp(rawDPol / delta, -6, 6);
        const smooth = 1 - Math.exp(-delta * 14);
        const m = motionRef.current;
        m.velAzimuth = THREE.MathUtils.lerp(m.velAzimuth, instVelAz, smooth);
        m.velPolar = THREE.MathUtils.lerp(m.velPolar, instVelPol, smooth);
        const instAccelAz = THREE.MathUtils.clamp((m.velAzimuth - prev.prevVelAz) / delta, -30, 30);
        m.accelAzimuth = THREE.MathUtils.lerp(m.accelAzimuth, instAccelAz, 1 - Math.exp(-delta * 12));
        m.speed = Math.hypot(m.velAzimuth, m.velPolar);
        prev.azimuth = az;
        prev.polar = pol;
        prev.prevVelAz = m.velAzimuth;
      }
    }

    if (!isTransitioningRef.current || !controlsRef.current) return;
    const alpha = 1 - Math.exp(-delta * 6.5);

    camera.position.lerp(goalPosRef.current, alpha);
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
  });

  // L'utilisateur reprend immédiatement la main dès qu'il manipule la caméra
  const cancelTransition = useCallback(() => {
    isTransitioningRef.current = false;
  }, []);

  return (
    <>
      <color attach="background" args={[bgColor]} />
      <fog attach="fog" args={[bgColor, bounds.baseDistance * 3.2, bounds.baseDistance * 7.5]} />

      {/* Éclairage 3 points studio luxe */}
      <ambientLight intensity={isDark ? 0.28 : 0.42} color="#F7F4EE" />

      {/* Key Light — douce et chaude */}
      <directionalLight
        position={[2.4, 3.6, 2.8]}
        intensity={isDark ? 2.15 : 1.85}
        color="#FFF8EC"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-near={0.5}
        shadow-camera-far={10}
        shadow-camera-left={-1.4}
        shadow-camera-right={1.4}
        shadow-camera-top={2.0}
        shadow-camera-bottom={-0.6}
        shadow-bias={-0.0004}
        shadow-normalBias={0.025}
      />

      {/* Fill Light — froide architecturale pour modeler les plis */}
      <directionalLight
        position={[-2.8, 1.9, 1.6]}
        intensity={isDark ? 0.72 : 0.65}
        color="#DFE6F2"
      />

      {/* Rim Light — détoure les épaules et la silhouette */}
      <directionalLight
        position={[0.4, 2.4, -3.2]}
        intensity={isDark ? 1.55 : 0.95}
        color="#F6EDE0"
      />

      {/* Hémisphère subtil pour préserver les détails dans les ombres */}
      <hemisphereLight
        args={[
          isDark ? "#E9E4DC" : "#FFFFFF",
          isDark ? "#23201C" : "#C9C0B3",
          isDark ? 0.45 : 0.55,
        ]}
      />

      {/* Environnement HDR procédural autonome (zéro dépendance externe) */}
      <Environment resolution={256} frames={1} environmentIntensity={isDark ? 0.78 : 0.68}>
        {/* Softbox principale face droite */}
        <Lightformer
          form="rect"
          intensity={2.6}
          color="#FFF7EA"
          position={[4, 3, 4]}
          rotation={[0, -Math.PI / 4, 0]}
          scale={[5, 6, 1]}
        />
        {/* Strip light verticale gauche pour les reliefs textiles */}
        <Lightformer
          form="rect"
          intensity={1.7}
          color="#DCE4F0"
          position={[-5, 2, 1]}
          rotation={[0, Math.PI / 2, 0]}
          scale={[3, 7, 1]}
        />
        {/* Plafond diffus */}
        <Lightformer
          form="ring"
          intensity={1.3}
          color="#FFFFFF"
          position={[0, 6, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={8}
        />
        {/* Contre-jour doux */}
        <Lightformer
          form="rect"
          intensity={2.2}
          color="#F5E4CA"
          position={[0, 2.5, -5]}
          rotation={[0, 0, 0]}
          scale={[6, 4, 1]}
        />
        {/* Rebonds sol pierre chaude */}
        <Lightformer
          form="rect"
          intensity={0.45}
          color={isDark ? "#2C2822" : "#D6CFC3"}
          position={[0, -3, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[10, 10, 1]}
        />
      </Environment>

      {/* Modèle 3D réel (.glb) avec physique soft-body couplée à OrbitControls */}
      <GarmentModel
        glbUrl={glbUrl}
        fabricType={fabricType}
        colorHex={colorHex}
        scale={scale}
        yOffset={yOffset}
        animateFabric={animateFabric}
        motionRef={motionRef}
        onBoundsReady={handleBoundsReady}
      />

      {/* Socle / ombre de contact studio ultra-douce (précalculée 1 frame pour fluidité mobile) */}
      <ContactShadows
        key={`${glbUrl}-${studioTheme}`}
        frames={1}
        position={[0, 0.002, 0]}
        opacity={isDark ? 0.62 : 0.42}
        scale={Math.max(bounds.width * 3.4, 2.4)}
        blur={2.4}
        far={2.2}
        resolution={256}
        color={isDark ? "#000000" : "#3B342B"}
      />

      {/* Disque minéral subtil de galerie sous le vêtement */}
      <mesh position={[0, -0.001, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[Math.max(bounds.width * 1.15, 0.72), 64]} />
        <meshStandardMaterial
          color={isDark ? "#1F1D1A" : "#E1DCD2"}
          roughness={0.94}
          metalness={0.02}
          transparent
          opacity={isDark ? 0.72 : 0.65}
        />
      </mesh>

      {/* Contrôles 360° ultra-fluides */}
      <OrbitControls
        ref={controlsRef}
        makeDefault
        enableDamping
        dampingFactor={0.065}
        enablePan={false}
        rotateSpeed={0.72}
        zoomSpeed={0.82}
        autoRotate={autoRotate}
        autoRotateSpeed={0.75}
        minDistance={Math.max(bounds.baseDistance * 0.36, 0.58)}
        maxDistance={bounds.baseDistance * 2.15}
        minPolarAngle={Math.PI * 0.14}
        maxPolarAngle={Math.PI * 0.52}
        onStart={cancelTransition}
      />
    </>
  );
}
