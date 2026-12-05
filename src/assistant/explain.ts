/* What Sage says about a thing on the page: a chart, a point on it, a row, a step. Things are marked in the page with
   data-sage="kind:id" (say "blood:2026-10-23" or "target:NF1"), and a right-click, or the cursor in follow mode, hands
   that reference here. Each section also has a line Sage reads along with as it scrolls into view (sectionSummary).

   Like answer.ts, every word comes from the record, and nothing says what a result means for the patient's health. */
import { FAMILIES, cellCounts } from '../data/cells';
import { bloodSummary, clinicalContact, dosesBy, dosesGiven, oncologist, plannedDoses, requestedScan, shortName, statusWords } from '../data/case';
import { geneRow, percentBelow } from '../data/genes';
import { peekCells, peekGenes } from '../data/load';
import type { CaseData } from '../data/types';
import { dayMonth, daysBetween, fullDate, relativeDay, weekdayDate } from '../lib/dates';
import { count, listAnd, plural } from '../lib/format';
import type { PageId } from '../lib/route';
import { statusLabel, type Submission } from '../state/request';
import { HOME, immuneStory, type Action, type Answer, type SectionId, type Topic } from './answer';

export type ExplainContext = { from: PageId; section?: SectionId; submission: Submission | null };

/** What each section is called at the top of Sage's column, where the page doesn't label it. */
export const SECTION_NAMES: Record<SectionId, string> = {
  updates: 'Updates',
  needs: 'What happens next',
  changed: 'Your new results',
  journey: 'Your treatment so far',
  dna: 'Tumor DNA in blood',
  immune: 'Immune response',
  genes: 'Gene activity',
  cells: 'Cell map',
  request: 'Your scan report',
  scans: 'Scans',
  team: 'Care team',
  note: 'Latest note',
};

const GROUP_WORDS = { surgery: 'from your surgery', biopsy: 'a later biopsy', latest: 'your latest biopsy' } as const;

/** The line Sage reads along with when a section is in view: what it shows, or what's asked, in a sentence or two. */
export function sectionSummary(id: SectionId, data: CaseData, sent: Submission | null): string | null {
  const lead = shortName(clinicalContact(data).name);
  const review = weekdayDate(data.request.review_date);
  const given = dosesGiven(data);
  const [next] = plannedDoses(data);
  switch (id) {
    case 'updates': {
      if (sent) return 'Newest first. You’ve answered the scan report request, so nothing here needs more from you.';
      const results = data.updates.find((u) => u.request_id !== data.request.id && /result/i.test(u.title));
      if (!results) return 'Newest first.';
      const gap = daysBetween(results.date, data.request.requested_on);
      const when = gap === 1 ? 'the next day' : `on ${dayMonth(data.request.requested_on)}`;
      return `Newest first. Your results came in on ${dayMonth(results.date)}, and ${lead} asked for your scan report ${when}.`;
    }
    case 'needs':
      if (!sent)
        return `One thing is asked of you: your scan report, by ${weekdayDate(data.request.requested_by_date)}. Then ${lead} reviews it with your new results on ${review}.`;
      return sent.path === 'upload'
        ? `Nothing more is needed from you. Your report is with the Serova team, awaiting review on ${review}.`
        : `We’ll follow up with you about getting your report. ${lead} reviews your results on ${review}.`;
    case 'changed':
      return `Two tests came back on ${dayMonth(bloodSummary(data).latest.date)}. ${lead} says neither tells us on its own how the cancer is responding.`;
    case 'journey':
      return `${given.length} of your ${data.doses.length} doses are given.${next ? ` Dose ${next.number} is planned for ${weekdayDate(next.date)}, to be confirmed by your treating team.` : ''}`;
    case 'dna':
      return 'It measures DNA from the tumor in your blood. Lower means less was found, but one result can’t show whether treatment is working.';
    case 'immune':
      return `A larger number means a stronger measured response to that target, not proof the cancer is gone. ${dayMonth(data.immune_response.timepoints[0])} was before your first dose.`;
    case 'genes': {
      const index = peekGenes();
      if (!index) return 'Each dot is how active a gene is in one of your tumor samples.';
      const low = index.samples.filter((s) => s.lowTumor).map((s) => s.letter);
      const lowLine = low.length ? ` ${listAnd(low)} ${low.length === 1 ? 'holds' : 'hold'} less tumor, which can make tumor genes read lower.` : '';
      return `Point at a dot to see its sample and how that sample was prepared.${lowLine}`;
    }
    case 'cells':
      return 'Each dot is a cell, near cells whose RNA is similar. Pick a family to light it, or a sample to see only its cells.';
    case 'request':
      return 'Your draft is kept as you type, and nothing is sent until you’ve checked it.';
    case 'scans':
      return `${requestedScan(data).type} scans, newest first. The ${dayMonth(requestedScan(data).date)} scan’s findings aren’t available until its report is reviewed.`;
    case 'team':
      return `${lead} is your contact at Serova and wrote your latest note. Your treating team records your doses.`;
    case 'note':
      return `${lead}’s note from ${dayMonth(data.clinical_update.date)}, in full: what your new results do and don’t tell us.`;
  }
}

