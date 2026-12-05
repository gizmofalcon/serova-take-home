/* Everything the patient does in the portal, in one store: the questions for the case review, what Sage has done
   for them, the request draft and what was sent, and a little shared view state (the assistant's current answer, the
   cell map's focus, the selected gene).

   What must survive a reload is written to localStorage on every change; the draft's report file goes to IndexedDB
   (lib/fileStore.ts). Reset with the "Reset demo" button, or by opening the site with ?reset. */
import { answer, topicOf, type Answer, type Effect, type Place, type SectionId } from '../assistant/answer';
import { explain, labelOf } from '../assistant/explain';
import { setLens } from '../assistant/lens';
import { clinicalContact, shortName } from '../data/case';
import { loadCells } from '../data/load';
import type { CaseData } from '../data/types';
import { forgetFile, keepFile, takeBackFile } from '../lib/fileStore';
import { DURATION, prefersReducedMotion } from '../lib/motion';
import { navigate, scrollIntoViewIfNeeded, type PageId } from '../lib/route';
import { createStore, useStore } from '../lib/store';
import { EMPTY_DRAFT, buildSubmission, type Draft, type FileMeta, type HelpDraft, type Path, type Submission, type UploadDraft } from './request';

export type Question = { id: string; text: string };
export type Done = { id: string; text: string };
export type ActiveNote = { id: string; answer: Answer; added: boolean };
export type Attachment = { file: File; meta: FileMeta };
export type FollowCard = { id: string; answer: Answer; ready: boolean };
/** The part of a page an answer is about: lit while the answer is open. */
export type Spotlight = { section: SectionId; gene?: string };

export type PortalState = {
  questions: Question[];
  done: Done[];
  draft: Draft;
  /** The report in the draft, with its bytes. */
  attachment: Attachment | null;
  /** A report from before a reload. While `restoring`, we're looking for its bytes; after, they weren't kept. */
  lostFile: FileMeta | null;
  restoring: boolean;
  submission: Submission | null;
  seenResults: boolean;
  /** Signed in, in this browser (state/session.ts): the portal shows; otherwise the sign-in screen. */
  signedIn: boolean;
  /** Sage: whether its sheet is open (on a phone), the question it's reading, and its answer. */
  assistant: { open: boolean; reading: string | null; note: ActiveNote | null };
  /** The section being read, which Sage's column reads along with. */
  inView: SectionId | null;
  /** Follow mode: Sage's orb follows the cursor (followOver: it's over something a click would ask about). A click
      opens a card about that thing (followPin): Sage reads for a moment (ready false), then answers. orbAway holds
      Sage's own orb back until the cursor's orb has flown home. */
  follow: boolean;
  followOver: boolean;
  followPin: FollowCard | null;
  orbAway: boolean;
  /** Whether a Sage orb is being pointed at, which stirs it a little. */
  orbPointed: boolean;
  /** On Today: whether the orb is still at home above the greeting, rather than flown into Sage's place. */
  orbHome: boolean;
  spotlight: Spotlight | null;
  cells: { family: number | null; sample: number | null };
  gene: string | null;
  toast: { id: string; text: string } | null;
  /** Whether the last change reached localStorage. */
  saved: boolean;
  /** An element to focus once its page has rendered. */
  focus: string | null;
};

const STORAGE_KEY = 'serova.portal.v1';

type Kept = Pick<PortalState, 'questions' | 'done' | 'draft' | 'submission' | 'seenResults' | 'signedIn'> & { file: FileMeta | null };

function fresh(): PortalState {
  return {
    questions: [],
    done: [],
    draft: EMPTY_DRAFT,
    attachment: null,
    lostFile: null,
    restoring: false,
    submission: null,
    seenResults: false,
    signedIn: false,
    assistant: { open: false, reading: null, note: null },
    inView: null,
    follow: false,
    followOver: false,
    followPin: null,
    orbAway: false,
    orbPointed: false,
    orbHome: true,
    spotlight: null,
    cells: { family: null, sample: null },
    gene: null,
    toast: null,
    saved: true,
    focus: null,
  };
}

