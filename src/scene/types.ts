/**
 * CONTRATO DO MODELO DA CENA (ver docs/ARCHITECTURE.md, seção 4).
 *
 * O estado guarda só o essencial. Tudo o mais (nome do elemento, isótopo, carga,
 * configuração eletrônica, estabilidade...) é DERIVADO em scene/derived.ts e
 * nunca é salvo. Unidades: posições em raios de Bohr (a₀).
 *
 * A cena é uma LISTA de átomos + ligações desde o início, para preparar a fase
 * de moléculas, mesmo que a v1 mostre um átomo só.
 */

export type AtomId = string;
export type Vec3 = [number, number, number];
/** Quatérnio [x, y, z, w]; orienta os orbitais p/d/f do átomo. */
export type Quat = [number, number, number, number];

export interface Excitation {
  /** Subnível de onde o elétron saiu. */
  from: { n: number; l: number };
  /** Orbital para onde foi promovido. */
  to: { n: number; l: number; m: number };
  /** Instante (tempo da simulação, s) em que ocorreu. */
  since: number;
}

export interface Atom {
  id: AtomId;
  position: Vec3;
  orientation: Quat;
  /** Z, de 0 a 118. */
  protons: number;
  /** N, ≥ 0. */
  neutrons: number;
  /** Número de elétrons, ≥ 0. */
  electrons: number;
  excitation: Excitation | null;
}

/** Só declarada agora; usada na fase de moléculas. */
export interface Bond {
  id: string;
  a: AtomId;
  b: AtomId;
  type: 'covalent' | 'ionic' | 'metallic';
  order: 1 | 2 | 3;
}

export interface Scene {
  atoms: Atom[];
  bonds: Bond[];
  focusedAtomId: AtomId | null;
}

export type Particle = 'proton' | 'neutron' | 'electron';

export type NuclearDecayMode = 'alpha' | 'beta-minus' | 'beta-plus' | 'electron-capture';

/** Toda intervenção científica é uma ação: alimenta desfazer/refazer, linha do tempo e arquivo salvo. */
export type Action =
  | { type: 'add-particle'; atomId: AtomId; particle: Particle }
  | { type: 'remove-particle'; atomId: AtomId; particle: Particle }
  | { type: 'load-element'; atomId: AtomId; Z: number; N: number }
  | { type: 'excite-electron'; atomId: AtomId; excitation: Excitation }
  | { type: 'relax-electron'; atomId: AtomId; emittedPhoton: { wavelengthNm: number } }
  | { type: 'decay'; atomId: AtomId; mode: NuclearDecayMode };
// Futuras: 'add-atom', 'move-atom', 'create-bond', 'break-bond'.

export const MAX_Z = 118;
