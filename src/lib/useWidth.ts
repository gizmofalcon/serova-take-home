import { useCallback, useRef, useState } from 'react';

/** The width of an element, kept current as it resizes. Charts draw at their real size, so their text never scales
    with the page. Returns 0 until the element is on the page. */
export function useWidth<T extends HTMLElement>(): [(node: T | null) => void, number] {
  const [width, setWidth] = useState(0);
  const observer = useRef<ResizeObserver | null>(null);
  const ref = useCallback((node: T | null) => {
    observer.current?.disconnect();
    observer.current = null;
    if (!node) return;
    setWidth(Math.round(node.getBoundingClientRect().width));
    observer.current = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    observer.current.observe(node);
  }, []);
  return [ref, width];
}
