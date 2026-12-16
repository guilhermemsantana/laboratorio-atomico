import { useUiStore } from '../state/uiStore';
import { useViewStore } from '../state/viewStore';
import { Tip } from './Tip';

interface ButtonProps {
  label: string;
  shortcut: string;
  tip: string;
  onClick: () => void;
  active?: boolean;
  icon: string;
}

function ToolButton({ label, shortcut, tip, onClick, active, icon }: ButtonProps) {
  return (
    <Tip side="left" text={<>{tip} <kbd>{shortcut}</kbd></>}>
      <button type="button" className={`tool-button${active ? ' active' : ''}`} onClick={onClick} aria-pressed={active} aria-label={label}>
        <span className="tool-icon" aria-hidden>
          {icon}
        </span>
        <span className="tool-label">{label}</span>
      </button>
    </Tip>
  );
}

export function CameraToolbar() {
  const requestCamera = useViewStore((s) => s.requestCamera);
  const autoRotate = useViewStore((s) => s.autoRotate);
  const setAutoRotate = useViewStore((s) => s.setAutoRotate);
  const showShells = useViewStore((s) => s.showProbabilityShells);
  const setShowShells = useViewStore((s) => s.setShowProbabilityShells);
  const showAxes = useViewStore((s) => s.showAxes);
  const setShowAxes = useViewStore((s) => s.setShowAxes);
  const showFps = useUiStore((s) => s.showFps);
  const setShowFps = useUiStore((s) => s.setShowFps);
  const setSourcesOpen = useUiStore((s) => s.setSourcesOpen);

  return (
    <nav className="toolbar" aria-label="Câmera e informações">
      <ToolButton icon="◎" label="Recentralizar" shortcut="R" tip="Volta o foco para o átomo e endireita a câmera." onClick={() => requestCamera({ kind: 'recenter' })} />
      <ToolButton icon="▣" label="Frente" shortcut="1" tip="Vista de frente (olhando ao longo do eixo z)." onClick={() => requestCamera({ kind: 'view', view: 'front' })} />
      <ToolButton icon="▤" label="Topo" shortcut="2" tip="Vista de cima (olhando ao longo do eixo y)." onClick={() => requestCamera({ kind: 'view', view: 'top' })} />
      <ToolButton icon="▥" label="Lado" shortcut="3" tip="Vista lateral (olhando ao longo do eixo x)." onClick={() => requestCamera({ kind: 'view', view: 'side' })} />
      <ToolButton icon="⟳" label="Girar" shortcut="G" tip="Liga ou desliga a rotação automática." active={autoRotate} onClick={() => setAutoRotate(!autoRotate)} />
      <div className="toolbar-sep" />
      <ToolButton icon="◌" label="Limites" shortcut="L" tip="Mostra ou esconde as esferas que contêm 50%, 90% e 99% da probabilidade de achar o elétron." active={showShells} onClick={() => setShowShells(!showShells)} />
      <ToolButton icon="⊹" label="Eixos" shortcut="E" tip="Mostra ou esconde os eixos x (vermelho), y (verde) e z (azul), com a origem num canto: a esfera de 99% encosta nos três planos. Marcas a cada 50 pm." active={showAxes} onClick={() => setShowAxes(!showAxes)} />
      <ToolButton icon="⏱" label="fps" shortcut="F" tip="Mostra o contador de quadros por segundo (desempenho)." active={showFps} onClick={() => setShowFps(!showFps)} />
      <ToolButton icon="ⓘ" label="Fontes" shortcut="I" tip="Fontes dos dados, licenças e limitações do simulador." onClick={() => setSourcesOpen(true)} />
    </nav>
  );
}
