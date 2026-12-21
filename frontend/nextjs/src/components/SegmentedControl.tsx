"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import type { KeyboardEvent } from "react";

export type SegmentedOption<T extends string> = {
  value: T;
  label: string;
  /** Optional accent for the active highlight and text (e.g. green for incoming). */
  tone?: "default" | "positive" | "negative";
};

type SegmentedControlProps<T extends string> = {
  options: ReadonlyArray<SegmentedOption<T>>;
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  className?: string;
};

const SLIDE_MS = 220;
const SLIDE_EASING = "cubic-bezier(0.65, 0, 0.35, 1)";

const TONE_HIGHLIGHT: Record<NonNullable<SegmentedOption<string>["tone"]>, string> = {
  default: "rgba(99, 91, 255, 0.22)",
  positive: "rgba(52, 211, 153, 0.18)",
  negative: "rgba(251, 113, 133, 0.18)",
};

const TONE_TEXT: Record<NonNullable<SegmentedOption<string>["tone"]>, string> = {
  default: "#C7D2FE",
  positive: "#34D399",
  negative: "#FB7185",
};

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function subscribeReducedMotion(onChange: () => void): () => void {
  const query = window.matchMedia(REDUCED_MOTION_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function getReducedMotion(): boolean {
  return window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

type Rect = { x: number; width: number };

/**
 * Segmented toggle with a single highlight that slides between options.
 * The highlight is measured from the active button, so the layout never jumps.
 */
export default function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  className = "",
}: SegmentedControlProps<T>) {
  const trackRef = useRef<HTMLDivElement>(null);
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [rect, setRect] = useState<Rect | null>(null);
  const [animate, setAnimate] = useState(false);
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotion,
    () => false
  );

  const activeIndex = Math.max(
    0,
    options.findIndex((option) => option.value === value)
  );
  const activeTone = options[activeIndex]?.tone ?? "default";

  const measure = useCallback(() => {
    const button = buttonRefs.current[activeIndex];
    if (!button) return;
    setRect((prev) =>
      prev && prev.x === button.offsetLeft && prev.width === button.offsetWidth
        ? prev
        : { x: button.offsetLeft, width: button.offsetWidth }
    );
  }, [activeIndex]);

  useLayoutEffect(() => {
    measure();
  }, [measure, options]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(track);
    buttonRefs.current.forEach((button) => button && observer.observe(button));
    return () => observer.disconnect();
  }, [measure, options.length]);

  // Enable the transition only after the first measured paint so the
  // highlight does not slide in from the origin on mount.
  useEffect(() => {
    if (rect && !animate) {
      const frame = requestAnimationFrame(() => setAnimate(true));
      return () => cancelAnimationFrame(frame);
    }
  }, [rect, animate]);

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const last = options.length - 1;
    let next = index;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") next = index === last ? 0 : index + 1;
    else if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = index === 0 ? last : index - 1;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = last;
    else return;
    event.preventDefault();
    onChange(options[next].value);
    buttonRefs.current[next]?.focus();
  };

  const transition =
    animate && !reducedMotion
      ? `transform ${SLIDE_MS}ms ${SLIDE_EASING}, width ${SLIDE_MS}ms ${SLIDE_EASING}, background-color ${SLIDE_MS}ms ${SLIDE_EASING}`
      : "none";

  return (
    <div
      ref={trackRef}
      role="radiogroup"
      aria-label={ariaLabel}
      className={`relative inline-flex h-10 items-stretch rounded-lg border border-line bg-white/[0.02] p-0.5 ${className}`}
    >
      {rect && (
        <span
          aria-hidden
          className="pointer-events-none absolute bottom-0.5 left-0 top-0.5 rounded-md"
          style={{
            width: rect.width,
            transform: `translateX(${rect.x}px)`,
            backgroundColor: TONE_HIGHLIGHT[activeTone],
            transition,
          }}
        />
      )}
      {options.map((option, index) => {
        const isActive = index === activeIndex;
        const tone = option.tone ?? "default";
        return (
          <button
            key={option.value}
            ref={(node) => {
              buttonRefs.current[index] = node;
            }}
            type="button"
            role="radio"
            aria-checked={isActive}
            tabIndex={isActive ? 0 : -1}
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            style={{
              color: isActive ? TONE_TEXT[tone] : undefined,
              transition: reducedMotion ? "none" : `color ${SLIDE_MS}ms ${SLIDE_EASING}`,
            }}
            className={`relative z-10 flex items-center justify-center whitespace-nowrap rounded-md px-3 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-[#635BFF]/70 ${
              isActive ? "" : "text-muted hover:text-fg"
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
