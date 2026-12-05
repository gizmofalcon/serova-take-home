/* Sage, the assistant: what it says, and where. It answers from the patient's own record, in two or three sentences,
   names where the answer came from, and never says what a result means for the patient's health; those questions go
   to the care team, with an offer to add them to the questions for the case review. It acts only through buttons the
   patient presses, each naming exactly what it will do.

   Answers are written here, not generated: a question is matched to a topic by its words, and the answer is built
   from case.json, so every number is the record's. A language model could replace topicOf() and keep the rest. */
import { FAMILIES, cellCounts, type CellIndex } from '../data/cells';
import { bloodSummary, clinicalContact, nextDose, oncologist, requestedScan, shortName } from '../data/case';
import type { CaseData, Target } from '../data/types';
import { dayMonth, daysBetween, monthName, weekdayDate } from '../lib/dates';
import { count, listAnd, listOr } from '../lib/format';
import type { PageId } from '../lib/route';
import type { Submission } from '../state/request';

export type SectionId = 'updates' | 'journey' | 'needs' | 'changed' | 'dna' | 'immune' | 'genes' | 'cells' | 'request' | 'scans' | 'team' | 'note';
export type Place = { page: PageId; section: SectionId };

export type Action =
  | { kind: 'add-question'; question: string }
  | { kind: 'show-all-cells' }
  | { kind: 'prepare-help'; organization: string }
  | { kind: 'go'; label: string; page: PageId; section?: SectionId; path?: 'upload' | 'help' };

/** Something the answer changes on the page it points to, as it appears. */
export type Effect = { kind: 'focus-cells'; family: number } | { kind: 'select-gene'; symbol: string };

export type Topic =
  | 'blood'
  | 'ppm'
  | 'immune'
  | 'immune-general'
  | 'gene'
  | 'genes-general'
  | 'cells'
  | 'get-report'
  | 'send-report'
  | 'after-send'
  | 'dose'
  | 'review'
  | 'scans'
  | 'outlook'
  | 'other';

export type Answer = {
  topic: Topic;
  question: string;
  /** The target gene the answer is about, if any. */
  gene?: string;
  body: string;
  source?: string;
  place: Place;
  actions: Action[];
  effect?: Effect;
};

/** The parts of the portal's state an answer can depend on. */
export type Context = { from: PageId; submission: Submission | null; cells?: CellIndex };

const FAMILY_WORDS: [number, RegExp][] = [
  [0, /\b(t[- ]?cells?|nk|cd8|cd4|tregs?|killer cells?)\b/],
  [1, /\b(macrophages?|monocytes?)\b/],
  [2, /\b(plasma|neutrophils?|other immune|b[- ]cells?)\b/],
  [3, /\b(tumou?r(-like)?|cancer cells?|osteoblast\w*)\b/],
  [4, /\b(supporting|endothelial|fibroblasts?|osteoclasts?|blood vessels?)\b/],
];

