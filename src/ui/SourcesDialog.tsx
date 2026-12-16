/** Página "Fontes e limitações", gerada a partir dos cabeçalhos dos JSON de dados. */
import { useEffect, useRef } from 'react';
import { LIMITATIONS } from '../content/limitations';
import { allSources, DATA_VERSION } from '../data';
import { NATURE_DESCRIPTION, NATURE_LABEL, type Nature } from '../scene/nature';
import { useUiStore } from '../state/uiStore';

export function SourcesDialog() {
  const open = useUiStore((s) => s.sourcesOpen);
  const setOpen = useUiStore((s) => s.setSourcesOpen);
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog ref={ref} className="sources-dialog" onClose={() => setOpen(false)} aria-labelledby="sources-title">
      <div className="dialog-head">
        <h2 id="sources-title">Fontes e limitações</h2>
        <button type="button" className="close-button" onClick={() => setOpen(false)} aria-label="Fechar">
          ×
        </button>
      </div>
      <p className="dialog-intro">
        Versão dos dados: <code>{DATA_VERSION}</code>. Nenhum dado científico é inventado: valor ausente aparece como “dado
        indisponível”.
      </p>

      <h3>O que cada selo significa</h3>
      <ul className="nature-list">
        {(Object.keys(NATURE_LABEL) as Nature[]).map((n) => (
          <li key={n}>
            <span className={`badge badge-${n}`}>{NATURE_LABEL[n]}</span> {NATURE_DESCRIPTION[n]}
          </li>
        ))}
      </ul>

      <h3>Fontes dos dados</h3>
      <ul className="source-list">
        {allSources().map(({ source: s, usedIn }) => (
          <li key={s.id}>
            <div className="source-name">
              <a href={s.url} target="_blank" rel="noreferrer">
                {s.name}
              </a>{' '}
              <span className="source-version">({s.version})</span>
              {s.provenance === 'manual-transcription' && <span className="badge badge-pending">transcrição manual</span>}
            </div>
            <div className="source-meta">
              <strong>Usado em:</strong> {usedIn.join(', ')} · <strong>Licença:</strong> {s.license} · <strong>Acesso:</strong>{' '}
              {s.accessedAt}
            </div>
            <div className="source-citation">{s.citation}</div>
            {s.notice && <div className="source-notice">{s.notice}</div>}
          </li>
        ))}
      </ul>

      <h3>Limitações e simplificações</h3>
      <dl className="limitations">
        {LIMITATIONS.map((l) => (
          <div key={l.title}>
            <dt>{l.title}</dt>
            <dd>{l.text}</dd>
          </div>
        ))}
      </dl>
    </dialog>
  );
}
