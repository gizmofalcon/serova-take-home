import { Suspense, use, useMemo, useState, type CSSProperties } from 'react';
import { ErrorBoundary, LoadFailed } from '../components/ErrorBoundary';
import { Mark } from '../components/Logo';
import { PageHead, Section } from '../components/Section';
import { Term } from '../components/Term';
import { CellControls } from '../charts/CellControls';
import { CellMap } from '../charts/CellMap';
import { GeneGrid, KEY_SHARES, type GridRow } from '../charts/GeneGrid';
import { GeneLookup } from '../charts/GeneLookup';
import { GeneRanks } from '../charts/GeneRanks';
import { useCase } from '../data/CaseContext';
import { inWords } from '../data/case';
import type { CellIndex } from '../data/cells';
import { dotRadius, findEnsembl, geneRow, type GeneIndex } from '../data/genes';
import { loadCells, loadGenes } from '../data/load';
import { count, listAnd } from '../lib/format';
import { selectGene, usePortal } from '../state/portal';

/* Your profile: the science behind the vaccine, for whoever wants it. Its two data files load in the background
   from the moment the portal opens; if they aren't in yet, the page waits as a whole and then appears in one piece,
   so nothing below moves as it fills in. */
export function Profile() {
  return (
    <>
      <PageHead
        title="Your profile"
        lead="The science behind your vaccine: what was measured in your tumor samples. It doesn’t show how treatment is going, and you don’t need it to follow your care."
      />
      <ErrorBoundary fallback={(_, retry) => <LoadFailed what="your profile" retry={retry} />}>
        <Suspense
          fallback={
            <p className="page-loading" role="status">
              <Mark size={16} className="reading-mark" />
              Getting your profile ready
            </p>
          }
        >
          <ProfileSections />
        </Suspense>
      </ErrorBoundary>
    </>
  );
}

function ProfileSections() {
  const [genesLoading, cellsLoading] = [loadGenes(), loadCells()];
  const genes = use(genesLoading);
  const cells = use(cellsLoading);
  return (
    <>
      <Section id="genes" label="Gene activity" aside={<GeneAside index={genes} />}>
        <Genes index={genes} />
      </Section>
      <Section id="cells" label="Cell map" aside={<CellControls index={cells} />}>
        <Cells index={cells} />
      </Section>
    </>
  );
}

function Genes({ index }: { index: GeneIndex }) {
  const data = useCase();
  const selected = usePortal((s) => s.gene);
  const [extra, setExtra] = useState<number[]>([]);

  const targets = useMemo<GridRow[]>(
    () =>
      data.immune_response.targets.flatMap((t, i) => {
        const at = findEnsembl(index, t.ensembl_id);
        return at < 0 ? [] : [{ ...geneRow(index, at), target: i + 1 }];
      }),
    [index, data],
  );
  const rows = useMemo<GridRow[]>(() => [...targets, ...extra.map((at) => geneRow(index, at))], [targets, extra, index]);
  const inUse = targets.every((row) => row.values.every((v) => v > 0));
  const chosen = rows.find((r) => r.symbol === selected) ?? targets[0];

  return (
    <>
      <h3 className="result-title">{inUse ? `Your ${inWords(targets.length)} target genes are in use in every sample` : 'Your target genes, sample by sample'}</h3>
      <p className="small">
        Measured by <Term id="rna-seq">RNA sequencing</Term>. A bigger dot means the gene is more active in that <Term id="sample">sample</Term>, against all{' '}
        {count(index.count)} genes measured there. It shows a gene is in use, not whether it carries the change your vaccine targets.
      </p>
      <GeneGrid
        index={index}
        rows={rows}
        selected={chosen?.symbol ?? null}
        onSelect={selectGene}
        onRemove={(at) => setExtra((list) => list.filter((x) => x !== at))}
      />
      <GeneLookup
        index={index}
        onPick={(at) => {
          if (!rows.some((r) => r.at === at)) setExtra((list) => [...list, at].slice(-5));
          selectGene(index.symbols[at]);
        }}
      />
      {chosen && <GeneRanks index={index} row={chosen} />}
    </>
  );
}

function GeneAside({ index }: { index: GeneIndex }) {
  const low = index.samples.filter((s) => s.lowTumor).map((s) => s.letter);
  return (
    <>
      {low.length > 0 && (
        <p className="aside-text">
          {listAnd(low)} {low.length === 1 ? 'holds' : 'hold'} less tumor than the others, which can make tumor genes read lower.
        </p>
      )}
      <div className="aside-block">
        <p className="aside-title">Dot size</p>
        <ul className="size-key">
          {KEY_SHARES.map((share) => (
            <li key={share}>
              <span className="size-dot" style={{ '--r': `${dotRadius(share).toFixed(2)}px` } as CSSProperties} aria-hidden="true" />
              More active than {Math.round(share * 100)}%
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}

function Cells({ index }: { index: CellIndex }) {
  return (
    <>
      <h3 className="result-title">
        {count(index.n)} cells from {inWords(index.samples.length)} samples
      </h3>
      <p className="small">
        Each dot is one cell, placed near cells whose RNA is similar. It isn’t a picture of the tumor: distances and the sizes of groups aren’t measurements, and
        the counts describe these samples, not the whole tumor.
      </p>
      <CellMap index={index} />
    </>
  );
}
