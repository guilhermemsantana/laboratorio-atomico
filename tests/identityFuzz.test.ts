/**
 * Identidade após QUALQUER sequência de intervenções.
 *
 * Um passeio aleatório (com semente, reproduzível) de 1.000 intervenções por
 * semente passa pelo redutor e pelo histórico. Em paralelo, um modelo-sombra
 * escrito só neste teste (contadores Z, N, elétrons) diz o que deveria
 * acontecer. A cada passo conferimos elemento, isótopo, carga, caso, rótulo,
 * configuração e que ações impossíveis são recusadas sem mudar nada.
 *
 * Se falhar, a mensagem traz a semente e o passo: rode de novo só aquela
 * semente para reproduzir.
 */
import { describe, expect, it } from 'vitest';
import { getElement, lookupNuclide } from '../src/data';
import { MAX_MODELED_ELECTRONS } from '../src/physics/configuration';
import { chargeSuperscript } from '../src/physics/format';
import { deriveIdentity, type AtomIdentity } from '../src/physics/identity';
import { createRandom, type Random } from '../src/physics/random';
import { atomIdentity } from '../src/scene/derived';
import { FIRST_ATOM_ID, createInitialScene } from '../src/scene/initial';
import { reduce } from '../src/scene/reducer';
import { MAX_Z, type Action, type Atom, type NuclearDecayMode, type Particle, type Scene } from '../src/scene/types';
import {
  applyAction,
  createHistory,
  currentScene,
  goTo,
  redo,
  replay,
  restoreHistory,
  serializeHistory,
  undo,
  type History,
} from '../src/state/history';
import { createSceneState, useSceneStore } from '../src/state/sceneStore';

/** Símbolos IUPAC, escritos à mão: referência independente dos dados embarcados. */
const SYMBOLS = (
  'H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr ' +
  'Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb ' +
  'Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf ' +
  'Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og'
).split(' ');

const SUPERSCRIPT_DIGITS = '⁰¹²³⁴⁵⁶⁷⁸⁹';
const superscript = (n: number) => [...String(n)].map((d) => SUPERSCRIPT_DIGITS[Number(d)]).join('');

const STEPS_PER_SEED = 1000;
const SEEDS = [1, 7, 42, 2026, 31337];

// ─── Modelo-sombra: o que cada intervenção deveria fazer ────────────────────

interface Shadow {
  Z: number;
  N: number;
  e: number;
  excited: boolean;
}

/** Aplica a ação ao modelo-sombra. Devolve null se a ação deve ser recusada. */
function expectNext(s: Shadow, action: Action): Shadow | null {
  const key = { proton: 'Z', neutron: 'N', electron: 'e' } as const;
  switch (action.type) {
    case 'add-particle': {
      if (action.particle === 'proton' && s.Z >= MAX_Z) return null;
      const k = key[action.particle];
      return { ...s, [k]: s[k] + 1 };
    }
    case 'remove-particle': {
      const k = key[action.particle];
      if (s[k] <= 0) return null;
      return { ...s, [k]: s[k] - 1, excited: action.particle === 'electron' ? false : s.excited };
    }
    case 'load-element':
      return { Z: action.Z, N: action.N, e: action.Z, excited: false };
    case 'excite-electron':
      return s.e > 0 ? { ...s, excited: true } : null;
    case 'relax-electron':
      return s.excited ? { ...s, excited: false } : null;
    case 'decay':
      switch (action.mode) {
        case 'alpha':
          return s.Z >= 2 && s.N >= 2 ? { ...s, Z: s.Z - 2, N: s.N - 2 } : null;
        case 'beta-minus':
          return s.N >= 1 && s.Z < MAX_Z ? { ...s, Z: s.Z + 1, N: s.N - 1 } : null;
        case 'beta-plus':
          return s.Z >= 1 ? { ...s, Z: s.Z - 1, N: s.N + 1 } : null;
        case 'electron-capture':
          return s.Z >= 1 && s.e >= 1 ? { Z: s.Z - 1, N: s.N + 1, e: s.e - 1, excited: false } : null;
      }
  }
}

// ─── Gerador de intervenções ────────────────────────────────────────────────

const PARTICLES: Particle[] = ['proton', 'neutron', 'electron'];
const DECAYS: NuclearDecayMode[] = ['alpha', 'beta-minus', 'beta-plus', 'electron-capture'];
const pick = <T,>(rnd: Random, list: readonly T[]): T => list[Math.floor(rnd() * list.length)]!;
const int = (rnd: Random, min: number, max: number) => min + Math.floor(rnd() * (max - min + 1));

/**
 * Mistura pensada para cobrir a tabela toda e os casos de borda: muitos +/−
 * (inclusive em Z = 0 e com 0 elétrons), saltos para qualquer elemento,
 * decaimentos, excitação e cargas extremas.
 */
