/**
 * Posições dos núcleons dentro do núcleo (CONVENÇÃO VISUAL).
 * Núcleons não ficam em posições fixas; isto é só um arranjo compacto e
 * determinístico para desenhar. Raio do arranjo ∝ A^(1/3), como o raio nuclear real.
 */
import type { Vec3 } from '../scene/types';

export interface NucleonSlot {
  kind: 'proton' | 'neutron';
  position: Vec3;
}

export function layoutNucleons(protons: number, neutrons: number, nucleonRadius: number): NucleonSlot[] {
  const total = protons + neutrons;
  if (total === 0) return [];
  // Intercala prótons e nêutrons para não formar "lados" de cada tipo.
  const kinds: ('proton' | 'neutron')[] = [];
  let placedProtons = 0;
  for (let i = 0; i < total; i++) {
    // Distribuição uniforme (estilo Bresenham): a fração de prótons já colocados acompanha Z/A.
    const isProton = placedProtons < protons && (placedProtons + 1) / (i + 1) <= protons / total + 1e-9;
    kinds.push(isProton || i - placedProtons >= neutrons ? 'proton' : 'neutron');
    if (kinds[i] === 'proton') placedProtons++;
  }
  if (total === 1) return [{ kind: kinds[0]!, position: [0, 0, 0] }];
  // Espiral de Fibonacci dentro de uma esfera, preenchendo de dentro para fora.
  const R = nucleonRadius * 1.1 * Math.cbrt(total);
  const golden = Math.PI * (3 - Math.sqrt(5));
  return kinds.map((kind, i) => {
    const t = (i + 0.5) / total;
    const r = R * Math.cbrt(t);
    const y = 1 - 2 * ((i * 0.618034) % 1);
    const ring = Math.sqrt(Math.max(0, 1 - y * y));
    const phi = i * golden;
    return { kind, position: [r * ring * Math.cos(phi), r * y, r * ring * Math.sin(phi)] as Vec3 };
  });
}
