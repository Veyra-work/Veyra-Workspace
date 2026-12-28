'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import { createVeyraMaterials } from '@/components/three/materials';
import { getDprRange, type ResolvedQualityTier } from '@/components/three/quality-tier';

function PulseAssembly({
  tier,
  completionRatio,
  hasBlocked,
}: {
  tier: ResolvedQualityTier;
  completionRatio: number;
  hasBlocked: boolean;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const coreRef = useRef<THREE.Mesh>(null);
  const mats = useMemo(() => createVeyraMaterials(tier), [tier]);

  const progressArcGeo = useMemo(() => {
    const clamped = Math.max(0.04, Math.min(1, completionRatio));
    return new THREE.TorusGeometry(1.15, 0.042, 16, 80, clamped * Math.PI * 2);
  }, [completionRatio]);

  const baseRingGeo = useMemo(() => new THREE.TorusGeometry(1.15, 0.018, 12, 72), []);
  const waveRibbonGeo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-4.2, -0.45, -0.35),
      new THREE.Vector3(-2.1, 0.25, 0.2),
      new THREE.Vector3(0.0, -0.1, 0.4),
      new THREE.Vector3(2.2, 0.35, -0.1),
      new THREE.Vector3(4.2, -0.2, -0.45),
    ]);
    return new THREE.TubeGeometry(curve, 64, 0.032, 12, false);
  }, []);

  const coreMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#0D2631'),
        metalness: 0.38,
        roughness: 0.35,
        emissive: new THREE.Color(hasBlocked ? '#FFAC6B' : '#C9A96B'),
        emissiveIntensity: 0.08 + completionRatio * 0.28,
      }),
    [completionRatio, hasBlocked]
  );

  useEffect(() => {
    return () => {
      progressArcGeo.dispose();
    };
  }, [progressArcGeo]);

  useEffect(() => {
    return () => {
      coreMat.dispose();
    };
  }, [coreMat]);

  useEffect(() => {
    return () => {
      mats.dispose();
      baseRingGeo.dispose();
      waveRibbonGeo.dispose();
    };
  }, [mats, baseRingGeo, waveRibbonGeo]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.getElapsedTime();
    if (groupRef.current) {
      groupRef.current.rotation.y = Math.sin(t * 0.35) * 0.14;
      groupRef.current.position.y = Math.sin(t * 0.65) * 0.05;
    }
    if (coreRef.current) {
      coreRef.current.rotation.y += dt * 0.22;
      coreRef.current.rotation.x += dt * 0.09;
    }
  });

  return (
    <group ref={groupRef} position={[1.45, 0, 0]}>
      <mesh geometry={waveRibbonGeo} material={mats.gold} position={[-1.5, 0, -0.4]} />
      <mesh geometry={baseRingGeo} material={mats.sapphireGlass} rotation={[0.25, -0.15, 0]} />
      <mesh
        geometry={progressArcGeo}
        material={mats.goldRim}
        rotation={[0.25, -0.15, Math.PI / 2]}
      />
      <mesh ref={coreRef} material={coreMat} scale={0.45}>
        <icosahedronGeometry args={[1, 1]} />
      </mesh>
    </group>
  );
}

export default function DashboardPulseScene({
  tier,
  completionRatio = 0,
  hasBlocked = false,
  onReady,
  onContextLost,
}: {
  tier: ResolvedQualityTier;
  completionRatio?: number;
  hasBlocked?: boolean;
  onReady?: () => void;
  onContextLost?: () => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);
  const [tabActive, setTabActive] = useState(true);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => setVisible(entries[0]?.isIntersecting ?? true),
      { threshold: 0.05 }
    );
    io.observe(el);
    const onVis = () => setTabActive(!document.hidden);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  return (
    <div ref={containerRef} className="h-full w-full pointer-events-none">
      <Canvas
        dpr={getDprRange(tier)}
        camera={{ position: [0, 0.1, 4.4], fov: 36 }}
        frameloop={visible && tabActive ? 'always' : 'demand'}
        gl={{ antialias: tier === 'high', alpha: true, powerPreference: 'low-power' }}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.domElement.addEventListener(
            'webglcontextlost',
            (e) => {
              e.preventDefault();
              onContextLost?.();
            },
            { once: true }
          );
          onReady?.();
        }}
      >
        <ambientLight intensity={0.35} color="#9AC5D6" />
        <directionalLight position={[3, 4, 4]} intensity={1.9} color="#F7E4B6" />
        <directionalLight position={[-4, 1, -2]} intensity={1.1} color="#6EC0D8" />
        <Environment resolution={128} frames={1}>
          <Lightformer form="rect" intensity={2.6} color="#FFF0C8" scale={[5, 2, 1]} position={[3, 3, 4]} target={[0, 0, 0]} />
          <Lightformer form="ring" intensity={1.8} color="#74CCE6" scale={4} position={[-3, 1, -2]} target={[0, 0, 0]} />
        </Environment>
        <PulseAssembly
          tier={tier}
          completionRatio={completionRatio}
          hasBlocked={hasBlocked}
        />
      </Canvas>
    </div>
  );
}
