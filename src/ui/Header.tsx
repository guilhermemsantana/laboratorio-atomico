/**
 * Cabeçalho sempre visível: identidade do átomo em foco.
 * Todo valor tem tooltip com a fonte; valor sem fonte mostra "dado indisponível".
 */
import { atomIdentity, focusedAtom } from '../scene/derived';
import { formatNumber, signedCharge } from '../physics/format';
import type { NuclideStatus } from '../physics/identity';
import { useSceneStore } from '../state/sceneStore';
import { SourceNote } from './SourceNote';
import { Tip } from './Tip';

const UNAVAILABLE = 'dado indisponível';

function stabilityText(s: NuclideStatus): string {
  switch (s.kind) {
    case 'stable':
      return 'estável';
    case 'radioactive':
      return s.halfLifeDisplay
        ? `radioativo · meia-vida ${formatNumber(s.halfLifeDisplay.value)} ${s.halfLifeDisplay.unit}`
        : 'radioativo';
    case 'not-observed':
      return 'nunca observado';
    case 'unavailable':
      return UNAVAILABLE;
    case 'not-applicable':
      return 'não se aplica';
  }
}

export function Header() {
  const scene = useSceneStore((s) => s.scene);
  const atom = focusedAtom(scene);
  if (!atom) return <header className="header">Cena vazia</header>;
  const id = atomIdentity(atom);
  const weight = id.element?.standardAtomicWeight ?? null;

  return (
    <header className="header">
      <div className="header-symbol" aria-hidden={!id.element}>
        {id.element ? (
          <>
            <span className="header-symbol-z">{id.Z}</span>
            <span className="header-symbol-a">{id.massNumber}</span>
            <span className="header-symbol-letters">{id.element.symbol}</span>
          </>
        ) : (
          <span className="header-symbol-letters">·</span>
        )}
      </div>
      <div className="header-main">
        <h1 className="header-title">{id.label}</h1>
        <dl className="header-stats">
          <Tip text="Número atômico: quantidade de prótons. Define qual é o elemento.">
            <div>
              <dt>Z</dt>
              <dd>{id.Z}</dd>
            </div>
          </Tip>
          <Tip text="Número de massa: prótons + nêutrons. Define o isótopo.">
            <div>
              <dt>A</dt>
              <dd>{id.massNumber}</dd>
            </div>
          </Tip>
          <Tip
            text={
              weight ? (
                <>
                  Massa atômica padrão do elemento, em u (média da composição isotópica natural).
                  {weight.value.interval && (
                    <>
                      {' '}
                      Intervalo publicado: [{formatNumber(weight.value.interval[0], { maximumFractionDigits: 5 })};{' '}
                      {formatNumber(weight.value.interval[1], { maximumFractionDigits: 5 })}].
                    </>
                  )}{' '}
                  <SourceNote id={weight.source} note={weight.note} />
                </>
              ) : (
                'Massa atômica padrão: dado indisponível nos dados embarcados.'
              )
            }
          >
            <div>
              <dt>massa atômica padrão</dt>
              <dd>{weight ? `${formatNumber(weight.value.conventional, { maximumFractionDigits: 5 })} u` : UNAVAILABLE}</dd>
            </div>
          </Tip>
          <Tip text="Carga líquida = prótons − elétrons, em unidades da carga elementar.">
            <div>
              <dt>carga</dt>
              <dd>{signedCharge(id.charge)}</dd>
            </div>
          </Tip>
          <Tip
            text={
              <>
                Estabilidade do núcleo {id.nuclideNotation || ''}. <SourceNote id={id.nuclideStatusSource} />
              </>
            }
          >
            <div>
              <dt>núcleo</dt>
              <dd className={`stability-${id.nuclideStatus.kind}`}>{stabilityText(id.nuclideStatus)}</dd>
            </div>
          </Tip>
        </dl>
        {id.warnings.length > 0 && (
          <ul className="header-warnings">
            {id.warnings.map((w) => (
              <li key={w.code}>{w.message}</li>
            ))}
          </ul>
        )}
      </div>
    </header>
  );
}
