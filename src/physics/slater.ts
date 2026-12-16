/**
 * Carga nuclear efetiva pelas regras de Slater (J. C. Slater, Phys. Rev. 36, 57, 1930).
 *
 * Num átomo com vários elétrons, cada elétron "sente" o núcleo parcialmente
 * blindado pelos outros. Slater propôs regras simples para estimar essa
 * blindagem S; a carga efetiva é Zef = Z − S. É uma APROXIMAÇÃO didática:
 * ignora correlação eletrônica, efeitos relativísticos e a forma exata dos
 * orbitais. A interface rotula todo uso dela como "Aproximação (Slater)".
 *
 * Grupos de Slater, em ordem: (1s) (2s,2p) (3s,3p) (3d) (4s,4p) (4d) (4f)
 * (5s,5p) (5d) (5f) (6s,6p) ...
 *  - Elétron em (ns,np): outros do mesmo grupo contam 0,35 (0,30 no 1s);
 *    elétrons com camada n − 1 contam 0,85; camadas n − 2 ou menores, 1,00.
 *  - Elétron em (nd) ou (nf): outros do mesmo grupo contam 0,35; todos os
 *    grupos à esquerda contam 1,00.
 *  - Grupos à direita não blindam.
 *
 * Aqui usamos o n inteiro (função de onda hidrogenoide), sem o "n efetivo"
 * (n* = 3,7; 4,0; 4,2 para n = 4, 5, 6) da proposta original: assim as
 * esferas usam a mesma função da nuvem. Por isso, para n ≥ 4, os raios
 * saem maiores que os medidos. Ver docs/limitações na interface.
 */
import type { Subshell, SubshellOccupancy } from './configuration';

/** Posição do grupo de Slater: por camada e, dentro dela, (s,p) < d < f. */
const groupKey = ({ n, l }: Subshell) => n * 10 + (l <= 1 ? 0 : l - 1);
const sameGroup = (a: Subshell, b: Subshell) => groupKey(a) === groupKey(b);

/**
 * Blindagem S sentida por UM elétron do subnível `target`, dada a ocupação do
 * átomo (que deve incluir o próprio elétron no subnível `target`).
 */
export function slaterShielding(occupancy: SubshellOccupancy[], target: Subshell): number {
  const targetKey = groupKey(target);
  const isSp = target.l <= 1;
  let S = 0;
  for (const o of occupancy) {
    let count = o.electrons;
    if (sameGroup(o, target)) {
      // O próprio elétron não se blinda: um a menos no grupo dele (uma vez só, no subnível alvo).
      if (o.n === target.n && o.l === target.l) count -= 1;
      S += count * (target.n === 1 ? 0.3 : 0.35);
      continue;
    }
    if (groupKey(o) > targetKey) continue; // grupos à direita não blindam
    if (!isSp) S += count * 1.0;
    else if (o.n === target.n - 1) S += count * 0.85;
    else if (o.n < target.n - 1) S += count * 1.0;
    // (o.n === target.n e grupo diferente à esquerda não ocorre para alvo s/p)
  }
  return S;
}

/** Zef = Z − S para um elétron do subnível `target`. */
export function effectiveNuclearCharge(Z: number, occupancy: SubshellOccupancy[], target: Subshell): number {
  if (!occupancy.some((o) => o.n === target.n && o.l === target.l && o.electrons > 0)) {
    throw new RangeError(`O subnível ${target.n},${target.l} não está ocupado.`);
  }
  return Z - slaterShielding(occupancy, target);
}
