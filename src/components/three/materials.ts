import * as THREE from 'three';
import type { ResolvedQualityTier } from '@/components/three/quality-tier';

export interface VeyraMaterialSet {
  gold: THREE.MeshPhysicalMaterial;
  goldRim: THREE.MeshPhysicalMaterial;
  sapphireGlass: THREE.MeshPhysicalMaterial;
  smokedCore: THREE.MeshStandardMaterial;
  dispose: () => void;
}

export function createVeyraMaterials(tier: ResolvedQualityTier): VeyraMaterialSet {
  const gold = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#C9A96B'),
    metalness: 0.94,
    roughness: 0.24,
    clearcoat: 0.28,
    clearcoatRoughness: 0.34,
    envMapIntensity: 1.4,
  });

  const goldRim = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#E8D39A'),
    metalness: 0.96,
    roughness: 0.16,
    envMapIntensity: 1.55,
  });

  const sapphireGlass =
    tier === 'high'
      ? new THREE.MeshPhysicalMaterial({
          color: new THREE.Color('#1B5B73'),
          metalness: 0.08,
          roughness: 0.08,
          transmission: 0.84,
          ior: 1.52,
          thickness: 1.4,
          attenuationColor: new THREE.Color('#0A2633'),
          attenuationDistance: 1.8,
          envMapIntensity: 1.45,
          clearcoat: 1.0,
          clearcoatRoughness: 0.06,
        })
      : new THREE.MeshPhysicalMaterial({
          color: new THREE.Color('#276F87'),
          transparent: true,
          opacity: 0.56,
          metalness: 0.2,
          roughness: 0.14,
          clearcoat: 1.0,
          clearcoatRoughness: 0.12,
          envMapIntensity: 1.35,
        });

  const smokedCore = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#0D2631'),
    metalness: 0.38,
    roughness: 0.35,
    emissive: new THREE.Color('#C9A96B'),
    emissiveIntensity: 0.08,
  });

  return {
    gold,
    goldRim,
    sapphireGlass,
    smokedCore,
    dispose() {
      gold.dispose();
      goldRim.dispose();
      sapphireGlass.dispose();
      smokedCore.dispose();
    },
  };
}

/** Creates an original tapered VEYRA gold ribbon geometry along a smooth spline. */
export function buildConvergenceRibbonGeometry(mirror: 1 | -1): THREE.TubeGeometry {
  const pts = [
    new THREE.Vector3(mirror * 1.45, 1.55, -0.35),
    new THREE.Vector3(mirror * 1.02, 0.55, 0.48),
    new THREE.Vector3(mirror * 0.42, -0.45, 0.62),
    new THREE.Vector3(mirror * 0.02, -1.25, 0.05),
    new THREE.Vector3(mirror * -0.38, -0.78, -0.58),
    new THREE.Vector3(mirror * -0.82, 0.28, -0.72),
  ];
  const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.5);
  return new THREE.TubeGeometry(curve, 96, 0.085, 20, false);
}
