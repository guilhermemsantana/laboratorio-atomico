import { useEffect } from 'react';
import { SceneRoot } from './render/SceneRoot';
import { useUiStore } from './state/uiStore';
import { useViewStore } from './state/viewStore';
import { CameraToolbar } from './ui/CameraToolbar';
import { ControlsHint } from './ui/ControlsHint';
import { Header } from './ui/Header';
import { Legend } from './ui/Legend';
import { ScaleIndicator } from './ui/ScaleIndicator';
import { SourcesDialog } from './ui/SourcesDialog';

/** Atalhos de teclado globais. (A, S e D são usados pelo TrackballControls enquanto seguradas.) */
function useShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))) return;
      const view = useViewStore.getState();
      const ui = useUiStore.getState();
      switch (e.key.toLowerCase()) {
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
      <ControlsHint />
      <SourcesDialog />
    </div>
  );
}
