/**
 * Frases em português que explicam, em uma frase curta, o que cada ação mudou.
 * Aparecem na barra de intervenção (antes/depois) e na linha do tempo.
 *
 * As frases são montadas a partir dos campos numéricos da identidade (Z, A,
 * carga, caso) e do nome do elemento, e não do texto do rótulo, para não
 * quebrar quando a frente A refinar os rótulos (nomes de ânions etc.).
 * O rótulo completo vai à parte, em `before`/`after`, para a interface.
 */
import { formatNumber, signedCharge } from '../physics/format';
import type { AtomIdentity } from '../physics/identity';
import { atomIdentity } from './derived';
import { MAX_Z, type Action, type Atom, type NuclearDecayMode, type Particle, type Scene } from './types';

/** Resultado de descrever uma ação que mudou a cena. */
export interface ChangeDescription {
  /** Frase completa, ex.: "Adicionar um próton transformou hidrogênio em hélio. A carga passou a +1." */
  phrase: string;
  /** Rótulo do átomo antes da ação (ex.: "Hidrogênio-1"). */
  before: string;
  /** Rótulo do átomo depois da ação (ex.: "Íon hélio He⁺"). */
  after: string;
}

const particleName: Record<Particle, string> = { proton: 'um próton', neutron: 'um nêutron', electron: 'um elétron' };

const decayName: Record<NuclearDecayMode, string> = {
  alpha: 'alfa (α)',
  'beta-minus': 'beta menos (β⁻)',
  'beta-plus': 'beta mais (β⁺)',
  'electron-capture': 'por captura eletrônica',
};

/** "em" + destino, com contração: "em o átomo" → "no átomo". */
const into = (s: string) => (s.startsWith('o ') ? `no ${s.slice(2)}` : `em ${s}`);

const lcFirst = (s: string) => (s ? s[0]!.toLowerCase() + s.slice(1) : s);

/** Nome do elemento em minúsculas, ou a descrição do caso sem núcleo ("nêutron livre"). */
function elementWord(id: AtomIdentity): string {
  if (id.Z === 0) return lcFirst(id.label);
  return (id.element?.name.value ?? `elemento ${id.Z}`).toLowerCase();
}

/** "hidrogênio-2" ou a descrição do caso sem núcleo. */
function isotopeWord(id: AtomIdentity): string {
  return id.Z === 0 ? lcFirst(id.label) : `${elementWord(id)}-${id.massNumber}`;
}

/** Como chamar o estado elétrico do átomo numa frase. */
function chargeState(id: AtomIdentity): string {
  if (id.case === 'bare-nucleus') return `um núcleo de ${isotopeWord(id)} sem elétrons (carga ${signedCharge(id.charge)})`;
  if (id.charge === 0) return `o átomo neutro de ${elementWord(id)}`;
  return `um íon de ${elementWord(id)} com carga ${signedCharge(id.charge)}`;
}

/** Segunda frase curta quando a carga muda como efeito colateral (ex.: próton sem elétron). */
function chargeSideNote(a: AtomIdentity, b: AtomIdentity): string {
  if (a.charge === b.charge || b.Z === 0) return '';
  return b.charge === 0 ? ' O átomo ficou neutro.' : ` A carga passou a ${signedCharge(b.charge)}.`;
}

function verb(action: Action): 'Adicionar' | 'Remover' {
  return action.type === 'add-particle' ? 'Adicionar' : 'Remover';
}

