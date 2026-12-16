import { sourceById } from '../data';

/** Texto curto "Fonte: …" para tooltips, a partir do id da fonte. */
export function SourceNote({ id, note }: { id: string | null | undefined; note?: string }) {
  const s = id ? sourceById(id) : null;
  if (!s) return <span className="source-note">Fonte: dado indisponível</span>;
  return (
    <span className="source-note">
      <strong>Fonte:</strong> {s.name} ({s.version}).
      {s.provenance === 'manual-transcription' && <em> Transcrição manual, a confirmar pelo pipeline de dados.</em>}
      {note && <span className="source-extra"> {note}</span>}
    </span>
  );
}