/** The kept state, merged over a fresh one so an older or partial save can't leave a field missing. */
function revive(): PortalState {
  const state = fresh();
  let kept: Partial<Kept> = {};
  try {
    kept = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Partial<Kept>;
  } catch {
    return state;
  }
  return {
    ...state,
    questions: Array.isArray(kept.questions) ? kept.questions : [],
    done: Array.isArray(kept.done) ? kept.done : [],
    draft: {
      path: kept.draft?.path ?? null,
      upload: { ...EMPTY_DRAFT.upload, ...kept.draft?.upload },
      help: { ...EMPTY_DRAFT.help, ...kept.draft?.help },
    },
    submission: kept.submission ?? null,
    seenResults: kept.seenResults === true,
    signedIn: kept.signedIn === true,
    lostFile: kept.file ?? null,
    restoring: Boolean(kept.file),
  };
}

// ?reset in the address starts the demo over, for reviewers trying both paths
if (new URLSearchParams(location.search).has('reset')) {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // nothing kept
  }
  void forgetFile();
  history.replaceState(null, '', location.pathname + location.hash);
}

export const portal = createStore<PortalState>(revive());

export const usePortal = <S>(select: (state: PortalState) => S): S => useStore(portal, select);

/** How stirred Sage's orbs are, from 0 (at rest) to 1: most while reading, less with an answer or a card open, and a
    little while following or pointed at. */
export const energyOf = (s: PortalState): number =>
  s.assistant.reading || (s.followPin && !s.followPin.ready) ? 1 : s.assistant.note || s.followPin ? 0.55 : s.followOver ? 0.6 : s.follow ? 0.4 : s.orbPointed ? 0.35 : 0;

/** What's kept in this browser right now, which another tab may have changed since this one loaded. */
function storedSubmission(): Submission | null {
  try {
    return (JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Partial<Kept>).submission ?? null;
  } catch {
    return null;
  }
}

// keep what must survive a reload, on every change
let written = '';
portal.subscribe(() => {
  const s = portal.get();
  const kept: Kept = {
    questions: s.questions,
    done: s.done,
    draft: s.draft,
    submission: s.submission,
    seenResults: s.seenResults,
    signedIn: s.signedIn,
    file: s.attachment?.meta ?? s.lostFile,
  };
  const json = JSON.stringify(kept);
  if (json === written) return;
  try {
    localStorage.setItem(STORAGE_KEY, json);
    written = json;
    if (!s.saved) portal.set({ saved: true });
  } catch {
    if (s.saved) portal.set({ saved: false });
  }
});

// another tab sent the request, or reset the demo: follow it here, so this tab can't send again or write over it
window.addEventListener('storage', (event) => {
  if (event.key !== STORAGE_KEY && event.key !== null) return;
  if (event.newValue === null) {
    written = '';
    portal.set(fresh());
    return;
  }
  const sent = storedSubmission();
  if (sent && !portal.get().submission) portal.set({ submission: sent, draft: EMPTY_DRAFT, attachment: null, lostFile: null, restoring: false });
});

const newId = () => Math.random().toString(36).slice(2, 10);

/* ---------- questions for the case review, and what Sage has done ---------- */

/** Adds a question unless it's already there. True if it was added. */
export function addQuestion(text: string): boolean {
  const clean = text.trim().replace(/\s+/g, ' ');
  const { questions } = portal.get();
  if (!clean || questions.some((q) => q.text.toLowerCase() === clean.toLowerCase())) return false;
  portal.set({ questions: [...questions, { id: newId(), text: clean }] });
  return true;
}

export const removeQuestion = (id: string) => portal.set((s) => ({ questions: s.questions.filter((q) => q.id !== id) }));

export const logDone = (text: string) => portal.set((s) => ({ done: [...s.done, { id: newId(), text }] }));

