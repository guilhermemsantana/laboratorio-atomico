import { useMemo } from 'react';
import * as THREE from 'three';
import { PROTON_RADIUS_BOHR } from '../physics/units';
import { getGlowTexture } from './glowTexture';
import { layoutNucleons } from './nucleonLayout';
import { COLORS, DIDACTIC_NUCLEUS_MAGNIFICATION } from './visualConventions';

interface Props {
  protons: number;
  neutrons: number;
  scaleMode: 'didactic' | 'real';
}

/**
 * Núcleo: prótons e nêutrons como esferas (CONVENÇÃO VISUAL).
 * Raio de cada núcleon = raio de carga do próton (CODATA), ampliado no modo didático.
 */
export function NucleusView({ protons, neutrons, scaleMode }: Props) {
  const magnification = scaleMode === 'didactic' ? DIDACTIC_NUCLEUS_MAGNIFICATION : 1;
  const nucleonRadius = PROTON_RADIUS_BOHR * magnification;
  const slots = useMemo(() => layoutNucleons(protons, neutrons, nucleonRadius), [protons, neutrons, nucleonRadius]);
  const glowSize = nucleonRadius * 12 * Math.cbrt(Math.max(1, protons + neutrons));

  if (slots.length === 0) return null;
  return (
    <group>
      {slots.map((s, i) => (
        <mesh key={i} position={s.position}>
          <sphereGeometry args={[nucleonRadius, 64, 48]} />
          <meshStandardMaterial
            color={s.kind === 'proton' ? COLORS.proton : COLORS.neutron}
            emissive={s.kind === 'proton' ? COLORS.proton : COLORS.neutron}
            emissiveIntensity={0.55}
            roughness={0.35}
            metalness={0.05}
          />
        </mesh>
      ))}
      <sprite scale={[glowSize, glowSize, 1]}>
        <spriteMaterial
          map={getGlowTexture()}
          color={COLORS.nucleusGlow}
          transparent
          opacity={0.8}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </sprite>
    </group>
  );
}
