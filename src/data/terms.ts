/* Plain definitions for the words a patient meets on the charts, written from the take-home's primer. One place for
   each, so a word means the same on every page. Numbers come from case.json. */
import type { CaseData } from './types';

export type TermId = 'ppm' | 'detection-limit' | 't-cells' | 'target' | 'rna-seq' | 'sample' | 'enriched';

export function defineTerm(id: TermId, data: CaseData): { title: string; text: string } {
  switch (id) {
    case 'ppm':
      return { title: 'Parts per million', text: 'Of every million parts of DNA in your blood sample, how many came from the tumor.' };
    case 'detection-limit':
      return {
        title: 'Too low to measure',
        text: `The test can’t measure amounts under ${data.blood_monitoring.detection_limit} ${data.blood_monitoring.unit}. Too low to measure isn’t the same as zero.`,
      };
    case 't-cells':
      return { title: 'T cells', text: 'Immune cells that recognize particular features. The test counts how many respond to each target, in every million blood cells.' };
    case 'target':
      return {
        title: 'Targets',
        text: `Features of your tumor that your vaccine trains your immune system to recognize. Yours has ${data.vaccine.target_count}.`,
      };
    case 'rna-seq':
      return { title: 'RNA sequencing', text: 'Cells copy instructions from their genes into RNA. Sequencing measures those copies, which shows how much each gene is in use.' };
    case 'sample':
      return { title: 'Samples', text: 'Tissue prepared and measured on its own. Several can come from the same piece of tumor, and how each was prepared affects what’s measured.' };
    case 'enriched':
      return { title: 'Enriched', text: 'Some cells were picked out before measuring, here cells that aren’t immune cells. So this sample holds few immune cells by design.' };
  }
}