export function showToast(text: string) {
  const toast = { id: newId(), text };
  portal.set({ toast });
  setTimeout(() => {
    if (portal.get().toast?.id === toast.id) portal.set({ toast: null });
  }, DURATION.toast);
}

/* ---------- the request draft ---------- */

export const choosePath = (path: Path) => portal.set((s) => ({ draft: { ...s.draft, path } }));
export const editUpload = (change: Partial<UploadDraft>) => portal.set((s) => ({ draft: { ...s.draft, upload: { ...s.draft.upload, ...change } } }));
export const editHelp = (change: Partial<HelpDraft>) => portal.set((s) => ({ draft: { ...s.draft, help: { ...s.draft.help, ...change } } }));

export async function attachFile(file: File) {
  portal.set({ attachment: { file, meta: { name: file.name, size: file.size, type: file.type } }, lostFile: null, restoring: false });
  await keepFile(file);
}

export function removeFile() {
  portal.set({ attachment: null, lostFile: null, restoring: false });
  void forgetFile();
}

/** After a reload, looks for the draft's report in IndexedDB. */
export async function restoreDraftFile() {
  const { lostFile, restoring } = portal.get();
  if (!restoring || !lostFile) return;
  const file = await takeBackFile();
  if (file && file.name === lostFile.name && file.size === lostFile.size) {
    portal.set({ attachment: { file, meta: lostFile }, lostFile: null, restoring: false });
  } else {
    portal.set({ restoring: false });
  }
}

/** Clears the draft (both paths' text and the file), once the patient has said yes. */
export function discardDraft() {
  portal.set({ draft: EMPTY_DRAFT, attachment: null, lostFile: null, restoring: false });
  void forgetFile();
}

/** Fills in the help path with the place that holds the report, for the patient to finish and check. */
export function prepareHelp(organization: string) {
  portal.set((s) => ({ draft: { ...s.draft, path: 'help', help: { ...s.draft.help, organization } }, focus: 'help-contact' }));
}

export const focusField = (id: string) => portal.set({ focus: id });

export function takeFocus(): string | null {
  const { focus } = portal.get();
  if (focus) portal.set({ focus: null });
  return focus;
}

/** Sends the chosen path. Only the request's status and response change; nothing else in the record does.
    The request is sent once: if it already was, here or in another tab, that stays and nothing new is sent. */
export function submitRequest(data: CaseData, now = new Date()): Submission {
  const already = portal.get().submission ?? storedSubmission();
  if (already) {
    portal.set({ submission: already, draft: EMPTY_DRAFT, attachment: null, lostFile: null, restoring: false });
    return already;
  }
  const s = portal.get();
  const submission = buildSubmission({
    draft: s.draft,
    file: s.attachment?.meta ?? null,
    questions: s.questions.map((q) => q.text),
    rules: data.request.rules,
    today: data.as_of,
    now,
  });
  portal.set({ submission, draft: EMPTY_DRAFT, attachment: null, lostFile: null, restoring: false, assistant: { open: false, reading: null, note: null }, spotlight: null });
  void forgetFile();
  logDone(submission.path === 'upload' ? `Sent your report to ${shortName(clinicalContact(data).name)}` : 'Sent your request to the Serova team');
  return submission;
}

/** How long "Sending" shows: long enough to see that something happened, short enough not to worry anyone. */
export const SENDING_MS = 650;

/* ---------- the assistant ---------- */

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, prefersReducedMotion() ? 0 : ms));

/** Opens Sage's panel, ready for a question. */
export const openAssistant = () => portal.set((s) => ({ assistant: { ...s.assistant, open: true } }));

export function closeAssistant() {
  portal.set({ assistant: { open: false, reading: null, note: null }, spotlight: null });
  if (!portal.get().follow) setLens(null);
}

/* ---------- reading along, asking about a thing, following the cursor ---------- */

