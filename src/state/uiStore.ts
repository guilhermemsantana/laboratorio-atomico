/** Store de interface efêmera: modais, medições de tela. Nunca é salvo. */
import { create } from 'zustand';

interface UiState {
  sourcesOpen: boolean;
  showFps: boolean;
  /** Quantos pixels da tela correspondem a 1 a₀ na distância do alvo da câmera (para o indicador de escala). */
  pixelsPerBohr: number;
  setSourcesOpen: (open: boolean) => void;
  setShowFps: (on: boolean) => void;
  setPixelsPerBohr: (px: number) => void;
}

export const useUiStore = create<UiState>()((set) => ({
  sourcesOpen: false,
  showFps: false,
  pixelsPerBohr: 40,
  setSourcesOpen: (sourcesOpen) => set({ sourcesOpen }),
  setShowFps: (showFps) => set({ showFps }),
  setPixelsPerBohr: (pixelsPerBohr) => set({ pixelsPerBohr }),
}));
