"use client";
import type { MoveClassification } from "@/lib/tokens";

/**
 * Custom vector icon set for all 9 move classifications.
 * Crisp at every size (14px pills to 36px on-board badges) with zero font-glyph variance.
 */
export function ClassificationIcon({
  classification,
  className = "size-[68%]",
}: {
  classification: MoveClassification;
  className?: string;
}) {
  switch (classification) {
    case "brilliant":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="currentColor"
          className={className}
          style={{ transform: "skewX(-7deg)" }}
          aria-hidden="true"
        >
          <rect x="6.2" y="3.5" width="3.9" height="11.2" rx="1.6" />
          <circle cx="8.15" cy="18.7" r="2.15" />
          <rect x="13.9" y="3.5" width="3.9" height="11.2" rx="1.6" />
          <circle cx="15.85" cy="18.7" r="2.15" />
        </svg>
      );
    case "great":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="currentColor"
          className={className}
          style={{ transform: "skewX(-7deg)" }}
          aria-hidden="true"
        >
          <rect x="9.8" y="3.2" width="4.4" height="11.6" rx="1.8" />
          <circle cx="12" cy="18.8" r="2.35" />
        </svg>
      );
    case "best":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="currentColor"
          className={className}
          aria-hidden="true"
        >
          <path d="M12 2.6l2.68 5.43 5.99.87-4.34 4.23 1.02 5.97L12 16.28 6.65 19.1l1.02-5.97-4.34-4.23 5.99-.87L12 2.6z" />
        </svg>
      );
    case "book":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="currentColor"
          className={className}
          aria-hidden="true"
        >
          <path d="M4.2 5.8C4.2 4.8 5 4 6 4h4.4c1 0 1.6.5 1.6 1.4v14.2c-.6-.7-1.6-1.1-2.8-1.1H6c-1 0-1.8-.8-1.8-1.8V5.8zm15.6 0c0-1-.8-1.8-1.8-1.8h-4.4c-1 0-1.6.5-1.6 1.4v14.2c.6-.7 1.6-1.1 2.8-1.1H18c1 0 1.8-.8 1.8-1.8V5.8z" />
        </svg>
      );
    case "good":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="3.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <path d="M4.8 12.6l4.8 4.8L19.4 7.2" />
        </svg>
      );
    case "inaccuracy":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="currentColor"
          className={className}
          style={{ transform: "skewX(-5deg)" }}
          aria-hidden="true"
        >
          <path d="M5.4 8.2c0-2.5 2-4.3 4.5-4.3 2.4 0 4.2 1.5 4.2 3.7 0 1.5-.7 2.5-2.1 3.4-.9.6-1.2 1.1-1.2 2v.7H7.9v-.9c0-1.5.6-2.4 1.8-3.2.9-.6 1.3-1.1 1.3-1.9 0-.8-.6-1.4-1.4-1.4-.9 0-1.5.6-1.6 1.9H5.4z" />
          <circle cx="9.3" cy="18.3" r="1.9" />
          <rect x="15.8" y="4" width="3.3" height="10.4" rx="1.65" />
          <circle cx="17.45" cy="18.3" r="1.9" />
        </svg>
      );
    case "mistake":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="currentColor"
          className={className}
          style={{ transform: "skewX(-5deg)" }}
          aria-hidden="true"
        >
          <path d="M7.3 8.4c0-2.7 2.2-4.7 5-4.7 2.7 0 4.7 1.7 4.7 4.2 0 1.7-.8 2.8-2.4 3.8-1 .7-1.3 1.2-1.3 2.2v.8h-3.2v-1c0-1.7.7-2.7 2-3.6 1-.7 1.5-1.2 1.5-2.1 0-.9-.7-1.6-1.6-1.6-1 0-1.7.7-1.8 2H7.3z" />
          <circle cx="11.7" cy="18.6" r="2.2" />
        </svg>
      );
    case "blunder":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="currentColor"
          className={className}
          style={{ transform: "skewX(-5deg)" }}
          aria-hidden="true"
        >
          <path d="M3.2 8.2c0-2.4 1.8-4.1 4.1-4.1 2.2 0 3.8 1.4 3.8 3.5 0 1.4-.7 2.4-1.9 3.2-.8.6-1.1 1-1.1 1.9v.7H5.5v-.9c0-1.4.6-2.3 1.6-3 .8-.6 1.2-1 1.2-1.8 0-.8-.5-1.3-1.2-1.3-.8 0-1.3.6-1.4 1.8H3.2z" />
          <circle cx="6.8" cy="18.4" r="1.8" />
          <path d="M12.8 8.2c0-2.4 1.8-4.1 4.1-4.1 2.2 0 3.8 1.4 3.8 3.5 0 1.4-.7 2.4-1.9 3.2-.8.6-1.1 1-1.1 1.9v.7h-2.6v-.9c0-1.4.6-2.3 1.6-3 .8-.6 1.2-1 1.2-1.8 0-.8-.5-1.3-1.2-1.3-.8 0-1.3.6-1.4 1.8h-2.5z" />
          <circle cx="16.4" cy="18.4" r="1.8" />
        </svg>
      );
    case "miss":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="3.4"
          strokeLinecap="round"
          className={className}
          aria-hidden="true"
        >
          <path d="M6.2 6.2l11.6 11.6M17.8 6.2L6.2 17.8" />
        </svg>
      );
  }
}
