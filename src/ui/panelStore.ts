/** Estado efêmero dos painéis da frente C (nunca é salvo nem entra no desfazer). */
import { create } from 'zustand';

interface PanelState {
  periodicTableOpen: boolean;
  setPeriodicTableOpen: (open: boolean) => void;
}

export const usePanelStore = create<PanelState>()((set) => ({
  periodicTableOpen: false,
  setPeriodicTableOpen: (periodicTableOpen) => set({ periodicTableOpen }),
}));
