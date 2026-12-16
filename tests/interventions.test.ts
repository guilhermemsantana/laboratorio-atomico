import { beforeEach, describe, expect, it } from 'vitest';
import { createSceneState, useSceneStore } from '../src/state/sceneStore';
import { changeParticle, loadElement, redoIntervention, undoIntervention } from '../src/ui/interventions';

const atom = () => useSceneStore.getState().scene.atoms[0]!;
const event = () => useSceneStore.getState().lastEvent;

describe('comandos da barra de intervenção', () => {
  beforeEach(() => {
    useSceneStore.setState(createSceneState());
  });

  it('adicionar próton transforma hidrogênio em hélio e registra antes/depois', () => {
    changeParticle('proton', 1);
    expect(atom().protons).toBe(2);
    const e = event();
    expect(e?.kind).toBe('do');
    if (e?.kind === 'do') {
      expect(e.entry.before).toMatch(/Hidrogênio/);
      expect(e.entry.after).toMatch(/[Hh]élio/);
      expect(e.entry.phrase).toMatch(/próton/);
    }
  });

  it('remover o que não existe é recusado com motivo e não entra no histórico', () => {
    changeParticle('neutron', -1);
    expect(event()?.kind).toBe('rejected');
    expect(useSceneStore.getState().history.entries).toHaveLength(0);
  });

  it('desfazer e refazer voltam ao estado certo', () => {
    changeParticle('electron', -1);
    expect(atom().electrons).toBe(0);
    undoIntervention();
    expect(atom().electrons).toBe(1);
    expect(event()?.kind).toBe('undo');
    redoIntervention();
    expect(atom().electrons).toBe(0);
    expect(event()?.kind).toBe('redo');
  });

  it('carregar elemento pela tabela deixa o átomo neutro e dá para desfazer', () => {
    changeParticle('electron', 1);
    loadElement(6, 6);
    expect(atom()).toMatchObject({ protons: 6, neutrons: 6, electrons: 6 });
    undoIntervention();
    expect(atom()).toMatchObject({ protons: 1, neutrons: 0, electrons: 2 });
  });
});
