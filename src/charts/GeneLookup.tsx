import { useId, useMemo, useState, type KeyboardEvent } from 'react';
import { Search } from '../components/Icon';
import { searchGenes, type GeneIndex } from '../data/genes';

/* "Look up any gene": a search over all 74,628 genes by symbol (or Ensembl ID). Picking one adds its row to the grid.
   Some symbols name more than one gene record, so each match shows its Ensembl ID. */
export function GeneLookup({ index, onPick }: { index: GeneIndex; onPick: (at: number) => void }) {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const list = useId();
  const matches = useMemo(() => searchGenes(index, query), [index, query]);
  const open = matches.length > 0;

  const pick = (at: number) => {
    onPick(at);
    setQuery('');
    setActive(0);
  };

  const onKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (!open) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActive((a) => (a + step + matches.length) % matches.length);
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      pick(matches[active].at);
    }
    if (event.key === 'Escape') setQuery('');
  };

  return (
    <div className="lookup">
      <label className="field lookup-field">
        <Search />
        <span className="sr-only">Look up any gene</span>
        <input
          role="combobox"
          aria-expanded={open}
          aria-controls={list}
          aria-autocomplete="list"
          aria-activedescendant={open ? `${list}-${active}` : undefined}
          value={query}
          placeholder="Look up any gene"
          spellCheck={false}
          autoComplete="off"
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
          }}
          onKeyDown={onKey}
        />
      </label>
      {open && (
        <ul className="lookup-list" id={list} role="listbox" data-state="open">
          {matches.map((m, i) => (
            <li
              key={m.at}
              id={`${list}-${i}`}
              role="option"
              aria-selected={i === active}
              onPointerDown={(event) => event.preventDefault()}
              onPointerEnter={() => setActive(i)}
              onClick={() => pick(m.at)}
            >
              <span className="lookup-symbol">{m.symbol}</span>
              <span className="lookup-id">{m.id}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
