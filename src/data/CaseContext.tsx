import { createContext, use } from 'react';
import type { CaseData } from './types';

/* The clinical record, loaded once at the top of the app and read anywhere below it with useCase(). */
const CaseContext = createContext<CaseData | null>(null);

export const CaseProvider = CaseContext.Provider;

export function useCase(): CaseData {
  const data = use(CaseContext);
  if (!data) throw new Error('useCase() needs a CaseProvider above it');
  return data;
}
