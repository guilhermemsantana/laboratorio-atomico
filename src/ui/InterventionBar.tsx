/**
 * Barra de intervenção: +/− próton, nêutron e elétron no átomo em foco,
 * desfazer/refazer, e uma frase dizendo o que mudou (antes → depois).
 */
import { atomIdentity, focusedAtom } from '../scene/derived';
import type { Particle } from '../scene/types';
import { MAX_Z } from '../scene/types';
import {
  selectCanRedo,
  selectCanUndo,
  selectRedoLabel,
  selectUndoLabel,
  useSceneStore,
  type SceneEvent,
} from '../state/sceneStore';
import { changeParticle, PARTICLE_LABEL, redoIntervention, undoIntervention } from './interventions';
import { usePanelStore } from './panelStore';
import type { ReactNode } from 'react';
import { MOD_LABEL, PARTICLE_KEYS, PERIODIC_TABLE_KEY } from './shortcuts';
import { Tip } from './Tip';

const PARTICLE_TIP: Record<Particle, string> = {
  proton:
    'Prótons ficam no núcleo e têm carga +1. O número de prótons (Z) define o elemento: mudar um próton troca o elemento.',
  neutron:
    'Nêutrons ficam no núcleo e não têm carga. Mudar nêutrons mantém o elemento e troca o isótopo (o número de massa A).',
  electron:
    'Elétrons formam a nuvem ao redor do núcleo e têm carga −1. Mudar elétrons mantém o elemento e o isótopo, mas muda a carga: o átomo vira um íon.',
};

const PARTICLES: Particle[] = ['proton', 'neutron', 'electron'];
const COUNT_FIELD = { proton: 'protons', neutron: 'neutrons', electron: 'electrons' } as const;

function ParticleControl({ particle, count }: { particle: Particle; count: number }) {
  const key = PARTICLE_KEYS[particle];
  const { one, plural } = PARTICLE_LABEL[particle];
  const atMax = particle === 'proton' && count >= MAX_Z;
  return (
    <div className={`particle-control particle-${particle}`}>
      <Tip side="top" text={PARTICLE_TIP[particle]}>
        <span className="particle-name">
          <span className={`particle-dot dot-${particle}`} aria-hidden />
          {plural[0]!.toUpperCase() + plural.slice(1)}
        </span>
      </Tip>
      <div className="particle-stepper">
        <Tip side="top" text={<>Remover um {one} <kbd>⇧ {key}</kbd></>}>
          <button
            type="button"
            className="step-button"
            onClick={() => changeParticle(particle, -1)}
            disabled={count <= 0}
            aria-label={`Remover um ${one}`}
          >
            −
          </button>
        </Tip>
        <output className="particle-count" aria-live="polite" aria-label={`${plural}: ${count}`}>
          {count}
        </output>
        <Tip side="top" text={<>Adicionar um {one} <kbd>{key}</kbd></>}>
          <button
            type="button"
            className="step-button"
            onClick={() => changeParticle(particle, 1)}
            disabled={atMax}
            aria-label={`Adicionar um ${one}`}
          >
            +
          </button>
        </Tip>
      </div>
    </div>
  );
}

export function InterventionBar() {
  const scene = useSceneStore((s) => s.scene);
  const canUndo = useSceneStore(selectCanUndo);
  const canRedo = useSceneStore(selectCanRedo);
  const undoLabel = useSceneStore(selectUndoLabel);
  const redoLabel = useSceneStore(selectRedoLabel);
  const event = useSceneStore((s) => s.lastEvent);
  const openTable = usePanelStore((s) => s.setPeriodicTableOpen);
  const atom = focusedAtom(scene);
  if (!atom) return null;
  const identity = atomIdentity(atom);

  return (
    <section className="intervention-bar" aria-label="Intervir no átomo">
      <div className="intervention-controls">
        <Tip side="top" text={<>Abre a tabela periódica para escolher um elemento. <kbd>{PERIODIC_TABLE_KEY}</kbd></>}>
          <button type="button" className="table-button" onClick={() => openTable(true)}>
            <span className="table-button-icon" aria-hidden>
              ▦
            </span>
            Tabela
          </button>
        </Tip>
        <div className="intervention-sep" />
        {PARTICLES.map((p) => (
          <ParticleControl key={p} particle={p} count={atom[COUNT_FIELD[p]]} />
        ))}
        <div className="intervention-sep" />
        <Tip side="top" text={<>{undoLabel ?? 'Nada para desfazer.'} <kbd>{MOD_LABEL} Z</kbd></>}>
          <button type="button" className="history-button" onClick={undoIntervention} disabled={!canUndo} aria-label="Desfazer">
            ↶
          </button>
        </Tip>
        <Tip side="top" text={<>{redoLabel ?? 'Nada para refazer.'} <kbd>{MOD_LABEL} ⇧ Z</kbd></>}>
          <button type="button" className="history-button" onClick={redoIntervention} disabled={!canRedo} aria-label="Refazer">
            ↷
          </button>
        </Tip>
      </div>
      <Notice event={event} currentLabel={identity.label} />
    </section>
  );
}

/** Frase da última mudança, com "antes → depois" quando o átomo mudou de identidade. */
function Notice({ event, currentLabel }: { event: SceneEvent | null; currentLabel: string }) {
  let kind = 'idle';
  let before: string | null = null;
  let after: string | null = null;
  let text: ReactNode;
  if (!event || event.kind === 'jump') {
    text = (
      <span className="notice-hint">
        Agora: <strong>{currentLabel}</strong>. Use + e − para mudar prótons, nêutrons e elétrons e ver o que acontece.
      </span>
    );
  } else if (event.kind === 'rejected') {
    kind = 'blocked';
    text = event.reason;
  } else {
    kind = event.kind;
    const { entry } = event;
    // Desfazer percorre a mudança ao contrário.
    [before, after] = event.kind === 'undo' ? [entry.after, entry.before] : [entry.before, entry.after];
    text = event.kind === 'undo' ? `Desfeito: ${entry.phrase}` : event.kind === 'redo' ? `Refeito: ${entry.phrase}` : entry.phrase;
  }
  return (
    <div className={`intervention-notice notice-${kind}`} aria-live="polite" key={noticeKey(event)}>
      {before && after && before !== after && (
        <span className="notice-change">
          <span className="notice-before">{before}</span>
          <span className="notice-arrow" aria-label="virou">
            →
          </span>
          <span className="notice-after">{after}</span>
        </span>
      )}
      <span className="notice-text">{text}</span>
    </div>
  );
}

/** Muda a cada evento, para a animação de entrada tocar de novo. */
const eventIds = new WeakMap<object, number>();
let nextEventId = 1;
function noticeKey(event: SceneEvent | null): number {
  if (!event) return 0;
  let id = eventIds.get(event);
  if (!id) eventIds.set(event, (id = nextEventId++));
  return id;
}
