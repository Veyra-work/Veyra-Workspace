'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import gsap from 'gsap';
import {
  buildConvergenceRibbonGeometry,
  createVeyraMaterials,
} from '@/components/three/materials';
import { getDprRange, type ResolvedQualityTier } from '@/components/three/quality-tier';

interface RelicProps {
  tier: ResolvedQualityTier;
  mode: 'login' | 'invite';
  paused: boolean;
}

function RelicAssembly({ tier, mode, paused }: RelicProps) {
  const rootRef = useRef<THREE.Group>(null);
  const ribbonsRef = useRef<THREE.Group>(null);
  const coreRef = useRef<THREE.Mesh>(null);
  const { pointer, invalidate } = useThree();

  const mats = useMemo(() => createVeyraMaterials(tier), [tier]);
  const geo = useMemo(() => {
    const leftRibbon = buildConvergenceRibbonGeometry(1, tier);
    const rightRibbon = buildConvergenceRibbonGeometry(-1, tier);
    const knot = new THREE.TorusKnotGeometry(
      0.66,
      0.16,
      tier === 'high' ? 128 : 72,
      tier === 'high' ? 22 : 14,
      2,
      3
    );
    const outerRing = new THREE.TorusGeometry(1.56, 0.016, 14, tier === 'high' ? 96 : 64);
    const innerRing = new THREE.TorusGeometry(1.24, 0.011, 12, tier === 'high' ? 72 : 48);
    return { leftRibbon, rightRibbon, knot, outerRing, innerRing };
  }, [tier]);

  useEffect(() => {
    return () => {
      mats.dispose();
      geo.leftRibbon.dispose();
      geo.rightRibbon.dispose();
      geo.knot.dispose();
      geo.outerRing.dispose();
      geo.innerRing.dispose();
    };
  }, [mats, geo]);

  // Properly scoped GSAP context — kills all active tweens on unmount or mode change (UI-09 fix)
  useEffect(() => {
    if (!ribbonsRef.current) return;
    const ctx = gsap.context(() => {
      if (ribbonsRef.current) {
        gsap.to(ribbonsRef.current.rotation, {
          y: mode === 'invite' ? 0.36 : 0,
          z: mode === 'invite' ? 0.1 : 0,
          duration: 0.72,
          ease: 'power3.out',
          onUpdate: () => invalidate(),
        });
      }
      gsap.to(mats.smokedCore, {
        emissiveIntensity: mode === 'invite' ? 0.28 : 0.14,
        duration: 0.72,
        ease: 'power2.out',
        onUpdate: () => invalidate(),
      });
    });
    return () => ctx.revert();
  }, [mode, mats, invalidate]);

  // Keep pointer parallax responsive even when idle spin is paused
  useEffect(() => {
    if (!paused) return;
    const onMove = () => invalidate();
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, [paused, invalidate]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    if (!rootRef.current || !ribbonsRef.current || !coreRef.current) return;

    const targetRotY = pointer.x * 0.16;
    const targetRotX = -pointer.y * 0.09;
    rootRef.current.rotation.y = THREE.MathUtils.damp(rootRef.current.rotation.y, targetRotY, 3.6, dt);
    rootRef.current.rotation.x = THREE.MathUtils.damp(rootRef.current.rotation.x, targetRotX, 3.6, dt);

    if (!paused) {
      const t = state.clock.getElapsedTime();
      rootRef.current.position.y = Math.sin(t * 0.72) * 0.07;
      coreRef.current.rotation.y += dt * 0.2;
      coreRef.current.rotation.x = Math.sin(t * 0.42) * 0.1 + 0.26;
      ribbonsRef.current.rotation.z += dt * 0.028;
    }
  });

  return (
    <group ref={rootRef} scale={tier === 'high' ? 0.92 : 0.86}>
      <mesh ref={coreRef} geometry={geo.knot} material={mats.sapphireGlass} />
      <mesh scale={0.42} material={mats.smokedCore}>
        <octahedronGeometry args={[0.9, 1]} />
      </mesh>
      <group ref={ribbonsRef}>
        <mesh geometry={geo.leftRibbon} material={mats.gold} />
        <mesh geometry={geo.rightRibbon} material={mats.goldRim} />
      </group>
      <mesh geometry={geo.outerRing} material={mats.goldRim} rotation={[1.15, 0.35, 0]} />
      <mesh geometry={geo.innerRing} material={mats.sapphireGlass} rotation={[-0.75, 0.42, 0.2]} />
    </group>
  );
}

export default function AuthRelicScene({
  tier,
  mode = 'login',
  paused = false,
  onReady,
  onContextLost,
}: {
  tier: ResolvedQualityTier;
  mode?: 'login' | 'invite';
  paused?: boolean;
  onReady?: () => void;
  onContextLost?: () => void;
}) {
  const [tabActive, setTabActive] = useState(true);

  useEffect(() => {
    const onVis = () => setTabActive(!document.hidden);
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  return (
    <Canvas
      dpr={getDprRange(tier)}
      camera={{ position: [0, 0.08, 5.6], fov: 36 }}
      frameloop={tabActive && !paused ? 'always' : 'demand'}
      gl={{
        antialias: tier === 'high',
        alpha: true,
        powerPreference: 'high-performance',
      }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.18;
        gl.domElement.addEventListener(
          'webglcontextlost',
          (event) => {
            event.preventDefault();
            onContextLost?.();
          },
          { once: true }
        );
        onReady?.();
      }}
      className="h-full w-full"
    >
      <ambientLight intensity={0.42} color="#B8DAE8" />
      <hemisphereLight args={['#3A8CA8', '#0B1D27', 0.72]} />
      <directionalLight position={[4.5, 5, 4.5]} intensity={2.4} color="#FFF0C8" />
      <directionalLight position={[-4.5, 2.5, -2.5]} intensity={1.7} color="#8BD3E6" />
      <pointLight position={[0, -2.2, 2.8]} intensity={1.25} color="#E6D29F" distance={9} />

      {/* 5-panel procedural studio softboxes — zero CDN downloads */}
      <Environment resolution={tier === 'high' ? 256 : 128} frames={1}>
        <Lightformer form="rect" intensity={3.2} color="#FFF4D6" scale={[6, 2.5, 1]} position={[4, 3, 4]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={2.2} color="#F4EFE3" scale={[4, 3, 1]} position={[-4, 1.5, 3]} target={[0, 0, 0]} />
        <Lightformer form="ring" intensity={2.6} color="#8BD3E6" scale={5.5} position={[-4, 2.5, -3]} target={[0, 0, 0]} />
        <Lightformer form="circle" intensity={1.8} color="#E6D29F" scale={3.2} position={[0, -3.5, 2]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={1.6} color="#2B728A" scale={[8, 4, 1]} position={[0, 4.5, -5]} target={[0, 0, 0]} />
      </Environment>

      <RelicAssembly tier={tier} mode={mode} paused={paused} />
    </Canvas>
  );
}