export const setInView = (id: SectionId | null) => {
  if (portal.get().inView !== id) portal.set({ inView: id });
};

export const setOrbPointed = (on: boolean) => {
  if (portal.get().orbPointed !== on) portal.set({ orbPointed: on });
};

export const setOrbHome = (home: boolean) => {
  if (portal.get().orbHome !== home) portal.set({ orbHome: home });
};

/** Follow mode on or off. On, Sage's orb leaves its place to follow the cursor (it flies home when it's off, and
    clears orbAway on landing). Off, the cards and the lens go too (unless an answer is holding the lens). */
export function setFollow(on: boolean) {
  portal.set(on ? { follow: true, orbAway: true, followOver: false, followPin: null } : { follow: false, followOver: false, followPin: null });
  if (!on && !portal.get().assistant.note) setLens(null);
}

export const setOrbAway = (away: boolean) => {
  if (portal.get().orbAway !== away) portal.set({ orbAway: away });
};

/** For the orbs' double-click: their single click puts the cursor in Sage's field, which following doesn't need. */
export function toggleFollow() {
  if (document.activeElement?.id === 'sage-ask') (document.activeElement as HTMLElement).blur();
  setFollow(!portal.get().follow);
}

/** What the lens marks for a thing: the thing itself, or for a whole section, its panel. */
const markOf = (element: Element, ref: string) => (ref.startsWith('section:') ? (element.querySelector(':scope > .panel') ?? element) : element);

/** Sage's words about a marked thing on the page, as an answer. */
function explainElement(element: Element, data: CaseData, from: PageId): Answer | null {
  const ref = element.getAttribute('data-sage');
  if (!ref) return null;
  const section = (element.closest('.section')?.id || undefined) as SectionId | undefined;
  return explain(ref, data, { from, section, submission: portal.get().submission });
}

/** In follow mode: what the cursor is over. Nothing is said yet; the lens shows what a click would ask about (not a
    whole section, which would ring the panel at every pause), and the orb stirs a little. */
export function pointAt(element: Element | null) {
  const over = element !== null;
  if (portal.get().followOver !== over) portal.set({ followOver: over });
  if (portal.get().followPin) return; // the open card keeps the lens on its thing
  const ref = element?.getAttribute('data-sage');
  setLens(element && ref && !ref.startsWith('section:') ? element : null);
}

/** How long Sage reads before answering a click in follow mode. */
const THINK_MS = 900;

/** In follow mode, a click: a card opens with that thing, Sage reads for a moment (the orb stirring), then the
    explanation arrives, with what can be done next. A newer click takes over from one still being read. */
export async function pinThing(element: Element, data: CaseData, from: PageId) {
  const answer = explainElement(element, data, from);
  if (!answer) return;
  const id = newId();
  portal.set({ followPin: { id, answer, ready: false } });
  setLens(markOf(element, element.getAttribute('data-sage')!));
  await pause(THINK_MS);
  if (portal.get().followPin?.id !== id) return;
  portal.set({ followPin: { id, answer, ready: true } });
}

export function unpin() {
  if (!portal.get().followPin) return;
  portal.set({ followPin: null });
  setLens(null);
}

/** From a pinned card, "Continue with Sage": the conversation moves to Sage's panel and the orb goes home. */
export function continueWithSage(answer: Answer) {
  setFollow(false);
  portal.set({ assistant: { open: true, reading: null, note: { id: newId(), answer, added: false } } });
  requestAnimationFrame(() => document.getElementById('sage-ask')?.focus());
}

/** A right-click's "Ask Sage about this": a short reading beat, then Sage's answer about that thing, with the lens
    on it until the answer is closed. */
export async function askAbout(element: Element, data: CaseData, from: PageId) {
  const ref = element.getAttribute('data-sage');
  if (!ref) return;
  const label = labelOf(ref, data);
  const section = (element.closest('.section')?.id || undefined) as SectionId | undefined;
  portal.set({ assistant: { open: true, reading: label, note: null }, spotlight: null });
  setLens(markOf(element, ref));
  await pause(350);
  if (portal.get().assistant.reading !== label) return;
  const reply = explain(ref, data, { from, section, submission: portal.get().submission });
  portal.set({ assistant: { open: true, reading: null, note: { id: newId(), answer: reply, added: false } } });
}