function randomAction(rnd: Random, atomId: string): Action {
  const r = rnd();
  if (r < 0.35) return { type: 'add-particle', atomId, particle: pick(rnd, PARTICLES) };
  if (r < 0.75) return { type: 'remove-particle', atomId, particle: pick(rnd, PARTICLES) };
  if (r < 0.83) {
    const Z = int(rnd, 1, MAX_Z);
    return { type: 'load-element', atomId, Z, N: int(rnd, 0, Math.round(Z * 1.6)) };
  }
  if (r < 0.93) return { type: 'decay', atomId, mode: pick(rnd, DECAYS) };
  if (r < 0.97) {
    return {
      type: 'excite-electron',
      atomId,
      excitation: { from: { n: 1, l: 0 }, to: { n: 2, l: 1, m: 0 }, since: int(rnd, 0, 100) },
    };
  }
  return { type: 'relax-electron', atomId, emittedPhoton: { wavelengthNm: 121.567 } };
}

// ─── O que a identidade deve dizer para (Z, N, e) ───────────────────────────

function checkIdentity(id: AtomIdentity, s: Shadow, where: string) {
  const A = s.Z + s.N;
  const charge = s.Z - s.e;
  expect({ Z: id.Z, N: id.N, electrons: id.electrons, A: id.massNumber, charge: id.charge }, where).toEqual({
    Z: s.Z,
    N: s.N,
    electrons: s.e,
    A,
    charge,
  });

  if (s.Z === 0) {
    const expectedCase = s.N === 0 ? (s.e === 0 ? 'empty' : 'free-electrons') : 'free-neutrons';
    expect(id.case, where).toBe(expectedCase);
    expect(id.element, where).toBeNull();
    expect(id.ionKind, where).toBeNull();
    expect(id.nuclideStatus.kind, where).toBe('not-applicable');
    expect(id.configuration.kind, where).toBe('no-nucleus');
    return;
  }

  const symbol = SYMBOLS[s.Z - 1]!;
  expect(id.element?.symbol, where).toBe(symbol);
  expect(id.element?.Z, where).toBe(s.Z);
  expect(id.nuclideNotation, where).toBe(`${superscript(A)}${symbol}`);
  expect(id.nuclideStatus.kind, where).not.toBe('not-applicable');

  const name = id.element!.name.value;
  if (s.e === 0) {
    expect(id.case, where).toBe('bare-nucleus');
    expect(id.label, where).toBe(`Núcleo de ${name.toLowerCase()}-${A}, sem elétrons`);
    expect(id.ionKind, where).toBeNull();
  } else if (charge !== 0) {
    expect(id.case, where).toBe('ion');
    expect(id.ionKind, where).toBe(charge > 0 ? 'cation' : 'anion');
    expect(id.label.startsWith('Íon '), where).toBe(true);
    expect(id.label.endsWith(` ${symbol}${chargeSuperscript(charge)}`), where).toBe(true);
  } else {
    expect(id.case, where).toBe('atom');
    expect(id.label, where).toBe(`${name}-${A}`);
    expect(id.ionKind, where).toBeNull();
  }

  const conf = id.configuration;
  if (s.e === 0) expect(conf.kind, where).toBe('no-electrons');
  else if (s.e > MAX_MODELED_ELECTRONS) {
    expect(conf.kind, where).toBe('beyond-model');
    expect(id.warnings.map((w) => w.code), where).toContain('configuration-beyond-model');
  } else {
    expect(conf.kind, where).toBe('ok');
    if (conf.kind === 'ok') {
      expect(conf.configuration.electrons, where).toBe(s.e);
      expect(conf.configuration.subshells.reduce((n, o) => n + o.electrons, 0), where).toBe(s.e);
      // Neutro: vem dos dados (medido ou teórico). Cátion +1 com configuração publicada: também dos dados (D11).
      // Demais íons: regra didática rotulada.
      const cationData = charge === 1 && getElement(s.Z)?.cationGroundStateConfiguration;
      const allowed =
        charge !== 0 && !cationData
          ? ['ion-rule']
          : cationData
            ? ['data', 'data-theoretical']
            : s.Z > 108
              ? ['data-theoretical', 'aufbau']
              : ['data', 'data-theoretical'];
      expect(allowed, where).toContain(conf.configuration.basis);
    }
  }

  if (charge <= -2) expect(id.warnings.map((w) => w.code), where).toContain('multiply-charged-anion');
}

const atomOf = (scene: Scene): Atom => scene.atoms.find((a) => a.id === FIRST_ATOM_ID)!;
const shadowOf = (a: Atom): Shadow => ({ Z: a.protons, N: a.neutrons, e: a.electrons, excited: a.excitation !== null });

// ─── Os testes ──────────────────────────────────────────────────────────────

describe('referência de símbolos', () => {
  it('tem os 118 elementos, sem repetição', () => {
    expect(SYMBOLS).toHaveLength(MAX_Z);
    expect(new Set(SYMBOLS).size).toBe(MAX_Z);
  });
});

