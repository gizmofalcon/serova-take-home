/* Reads the lines of text a PDF draws, without a PDF library: enough to find the few lines a scan report states about
   itself (patient, scan, place) so the request page can say whether it is the report that was asked for. It never
   reads findings, and nothing depends on it: a report it can't read can still be sent.

   It understands text drawn with the Tj and TJ operators inside content streams that are plain, Flate-compressed or
   ASCII85-wrapped, which covers the reports in public/samples and most simple generators. */
import type { IsoDay } from '../data/types';
import { parseWrittenDate } from './dates';

type Bytes = Uint8Array<ArrayBuffer>;

export type ReportFacts = {
  lines: string[];
  title?: string;
  place?: string;
  patientName?: string;
  patientId?: string;
  scanType?: string;
  scanDate?: IsoDay;
};

/** Bytes as a string with one character per byte, which is how PDF syntax is written. */
function latin1(bytes: Bytes): string {
  let text = '';
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return text;
}

export function decodeAscii85(text: string): Bytes {
  const out: number[] = [];
  const body = text.replace(/^\s*<~/, '').replace(/~>[\s\S]*$/, '');
  let group: number[] = [];
  const flush = (count: number) => {
    let value = 0;
    for (const digit of group) value = value * 85 + digit;
    out.push(...[(value >>> 24) & 255, (value >>> 16) & 255, (value >>> 8) & 255, value & 255].slice(0, count));
  };
  for (const ch of body) {
    if (/\s/.test(ch)) continue;
    if (ch === 'z' && group.length === 0) {
      out.push(0, 0, 0, 0);
      continue;
    }
    const digit = ch.charCodeAt(0) - 33;
    if (digit < 0 || digit > 84) throw new Error('Not ASCII85');
    group.push(digit);
    if (group.length === 5) {
      flush(4);
      group = [];
    }
  }
  if (group.length > 0) {
    const count = group.length - 1;
    while (group.length < 5) group.push(84);
    flush(count);
  }
  return Uint8Array.from(out);
}

async function inflate(bytes: Bytes): Promise<Bytes> {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

type Stream = { dictionary: string; data: Bytes };

function streamsOf(bytes: Bytes): Stream[] {
  const text = latin1(bytes);
  const streams: Stream[] = [];
  const keyword = /(?<!end)stream\r?\n/g;
  for (let match = keyword.exec(text); match; match = keyword.exec(text)) {
    const start = match.index + match[0].length;
    const end = text.indexOf('endstream', start);
    if (end < 0) break;
    let stop = end;
    while (stop > start && (text[stop - 1] === '\n' || text[stop - 1] === '\r')) stop--;
    const objectStart = text.lastIndexOf(' obj', match.index);
    streams.push({ dictionary: text.slice(Math.max(0, objectStart), match.index), data: bytes.slice(start, stop) });
    keyword.lastIndex = end + 'endstream'.length;
  }
  return streams;
}

function filtersOf(dictionary: string): string[] {
  const entry = dictionary.match(/\/Filter\s*(\[[^\]]*\]|\/[A-Za-z0-9]+)/)?.[1] ?? '';
  return [...entry.matchAll(/\/([A-Za-z0-9]+)/g)].map((m) => m[1]);
}

async function decode(stream: Stream): Promise<Bytes | null> {
  let data = stream.data;
  for (const filter of filtersOf(stream.dictionary)) {
    if (filter === 'ASCII85Decode' || filter === 'A85') data = decodeAscii85(latin1(data));
    else if (filter === 'FlateDecode' || filter === 'Fl') data = await inflate(data);
    else return null; // images and other encodings hold no text we can read
  }
  return data;
}

const ESCAPES: Record<string, string> = { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f', '\n': '', '\r': '' };

function unescapeLiteral(literal: string): string {
  return literal.replace(/\\([0-7]{1,3}|[\s\S])/g, (_, e: string) =>
    /^[0-7]/.test(e) ? String.fromCharCode(parseInt(e, 8)) : (ESCAPES[e] ?? e),
  );
}

/** The strings a content stream shows, one per text operator. */
export function textOf(content: string): string[] {
  const lines: string[] = [];
  const shown = /(\((?:\\[\s\S]|[^\\)])*\)|\[(?:\\[\s\S]|[^\]\\])*\])\s*(Tj|TJ|'|")/g;
  for (const [, operand] of content.matchAll(shown)) {
    if (operand.startsWith('(')) {
      lines.push(unescapeLiteral(operand.slice(1, -1)));
      continue;
    }
    // an array of strings and spacing adjustments: a large negative number is a gap between words
    let line = '';
    for (const [, literal, kern] of operand.matchAll(/\(((?:\\[\s\S]|[^\\)])*)\)|(-?\d+(?:\.\d+)?)/g)) {
      if (literal != null) line += unescapeLiteral(literal);
      else if (Number(kern) < -200) line += ' ';
    }
    lines.push(line);
  }
  return lines;
}

/** Every line of text the PDF shows, in drawing order; none if it isn't a PDF or holds no readable text. */
export async function readPdfLines(bytes: Bytes): Promise<string[]> {
  if (latin1(bytes.subarray(0, 5)) !== '%PDF-') return [];
  const lines: string[] = [];
  for (const stream of streamsOf(bytes)) {
    try {
      const data = await decode(stream);
      if (data) lines.push(...textOf(latin1(data)));
    } catch {
      // a stream we can't decode: keep reading the others
    }
  }
  return lines.map((line) => line.replace(/\s+/g, ' ').trim()).filter(Boolean);
}

const PATIENT = /Patient:\s*(.+?)\s*\(([A-Z]+-\d+)\)/i;
const SCAN = /Scan:\s*([A-Za-z]+)\s*,\s*(.+)$/i;
const PLACE = /\b(Medical Cent(?:er|re)|Hospital|Clinic|Infirmary|Imaging)\b/i;

/** The facts a report states about itself, from its lines. */
export function reportFacts(lines: string[]): ReportFacts {
  const facts: ReportFacts = { lines };
  for (const line of lines) {
    const patient = line.match(PATIENT);
    if (patient) [facts.patientName, facts.patientId] = [patient[1], patient[2]];
    const scan = line.match(SCAN);
    if (scan) [facts.scanType, facts.scanDate] = [scan[1].toUpperCase(), parseWrittenDate(scan[2]) ?? undefined];
    if (!facts.place && PLACE.test(line) && !line.includes(':')) facts.place = line;
    if (!facts.title && /\breport\b/i.test(line) && !line.includes(':')) facts.title = line;
  }
  return facts;
}

export async function readReport(file: Blob): Promise<ReportFacts> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  return reportFacts(await readPdfLines(bytes));
}