/** Asks Sage. The panel opens beside the page with a short reading beat (it also waits for the cell atlas when an
    answer counts cells), then the answer. The page stays where it is; if the answer is about something on this page,
    that part is lit and brought into view. */
export async function askAssistant(question: string, data: CaseData, from: PageId) {
  portal.set({ assistant: { open: true, reading: question, note: null }, spotlight: null });
  const { submission } = portal.get();
  const needsCells = topicOf(question, data).topic === 'cells';
  const [cells] = await Promise.all([needsCells ? loadCells().catch(() => undefined) : Promise.resolve(undefined), pause(450)]);
  if (portal.get().assistant.reading !== question) return; // closed, or asked something else meanwhile
  const reply = answer(question, data, { from, submission, cells });
  portal.set({ assistant: { open: true, reading: null, note: { id: newId(), answer: reply, added: false } } });
  const here = reply.place.page === from ? reply.place : nearby(reply, from);
  if (here) spotlightOn(reply, here);
}

/** Today shows a summary of the results, so an answer about them can light that summary without leaving the page. */
function nearby(reply: Answer, from: PageId): Place | null {
  const aboutResults = ['blood', 'ppm', 'immune', 'immune-general'].includes(reply.topic);
  return from === 'today' && aboutResults ? { page: 'today', section: 'changed' } : null;
}

/** Lights the part of the page an answer is about, and applies what the answer changes there (a cell family, a gene). */
export function spotlightOn(reply: Answer, place: Place = reply.place) {
  if (reply.effect) applyEffect(reply.effect);
  portal.set({ spotlight: { section: place.section, gene: reply.gene } });
  requestAnimationFrame(() => scrollIntoViewIfNeeded(place.section));
}

/** "Show me": goes to the page an answer is about, keeping the panel open, and lights the part it's about there. */
export function showMe(reply: Answer) {
  navigate(reply.place.page);
  requestAnimationFrame(() => requestAnimationFrame(() => spotlightOn(reply)));
}

function applyEffect(effect: Effect) {
  if (effect.kind === 'focus-cells') portal.set((s) => ({ cells: { ...s.cells, family: effect.family } }));
  if (effect.kind === 'select-gene') portal.set({ gene: effect.symbol });
}

export const markNoteAdded = () =>
  portal.set((s) => (s.assistant.note ? { assistant: { ...s.assistant, note: { ...s.assistant.note, added: true } } } : {}));

/* ---------- view state ---------- */

export const focusCells = (change: Partial<PortalState['cells']>) => portal.set((s) => ({ cells: { ...s.cells, ...change } }));
export const selectGene = (symbol: string | null) => portal.set({ gene: symbol });
export const markResultsSeen = () => {
  if (!portal.get().seenResults) portal.set({ seenResults: true });
};

/* ---------- signing in ---------- */

export const signIn = () => portal.set({ signedIn: true });

/** Signs out: Sage stops what it's doing, and the sign-in screen shows. What was drafted or sent stays for next time. */
export function signOut() {
  setFollow(false);
  portal.set({ signedIn: false, assistant: { open: false, reading: null, note: null } });
  setLens(null);
  window.scrollTo({ top: 0 });
}

/** Starts the demo over: the case as supplied, nothing drafted, nothing sent. It keeps you signed in, so trying the
    other path doesn't mean signing in again (opening the site with ?reset signs out too). */
export async function resetDemo() {
  const { signedIn } = portal.get();
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // nothing kept
  }
  written = '';
  await forgetFile();
  portal.set({ ...fresh(), signedIn });
  navigate('today');
  window.scrollTo({ top: 0 });
}
