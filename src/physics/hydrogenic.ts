/**
 * Funções de onda hidrogenoides (átomos e íons com UM elétron: H, He⁺, Li²⁺...).
 *
 * Para um elétron, estas funções são a solução EXATA da equação de Schrödinger
 * não relativística com núcleo pontual. Para átomos com vários elétrons elas
 * viram uma APROXIMAÇÃO (com carga efetiva de Slater), o que a interface rotula.
 *
 * Unidades: r em raios de Bohr (a₀). Usamos massa nuclear infinita (a₀ e não
 * o raio de Bohr reduzido); a diferença para o hidrogênio é ~0,05 % no tamanho
 * da nuvem, invisível na tela.
 *
 * Referência: Griffiths, "Introduction to Quantum Mechanics", cap. 4.
 */

export interface QuantumNumbers {
  n: number; // principal, n ≥ 1
  l: number; // azimutal, 0 ≤ l < n
  m: number; // magnético, −l ≤ m ≤ l
}

export function assertValidQuantumNumbers({ n, l, m }: QuantumNumbers): void {
  const ok =
    Number.isInteger(n) && Number.isInteger(l) && Number.isInteger(m) && n >= 1 && l >= 0 && l < n && Math.abs(m) <= l;
  if (!ok) throw new RangeError(`Números quânticos inválidos: n=${n}, l=${l}, m=${m}`);
}

function factorial(k: number): number {
  let f = 1;
  for (let i = 2; i <= k; i++) f *= i;
  return f;
}

/** Polinômio de Laguerre generalizado L_k^α(x), por recorrência (estável para k pequeno). */
export function generalizedLaguerre(k: number, alpha: number, x: number): number {
  if (k === 0) return 1;
  let prev = 1;
  let curr = 1 + alpha - x;
  for (let i = 1; i < k; i++) {
    const next = ((2 * i + 1 + alpha - x) * curr - (i + alpha) * prev) / (i + 1);
    prev = curr;
    curr = next;
  }
  return curr;
}

/**
 * Parte radial R_nl(r) para carga nuclear Z, normalizada: ∫₀^∞ R² r² dr = 1.
 * R_nl(r) = √[(2Z/n)³ (n−l−1)! / (2n (n+l)!)] · e^(−ρ/2) · ρ^l · L_{n−l−1}^{2l+1}(ρ),  ρ = 2Zr/n
 */
export function radialWavefunction(n: number, l: number, Z: number, r: number): number {
  const rho = (2 * Z * r) / n;
  const norm = Math.sqrt(((2 * Z) / n) ** 3 * (factorial(n - l - 1) / (2 * n * factorial(n + l))));
  return norm * Math.exp(-rho / 2) * rho ** l * generalizedLaguerre(n - l - 1, 2 * l + 1, rho);
}

/** Densidade de probabilidade radial P(r) = r² R_nl(r)²: probabilidade de achar o elétron entre r e r+dr. */
export function radialProbabilityDensity(n: number, l: number, Z: number, r: number): number {
  const R = radialWavefunction(n, l, Z, r);
  return r * r * R * R;
}

/** Função de distribuição acumulada exata do 1s: F(r) = 1 − e^(−2Zr)(1 + 2Zr + 2Z²r²). Usada nos testes. */
export function cumulativeRadial1s(Z: number, r: number): number {
  const x = 2 * Z * r;
  return 1 - Math.exp(-x) * (1 + x + (x * x) / 2);
}

/**
 * Raio além do qual a probabilidade restante é desprezível (< ~1e-9).
 * O elétron hidrogenoide fica tipicamente em r ~ n²/Z; damos folga generosa.
 */
export function radialCutoff(n: number, Z: number): number {
  return (4 * n * n + 12 * n + 20) / Z;
}