/** A short name for a thing, for the right-click menu and the top of Sage's answer: "Tumor DNA on 23 Oct". */
export function labelOf(ref: string, data: CaseData): string {
  const [kind, a, b] = ref.split(':');
  const targets = data.immune_response.targets;
  switch (kind) {
    case 'section':
      return SECTION_NAMES[a as SectionId] ?? 'This section';
    case 'chart':
      return ({ blood: 'Tumor DNA in blood', immune: 'Immune response', rose: 'Immune response', journey: 'Your treatment so far', genes: 'Gene activity', cells: 'Cell map' } as Record<string, string>)[a] ?? 'This chart';
    case 'blood':
      return `Tumor DNA on ${dayMonth(a)}`;
    case 'target': {
      const i = targets.findIndex((t) => t.gene === a);
      return `${a}, target ${i + 1}`;
    }
    case 'milestone': {
      const m = data.milestones.find((x) => x.id === a);
      return m ? `${m.label}, ${dayMonth(m.date)}` : 'A step';
    }
    case 'dose': {
      const d = data.doses.find((x) => x.id === a);
      return d ? `Dose ${d.number}, ${dayMonth(d.date)}` : 'A dose';
    }
    case 'gene': {
      const index = peekGenes();
      const symbol = index?.symbols[Number(a)] ?? 'This gene';
      return b === undefined ? `${symbol} gene activity` : `${symbol} in sample ${index?.samples[Number(b)]?.letter ?? ''}`;
    }
    case 'family':
      return FAMILIES[Number(a)]?.name ?? 'These cells';
    case 'cell-sample':
      return `Cell sample ${peekCells()?.samples[Number(a)]?.letter ?? ''}`;
    case 'step':
      return ({ report: 'Your scan report', review: 'Case review', dose: 'Your next dose' } as Record<string, string>)[a] ?? 'This step';
    case 'update':
      return data.updates[Number(a)]?.title ?? 'This update';
    case 'note':
      return `${shortName(data.clinical_update.author)}’s note`;
    case 'fact':
      return ({ status: statusWords(data.vaccine.status), diagnosis: data.patient.diagnosis, targets: 'Your vaccine’s targets' } as Record<string, string>)[a] ?? 'This';
    case 'scan': {
      const s = data.scans.find((x) => x.id === a);
      return s ? `${s.type} scan, ${dayMonth(s.date)}` : 'This scan';
    }
    case 'person':
      return data.care_team[Number(a)]?.name ?? 'Your care team';
    default:
      return 'This';
  }
}

