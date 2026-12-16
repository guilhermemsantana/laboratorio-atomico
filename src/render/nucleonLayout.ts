/**
 * Posições dos núcleons dentro do núcleo (CONVENÇÃO VISUAL).
 * Núcleons não ficam em posições fixas; isto é só um arranjo compacto e
 * determinístico para desenhar.
 *
 * Método: pontos de uma rede cúbica de faces centradas (o empacotamento mais
 * denso de esferas iguais), ordenados pela distância ao centro; pegamos os A
 * mais próximos. O resultado é uma bola com raio ∝ A^(1/3), como o raio
 * nuclear real, para qualquer número de núcleons.
 */
import type { Vec3 } from '../scene/types';

export interface NucleonSlot {
  kind: 'proton' | 'neutron';
  position: Vec3;
}

/** Distância entre centros vizinhos, em raios de núcleon (< 2: as esferas se tocam levemente, como um aglomerado). */
const SPACING_IN_RADII = 1.9;

/**
 * Pontos da rede FCC (vizinhos a distância 1) ordenados do centro para fora.
 * O centro da rede é deslocado por um vetor irracional pequeno para que os
 * empates de distância se resolvam sempre do mesmo jeito.
 */
const latticeCache: Vec3[] = [];
function latticePoints(count: number): Vec3[] {
  if (latticeCache.length >= count) return latticeCache;
  const n = Math.ceil(Math.cbrt(count)) + 2;
  const center: Vec3 = [0.0123, 0.0071, 0.0037];
  const pts: Vec3[] = [];
  // FCC: inteiros (i, j, k) com i + j + k par, escalados por 1/√2 para vizinhos a distância 1.
  for (let i = -n; i <= n; i++)
    for (let j = -n; j <= n; j++)
      for (let k = -n; k <= n; k++) if ((i + j + k) % 2 === 0) pts.push([i * Math.SQRT1_2, j * Math.SQRT1_2, k * Math.SQRT1_2]);
  const d2 = (p: Vec3) => (p[0] - center[0]) ** 2 + (p[1] - center[1]) ** 2 + (p[2] - center[2]) ** 2;
  pts.sort((a, b) => d2(a) - d2(b));
  latticeCache.length = 0;
  latticeCache.push(...pts);
  return latticeCache;
}

export function layoutNucleons(protons: number, neutrons: number, nucleonRadius: number): NucleonSlot[] {
  const total = protons + neutrons;
  if (total === 0) return [];
  // Intercala prótons e nêutrons (estilo Bresenham) para não formar "lados" de cada tipo.
  const kinds: ('proton' | 'neutron')[] = [];
  let placedProtons = 0;
  for (let i = 0; i < total; i++) {
    const isProton = placedProtons < protons && (placedProtons + 1) / (i + 1) <= protons / total + 1e-9;
    kinds.push(isProton || i - placedProtons >= neutrons ? 'proton' : 'neutron');
    if (kinds[i] === 'proton') placedProtons++;
  }
  if (total === 1) return [{ kind: kinds[0]!, position: [0, 0, 0] }];

  const pts = latticePoints(total).slice(0, total);
  // Recentraliza no centro de massa para o núcleo ficar sobre a origem do átomo.
  const c = pts.reduce<Vec3>((acc, p) => [acc[0] + p[0] / total, acc[1] + p[1] / total, acc[2] + p[2] / total], [0, 0, 0]);
  const s = nucleonRadius * SPACING_IN_RADII;
  return kinds.map((kind, i) => {
    const p = pts[i]!;
    return { kind, position: [(p[0] - c[0]) * s, (p[1] - c[1]) * s, (p[2] - c[2]) * s] as Vec3 };
  });
}
