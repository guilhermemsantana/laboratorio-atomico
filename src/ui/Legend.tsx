/** Legenda: o que cada coisa na tela é (selos de natureza). */
import { focusedAtom, orbitalsToRender } from '../scene/derived';
import { useSceneStore } from '../state/sceneStore';
import { useViewStore } from '../state/viewStore';
import { NatureBadge } from './NatureBadge';

export function Legend() {
  const atom = useSceneStore((s) => focusedAtom(s.scene));
  const count = useViewStore((s) => s.pointCount);
  const orbitals = atom ? orbitalsToRender(atom) : [];
  return (
    <aside className="legend" aria-label="Legenda">
      {orbitals.map((o) => (
        <div className="legend-row" key={`${o.n}${o.l}${o.m}`}>
          <span className="legend-swatch swatch-cloud" />
          <div>
            <div className="legend-title">
              Nuvem do orbital {o.n}s <NatureBadge nature="exact" side="top" />
            </div>
            <div className="legend-text">
              {new Intl.NumberFormat('pt-BR').format(count)} pontos sorteados de |ψ|²: onde há mais pontos, é mais provável
              encontrar o elétron. O elétron não gira em órbita.
            </div>
          </div>
        </div>
      ))}
      <div className="legend-row">
        <span className="legend-swatch swatch-proton" />
        <div>
          <div className="legend-title">
            Núcleo <NatureBadge nature="convention" side="top" />
          </div>
          <div className="legend-text">Próton em laranja, nêutron em cinza-azulado. Partículas não têm cor; esferas e cores são convenções.</div>
        </div>
      </div>
    </aside>
  );
}