/** Sage's answer about a thing on the page, in the same shape as an answer to a typed question. */
export function explain(ref: string, data: CaseData, ctx: ExplainContext): Answer {
  const [kind, a, b] = ref.split(':');
  const question = labelOf(ref, data);
  const lead = shortName(clinicalContact(data).name);
  const review = data.request.review_date;
  const place = { page: ctx.from, section: ctx.section ?? HOME[ctx.from] };
  const reply = (topic: Topic, body: string, source?: string, actions: Action[] = []): Answer => ({ topic, question, body, source, place, actions });
  const ask = (q: string): Action => ({ kind: 'add-question', question: q });
  const targets = data.immune_response.targets;

  switch (kind) {
    case 'section': {
      const summary = sectionSummary(a as SectionId, data, ctx.submission);
      return reply('other', summary ?? 'Ask me about anything in this part of the page.');
    }

    case 'chart':
      switch (a) {
        case 'blood':
          return reply('blood', sectionSummary('dna', data, null)!, 'From your blood test results');
        case 'immune':
        case 'rose':
          return reply(
            'immune-general',
            `These count the T cells in your blood that respond to each of your ${targets.length} targets, per million blood cells. A bigger number means a stronger measured response to that target, not proof the cancer is gone.`,
            'From your immune results',
          );
        case 'journey': {
          const opened = data.milestones[0];
          return reply(
            'dose',
            `Your case opened on ${dayMonth(opened.date)}. Since then your vaccine was designed and made, and ${dosesGiven(data).length} of your ${data.doses.length} doses are given. Planned doses are to be confirmed by your treating team.`,
            'From your treatment record',
          );
        }
        case 'genes':
          return reply(
            'genes-general',
            'Each row is one of your target genes, each column one of your tumor samples. A bigger dot means the gene is more active in that sample than most genes measured there. It shows a gene is in use, not whether it carries the change your vaccine targets.',
            'From your gene activity',
          );
        case 'cells': {
          const cells = peekCells();
          const n = cells ? `one of ${count(cells.n)} cells` : 'one cell';
          return reply(
            'cells',
            `Each dot is ${n} from your cell samples, placed near cells whose RNA is similar. It isn’t a picture of the tumor: distances and group sizes aren’t measurements.`,
            'From the cell map',
          );
        }
      }
      break;

    case 'blood': {
      const unit = data.blood_monitoring.unit;
      const limit = data.blood_monitoring.detection_limit;
      const results = data.blood_monitoring.results;
      const i = results.findIndex((r) => r.date === a);
      const r = results[i];
      if (!r) break;
      const doses = dosesBy(data, r.date);
      const when = doses === 0 ? 'before your first dose' : `after ${plural(doses, 'dose')}`;
      if (r.value == null)
        return reply('ppm', `On ${dayMonth(r.date)}, ${when}, the result was below ${limit} ${unit}: too low to measure. That isn’t the same as none.`, 'From your blood test results');
      const before = results.slice(0, i);
      const previous = before.findLast((x) => x.value != null);
      const gap = previous ? before.filter((x) => x.date > previous.date && x.value == null).map((x) => dayMonth(x.date)) : [];
      const history = previous
        ? ` The measured result before it was ${previous.value} ${unit}, on ${dayMonth(previous.date)}${gap.length ? `, and it was too low to measure on ${listAnd(gap)}` : ''}.`
        : ' It was your first test.';
      return reply(
        'blood',
        `${r.value} ${unit} on ${dayMonth(r.date)}, ${when}.${history} ${lead} says no single test shows how the cancer is responding.`,
        'From your blood test results',
        [ask(`What does ${r.value} ${unit} on ${dayMonth(r.date)} mean for me?`)],
      );
    }

    case 'target': {
      const target = targets.find((t) => t.gene === a);
      if (!target) break;
      return { ...reply('immune', immuneStory(target, data), 'From your immune results', [ask(`What does my ${target.gene} response mean?`)]), gene: target.gene };
    }

    case 'milestone': {
      const m = data.milestones.find((x) => x.id === a);
      if (!m) break;
      const done = m.status === 'completed';
      return reply(
        'dose',
        `${m.label}${done ? '' : ', planned'}: ${weekdayDate(m.date)} ${fullDate(m.date).slice(-4)}.${done ? ' One of the steps from your case opening to your first dose.' : ` That’s ${relativeDay(data.as_of, m.date)}.`}`,
        'From your treatment record',
      );
    }

    case 'dose': {
      const d = data.doses.find((x) => x.id === a);
      if (!d) break;
      if (d.status === 'given') {
        const latest = dosesGiven(data).at(-1)?.id === d.id;
        return reply('dose', `Dose ${d.number} was given on ${weekdayDate(d.date)}.${latest ? ' It’s your latest dose.' : ''}`, 'From your dose schedule');
      }
      return reply(
        'dose',
        `Dose ${d.number} is planned for ${weekdayDate(d.date)}, ${relativeDay(data.as_of, d.date)}. Your treating team will confirm it.`,
        'From your dose schedule',
      );
    }

    case 'gene': {
      const index = peekGenes();
      if (!index) break;
      const at = Number(a);
      const row = geneRow(index, at);
      const target = targets.findIndex((t) => t.ensembl_id === index.ids[at]);
      const name = target >= 0 ? `${row.symbol}, target ${target + 1},` : `${row.symbol}`;
      if (b !== undefined) {
        const s = Number(b);
        const sample = index.samples[s];
        const low = sample.lowTumor ? ' It holds less tumor, so tumor genes can read lower in it.' : '';
        return reply(
          'gene',
          `${name} in sample ${sample.letter}, ${GROUP_WORDS[sample.group]}: more active than ${percentBelow(row.below[s])} of the ${count(index.count)} genes measured there. Its method note: “${sample.note}”.${low} Compare genes within one sample rather than across samples.`,
          'From your gene activity',
        );
      }
      const shares = row.below.map(percentBelow);
      const sorted = [...row.below].sort((x, y) => x - y);
      return reply(
        target >= 0 ? 'gene' : 'genes-general',
        `${name} is more active than ${percentBelow(sorted[0])} to ${percentBelow(sorted.at(-1)!)} of the genes measured in your ${shares.length} samples. That shows it’s in use, not whether it carries the change your vaccine targets.`,
        'From your gene activity',
      );
    }

    case 'family': {
      const f = Number(a);
      const family = FAMILIES[f];
      const cells = peekCells();
      if (!family) break;
      const many = cells ? `${count(cellCounts(cells, null).byFamily[f])} of the ${count(cells.n)} cells in your cell samples` : 'cells in your cell samples';
      const about = f === 0 ? 'T cells are the cells a vaccine like yours trains.' : 'The labels come from each cell’s RNA, as supplied with your data.';
      return reply('cells', `${family.name}: ${many}. ${about}`, 'From the cell map', [{ kind: 'show-all-cells' }]);
    }

    case 'cell-sample': {
      const cells = peekCells();
      const s = Number(a);
      const sample = cells?.samples[s];
      if (!cells || !sample) break;
      const counts = cellCounts(cells, s);
      const most = counts.byFamily.indexOf(Math.max(...counts.byFamily));
      const body = sample.enriched
        ? `Cell sample ${sample.letter}: ${count(counts.total)} cells. It was enriched for cells that aren’t immune cells before it was measured, so it holds few immune cells by design.`
        : `Cell sample ${sample.letter}: ${count(counts.total)} cells, most of them ${FAMILIES[most].name.toLowerCase()} (${count(counts.byFamily[most])}). Counts describe this sample, not the whole tumor.`;
      return reply('cells', body, 'From the cell map');
    }

    case 'step':
      if (a === 'report') {
        const scan = requestedScan(data);
        if (ctx.submission)
          return reply('after-send', `You sent it on ${dayMonth(ctx.submission.sentOn)}. ${statusLabel(ctx.submission.status)}: ${ctx.submission.nextStep}`, 'From what you sent');
        return reply(
          'get-report',
          `${lead} needs the written report from your ${dayMonth(scan.date)} ${scan.type} scan by ${weekdayDate(data.request.requested_by_date)}, ${relativeDay(data.as_of, data.request.requested_by_date)}, to review with your new results. If you don’t have it, I can fill in a request for the Serova team to get it.`,
          `From ${lead}’s request`,
          [
            { kind: 'go', label: 'Upload the report', page: 'request', path: 'upload' },
            { kind: 'prepare-help', organization: oncologist(data)?.organization ?? '' },
          ],
        );
      }
      if (a === 'review')
        return reply(
          'review',
          `On ${weekdayDate(review)}, ${relativeDay(data.as_of, review)}, ${lead} reviews your new results with your scan report and your treating team’s assessment. Questions you add here are kept for it.`,
          `From ${lead}’s note`,
        );
      if (a === 'dose') {
        const [next] = plannedDoses(data);
        if (next) return explain(`dose:${next.id}`, data, ctx);
      }
      break;

    case 'update': {
      const update = data.updates[Number(a)];
      if (!update) break;
      const status =
        update.request_id === data.request.id
          ? ctx.submission
            ? ` ${statusLabel(ctx.submission.status)}.`
            : ` Due ${weekdayDate(data.request.requested_by_date)}, ${relativeDay(data.as_of, data.request.requested_by_date)}.`
          : '';
      return reply('review', `${dayMonth(update.date)}: ${update.detail}${status}`, 'From your updates');
    }

    case 'note': {
      const note = data.clinical_update;
      return reply('review', `${note.author}, ${note.role}, wrote this on ${dayMonth(note.date)}, in a note about your new results.`, `From ${lead}’s note`, [
        { kind: 'go', label: 'Read the full note', page: 'care-team', section: 'note' },
      ]);
    }

    case 'fact':
      if (a === 'status')
        return reply('dose', `Your record says ${statusWords(data.vaccine.status).toLowerCase()}: ${dosesGiven(data).length} doses given, ${plannedDoses(data).length} planned.`, 'From your treatment record');
      if (a === 'diagnosis')
        return reply('other', `${data.patient.diagnosis} is the diagnosis in your record. For what it means for you, your care team is the best guide.`, 'From your record', [
          ask(`What does my diagnosis mean for my treatment?`),
        ]);
      if (a === 'targets') return explain('chart:immune', data, ctx);
      break;

    case 'scan': {
      const scan = data.scans.find((x) => x.id === a);
      if (!scan) break;
      if (scan.summary) return reply('scans', `${scan.type} scan, ${fullDate(scan.date)}: ${scan.summary}`, 'From your scans');
      const sent = ctx.submission ? ` ${statusLabel(ctx.submission.status)}.` : '';
      return reply('scans', `${scan.type} scan, ${fullDate(scan.date)}. ${lead} has asked for its written report; its findings aren’t available yet.${sent}`, 'From your scans');
    }

    case 'person': {
      const person = data.care_team[Number(a)];
      if (!person) break;
      const where = person.organization ? `, ${person.organization}` : '';
      return reply('other', `${person.name}: ${person.role}${where}.`, 'From your care team');
    }
  }
  return reply('other', `I can tell you about this from your record. Ask me what you’d like to know.`);
}
