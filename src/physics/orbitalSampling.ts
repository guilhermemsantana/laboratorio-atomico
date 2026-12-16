/**
 * Amostragem de Monte Carlo de |ψ|²: gera pontos cuja densidade no espaço é
 * proporcional à probabilidade de encontrar o elétron ali.
 *
 * Método (sem aproximação além da discretização numérica da tabela):
 *  1. raio: inversão numérica da distribuição acumulada de P(r) = r²R²;
 *  2. direção: para l = 0 (orbitais s) |Y|² é constante, então a direção é
 *     uniforme na esfera.
 *
 * Orbitais com l > 0 (p, d, f) exigem amostrar |Y_lm(θ,φ)|² e ficam para a
 * frente B (Fase 3). A função recusa explicitamente esses casos em vez de
 * desenhar algo errado.
 */
import { assertValidQuantumNumbers, radialCutoff, radialProbabilityDensity, type QuantumNumbers } from './hydrogenic';
import { createRandom } from './random';

export interface OrbitalSampleRequest extends QuantumNumbers {
  /** Carga nuclear usada na função de onda (Z real para 1 elétron; Zeff de Slater no futuro). */
  Z: number;
  count: number;
  seed: number;
}

const TABLE_SIZE = 16384;

/** Tabela (r, F(r)) da distribuição radial acumulada, construída pela regra do trapézio e normalizada. */
export function buildRadialCdfTable(n: number, l: number, Z: number): { r: Float64Array; cdf: Float64Array } {
  const rMax = radialCutoff(n, Z);
  const r = new Float64Array(TABLE_SIZE);
  const cdf = new Float64Array(TABLE_SIZE);
  const dr = rMax / (TABLE_SIZE - 1);
  let prevDensity = 0;
  for (let i = 1; i < TABLE_SIZE; i++) {
    r[i] = i * dr;
    const density = radialProbabilityDensity(n, l, Z, r[i]!);
    cdf[i] = cdf[i - 1]! + 0.5 * (density + prevDensity) * dr;
    prevDensity = density;
  }
  const total = cdf[TABLE_SIZE - 1]!;
  for (let i = 0; i < TABLE_SIZE; i++) cdf[i] = cdf[i]! / total;
  return { r, cdf };
}

/** Inverte a tabela: dado u ∈ [0,1), devolve r tal que F(r) = u (busca binária + interpolação linear). */
export function invertCdf(table: { r: Float64Array; cdf: Float64Array }, u: number): number {
  const { r, cdf } = table;
  let lo = 0;
  let hi = cdf.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (cdf[mid]! < u) lo = mid;
    else hi = mid;
  }
  const c0 = cdf[lo]!;
  const c1 = cdf[hi]!;
  const t = c1 > c0 ? (u - c0) / (c1 - c0) : 0;
  return r[lo]! + t * (r[hi]! - r[lo]!);
}

/** Amostra só os raios (útil para testes estatísticos). */
export function sampleRadii(req: OrbitalSampleRequest): Float64Array {
  assertValidQuantumNumbers(req);
  const table = buildRadialCdfTable(req.n, req.l, req.Z);
  const random = createRandom(req.seed);
  const out = new Float64Array(req.count);
  for (let i = 0; i < req.count; i++) out[i] = invertCdf(table, random());
  return out;
}

/**
 * Gera `count` pontos (x, y, z intercalados, em a₀) distribuídos segundo |ψ_nlm|².
 * Determinístico para a mesma semente.
 */
export function sampleOrbitalPoints(req: OrbitalSampleRequest): Float32Array {
  assertValidQuantumNumbers(req);
  if (req.l !== 0) {
    throw new Error(`Amostragem de orbitais com l = ${req.l} ainda não implementada (frente B, Fase 3).`);
  }
  const table = buildRadialCdfTable(req.n, req.l, req.Z);
  const random = createRandom(req.seed);
  const out = new Float32Array(req.count * 3);
  for (let i = 0; i < req.count; i++) {
    const r = invertCdf(table, random());
    // Direção uniforme na esfera: cos θ uniforme em [−1, 1], φ uniforme em [0, 2π).
    const cosTheta = 2 * random() - 1;
    const sinTheta = Math.sqrt(1 - cosTheta * cosTheta);
    const phi = 2 * Math.PI * random();
    out[3 * i] = r * sinTheta * Math.cos(phi);
    out[3 * i + 1] = r * sinTheta * Math.sin(phi);
    out[3 * i + 2] = r * cosTheta;
  }
  return out;
}

/**
 * Raio da esfera que contém a fração `probability` (0 a 1) da probabilidade
 * radial do orbital. A nuvem NÃO tem borda: a densidade cai exponencialmente
 * e nunca chega a zero. Esferas de 50 %, 90 % e 99 % servem só de referência
 * (a de 90 % é a convenção usual dos livros de química para "o tamanho" de um orbital).
 */
export function radiusEnclosingProbability(n: number, l: number, Z: number, probability: number): number {
  if (!(probability > 0 && probability < 1)) throw new RangeError('A probabilidade deve estar entre 0 e 1 (exclusivo).');
  return invertCdf(buildRadialCdfTable(n, l, Z), probability);
}
