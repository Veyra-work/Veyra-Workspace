'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import { createVeyraMaterials, type VeyraMaterialSet } from '@/components/three/materials';
import { getDprRange, type ResolvedQualityTier } from '@/components/three/quality-tier';
import type { TeamMotifKey } from '@/types/database';

export interface ConstellationTeamNode {
  slug: string;
  name: string;
  motifKey: TeamMotifKey;
}

function TeamMotifNode({
  node,
  position,
  isSelected,
  isHovered,
  anyActive,
  tier,
  mats,
  onHover,
  onSelect,
}: {
  node: ConstellationTeamNode;
  position: [number, number, number];
  isSelected: boolean;
  isHovered: boolean;
  anyActive: boolean;
  tier: ResolvedQualityTier;
  mats: VeyraMaterialSet;
  onHover: (slug: string | null) => void;
  onSelect: (slug: string) => void;
}) {
  const ref = useRef<THREE.Group>(null);
  const innerRef = useRef<THREE.Group>(null);
  const focused = isHovered || isSelected;

  useEffect(() => {
    return () => {
      document.body.style.cursor = 'auto';
    };
  }, []);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.getElapsedTime();
    if (ref.current) {
      const targetY =
        position[1] + (focused ? 0.18 : 0) + Math.sin(t * 0.8 + position[0]) * 0.045;
      const targetScale = focused ? 1.12 : anyActive ? 0.94 : 1.0;
      ref.current.position.y = THREE.MathUtils.damp(ref.current.position.y, targetY, 5, dt);
      const s = THREE.MathUtils.damp(ref.current.scale.x, targetScale, 5, dt);
      ref.current.scale.setScalar(s);
    }
    if (innerRef.current) {
      innerRef.current.rotation.y += dt * (focused ? 0.62 : 0.22);
    }
  });

  const activeMat = focused ? mats.goldRim : mats.gold;
  const knotTubular = tier === 'high' ? 84 : 48;
  const knotRadial = tier === 'high' ? 16 : 10;

  return (
    <group
      ref={ref}
      position={position}
      onPointerOver={(e) => {
        e.stopPropagation();
        document.body.style.cursor = 'pointer';
        onHover(node.slug);
      }}
      onPointerOut={() => {
        document.body.style.cursor = 'auto';
        onHover(null);
      }}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(node.slug);
      }}
    >
      {/* Subtle luminous base halo anchoring each sculpture onto the shared orbit */}
      <mesh
        material={focused ? mats.goldRim : mats.sapphireGlass}
        position={[0, -0.58, 0]}
        rotation={[Math.PI / 2, 0, 0]}
      >
        <torusGeometry args={[0.52, 0.016, 10, 40]} />
      </mesh>

      <group ref={innerRef}>
        {node.motifKey === 'tech' ? (
          <>
            <mesh material={mats.sapphireGlass}>
              <octahedronGeometry args={[0.58, 0]} />
            </mesh>
            <mesh material={activeMat} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.88, 0.026, 12, 48]} />
            </mesh>
            <mesh material={mats.goldRim} rotation={[0.5, 0.45, 0]}>
              <torusGeometry args={[0.74, 0.018, 12, 48]} />
            </mesh>
            <mesh material={mats.goldRim} scale={0.2}>
              <octahedronGeometry args={[1, 0]} />
            </mesh>
          </>
        ) : node.motifKey === 'bizdev' ? (
          <>
            <mesh material={activeMat}>
              <torusKnotGeometry args={[0.5, 0.088, knotTubular, knotRadial, 2, 3]} />
            </mesh>
            <mesh material={mats.sapphireGlass}>
              <sphereGeometry args={[0.34, 24, 24]} />
            </mesh>
          </>
        ) : (
          <>
            <mesh material={mats.sapphireGlass} position={[0, -0.22, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.72, 0.056, 14, 48]} />
            </mesh>
            <mesh material={mats.sapphireGlass} position={[0, 0.05, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.52, 0.046, 14, 40]} />
            </mesh>
            <mesh material={activeMat} position={[0, 0.3, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.3, 0.036, 12, 32]} />
            </mesh>
            <mesh material={activeMat}>
              <cylinderGeometry args={[0.028, 0.055, 1.28, 16]} />
            </mesh>
            <mesh material={mats.goldRim} position={[0, 0.68, 0]}>
              <sphereGeometry args={[0.065, 16, 16]} />
            </mesh>
          </>
        )}
      </group>
    </group>
  );
}

function ResponsiveConstellationCamera() {
  const { camera, size } = useThree();
  useEffect(() => {
    const aspect = size.width / Math.max(1, size.height);
    const z = aspect < 1.3 ? 9.8 : aspect < 2.2 ? 7.2 : 5.8;
    camera.position.set(0, 0.92, z);
    camera.lookAt(0, -0.05, 0);
    camera.updateProjectionMatrix();
  }, [camera, size.width, size.height]);
  return null;
}

