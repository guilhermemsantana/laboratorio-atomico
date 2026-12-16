/**
 * Store "visão": câmera e modos de visualização. É salvo com o experimento
 * (Fase 4), mas NÃO entra no desfazer (decisão D5).
 */
import { create } from 'zustand';
import type { Vec3 } from '../scene/types';

/** Modo didático: o núcleo é desenhado este número de vezes maior que o real. */
export const DIDACTIC_NUCLEUS_MAGNIFICATION = 5000;

export type QuickView = 'front' | 'top' | 'side';
export type CameraCommand = { kind: 'recenter' } | { kind: 'view'; view: QuickView };

export interface CameraState {
  position: Vec3;
  target: Vec3;
  up: Vec3;
  zoom: number;
}

export interface ViewState {
  scaleMode: 'didactic' | 'real';
  model: 'quantum' | 'bohr';
  visualization: 'cloud';
  /** Semente da nuvem de pontos: restaurar reproduz a mesma nuvem. */
  seed: number;
  pointCount: number;
  autoRotate: boolean;
  /** Mostra as esferas que contêm 50 %, 90 % e 99 % da probabilidade (referência visual, não borda real). */
  showProbabilityShells: boolean;
  /** Mostra os eixos x, y, z com origem no canto (átomo no octante positivo). */
  showAxes: boolean;
  /** Comando pendente para a câmera; `id` muda a cada pedido para disparar a animação. */
  cameraCommand: (CameraCommand & { id: number }) | null;
  /** Último estado conhecido da câmera (atualizado pela camada 3D). */
  camera: CameraState;
}

interface ViewActions {
  setAutoRotate: (on: boolean) => void;
  setShowProbabilityShells: (on: boolean) => void;
  setShowAxes: (on: boolean) => void;
  setPointCount: (n: number) => void;
  requestCamera: (cmd: CameraCommand) => void;
  reportCamera: (camera: CameraState) => void;
}

export const DEFAULT_CAMERA: CameraState = { position: [0, 0, 11], target: [0, 0, 0], up: [0, 1, 0], zoom: 1 };

export function createViewState(): ViewState {
  return {
    scaleMode: 'didactic',
    model: 'quantum',
    visualization: 'cloud',
    seed: 12345,
    pointCount: 100_000,
    autoRotate: false,
    showProbabilityShells: true,
    showAxes: false,
    cameraCommand: null,
    camera: DEFAULT_CAMERA,
  };
}

let commandId = 0;

export const useViewStore = create<ViewState & ViewActions>()((set) => ({
  ...createViewState(),
  setAutoRotate: (autoRotate) => set({ autoRotate }),
  setShowProbabilityShells: (showProbabilityShells) => set({ showProbabilityShells }),
  setShowAxes: (showAxes) => set({ showAxes }),
  setPointCount: (pointCount) => set({ pointCount }),
  requestCamera: (cmd) => set({ cameraCommand: { ...cmd, id: ++commandId } }),
  reportCamera: (camera) => set({ camera }),
}));
