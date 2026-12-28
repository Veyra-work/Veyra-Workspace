'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import { createVeyraMaterials } from '@/components/three/materials';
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
  tier,
  onHover,
  onSelect,
}: {
  node: ConstellationTeamNode;
  position: [number, number, number];
  isSelected: boolean;
  isHovered: boolean;
  tier: ResolvedQualityTier;
  onHover: (slug: string | null) => void;
  onSelect: (slug: string) => void;
}) {
  const ref = useRef<THREE.Group>(null);
  const innerRef = useRef<THREE.Group>(null);
  const mats = useMemo(() => createVeyraMaterials(tier), [tier]);

  useEffect(() => () => mats.dispose(), [mats]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.getElapsedTime();
    if (ref.current) {
      const targetY = position[1] + (isHovered || isSelected ? 0.16 : 0) + Math.sin(t * 0.8 + position[0]) * 0.05;
      const targetScale = isHovered || isSelected ? 1.12 : 1.0;
      ref.current.position.y = THREE.MathUtils.damp(ref.current.position.y, targetY, 5, dt);
      const s = THREE.MathUtils.damp(ref.current.scale.x, targetScale, 5, dt);
      ref.current.scale.setScalar(s);
    }
    if (innerRef.current) {
      innerRef.current.rotation.y += dt * (isHovered || isSelected ? 0.65 : 0.24);
    }
  });

  const activeMat = isHovered || isSelected ? mats.goldRim : mats.gold;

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
      <group ref={innerRef}>
        {node.motifKey === 'tech' ? (
          <>
            <mesh material={mats.sapphireGlass}>
              <octahedronGeometry args={[0.62, 0]} />
            </mesh>
            <mesh material={activeMat} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.92, 0.025, 12, 48]} />
            </mesh>
            <mesh material={mats.goldRim} rotation={[0.45, 0.45, 0]}>
              <torusGeometry args={[0.78, 0.016, 12, 48]} />
            </mesh>
          </>
        ) : node.motifKey === 'bizdev' ? (
          <>
            <mesh material={activeMat}>
              <torusKnotGeometry args={[0.52, 0.085, 84, 16, 2, 3]} />
            </mesh>
            <mesh material={mats.sapphireGlass}>
              <sphereGeometry args={[0.36, 28, 28]} />
            </mesh>
          </>
        ) : (
          <>
            <mesh material={mats.sapphireGlass} position={[0, -0.22, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.72, 0.055, 14, 48]} />
            </mesh>
            <mesh material={mats.sapphireGlass} position={[0, 0.04, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.52, 0.045, 14, 40]} />
            </mesh>
            <mesh material={activeMat} position={[0, 0.28, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.3, 0.036, 12, 32]} />
            </mesh>
            <mesh material={activeMat}>
              <cylinderGeometry args={[0.032, 0.055, 1.35, 16]} />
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
    const z = aspect < 1.15 ? 10.6 : aspect < 1.6 ? 8.2 : 6.4;
    camera.position.set(0, aspect < 1.15 ? 1.1 : 0.85, z);
    camera.updateProjectionMatrix();
  }, [camera, size.width, size.height]);
  return null;
}

function ConstellationRing({ tier }: { tier: ResolvedQualityTier }) {
  const mats = useMemo(() => createVeyraMaterials(tier), [tier]);
  useEffect(() => () => mats.dispose(), [mats]);
  return (
    <mesh material={mats.gold} position={[0, -0.58, -0.2]} rotation={[Math.PI / 2, 0, 0]}>
      <torusGeometry args={[3.15, 0.014, 12, 128]} />
    </mesh>
  );
}

export default function TeamsConstellationScene({
  tier,
  teams,
  selectedSlug,
  hoveredSlug,
  onHoverTeam,
  onSelectTeam,
  onReady,
  onContextLost,
}: {
  tier: ResolvedQualityTier;
  teams: ConstellationTeamNode[];
  selectedSlug: string | null;
  hoveredSlug: string | null;
  onHoverTeam: (slug: string | null) => void;
  onSelectTeam: (slug: string) => void;
  onReady?: () => void;
  onContextLost?: () => void;
}) {
  const [tabActive, setTabActive] = useState(true);
  useEffect(() => {
    const onVis = () => setTabActive(!document.hidden);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      document.body.style.cursor = 'auto';
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  const positions: [number, number, number][] = useMemo(() => {
    const n = Math.max(1, teams.length);
    return teams.map((_, idx) => {
      if (n === 3) {
        return idx === 0 ? [-2.55, 0, 0.2] : idx === 1 ? [0, 0.2, -0.35] : [2.55, 0, 0.2];
      }
      const spread = 2.6;
      const offset = (idx - (n - 1) / 2) * spread;
      return [offset, 0, 0];
    });
  }, [teams]);

  return (
    <Canvas
      dpr={getDprRange(tier)}
      camera={{ position: [0, 0.85, 6.4], fov: 38 }}
      frameloop={tabActive ? 'always' : 'demand'}
      gl={{ antialias: tier === 'high', alpha: true, powerPreference: 'high-performance' }}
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
      className="h-full w-full"
    >
      <ambientLight intensity={0.32} color="#9AC5D6" />
      <directionalLight position={[4, 5, 5]} intensity={2.0} color="#F7E4B6" />
      <directionalLight position={[-4, 2, -3]} intensity={1.2} color="#6EC0D8" />
      <Environment resolution={128} frames={1}>
        <Lightformer form="rect" intensity={2.5} color="#FFF0C8" scale={[6, 2, 1]} position={[4, 3, 4]} target={[0, 0, 0]} />
        <Lightformer form="ring" intensity={1.8} color="#74CCE6" scale={5} position={[-3, 1, -3]} target={[0, 0, 0]} />
      </Environment>

      <ResponsiveConstellationCamera />
      <ConstellationRing tier={tier} />
      {teams.map((team, idx) => (
        <TeamMotifNode
          key={team.slug}
          node={team}
          position={positions[idx] ?? [0, 0, 0]}
          isSelected={selectedSlug === team.slug}
          isHovered={hoveredSlug === team.slug}
          tier={tier}
          onHover={onHoverTeam}
          onSelect={onSelectTeam}
        />
      ))}
    </Canvas>
  );
}