/** Which topic a question is about, and the gene or cell family it names. Order matters: the first match wins. */
export function topicOf(question: string, data: CaseData): { topic: Topic; target?: Target; family?: number } {
  const q = question.toLowerCase().replace(/[’`]/g, "'");
  const target = data.immune_response.targets.find((t) => new RegExp(`\\b${t.gene.toLowerCase()}\\b`).test(q));
  const family = FAMILY_WORDS.find(([, words]) => words.test(q))?.[0];
  const is = (words: RegExp) => words.test(q);

  if (is(/\b(ppm|detection|detect|too low|below 50|parts per million)\b/)) return { topic: 'ppm' };
  if (is(/\b(126|tumou?r dna|blood|ctdna|dna)\b/)) return { topic: 'blood' };
  if (target && is(/\b(genes?|activ\w*|express\w*|samples?|profile|dots?)\b/)) return { topic: 'gene', target };
  if (target) return { topic: 'immune', target };
  if (is(/\b(immune|per million|respond\w* t|targets?)\b/) && !is(/\b(show|map|where)\b/)) return { topic: 'immune-general' };
  if (!is(/\b(show|map|where)\b/) && is(/\b(work\w*|respond\w*|better|worse|cured?|clear\w*|remission|shrink\w*|grow\w*|spread\w*|surviv\w*|prognos\w*|chances?|good news|bad news)\b/))
    return { topic: 'outlook' };
  if (family !== undefined || is(/\b(cells?|cell map|umap)\b/)) return { topic: 'cells', family: family ?? 0 };
  if (is(/\b(hospital|obtain|get (it|the report|my report)|don't have|do not have|can't find|who holds|fetch)\b/)) return { topic: 'get-report' };
  if (is(/\b(after i send|after sending|what happens (next|after|now|then)|then what)\b/)) return { topic: 'after-send' };
  if (is(/\b(upload|send|attach|add)\b/) && is(/\breport\b/)) return { topic: 'send-report' };
  if (is(/\b(genes?|dots?|activity)\b/)) return { topic: 'genes-general' };
  if (is(/\b(doses?|injection|jab|shot|next vaccine)\b/)) return { topic: 'dose' };
  if (is(/\b(case review|review|meeting|appointment)\b/)) return { topic: 'review' };
  if (is(/\b(scans?|ct|mri|x-ray)\b/)) return { topic: 'scans' };
  return { topic: 'other' };
}

/** Where an answer goes when it isn't about one section: the first section of the page the patient is on. */
export const HOME: Record<PageId, SectionId> = {
  today: 'journey',
  results: 'dna',
  profile: 'genes',
  request: 'request',
  scans: 'scans',
  'care-team': 'team',
};

export function answer(question: string, data: CaseData, context: Context): Answer {
  const { topic, target, family } = topicOf(question, data);
  const lead = shortName(clinicalContact(data).name);
  const review = data.request.review_date;
  const update = data.clinical_update;
  const fromNote = `From ${lead}'s note, ${dayMonth(update.date)}`;
  const ask: Action = { kind: 'add-question', question };
  const base = { topic, question };
  const here: Place = { page: context.from, section: HOME[context.from] };

  switch (topic) {
    case 'blood': {
      const { first, previous, latest } = bloodSummary(data);
      const unit = data.blood_monitoring.unit;
      const than = (other: number) => (latest.value > other ? 'higher than' : latest.value < other ? 'lower than' : 'the same as');
      const start = latest.value < first.value ? `, and lower than ${monthName(first.date)}'s ${first.value}` : '';
      return {
        ...base,
        body: `${latest.value} ${unit} on ${dayMonth(latest.date)} is ${than(previous.value)} ${monthName(previous.date)}'s ${previous.value}${start}. ${lead} says neither test alone shows how the cancer is responding. It will be reviewed with your scan report on ${dayMonth(review)}.`,
        source: fromNote,
        place: { page: 'results', section: 'dna' },
        actions: [ask],
      };
    }
    case 'ppm': {
      const { below } = bloodSummary(data);
      const limit = `${data.blood_monitoring.detection_limit} ${data.blood_monitoring.unit}`;
      const when = below.length ? ` Your results on ${listAnd(below.map((r) => dayMonth(r.date)))} were below ${limit}.` : '';
      return {
        ...base,
        body: `ppm means parts per million: how much tumor DNA the test found in your blood. Below ${limit} the test can't measure it, which isn't the same as none.${when}`,
        source: 'From your blood test results',
        place: { page: 'results', section: 'dna' },
        actions: [],
      };
    }
    case 'immune': {
      return {
        ...base,
        gene: target!.gene,
        body: immuneStory(target!, data),
        source: 'From your immune results',
        place: { page: 'results', section: 'immune' },
        actions: [ask],
      };
    }
    case 'immune-general':
      return {
        ...base,
        body: `These count the T cells in your blood that respond to each of your ${data.immune_response.targets.length} targets, per million blood cells. A bigger number means a stronger measured response to that target, not proof the cancer is gone.`,
        source: 'From your immune results',
        place: { page: 'results', section: 'immune' },
        actions: [],
      };
    case 'gene':
      return {
        ...base,
        body: `${target!.gene} is one of your target genes. Its row shows how active it is in each tumor sample, against every other gene measured there. It shows the gene is in use, not whether it carries the change your vaccine targets.`,
        source: 'From your gene activity',
        place: { page: 'profile', section: 'genes' },
        actions: [],
        effect: { kind: 'select-gene', symbol: target!.gene },
      };
    case 'genes-general':
      return {
        ...base,
        body: 'A bigger dot means the gene is more active in that sample than most of the other genes measured there. It shows a gene is in use, not whether it carries the change your vaccine targets.',
        source: 'From your gene activity',
        place: { page: 'profile', section: 'genes' },
        actions: [],
      };
    case 'cells': {
      const f = family ?? 0;
      const counts = context.cells ? cellCounts(context.cells, null) : null;
      const howMany = counts ? `: ${count(counts.byFamily[f])} of the ${count(counts.total)} cells, in ${FAMILIES[f].colour}` : `, in ${FAMILIES[f].colour}`;
      const body =
        f === 0
          ? `These are your T and NK cells${howMany}. T cells are the cells a vaccine like yours trains.`
          : `These are the cells labelled ${FAMILIES[f].name.toLowerCase()}${howMany}. The labels come from each cell's RNA activity.`;
      return {
        ...base,
        body,
        source: "From the cell map's labels",
        place: { page: 'profile', section: 'cells' },
        actions: [{ kind: 'show-all-cells' }],
        effect: { kind: 'focus-cells', family: f },
      };
    }
    case 'get-report':
    case 'send-report':
    case 'after-send': {
      if (context.submission) return sentAnswer(base, context.submission);
      if (topic === 'after-send') {
        return {
          ...base,
          body: `${data.request.rules.upload.next_step} Then ${lead} reviews it with your new results on ${weekdayDate(review)}.`,
          source: `From ${lead}'s request`,
          place: { page: 'request', section: 'request' },
          actions: [],
        };
      }
      if (topic === 'send-report') {
        const scan = requestedScan(data);
        return {
          ...base,
          body: `Add it on the request page. I read the date on it to check it's the report from your ${dayMonth(scan.date)} scan, and you check everything before it's sent.`,
          source: `From ${lead}'s request`,
          place: { page: 'request', section: 'request' },
          actions: [{ kind: 'go', label: 'Upload the report', page: 'request', path: 'upload' }],
        };
      }
      const doctor = oncologist(data);
      const organization = doctor?.organization ?? '';
      const where = organization ? ` from ${organization}, where ${doctor!.name} treats you` : '';
      return {
        ...base,
        body: `I can ask the Serova team to get it${where}. They'll need a phone number or email for whoever holds the report.`,
        source: 'From your care team',
        place: { page: 'request', section: 'request' },
        actions: [{ kind: 'prepare-help', organization }],
      };
    }
    case 'dose': {
      const dose = nextDose(data);
      if (!dose) return { ...base, body: 'No more doses are planned in your record.', source: 'From your dose schedule', place: { page: 'today', section: 'journey' }, actions: [] };
      const dayAfter = daysBetween(review, dose.date) === 1 ? ', the day after your case review' : '';
      return {
        ...base,
        body: `Dose ${dose.number} is planned for ${weekdayDate(dose.date)}${dayAfter}. Your treating team will confirm it.`,
        source: 'From your dose schedule',
        place: { page: 'today', section: 'journey' },
        actions: [],
      };
    }
    case 'review':
      return {
        ...base,
        body: `On ${weekdayDate(review)}, ${lead} and the Serova team will review your new results alongside your scan report and your treating team's assessment.`,
        source: fromNote,
        place: { page: 'today', section: 'needs' },
        actions: [],
      };
    case 'scans': {
      const scan = requestedScan(data);
      const reviewed = data.scans.filter((s) => s.report_status === 'reviewed').map((s) => monthName(s.date));
      const asked = context.submission
        ? `You sent your response about the ${dayMonth(scan.date)} report on ${dayMonth(context.submission.sentOn)}.`
        : `${lead} has asked for the written report from your ${dayMonth(scan.date)} ${scan.type} scan, by ${weekdayDate(data.request.requested_by_date)}.`;
      return {
        ...base,
        body: `Your ${listAnd(reviewed)} scans have been reviewed. ${asked}`,
        source: 'From your scans',
        place: { page: 'scans', section: 'scans' },
        actions: context.submission ? [] : [{ kind: 'go', label: 'Send the report', page: 'request' }],
      };
    }
    case 'outlook':
      return {
        ...base,
        body: `I can't tell how the cancer is responding, and ${lead} says no single test shows it. Your results will be reviewed with your scan report on ${dayMonth(review)}, where you can ask this.`,
        source: fromNote,
        place: here,
        actions: [ask],
      };
    default:
      return {
        ...base,
        body: `I can explain your results, your profile and the scan request, from your record. For what something means for you, I can add your question for ${dayMonth(review)}.`,
        place: here,
        actions: [ask],
      };
  }
}

/** One target's immune response, told from its numbers. */
export function immuneStory(target: Target, data: CaseData): string {
  const days = data.immune_response.timepoints;
  const points = target.values.flatMap((v, i) => (v == null ? [] : [{ v, day: days[i] }]));
  const missing = days.filter((_, i) => target.values[i] == null);
  const first = points[0];
  const last = points.at(-1)!;
  const peak = points.reduce((a, b) => (b.v > a.v ? b : a));
  const low = Math.min(...points.map((p) => p.v));

  let story: string;
  let close: string;
  if (peak.v < 10) {
    story = `${target.gene} has stayed low at every test, between ${low} and ${peak.v}.`;
    close = 'Responses differ between targets. Your care team can say whether this matters for you.';
  } else if (last.v < peak.v) {
    story = `${target.gene} rose to ${peak.v} in ${monthName(peak.day)} and was ${last.v} on ${dayMonth(last.day)}.`;
    close = 'A response to one target can change between tests. Your care team can say whether this matters for you.';
  } else {
    story = `${target.gene} has risen from ${first.v} on ${dayMonth(first.day)} to ${last.v} on ${dayMonth(last.day)}.`;
    close = 'A bigger number means a stronger measured response to that target, not proof the cancer is gone.';
  }
  const gap = missing.length ? ` It wasn't measured on ${listOr(missing.map(dayMonth))}.` : '';
  return `${story}${gap} ${close}`;
}

function sentAnswer(base: { topic: Topic; question: string }, sent: Submission): Answer {
  const what = sent.path === 'upload' ? 'your report' : `a request for us to get your report from ${sent.organization}`;
  return {
    ...base,
    body: `You sent ${what} on ${dayMonth(sent.sentOn)}. ${sent.nextStep.split('. ')[0].replace(/\.$/, '')}.`,
    source: 'From what you sent',
    place: { page: 'request', section: 'request' },
    actions: [],
  };
}

/** One or two questions that naturally come next, offered under an answer. Each is worded so topicOf() reads it back
    as the topic it's meant to open. */
export function followUps(reply: Answer, data: CaseData, sent: boolean): string[] {
  const { latest } = bloodSummary(data);
  const report = sent ? 'What happens now?' : 'Can you get the report from the hospital?';
  const next: Record<Topic, string[]> = {
    blood: ['What does ppm mean?', 'What happens at the case review?'],
    ppm: [`Is ${latest.value} worse than before?`],
    immune: ['What do the immune results mean?', 'What happens at the case review?'],
    'immune-general': ['Is the vaccine working?'],
    gene: ['What does a bigger dot mean?', 'Show me my T cells'],
    'genes-general': ['Show me my T cells'],
    cells: ['Show me the tumor-like cells', 'What does a bigger dot mean?'],
    'get-report': ['What happens after I send it?'],
    'send-report': [report],
    'after-send': ['What happens at the case review?'],
    dose: ['What happens at the case review?'],
    review: ['When is my next dose?'],
    scans: [report],
    outlook: ['What happens at the case review?'],
    other: [],
  };
  return next[reply.topic].filter((q) => q.toLowerCase() !== reply.question.toLowerCase()).slice(0, 2);
}

/** Questions to offer under the ask box, for the page the patient is on. */
export function suggestions(page: PageId, data: CaseData, sent: boolean): string[] {
  const { latest } = bloodSummary(data);
  const falling = data.immune_response.targets.find((t) => {
    const v = t.values.filter((x): x is number => x != null);
    return v.length > 1 && v.at(-1)! < Math.max(...v) && Math.max(...v) >= 10;
  });
  const worse = `Is ${latest.value} worse than before?`;
  const fell = falling ? `Why did ${falling.gene} go down?` : 'What do these numbers mean?';
  const getIt = sent ? 'What happens now?' : 'Can you get the report from the hospital?';
  const byPage: Record<PageId, string[]> = {
    today: [worse, 'When is my next dose?', getIt],
    results: [worse, fell, 'What does ppm mean?'],
    profile: ['Show me my T cells', 'What does a bigger dot mean?', 'Show me the tumor-like cells'],
    request: [getIt, 'What happens after I send it?'],
    scans: ['Which scan do they need?', getIt],
    'care-team': ['What happens at the case review?', 'When is my next dose?'],
  };
  return byPage[page];
}
