/**
 * Atalhos de teclado da frente C. Reservados por outras partes:
 * A, S, D (câmera, enquanto seguradas), R, 1, 2, 3, G, L, E, F, I.
 */
import type { Particle } from '../scene/types';

/** Tecla de cada partícula: sozinha adiciona, com Shift remove. (E já é "Eixos"; por isso M para elétron.) */
export const PARTICLE_KEYS: Record<Particle, string> = { proton: 'P', neutron: 'N', electron: 'M' };
export const PERIODIC_TABLE_KEY = 'T';

/** Em Mac o atalho usual é ⌘; aceitamos ⌘ e Ctrl. */
export const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
export const MOD_LABEL = isMac ? '⌘' : 'Ctrl';
