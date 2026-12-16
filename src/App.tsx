import { useEffect } from 'react';
import { SceneRoot } from './render/SceneRoot';
import { useUiStore } from './state/uiStore';
import { useViewStore } from './state/viewStore';
import { CameraToolbar } from './ui/CameraToolbar';
import { ControlsHint } from './ui/ControlsHint';
import { Header } from './ui/Header';
import { InterventionBar } from './ui/InterventionBar';
import { changeParticle, redoIntervention, undoIntervention } from './ui/interventions';
import { Legend } from './ui/Legend';
import { usePanelStore } from './ui/panelStore';
import { PeriodicTableDialog } from './ui/PeriodicTableDialog';
import { ScaleIndicator } from './ui/ScaleIndicator';
import { SourcesDialog } from './ui/SourcesDialog';

/**
 * Atalhos de teclado globais. (A, S e D são usados pelo TrackballControls enquanto seguradas.)
 * Intervenção: P/N/M adicionam próton/nêutron/elétron; com Shift removem. T abre a tabela periódica.
 * ⌘Z / Ctrl+Z desfaz; ⌘⇧Z / Ctrl+Shift+Z (ou Ctrl+Y) refaz.
 */
function useShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      // Campos de texto ficam com o teclado (inclusive o desfazer nativo do campo).
      if (target && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))) return;
      const key = e.key.toLowerCase();
      const panels = usePanelStore.getState();
      const modalOpen = panels.periodicTableOpen || useUiStore.getState().sourcesOpen;

      if ((e.metaKey || e.ctrlKey) && !e.altKey) {
        if (modalOpen) return;
        if (key === 'z' && !e.shiftKey) undoIntervention();
        else if ((key === 'z' && e.shiftKey) || (key === 'y' && e.ctrlKey && !e.metaKey)) redoIntervention();
        else return;
        e.preventDefault();
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (key === 't') {
        panels.setPeriodicTableOpen(!panels.periodicTableOpen);
        e.preventDefault();
        return;
      }
      if (modalOpen) return;
      if (key === 'p' || key === 'n' || key === 'm') {
        if (e.repeat) return;
        const particle = key === 'p' ? 'proton' : key === 'n' ? 'neutron' : 'electron';
        changeParticle(particle, e.shiftKey ? -1 : 1);
        e.preventDefault();
        return;
      }
      if (e.shiftKey) return;
      const view = useViewStore.getState();
      const ui = useUiStore.getState();
      switch (key) {
        case 'r':
          view.requestCamera({ kind: 'recenter' });
          break;
        case '1':
          view.requestCamera({ kind: 'view', view: 'front' });
          break;
        case '2':
          view.requestCamera({ kind: 'view', view: 'top' });
          break;
        case '3':
          view.requestCamera({ kind: 'view', view: 'side' });
          break;
        case 'g':
          view.setAutoRotate(!view.autoRotate);
          break;
        case 'l':
          view.setShowProbabilityShells(!view.showProbabilityShells);
          break;
        case 'e':
          view.setShowAxes(!view.showAxes);
          break;
        case 'f':
          ui.setShowFps(!ui.showFps);
          break;
        case 'i':
          ui.setSourcesOpen(!ui.sourcesOpen);
          break;
        default:
          return;
      }
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

export function App() {
  useShortcuts();
  return (
    <div className="app">
      <SceneRoot />
      <Header />
      <CameraToolbar />
      <ScaleIndicator />
      <Legend />
      <InterventionBar />
      <ControlsHint />
      <SourcesDialog />
      <PeriodicTableDialog />
    </div>
  );
}
