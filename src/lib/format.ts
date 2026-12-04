/* Numbers as the pages print them. */

/** "74,628" */
export const count = (n: number) => n.toLocaleString('en-GB');

/** "1.9 KB", "10 MB" */
export function fileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} ${bytes === 1 ? 'byte' : 'bytes'}`;
  const [value, unit] = bytes < 1024 ** 2 ? [bytes / 1024, 'KB'] : [bytes / 1024 ** 2, 'MB'];
  const shown = value.toFixed(1).replace(/\.0$/, '');
  return `${shown} ${unit}`;
}

/** "2 questions", "1 question" */
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** "a, b or c" */
export function listOr(items: string[]): string {
  return items.length > 1 ? `${items.slice(0, -1).join(', ')} or ${items.at(-1)}` : (items[0] ?? '');
}

/** "a, b and c" */
export function listAnd(items: string[]): string {
  return items.length > 1 ? `${items.slice(0, -1).join(', ')} and ${items.at(-1)}` : (items[0] ?? '');
}

/** "Two" for "two". */
export const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** "team’s" for "team's": typewriter apostrophes inside words set as the page's own. */
export const curly = (text: string) => text.replace(/(\w)'(\w)/g, '$1\u2019$2');
