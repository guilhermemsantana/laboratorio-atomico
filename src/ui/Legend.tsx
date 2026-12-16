/** Legenda: o que cada coisa na tela é (selos de natureza). */
import { focusedAtom, orbitalsToRender } from '../scene/derived';
import { useSceneStore } from '../state/sceneStore';
import { useViewStore } from '../state/viewStore';
import { radiusEnclosingProbability } from '../physics/orbitalSampling';
import { bohrToPm } from '../physics/units';
import { formatNumber } from '../physics/format';
import { NatureBadge } from './NatureBadge';

export function Legend() {
  const atom = useSceneStore((s) => focusedAtom(s.scene));
  const count = useViewStore((s) => s.pointCount);
  const showShells = useViewStore((s) => s.showProbabilityShells);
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
      {showShells &&
        orbitals.map((o) => {
          const pm = (p: number) => formatNumber(bohrToPm(radiusEnclosingProbability(o.n, o.l, o.Z, p)), { maximumFractionDigits: 0 });
          return (
            <div className="legend-row" key={`shell-${o.n}${o.l}${o.m}`}>
              <span className="legend-swatch swatch-shell" />
              <div>
                <div className="legend-title">
                  Esferas de probabilidade <NatureBadge nature="exact" side="top" />
                </div>
                <div className="legend-text">
                  A nuvem não tem borda: a chance de achar o elétron cai rapidamente com a distância, mas nunca chega a zero.
                  As esferas contêm 50% ({pm(0.5)} pm), 90% ({pm(0.9)} pm) e 99% ({pm(0.99)} pm) dessa chance. A de 90% é o
                  “tamanho” usual nos livros; a de 99% é a mais marcada. O raio mais provável é o raio de Bohr ({formatNumber(bohrToPm(1 / o.Z), { maximumFractionDigits: 1 })} pm).
                </div>
              </div>
            </div>
          );
        })}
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