function describeParticle(action: Extract<Action, { particle: Particle }>, a: AtomIdentity, b: AtomIdentity): string {
  const head = `${verb(action)} ${particleName[action.particle]}`;
  switch (action.particle) {
    case 'proton':
      return `${head} transformou ${elementWord(a)} em ${elementWord(b)}.${chargeSideNote(a, b)}`;
    case 'neutron':
      if (a.Z === 0 || b.Z === 0) return `${head} transformou ${isotopeWord(a)} em ${isotopeWord(b)}.`;
      return `${head} transformou ${isotopeWord(a)} em ${isotopeWord(b)}, outro isótopo do mesmo elemento.`;
    case 'electron':
      if (b.Z === 0 && b.N > 0) {
        return action.type === 'add-particle'
          ? `${head} não formou um átomo: sem prótons, nada prende o elétron.`
          : `${head} deixou ${lcFirst(b.label)}.`;
      }
      if (a.Z === 0 || b.Z === 0) return `${head} transformou ${lcFirst(a.label)} em ${lcFirst(b.label)}.`;
      if (a.charge !== 0 && b.charge !== 0 && a.case === 'ion' && b.case === 'ion') {
        return `${head} mudou a carga do íon de ${elementWord(b)} de ${signedCharge(a.charge)} para ${signedCharge(b.charge)}.`;
      }
      return `${head} transformou ${chargeState(a)} ${into(chargeState(b))}.`;
  }
}

function describeAtomChange(a0: Atom, a1: Atom, action: Action): string {
  const a = atomIdentity(a0);
  const b = atomIdentity(a1);
  switch (action.type) {
    case 'add-particle':
    case 'remove-particle':
      return describeParticle(action, a, b);
    case 'load-element':
      return `Elemento escolhido: ${isotopeWord(b)}, átomo neutro.`;
    case 'excite-electron':
      return `Um elétron absorveu energia e foi promovido ao nível n = ${action.excitation.to.n}.`;
    case 'relax-electron':
      return `O elétron voltou ao estado fundamental emitindo um fóton de ${formatNumber(action.emittedPhoton.wavelengthNm, { maximumFractionDigits: 2 })} nm.`;
    case 'decay':
      return `Decaimento ${decayName[action.mode]} transformou ${isotopeWord(a)} em ${isotopeWord(b)}.${chargeSideNote(a, b)}`;
  }
}

/**
 * Descreve uma ação que mudou a cena (`before !== after`).
 * Para ações recusadas, use `explainRejection`.
 */
export function describeChange(before: Scene, after: Scene, action: Action): ChangeDescription {
  const a0 = before.atoms.find((a) => a.id === action.atomId);
  const a1 = after.atoms.find((a) => a.id === action.atomId);
  if (!a0 || !a1) return { phrase: 'A cena mudou.', before: '', after: '' };
  return { phrase: describeAtomChange(a0, a1, action), before: atomIdentity(a0).label, after: atomIdentity(a1).label };
}

/** Só a frase (atalho para quem não precisa dos rótulos). */
export function describeAction(before: Scene, after: Scene, action: Action): string {
  return describeChange(before, after, action).phrase;
}

/**
 * Explica por que uma ação não teve efeito (o redutor devolveu a mesma cena).
 * A barra de intervenção mostra isso em vez de "nada aconteceu".
 */
export function explainRejection(scene: Scene, action: Action): string {
  const atom = scene.atoms.find((a) => a.id === action.atomId);
  if (!atom) return 'Esse átomo não está mais na cena.';
  switch (action.type) {
    case 'add-particle':
      return action.particle === 'proton' && atom.protons >= MAX_Z
        ? `Não dá para passar de ${MAX_Z} prótons: o elemento ${MAX_Z} (oganessônio) é o mais pesado já observado.`
        : 'Não foi possível adicionar essa partícula.';
    case 'remove-particle': {
      const none = { proton: 'prótons', neutron: 'nêutrons', electron: 'elétrons' }[action.particle];
      return `Não há ${none} para remover.`;
    }
    case 'load-element':
      return `Não existe elemento com Z = ${action.Z}; escolha de 1 a ${MAX_Z}.`;
    case 'excite-electron':
      return 'Não há elétron para excitar.';
    case 'relax-electron':
      return 'Nenhum elétron está excitado.';
    case 'decay':
      return `Este núcleo não tem partículas suficientes para um decaimento ${decayName[action.mode]}.`;
  }
}
