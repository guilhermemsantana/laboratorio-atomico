/**
 * Gerador pseudoaleatório com semente (mulberry32).
 *
 * Por que com semente: a nuvem de pontos de um experimento salvo precisa ser
 * reproduzida ponto por ponto ao restaurar. Mesma semente ⇒ mesma sequência.
 * Não é criptográfico; serve só para simulação visual e testes.
 */
export type Random = () => number;

export function createRandom(seed: number): Random {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296; // [0, 1)
  };
}
