/** Indicador de escala sempre visível (barra + aviso do modo didático). */
import { BOHR_RADIUS_FM, BOHR_RADIUS_PM, PROTON_RMS_CHARGE_RADIUS_FM } from '../physics/units';
import { formatNumber } from '../physics/format';
import { useUiStore } from '../state/uiStore';
import { DIDACTIC_NUCLEUS_MAGNIFICATION, useViewStore } from '../state/viewStore';
import { formatLengthPm, niceLength } from './scaleBar';
import { Tip } from './Tip';

const TARGET_BAR_PX = 140;

export function ScaleIndicator() {
  const pxPerBohr = useUiStore((s) => s.pixelsPerBohr);
  const scaleMode = useViewStore((s) => s.scaleMode);
  const pmPerPx = BOHR_RADIUS_PM / pxPerBohr;
  const lengthPm = niceLength(TARGET_BAR_PX * pmPerPx);
  const barPx = lengthPm / pmPerPx;
  const atomToNucleus = BOHR_RADIUS_FM / PROTON_RMS_CHARGE_RADIUS_FM;

  return (
    <div className="scale-indicator" aria-live="polite">
      <div className="scale-bar" style={{ width: `${barPx}px` }} />
      <div className="scale-text">{formatLengthPm(lengthPm)}</div>
      <Tip
        side="top"
        text={
          <>
            No hidrogênio, o raio de Bohr (a₀ ≈ {formatNumber(BOHR_RADIUS_PM, { maximumFractionDigits: 3 })} pm) é cerca de{' '}
            {formatNumber(Math.round(atomToNucleus / 1000) * 1000)} vezes o raio do próton (
            {formatNumber(PROTON_RMS_CHARGE_RADIUS_FM, { maximumFractionDigits: 4 })} fm). Em escala real, o núcleo seria
            invisível nesta distância. O modo “escala real” chega na Fase 3.
          </>
        }
      >
        <div className="scale-mode">
          {scaleMode === 'didactic'
            ? `Modo didático: núcleo ampliado ${formatNumber(DIDACTIC_NUCLEUS_MAGNIFICATION)}×`
            : 'Escala real'}
        </div>
      </Tip>
    </div>
  );
}
