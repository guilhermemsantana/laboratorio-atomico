/**
 * Tabela periódica interativa (modal): os 118 elementos, coloridos por
 * categoria (convenção visual), com busca por nome, símbolo ou número.
 * Clicar carrega o átomo neutro no isótopo mais comum.
 */
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { getElement } from '../data';
import { focusedAtom } from '../scene/derived';
import { useSceneStore } from '../state/sceneStore';
import { loadElement } from './interventions';
import { usePanelStore } from './panelStore';
import {
  allElements,
  CATEGORIES,
  categoryOf,
  defaultIsotope,
  describeIsotopeChoice,
  describePlacement,
  gridPosition,
  searchElements,
  type CategoryId,
} from './periodicTable';

const ELEMENTS = allElements();

function ElementCell({
  Z,
  symbol,
  name,
  current,
  matches,
  onPick,
}: {
  Z: number;
  symbol: string;
  name: string;
  current: boolean;
  matches: boolean;
  onPick: (Z: number) => void;
}) {
  const element = getElement(Z);
  const category = categoryOf(element);
  const choice = defaultIsotope(Z);
  const pos = gridPosition(Z);
  const disabled = choice.kind === 'unavailable';
  const A = choice.kind === 'unavailable' ? null : Z + choice.N;
  const style = {
    gridRow: pos.row,
    gridColumn: pos.col,
    '--cat': category ? CATEGORIES[category].color : 'var(--muted)',
  } as CSSProperties;
  const title = [
    `${name} (${symbol}), Z = ${Z}`,
    category ? CATEGORIES[category].label : 'Categoria: dado indisponível',
    describePlacement(element),
    A !== null ? `Carrega ${name.toLowerCase()}-${A}.` : '',
    describeIsotopeChoice(choice),
  ]
    .filter(Boolean)
    .join('\n');
  return (
    <button
      type="button"
      className={`pt-cell${category ? '' : ' pt-cell-unknown'}${current ? ' pt-current' : ''}${matches ? '' : ' pt-dim'}`}
      style={style}
      onClick={() => onPick(Z)}
      disabled={disabled}
      title={title}
      aria-label={`${name}, número atômico ${Z}`}
      aria-current={current || undefined}
    >
      <span className="pt-z">{Z}</span>
      <span className="pt-symbol">{symbol}</span>
      <span className="pt-name">{name}</span>
    </button>
  );
}

export function PeriodicTableDialog() {
  const open = usePanelStore((s) => s.periodicTableOpen);
  const setOpen = usePanelStore((s) => s.setPeriodicTableOpen);
  const currentZ = useSceneStore((s) => focusedAtom(s.scene)?.protons ?? 0);
  const ref = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [hoverCategory, setHoverCategory] = useState<CategoryId | null>(null);

  // Elemento que tinha o foco antes de abrir: recebe o foco de volta ao fechar.
  const returnFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      returnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      d.showModal();
      inputRef.current?.focus();
    }
    if (!open) {
      if (d.open) d.close();
      // O Safari (WebKit) deixa o foco no campo de busca escondido depois do
      // close(); como os atalhos ignoram teclas vindas de campos de texto, eles
      // parariam de funcionar. Tira o foco do diálogo e devolve ao anterior.
      const active = document.activeElement;
      if (active instanceof HTMLElement && d.contains(active)) active.blur();
      const back = returnFocusRef.current;
      returnFocusRef.current = null;
      if (back && back !== document.body && back.isConnected && !d.contains(back)) back.focus();
    }
  }, [open]);

  const results = useMemo(() => searchElements(query, ELEMENTS), [query]);
  const matching = useMemo(() => new Set(results.map((e) => e.Z)), [results]);
  const presentCategories = useMemo(
    () => (Object.keys(CATEGORIES) as CategoryId[]).filter((c) => ELEMENTS.some((e) => categoryOf(getElement(e.Z)) === c)),
    [],
  );
  const missingCategories = ELEMENTS.some((e) => categoryOf(getElement(e.Z)) === null);

  const pick = (Z: number) => {
    const choice = defaultIsotope(Z);
    if (choice.kind === 'unavailable') return;
    loadElement(Z, choice.N);
    setQuery('');
    setOpen(false);
  };

  const close = () => {
    // Tira o foco do diálogo já, no mesmo evento (Esc ou botão), sem esperar o
    // efeito do React rodar: senão há um instante em que o foco fica no campo
    // de busca escondido e os atalhos de teclado são ignorados.
    const d = ref.current;
    const active = document.activeElement;
    if (d && active instanceof HTMLElement && d.contains(active)) active.blur();
    setQuery('');
    setOpen(false);
  };

  const first = results[0];

  return (
    <dialog ref={ref} className="pt-dialog" onClose={close} aria-labelledby="pt-title">
      <div className="dialog-head">
        <h2 id="pt-title">Tabela periódica</h2>
        <input
          ref={inputRef}
          className="pt-search"
          type="search"
          placeholder="Buscar por nome, símbolo ou número…"
          aria-label="Buscar elemento por nome, símbolo ou número atômico"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && first) {
              e.preventDefault();
              pick(first.Z);
            }
          }}
        />
        <button type="button" className="close-button" onClick={close} aria-label="Fechar">
          ×
        </button>
      </div>
      <p className="dialog-intro pt-intro">
        Clique num elemento para carregar o átomo neutro no isótopo mais comum. Isso entra no histórico: dá para desfazer.
        {query && (
          <>
            {' '}
            {results.length === 0 ? (
              <strong>Nenhum elemento encontrado.</strong>
            ) : (
              <>
                {results.length} {results.length === 1 ? 'resultado' : 'resultados'}; <kbd>Enter</kbd> carrega{' '}
                <strong>{first!.name}</strong>.
              </>
            )}
          </>
        )}
      </p>
      <div className={`pt-grid${hoverCategory ? ' pt-highlighting' : ''}`} data-highlight={hoverCategory ?? undefined}>
        {ELEMENTS.map((e) => (
          <ElementCell
            key={e.Z}
            {...e}
            current={e.Z === currentZ}
            matches={matching.has(e.Z) && (!hoverCategory || categoryOf(getElement(e.Z)) === hoverCategory)}
            onPick={pick}
          />
        ))}
        <div className="pt-placeholder" style={{ gridRow: 6, gridColumn: 3 }} aria-hidden>
          57–71
        </div>
        <div className="pt-placeholder" style={{ gridRow: 7, gridColumn: 3 }} aria-hidden>
          89–103
        </div>
        <div className="pt-gap" style={{ gridRow: 8, gridColumn: '1 / -1' }} aria-hidden />
      </div>
      <div className="pt-legend">
        {presentCategories.map((c) => (
          <span
            key={c}
            className="pt-legend-item"
            style={{ '--cat': CATEGORIES[c].color } as CSSProperties}
            onMouseEnter={() => setHoverCategory(c)}
            onMouseLeave={() => setHoverCategory(null)}
          >
            <span className="pt-legend-swatch" aria-hidden />
            {CATEGORIES[c].label}
          </span>
        ))}
        {missingCategories && (
          <span className="pt-legend-item pt-legend-unknown">
            <span className="pt-legend-swatch" aria-hidden />
            Categoria: dado indisponível
          </span>
        )}
        <span className="pt-legend-note">
          <span className="badge badge-convention">Convenção visual</span> As cores só agrupam categorias; não são cores reais dos
          elementos.
        </span>
      </div>
    </dialog>
  );
}
