import { describe, expect, it } from 'vitest';
import { createInitialScene } from '../src/scene/initial';
import { reduce } from '../src/scene/reducer';
import type { Action } from '../src/scene/types';
import { applyAction, canRedo, createHistory, currentScene, redo, replay, undo } from '../src/state/history';
import { createSceneState } from '../src/state/sceneStore';
import { atomIdentity } from '../src/scene/derived';

const at = '2026-12-16T00:00:00Z';
const add = (particle: 'proton' | 'neutron' | 'electron'): Action => ({ type: 'add-particle', atomId: 'atom-1', particle });
const remove = (particle: 'proton' | 'neutron' | 'electron'): Action => ({ type: 'remove-particle', atomId: 'atom-1', particle });

describe('redutor da cena', () => {
  it('não altera a cena original e devolve a mesma referência em ação impossível', () => {
    const s0 = createInitialScene();
    const frozen = JSON.stringify(s0);
    const s1 = reduce(s0, add('proton'));
    expect(JSON.stringify(s0)).toBe(frozen);
    expect(s1.atoms[0]!.protons).toBe(2);
    expect(reduce(s0, remove('neutron'))).toBe(s0);
  });

  it('decaimentos mudam Z e N corretamente', () => {
    const t = { ...createInitialScene(), atoms: [{ ...createInitialScene().atoms[0]!, neutrons: 2 }] };
    const he3 = reduce(t, { type: 'decay', atomId: 'atom-1', mode: 'beta-minus' });
    expect(atomIdentity(he3.atoms[0]!).label).toBe('Íon hélio He⁺');
    expect(he3.atoms[0]).toMatchObject({ protons: 2, neutrons: 1, electrons: 1 });
  });
});

describe('histórico (desfazer/refazer)', () => {
  it('desfaz, refaz e descarta o futuro ao fazer ação nova', () => {
    let h = createHistory(createInitialScene());
    h = applyAction(h, add('proton'), at);
    h = applyAction(h, add('neutron'), at);
    expect(currentScene(h).atoms[0]).toMatchObject({ protons: 2, neutrons: 1 });
    expect(h.entries[0]!.phrase).toBe('Adicionar um próton transformou hidrogênio em hélio. A carga passou a +1.');
    expect(h.entries[0]).toMatchObject({ before: 'Hidrogênio-1', after: 'Íon hélio He⁺' });
    h = undo(undo(h));
    expect(currentScene(h)).toEqual(createInitialScene());
    h = redo(h);
    expect(currentScene(h).atoms[0]!.protons).toBe(2);
    h = applyAction(h, add('electron'), at);
    expect(canRedo(h)).toBe(false);
    expect(h.entries).toHaveLength(2);
    expect(replay(h)).toEqual(currentScene(h));
  });

  it('ação sem efeito não entra no histórico', () => {
    const h0 = createHistory(createInitialScene());
    expect(applyAction(h0, remove('neutron'), at)).toBe(h0);
  });

  it('reaplicar as ações reproduz os snapshots em sequências aleatórias', () => {
    const particles = ['proton', 'neutron', 'electron'] as const;
    let seed = 7;
    const rand = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
    let h = createHistory(createInitialScene());
    for (let i = 0; i < 1000; i++) {
      const p = particles[Math.floor(rand() * 3)]!;
      h = applyAction(h, rand() < 0.55 ? add(p) : remove(p), at);
      const a = currentScene(h).atoms[0]!;
      const ident = atomIdentity(a);
      expect(ident.massNumber).toBe(a.protons + a.neutrons);
      expect(ident.charge).toBe(a.protons - a.electrons);
      if (a.protons > 0) expect(ident.element?.Z).toBe(a.protons);
    }
    expect(replay(h)).toEqual(currentScene(h));
  });

  it('estado inicial é sempre idêntico (base do "novo experimento" sem resíduo)', () => {
    expect(createSceneState()).toEqual(createSceneState());
  });
});
