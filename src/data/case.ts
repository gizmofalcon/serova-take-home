/* Small readings of the clinical record that several pages need. Each one is a plain function of case.json, so a page
   never repeats how to find, say, the clinical contact or the latest blood result. */
import type { BloodResult, CaseData, IsoDay, Person } from './types';

/** "Dr. Kleiner" for "Dr. Isaac Kleiner"; a first name for anyone without a title. */
export function shortName(name: string): string {
  return name.startsWith('Dr. ') ? `Dr. ${name.split(' ').at(-1)}` : name.split(' ')[0];
}

export const firstName = (data: CaseData) => data.patient.name.split(' ')[0];

const byRole = (data: CaseData, role: RegExp): Person | undefined => data.care_team.find((p) => role.test(p.role));
export const clinicalContact = (data: CaseData): Person => byRole(data, /serova clinical/i) ?? data.care_team[0];
export const oncologist = (data: CaseData): Person | undefined => byRole(data, /oncologist/i);

export function requestedScan(data: CaseData) {
  const scan = data.scans.find((s) => s.id === data.request.scan_id);
  if (!scan) throw new Error(`The request names scan ${data.request.scan_id}, which isn't in the record`);
  return scan;
}

type Measured = BloodResult & { value: number };

/** The blood results that have a number, and the ones that were too low to measure. */
export function bloodSummary(data: CaseData) {
  const results = data.blood_monitoring.results;
  const measured = results.filter((r): r is Measured => r.value != null);
  return {
    first: measured[0],
    previous: measured.at(-2) ?? measured[0],
    latest: measured.at(-1) ?? measured[0],
    below: results.filter((r) => r.value == null),
  };
}

export const nextDose = (data: CaseData) => data.doses.find((d) => d.status === 'planned');
export const plannedDoses = (data: CaseData) => data.doses.filter((d) => d.status === 'planned');
export const dosesGiven = (data: CaseData) => data.doses.filter((d) => d.status === 'given');

/** "On treatment" for "on_treatment". */
export const statusWords = (status: string) => status.charAt(0).toUpperCase() + status.slice(1).replace(/_/g, ' ');
/** How many doses had been given by a day: "after 3 doses". */
export const dosesBy = (data: CaseData, day: IsoDay) => dosesGiven(data).filter((d) => d.date <= day).length;

/** The clinical update split into its sentences, each ending with its full stop. */
export function noteSentences(data: CaseData): string[] {
  return data.clinical_update.body.match(/[^.]+\.(?=\s|$)/g)?.map((s) => s.trim()) ?? [data.clinical_update.body];
}

const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
/** "eight" for 8; digits past ten. */
export const inWords = (n: number) => WORDS[n] ?? String(n);
