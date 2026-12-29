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
    const clamped = Math.max(0.05, Math.min(1, completionRatio));
    return new THREE.TorusGeometry(1.06, 0.048, 16, 80, clamped * Math.PI * 2);
  }, [completionRatio]);

  const baseRingGeo = useMemo(() => new THREE.TorusGeometry(1.06, 0.02, 12, 72), []);
  const outerHaloGeo = useMemo(() => new THREE.TorusGeometry(1.38, 0.011, 10, 72), []);
  const waveRibbonGeo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-4.0, -0.35, -0.35),
      new THREE.Vector3(-1.8, 0.25, 0.2),
      new THREE.Vector3(0.0, -0.08, 0.4),
      new THREE.Vector3(1.9, 0.28, -0.1),
      new THREE.Vector3(3.8, -0.18, -0.4),
    ]);
    return new THREE.TubeGeometry(curve, 64, 0.03, 12, false);
  }, []);

  const coreMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(hasBlocked ? '#C97745' : '#4DA1BC'),
        metalness: 0.25,
        roughness: 0.14,
        clearcoat: 1.0,
        emissive: new THREE.Color(hasBlocked ? '#D97B3C' : '#C9A96B'),
        emissiveIntensity: 0.18 + completionRatio * 0.25,
      }),
    [completionRatio, hasBlocked]
  );

  useEffect(() => () => progressArcGeo.dispose(), [progressArcGeo]);
  useEffect(() => () => coreMat.dispose(), [coreMat]);
  useEffect(
    () => () => {
      mats.dispose();
      baseRingGeo.dispose();
      outerHaloGeo.dispose();
      waveRibbonGeo.dispose();
    },
    [mats, baseRingGeo, outerHaloGeo, waveRibbonGeo]
  );

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.getElapsedTime();
    if (groupRef.current) {
      groupRef.current.rotation.y = Math.sin(t * 0.35) * 0.14;
      groupRef.current.position.y = Math.sin(t * 0.6) * 0.04;
    }
    if (coreRef.current) {
      coreRef.current.rotation.y += dt * 0.22;
      coreRef.current.rotation.x += dt * 0.08;
    }
  });

  return (
    <group ref={groupRef} position={[0.4, 0, 0]} scale={1.08}>
      <mesh geometry={waveRibbonGeo} material={mats.gold} position={[-0.9, 0, -0.4]} />
      <mesh geometry={outerHaloGeo} material={mats.sapphireGlass} rotation={[-0.2, 0.3, 0]} />
      <mesh geometry={baseRingGeo} material={mats.sapphireGlass} rotation={[0.25, -0.15, 0]} />
      <mesh
        geometry={progressArcGeo}
        material={mats.goldRim}
        rotation={[0.25, -0.15, Math.PI / 2]}
      />
      <mesh ref={coreRef} material={coreMat} scale={0.44}>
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
        camera={{ position: [0, 0.05, 4.1], fov: 36 }}
        frameloop={visible && tabActive ? 'always' : 'demand'}
        gl={{ antialias: tier === 'high', alpha: true, powerPreference: 'low-power' }}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.18;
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
        <ambientLight intensity={0.45} color="#B8DAE8" />
        <directionalLight position={[3, 4, 4]} intensity={2.3} color="#FFF1CC" />
        <directionalLight position={[-4, 1, -2]} intensity={1.5} color="#8BD3E6" />
        <Environment resolution={128} frames={1}>
          <Lightformer form="rect" intensity={3.0} color="#FFF2CE" scale={[5, 2, 1]} position={[3, 3, 4]} target={[0, 0, 0]} />
          <Lightformer form="ring" intensity={2.4} color="#8BD3E6" scale={4.5} position={[-3, 1, -2]} target={[0, 0, 0]} />
          <Lightformer form="circle" intensity={1.5} color="#E6D29F" scale={2.5} position={[0, -3, 2]} target={[0, 0, 0]} />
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
