/**
 * Constantes físicas e conversões.
 *
 * Unidades internas do app (ver docs/ARCHITECTURE.md):
 *   distância em raios de Bohr (a₀), energia em eV, tempo em s, massa em u.
 * Conversões só na borda (exibição).
 *
 * Fonte: CODATA 2022 (NIST, https://physics.nist.gov/cuu/Constants/).
 * Os valores também ficam registrados em src/data/constants.json com a fonte,
 * para aparecerem na página "Fontes e limitações".
 */
import constants from '../data/constants.json';

const c = constants.constants;

/** Raio de Bohr em metros. */
export const BOHR_RADIUS_M = c.bohrRadius.value;
/** Raio de Bohr em picômetros (≈ 52,918 pm). */
export const BOHR_RADIUS_PM = BOHR_RADIUS_M * 1e12;
/** Raio de Bohr em femtômetros (≈ 52 918 fm). */
export const BOHR_RADIUS_FM = BOHR_RADIUS_M * 1e15;
/** Raio quadrático médio de carga do próton, em fm. */
export const PROTON_RMS_CHARGE_RADIUS_FM = c.protonRmsChargeRadius.value * 1e15;
/** Raio do próton em a₀ (≈ 1,59 × 10⁻⁵ a₀). */
export const PROTON_RADIUS_BOHR = PROTON_RMS_CHARGE_RADIUS_FM / BOHR_RADIUS_FM;

export const bohrToPm = (a0: number): number => a0 * BOHR_RADIUS_PM;
export const pmToBohr = (pm: number): number => pm / BOHR_RADIUS_PM;
export const bohrToFm = (a0: number): number => a0 * BOHR_RADIUS_FM;
