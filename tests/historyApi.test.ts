import { beforeEach, describe, expect, it } from 'vitest';
import { createInitialScene } from '../src/scene/initial';
import { describeAction, explainRejection } from '../src/scene/phrases';
import type { Action, Atom, Particle, Scene } from '../src/scene/types';
import {
  applyAction,
  createHistory,
  currentScene,
  goTo,
  HistoryRestoreError,
  nextRedo,
  nextUndo,
  restoreHistory,
  serializeHistory,
  timeline,
  undo,
} from '../src/state/history';
import {
  createSceneState,
  selectCanRedo,
  selectCanUndo,
  selectRedoLabel,
  selectTimeline,
  selectUndoLabel,
  useSceneStore,
} from '../src/state/sceneStore';

const at = '2026-12-16T00:00:00Z';
const add = (particle: Particle): Action => ({ type: 'add-particle', atomId: 'atom-1', particle });
const remove = (particle: Particle): Action => ({ type: 'remove-particle', atomId: 'atom-1', particle });

function sceneWith(protons: number, neutrons: number, electrons: number, extra: Partial<Atom> = {}): Scene {
  const s = createInitialScene();
  return { ...s, atoms: [{ ...s.atoms[0]!, protons, neutrons, electrons, ...extra }] };
}

function phrase(scene: Scene, action: Action): string {
  const h = applyAction(createHistory(scene), action, at);
  expect(h.entries).toHaveLength(1);
  return h.entries[0]!.phrase;
}

describe('frases das intervenções', () => {
  it('próton muda o elemento e avisa a mudança de carga', () => {
    expect(phrase(sceneWith(1, 0, 1), add('proton'))).toBe('Adicionar um próton transformou hidrogênio em hélio. A carga passou a +1.');
    expect(phrase(sceneWith(2, 2, 1), remove('proton'))).toBe('Remover um próton transformou hélio em hidrogênio. O átomo ficou neutro.');
  });

  it('nêutron muda o isótopo', () => {
    expect(phrase(sceneWith(6, 6, 6), add('neutron'))).toBe(
      'Adicionar um nêutron transformou carbono-12 em carbono-13, outro isótopo do mesmo elemento.',
    );
  });

  it('elétron muda a carga: átomo neutro, íon e núcleo sem elétrons', () => {
    expect(phrase(sceneWith(11, 12, 11), remove('electron'))).toBe(
      'Remover um elétron transformou o átomo neutro de sódio em um íon de sódio com carga +1.',
    );
    expect(phrase(sceneWith(11, 12, 10), remove('electron'))).toBe('Remover um elétron mudou a carga do íon de sódio de +1 para +2.');
    expect(phrase(sceneWith(11, 12, 10), add('electron'))).toBe(
      'Adicionar um elétron transformou um íon de sódio com carga +1 no átomo neutro de sódio.',
    );
    expect(phrase(sceneWith(1, 0, 1), remove('electron'))).toBe(
      'Remover um elétron transformou o átomo neutro de hidrogênio em um núcleo de hidrogênio-1 sem elétrons (carga +1).',
    );
  });

  it('casos sem prótons são descritos sem inventar elemento', () => {
    expect(phrase(sceneWith(1, 0, 1), remove('proton'))).toBe('Remover um próton transformou hidrogênio em elétron livre, sem núcleo.');
    expect(phrase(sceneWith(0, 1, 0), add('electron'))).toBe('Adicionar um elétron não formou um átomo: sem prótons, nada prende o elétron.');
  });

  it('decaimento, elemento escolhido e fóton', () => {
    const u = sceneWith(92, 146, 92);
    expect(describeAction(u, applyAction(createHistory(u), { type: 'decay', atomId: 'atom-1', mode: 'alpha' }, at).snapshots[0]!, {
      type: 'decay',
      atomId: 'atom-1',
      mode: 'alpha',
    })).toBe('Decaimento alfa (α) transformou urânio-238 em tório-234. A carga passou a −2.');
    expect(phrase(createInitialScene(), { type: 'load-element', atomId: 'atom-1', Z: 6, N: 6 })).toBe('Elemento escolhido: carbono-12, átomo neutro.');
    const excited = sceneWith(1, 0, 1, { excitation: { from: { n: 1, l: 0 }, to: { n: 3, l: 1, m: 0 }, since: 0 } });
    expect(phrase(excited, { type: 'relax-electron', atomId: 'atom-1', emittedPhoton: { wavelengthNm: 656.279 } })).toBe(
      'O elétron voltou ao estado fundamental emitindo um fóton de 656,28 nm.',
    );
  });

  it('explica por que uma ação foi recusada', () => {
    expect(explainRejection(sceneWith(1, 0, 1), remove('neutron'))).toBe('Não há nêutrons para remover.');
    expect(explainRejection(sceneWith(118, 176, 118), add('proton'))).toMatch(/118 prótons/);
    expect(explainRejection(createInitialScene(), { type: 'load-element', atomId: 'atom-1', Z: 200, N: 0 })).toMatch(/Z = 200/);
  });
});