function ConstellationContent({
  tier,
  teams,
  selectedSlug,
  hoveredSlug,
  onHoverTeam,
  onSelectTeam,
}: {
  tier: ResolvedQualityTier;
  teams: ConstellationTeamNode[];
  selectedSlug: string | null;
  hoveredSlug: string | null;
  onHoverTeam: (slug: string | null) => void;
  onSelectTeam: (slug: string) => void;
}) {
  // Single shared material pool across ALL nodes & orbital ring (4x -> 1x allocation fix!)
  const mats = useMemo(() => createVeyraMaterials(tier), [tier]);
  useEffect(() => () => mats.dispose(), [mats]);

  const positions: [number, number, number][] = useMemo(() => {
    const n = Math.max(1, teams.length);
    return teams.map((_, idx) => {
      if (n === 3) {
        return idx === 0 ? [-2.75, 0.05, 0.15] : idx === 1 ? [0, 0.15, -0.2] : [2.75, 0.05, 0.15];
      }
      const spread = 2.6;
      return [(idx - (n - 1) / 2) * spread, 0, 0];
    });
  }, [teams]);

  const anyActive = Boolean(hoveredSlug || selectedSlug);

  return (
    <>
      <ResponsiveConstellationCamera />
      <mesh material={mats.gold} position={[0, -0.58, -0.1]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[3.35, 0.014, 12, 128]} />
      </mesh>
      <mesh material={mats.sapphireGlass} position={[0, -0.58, -0.1]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[2.1, 0.008, 10, 96]} />
      </mesh>
      {teams.map((team, idx) => (
        <TeamMotifNode
          key={team.slug}
          node={team}
          position={positions[idx] ?? [0, 0, 0]}
          isSelected={selectedSlug === team.slug}
          isHovered={hoveredSlug === team.slug}
          anyActive={anyActive}
          tier={tier}
          mats={mats}
          onHover={onHoverTeam}
          onSelect={onSelectTeam}
        />
      ))}
    </>
  );
}

export default function TeamsConstellationScene({
  tier,
  teams,
  selectedSlug,
  hoveredSlug,
  paused = false,
  onHoverTeam,
  onSelectTeam,
  onReady,
  onContextLost,
}: {
  tier: ResolvedQualityTier;
  teams: ConstellationTeamNode[];
  selectedSlug: string | null;
  hoveredSlug: string | null;
  paused?: boolean;
  onHoverTeam: (slug: string | null) => void;
  onSelectTeam: (slug: string) => void;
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
      document.body.style.cursor = 'auto';
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  return (
    <div ref={containerRef} className="h-full w-full">
      <Canvas
        dpr={getDprRange(tier)}
        camera={{ position: [0, 0.92, 6.2], fov: 38 }}
        frameloop={visible && tabActive && !paused ? 'always' : 'demand'}
        gl={{ antialias: tier === 'high', alpha: true, powerPreference: 'high-performance' }}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.22;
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
        className="h-full w-full"
      >
        <ambientLight intensity={0.48} color="#B8DAE8" />
        <hemisphereLight args={['#469AB5', '#0B1D27', 0.72]} />
        <directionalLight position={[4.5, 5, 5]} intensity={2.4} color="#FFF2CE" />
        <directionalLight position={[-4.5, 2.5, -3]} intensity={1.6} color="#8BD3E6" />
        <pointLight position={[0, 1.5, 3]} intensity={0.95} color="#E6D29F" distance={10} />
        <Environment resolution={128} frames={1}>
          <Lightformer form="rect" intensity={3.2} color="#FFF4D6" scale={[6, 2.5, 1]} position={[4, 3, 4]} target={[0, 0, 0]} />
          <Lightformer form="rect" intensity={2.2} color="#F4EFE3" scale={[4, 2, 1]} position={[-4, 2, 3]} target={[0, 0, 0]} />
          <Lightformer form="ring" intensity={2.6} color="#8BD3E6" scale={5.5} position={[-3, 1.5, -3]} target={[0, 0, 0]} />
          <Lightformer form="circle" intensity={1.6} color="#E6D29F" scale={3} position={[0, -3, 2]} target={[0, 0, 0]} />
        </Environment>

        <ConstellationContent
          tier={tier}
          teams={teams}
          selectedSlug={selectedSlug}
          hoveredSlug={hoveredSlug}
          onHoverTeam={onHoverTeam}
          onSelectTeam={onSelectTeam}
        />
      </Canvas>
    </div>
  );
}