describe.each(SEEDS)('1.000 intervenções aleatórias (semente %i)', (seed) => {
  // Gera e aplica a sequência uma vez; os testes abaixo inspecionam o resultado.
  const rnd = createRandom(seed);
  const actions: Action[] = [];
  const scenes: Scene[] = [createInitialScene()];
  const shadows: Shadow[] = [shadowOf(atomOf(scenes[0]!))];
  const rejected: boolean[] = [];
  let history: History = createHistory(scenes[0]!);

  for (let i = 0; i < STEPS_PER_SEED; i++) {
    const action = randomAction(rnd, FIRST_ATOM_ID);
    const prev = scenes[scenes.length - 1]!;
    actions.push(action);
    scenes.push(reduce(prev, action));
    const expected = expectNext(shadows[shadows.length - 1]!, action);
    rejected.push(expected === null);
    shadows.push(expected ?? shadows[shadows.length - 1]!);
    history = applyAction(history, action, `2026-12-16T00:00:${String(i % 60).padStart(2, '0')}Z`);
  }

  it('o redutor faz o que o modelo-sombra prevê e recusa o impossível sem mudar nada', () => {
    for (let i = 0; i < STEPS_PER_SEED; i++) {
      const where = `semente ${seed}, passo ${i + 1}: ${JSON.stringify(actions[i])}`;
      if (rejected[i]) expect(scenes[i + 1], where).toBe(scenes[i]);
      else expect(scenes[i + 1], where).not.toBe(scenes[i]);
      expect(shadowOf(atomOf(scenes[i + 1]!)), where).toEqual(shadows[i + 1]);
    }
  });

  it('a identidade está certa em todos os passos', () => {
    for (let i = 0; i <= STEPS_PER_SEED; i++) {
      checkIdentity(atomIdentity(atomOf(scenes[i]!)), shadows[i]!, `semente ${seed}, passo ${i}`);
    }
  });

  it('a identidade memorizada é igual à calculada do zero', () => {
    for (let i = 0; i <= STEPS_PER_SEED; i += 10) {
      const a = atomOf(scenes[i]!);
      const fresh = deriveIdentity({
        protons: a.protons,
        neutrons: a.neutrons,
        electrons: a.electrons,
        element: a.protons >= 1 ? getElement(a.protons) : null,
        nuclide: a.protons + a.neutrons > 0 ? lookupNuclide(a.protons, a.neutrons) : { kind: 'unavailable' },
      });
      expect(atomIdentity(a), `semente ${seed}, passo ${i}`).toEqual(fresh);
    }
  });

  it('o passeio cobre bastante da tabela e os casos de borda', () => {
    const cases = new Set(shadows.map((s) => atomIdentity({ protons: s.Z, neutrons: s.N, electrons: s.e }).case));
    expect(cases).toContain('atom');
    expect(cases).toContain('ion');
    expect(new Set(shadows.map((s) => s.Z)).size).toBeGreaterThan(30);
    expect(rejected.some(Boolean)).toBe(true);
  });

  it('o histórico guarda só as ações efetivas, com rótulos antes/depois corretos', () => {
    expect(history.entries).toHaveLength(rejected.filter((r) => !r).length);
    expect(currentScene(history)).toEqual(scenes[scenes.length - 1]);
    expect(replay(history)).toEqual(currentScene(history));

    let prev = history.initialScene;
    history.entries.forEach((entry, i) => {
      const next = history.snapshots[i]!;
      expect(entry.before).toBe(atomIdentity(atomOf(prev)).label);
      expect(entry.after).toBe(atomIdentity(atomOf(next)).label);
      expect(entry.phrase.length).toBeGreaterThan(0);
      prev = next;
    });
  });

  it('desfazer tudo volta ao hidrogênio inicial; refazer tudo volta ao fim', () => {
    let h = history;
    while (h.cursor > 0) h = undo(h);
    expect(currentScene(h)).toEqual(createInitialScene());
    while (h.cursor < h.entries.length) h = redo(h);
    expect(currentScene(h)).toEqual(currentScene(history));

    const middle = Math.floor(history.entries.length / 2);
    expect(currentScene(goTo(history, middle))).toEqual(history.snapshots[middle - 1]);
  });

  it('salvar (JSON) → restaurar reconstrói exatamente o mesmo histórico e a mesma identidade', () => {
    const restored = restoreHistory(JSON.parse(JSON.stringify(serializeHistory(history))));
    expect(restored).toEqual(history);
    expect(atomIdentity(atomOf(currentScene(restored)))).toBe(atomIdentity(atomOf(currentScene(history))));
  });
});

describe('novo experimento depois de muitas intervenções', () => {
  it('não carrega nenhum resíduo: o store fica igual a um recém-criado', () => {
    const rnd = createRandom(99);
    const store = useSceneStore.getState();
    for (let i = 0; i < STEPS_PER_SEED; i++) store.dispatch(randomAction(rnd, FIRST_ATOM_ID));
    for (let i = 0; i < 50; i++) useSceneStore.getState().undo();
    expect(useSceneStore.getState().history.entries.length).toBeGreaterThan(0);

    useSceneStore.getState().reset();
    const { history, scene, lastEvent } = useSceneStore.getState();
    expect({ history, scene, lastEvent }).toEqual(createSceneState());
    expect(atomIdentity(atomOf(scene)).label).toBe('Hidrogênio-1');
  });
});
