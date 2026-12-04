/* The shapes of the three files in public/data, as the take-home supplies them (synthetic: Gordon Freeman, DEMO-1042).
   Only the fields the portal reads are typed. */

/** A calendar day as the record writes it: "2026-10-30". */
export type IsoDay = string;

export type CaseData = {
  as_of: IsoDay;
  synthetic: boolean;
  patient: { id: string; name: string; age: number; diagnosis: string; location: string };
  vaccine: { id: string; name: string; status: string; target_count: number; first_dose_date: IsoDay };
  clinical_update: { date: IsoDay; author: string; role: string; headline: string; body: string };
  milestones: Milestone[];
  doses: Dose[];
  blood_monitoring: { label: string; unit: string; detection_limit: number; results: BloodResult[] };
  immune_response: { unit: string; timepoints: IsoDay[]; targets: Target[] };
  scans: Scan[];
  updates: { date: IsoDay; title: string; detail: string; request_id?: string }[];
  request: ScanRequest;
  care_team: Person[];
};

export type Milestone = { id: string; label: string; date: IsoDay; status: 'completed' | 'planned' };
export type Dose = { id: string; number: number; date: IsoDay; status: 'given' | 'planned' };
export type BloodResult = { date: IsoDay; status: 'detected' | 'below_detection'; value: number | null };
/** One vaccine target; `values` line up with immune_response.timepoints, and null means not measured. */
export type Target = { id: string; label: string; gene: string; values: (number | null)[]; ensembl_id: string };
export type Scan = { id: string; date: IsoDay; type: string; report_status: 'reviewed' | 'requested'; summary: string | null };
export type Person = { name: string; role: string; organization?: string };

export type UploadRules = {
  max_note_characters: number;
  accepted_extensions: string[];
  max_file_bytes: number;
  max_files: number;
  submitted_status: 'awaiting_review';
  next_step: string;
};
export type HelpRules = {
  max_note_characters: number;
  submitted_status: 'help_requested';
  next_step: string;
};
export type RequestRules = { upload: UploadRules; help: HelpRules };

export type ScanRequest = {
  id: string;
  status: string;
  title: string;
  scan_id: string;
  requested_on: IsoDay;
  requested_by: string;
  requested_by_date: IsoDay;
  review_date: IsoDay;
  reason: string;
  instructions: string;
  rules: RequestRules;
};

export type Genomics = {
  expression_unit: string;
  samples: { id: string; label: string; timepoint: string; specimen_group: string; method_note: string }[];
  /** Parallel arrays: index i is the same gene in every array, and in every sample's expression array. */
  genes: { ensembl_id: string[]; gene: string[]; location: string[] };
  expression: Record<string, number[]>;
};

export type Atlas = {
  celltypes: string[];
  samples: { id: string; label: string; enriched_fraction: boolean }[];
  /** Each cell: UMAP 1, UMAP 2, index into celltypes, index into samples. */
  cells: [number, number, number, number][];
};
