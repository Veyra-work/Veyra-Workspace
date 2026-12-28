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
  const { pointer } = useThree();

  const mats = useMemo(() => createVeyraMaterials(tier), [tier]);
  const geo = useMemo(() => {
    const leftRibbon = buildConvergenceRibbonGeometry(1);
    const rightRibbon = buildConvergenceRibbonGeometry(-1);
    const knot = new THREE.TorusKnotGeometry(0.76, 0.19, tier === 'high' ? 144 : 84, tier === 'high' ? 24 : 16, 2, 3);
    const outerRing = new THREE.TorusGeometry(1.75, 0.018, 16, 96);
    const innerRing = new THREE.TorusGeometry(1.38, 0.012, 12, 72);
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

  // Smoothly transition ribbons & core glow when switching Login <-> Invite
  useEffect(() => {
    if (!ribbonsRef.current) return;
    gsap.to(ribbonsRef.current.rotation, {
      y: mode === 'invite' ? 0.42 : 0,
      z: mode === 'invite' ? 0.14 : 0,
      duration: 0.8,
      ease: 'power3.out',
    });
    gsap.to(mats.smokedCore, {
      emissiveIntensity: mode === 'invite' ? 0.22 : 0.08,
      duration: 0.8,
      ease: 'power2.out',
    });
  }, [mode, mats]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    if (!rootRef.current || !ribbonsRef.current || !coreRef.current) return;

    // Gentle damped pointer parallax (even subtle while composed)
    const targetRotY = pointer.x * 0.16;
    const targetRotX = -pointer.y * 0.09;
    rootRef.current.rotation.y = THREE.MathUtils.damp(rootRef.current.rotation.y, targetRotY, 3.2, dt);
    rootRef.current.rotation.x = THREE.MathUtils.damp(rootRef.current.rotation.x, targetRotX, 3.2, dt);

    if (!paused) {
      const t = state.clock.getElapsedTime();
      rootRef.current.position.y = Math.sin(t * 0.72) * 0.08;
      coreRef.current.rotation.y += dt * 0.18;
      coreRef.current.rotation.x = Math.sin(t * 0.42) * 0.12 + 0.28;
      ribbonsRef.current.rotation.z += dt * 0.03;
    }
  });

  return (
    <group ref={rootRef} scale={tier === 'high' ? 1.0 : 0.9}>
      {/* Central translucent sapphire optical torus knot */}
      <mesh ref={coreRef} geometry={geo.knot} material={mats.sapphireGlass} />

      {/* Warm smoked core anchor */}
      <mesh scale={0.44} material={mats.smokedCore}>
        <octahedronGeometry args={[0.9, 1]} />
      </mesh>

      {/* Dual converging brushed champagne-gold ribbons */}
      <group ref={ribbonsRef}>
        <mesh geometry={geo.leftRibbon} material={mats.gold} />
        <mesh geometry={geo.rightRibbon} material={mats.goldRim} />
      </group>

      {/* Architectural calibration rings */}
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
      camera={{ position: [0, 0.15, 5.2], fov: 36 }}
      frameloop={tabActive && !paused ? 'always' : 'demand'}
      gl={{
        antialias: tier === 'high',
        alpha: true,
        powerPreference: 'high-performance',
      }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.08;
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
      <ambientLight intensity={0.28} color="#9AC5D6" />
      <hemisphereLight args={['#245E73', '#071015', 0.55]} />
      <directionalLight position={[4, 5, 4]} intensity={2.0} color="#F7E4B6" />
      <directionalLight position={[-4.5, 2, -3]} intensity={1.3} color="#6EC0D8" />
      <pointLight position={[0, -2.5, 2.5]} intensity={0.9} color="#C9A96B" distance={8} />

      {/* Local procedural studio HDRI Lightformers — zero external CDN failure risk */}
      <Environment resolution={tier === 'high' ? 256 : 128} frames={1}>
        <Lightformer
          form="rect"
          intensity={2.8}
          color="#FFF1CC"
          scale={[6, 2.5, 1]}
          position={[4, 3, 4]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="ring"
          intensity={2.0}
          color="#7BD2EC"
          scale={5}
          position={[-4, 2, -3]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="circle"
          intensity={1.5}
          color="#D5B26E"
          scale={3}
          position={[0, -3.5, 2]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={1.2}
          color="#1D556A"
          scale={[8, 4, 1]}
          position={[0, 4, -5]}
          target={[0, 0, 0]}
        />
      </Environment>

      <RelicAssembly tier={tier} mode={mode} paused={paused} />
    </Canvas>
  );
}
