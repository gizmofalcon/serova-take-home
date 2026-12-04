import type { Step } from '../../lib/route';
import { usePortal } from '../../state/portal';
import { Compose } from './Compose';
import { Review } from './Review';
import { Sent } from './Sent';

/* The scan-report request: write it, check it, then (once sent) what happens next. Once sent, the request stays sent
   until the demo is reset, so it can't be sent twice. */
export function RequestPage({ step }: { step: Step }) {
  const submission = usePortal((s) => s.submission);
  if (submission) return <Sent submission={submission} />;
  return step === 'review' ? <Review /> : <Compose />;
}
