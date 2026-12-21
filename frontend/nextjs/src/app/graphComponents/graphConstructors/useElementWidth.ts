"use client";

import { useEffect, useMemo, useState, type MutableRefObject } from "react";

/**
 * Tracks the width of an element with a ResizeObserver. Returns 0 while the
 * element is missing or hidden (display: none), then updates as soon as it is
 * shown. The returned ref follows the element if a different node is attached
 * later, so swapping a skeleton for the real chart keeps measuring.
 */
export function useElementWidth<T extends HTMLElement>(): readonly [
  MutableRefObject<T | null>,
  number,
] {
  const [element, setElement] = useState<T | null>(null);
  // The width is stored with the element it was measured on, so a detached or
  // swapped element reads as 0 until its own first measurement arrives.
  const [measured, setMeasured] = useState<{ node: T | null; width: number }>({
    node: null,
    width: 0,
  });

  const ref = useMemo<MutableRefObject<T | null>>(() => {
    let node: T | null = null;
    return {
      get current() {
        return node;
      },
      set current(next: T | null) {
        node = next;
        setElement(next);
      },
    };
  }, []);

  useEffect(() => {
    if (!element) return;
    // ResizeObserver reports the initial size right after observe(), then every change.
    const observer = new ResizeObserver(() =>
      setMeasured({
        node: element,
        width: Math.round(element.getBoundingClientRect().width),
      }),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);

  const width = element && measured.node === element ? measured.width : 0;
  return [ref, width] as const;
}
