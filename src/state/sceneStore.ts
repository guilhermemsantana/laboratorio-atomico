/**
 * Store "cena": o que é ciência. Entra no desfazer/refazer e no arquivo salvo.
 */
import { create } from 'zustand';
import { createInitialScene } from '../scene/initial';
import type { Action, Scene } from '../scene/types';
import { applyAction, createHistory, currentScene, redo, undo, type History } from './history';

interface SceneState {
  history: History;
  scene: Scene;
  dispatch: (action: Action) => void;
  undo: () => void;
  redo: () => void;
}

export function createSceneState(): Pick<SceneState, 'history' | 'scene'> {
  const history = createHistory(createInitialScene());
  return { history, scene: currentScene(history) };
}

export const useSceneStore = create<SceneState>()((set) => ({
  ...createSceneState(),
  dispatch: (action) =>
    set((s) => {
      const history = applyAction(s.history, action, new Date().toISOString());
      return history === s.history ? s : { history, scene: currentScene(history) };
    }),
  undo: () => set((s) => withHistory(undo(s.history))),
  redo: () => set((s) => withHistory(redo(s.history))),
}));

const withHistory = (history: History) => ({ history, scene: currentScene(history) });
