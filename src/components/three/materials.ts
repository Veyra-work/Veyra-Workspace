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
    color: new THREE.Color('#D4B474'),
    metalness: 0.92,
    roughness: 0.22,
    clearcoat: 0.32,
    clearcoatRoughness: 0.28,
    envMapIntensity: 1.55,
  });

  const goldRim = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#EBD7A1'),
    metalness: 0.95,
    roughness: 0.14,
    envMapIntensity: 1.8,
  });

  // Calibrated luminous sapphire glass so geometry reads jewel-like rather than muddy black
  const sapphireGlass =
    tier === 'high'
      ? new THREE.MeshPhysicalMaterial({
          color: new THREE.Color('#4DA1BC'),
          metalness: 0.08,
          roughness: 0.09,
          transmission: 0.72,
          ior: 1.48,
          thickness: 0.85,
          attenuationColor: new THREE.Color('#143542'),
          attenuationDistance: 2.6,
          envMapIntensity: 1.65,
          clearcoat: 1.0,
          clearcoatRoughness: 0.06,
          emissive: new THREE.Color('#184C60'),
          emissiveIntensity: 0.18,
        })
      : new THREE.MeshPhysicalMaterial({
          color: new THREE.Color('#3C91AC'),
          transparent: true,
          opacity: 0.68,
          metalness: 0.22,
          roughness: 0.12,
          clearcoat: 1.0,
          clearcoatRoughness: 0.1,
          envMapIntensity: 1.45,
          emissive: new THREE.Color('#194D61'),
          emissiveIntensity: 0.22,
        });

  const smokedCore = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#133847'),
    metalness: 0.42,
    roughness: 0.28,
    emissive: new THREE.Color('#C9A96B'),
    emissiveIntensity: 0.14,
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

/**
 * Builds an original sculpted, tapered VEYRA champagne-gold ribbon lofted along
 * a CatmullRom spline (wider architectural wings tapering into the V apex).
 * Scales segment resolution smoothly by device quality tier.
 */
export function buildConvergenceRibbonGeometry(
  mirror: 1 | -1,
  tier: ResolvedQualityTier = 'high'
): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector3(mirror * 1.28, 1.32, -0.25),
    new THREE.Vector3(mirror * 0.92, 0.48, 0.46),
    new THREE.Vector3(mirror * 0.36, -0.42, 0.56),
    new THREE.Vector3(mirror * 0.02, -1.08, 0.06),
    new THREE.Vector3(mirror * -0.34, -0.68, -0.52),
    new THREE.Vector3(mirror * -0.74, 0.28, -0.62),
  ];
  const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.5);
  const tubularSegments = tier === 'high' ? 96 : 52;
  const radialSegments = tier === 'high' ? 16 : 10;
  const geo = new THREE.TubeGeometry(curve, tubularSegments, 0.075, radialSegments, false);

  // Subtle tapered sculptural profile: thicker near upper wings, slender at apex & tail
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const center = new THREE.Vector3();
  const v = new THREE.Vector3();
  const ringStride = radialSegments + 1;

  for (let i = 0; i <= tubularSegments; i++) {
    const u = i / tubularSegments;
    curve.getPointAt(u, center);
    // Smooth sine-arch taper between 0.52 and 1.38
    const radiusScale = 0.56 + 0.78 * Math.pow(Math.sin(u * Math.PI), 0.75) * (1 - 0.25 * u);
    const flattenZ = 0.65;
    for (let j = 0; j < ringStride; j++) {
      const idx = i * ringStride + j;
      v.fromBufferAttribute(pos, idx).sub(center);
      v.x *= radiusScale;
      v.y *= radiusScale;
      v.z *= radiusScale * flattenZ;
      pos.setXYZ(idx, center.x + v.x, center.y + v.y, center.z + v.z);
    }
  }
  geo.computeVertexNormals();
  return geo;
}
