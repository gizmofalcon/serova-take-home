import { describe, expect, it } from 'vitest';
import { DEMO_CODE, codeMatches, digitsOf, isEmail, maskEmail, spaced } from '../src/state/session';

describe('signing in to the demo', () => {
  it('takes the code however it was typed or pasted', () => {
    expect(digitsOf('104 287')).toBe('104287');
    expect(digitsOf('104-2871234')).toBe('104287');
    expect(codeMatches(spaced(DEMO_CODE))).toBe(true);
    expect(codeMatches('104288')).toBe(false);
    expect(codeMatches('10428')).toBe(false);
  });

  it('asks for something that looks like an email address, and no more', () => {
    expect(isEmail(' gordon.freeman@example.com ')).toBe(true);
    expect(isEmail('gordon@example')).toBe(false);
    expect(isEmail('gordon example.com')).toBe(false);
  });

  it('shows the address it sent to without spelling it out', () => {
    expect(maskEmail('gordon.freeman@example.com')).toBe('g••••••@example.com');
    expect(maskEmail('al@example.com')).toBe('a•••@example.com');
  });
});