describe('histórico: linha do tempo, salto e salvamento', () => {
  const build = () => [add('proton'), add('neutron'), add('electron')].reduce((h, a) => applyAction(h, a, at), createHistory(createInitialScene()));

  it('linha do tempo marca aplicadas, desfeitas e a atual', () => {
    const h = undo(build());
    expect(timeline(h).map((i) => [i.step, i.applied, i.current])).toEqual([
      [1, true, false],
      [2, true, true],
      [3, false, false],
    ]);
    expect(nextUndo(h)?.action).toEqual(add('neutron'));
    expect(nextRedo(h)?.action).toEqual(add('electron'));
  });

  it('goTo pula para qualquer ponto sem apagar o futuro', () => {
    const h = build();
    const start = goTo(h, 0);
    expect(currentScene(start)).toEqual(createInitialScene());
    expect(start.entries).toHaveLength(3);
    expect(currentScene(goTo(start, 2)).atoms[0]).toMatchObject({ protons: 2, neutrons: 1, electrons: 1 });
    expect(goTo(h, 4)).toBe(h);
    expect(goTo(h, -1)).toBe(h);
  });

  it('serializar → JSON → restaurar reproduz o histórico idêntico', () => {
    const h = undo(build());
    const back = restoreHistory(JSON.parse(JSON.stringify(serializeHistory(h))));
    expect(back).toEqual(h);
  });

  it('restaurar recusa histórico inconsistente', () => {
    const data = serializeHistory(build());
    expect(() => restoreHistory({ ...data, cursor: 9 })).toThrow(HistoryRestoreError);
    const broken = { ...data, entries: [{ ...data.entries[0]!, action: remove('neutron') }, ...data.entries.slice(1)] };
    expect(() => restoreHistory(broken)).toThrow(HistoryRestoreError);
  });
});

describe('store da cena (API para a interface)', () => {
  beforeEach(() => useSceneStore.getState().reset());

  it('dispatch devolve a entrada com frase, ou o motivo da recusa', () => {
    const r = useSceneStore.getState().dispatch(add('proton'));
    expect(r).toMatchObject({ ok: true, entry: { before: 'Hidrogênio-1', after: 'Íon hélio He⁺' } });
    expect(useSceneStore.getState().lastEvent).toMatchObject({ kind: 'do' });
    const before = useSceneStore.getState().history;
    const bad = useSceneStore.getState().dispatch(remove('neutron'));
    expect(bad).toEqual({ ok: false, reason: 'Não há nêutrons para remover.' });
    expect(useSceneStore.getState().history).toBe(before);
    expect(useSceneStore.getState().lastEvent).toMatchObject({ kind: 'rejected' });
  });

  it('desfazer/refazer e seletores', () => {
    const st = useSceneStore.getState;
    expect(selectCanUndo(st())).toBe(false);
    expect(st().undo()).toBeNull();
    st().dispatch(add('neutron'));
    expect(selectUndoLabel(st())).toBe('Desfazer: Adicionar um nêutron transformou hidrogênio-1 em hidrogênio-2, outro isótopo do mesmo elemento.');
    expect(st().undo()?.action).toEqual(add('neutron'));
    expect(st().scene).toEqual(createInitialScene());
    expect(selectCanRedo(st())).toBe(true);
    expect(selectRedoLabel(st())).toMatch(/^Refazer: /);
    expect(st().redo()?.action).toEqual(add('neutron'));
    expect(st().scene.atoms[0]!.neutrons).toBe(1);
    expect(st().lastEvent).toMatchObject({ kind: 'redo' });
  });

  it('linha do tempo memorizada e goTo', () => {
    const st = useSceneStore.getState;
    st().dispatch(add('proton'));
    st().dispatch(add('electron'));
    const t1 = selectTimeline(st());
    expect(selectTimeline(st())).toBe(t1);
    st().goTo(0);
    expect(st().scene).toEqual(createInitialScene());
    expect(selectTimeline(st())).not.toBe(t1);
    expect(selectTimeline(st()).every((i) => !i.applied)).toBe(true);
  });

  it('reset recomeça sem nenhum resíduo', () => {
    const st = useSceneStore.getState;
    st().dispatch(add('proton'));
    st().dispatch(remove('electron'));
    st().reset();
    const { history, scene, lastEvent } = st();
    expect({ history, scene, lastEvent }).toEqual(createSceneState());
  });

  it('restore carrega um histórico salvo', () => {
    const st = useSceneStore.getState;
    st().dispatch(add('proton'));
    st().dispatch(add('neutron'));
    const saved = JSON.parse(JSON.stringify(serializeHistory(st().history)));
    st().reset();
    st().restore(saved);
    expect(st().scene.atoms[0]).toMatchObject({ protons: 2, neutrons: 1 });
    expect(selectTimeline(st())).toHaveLength(2);
  });
});
