"use client";
import * as React from "react";
import { useDesignStore } from "@/store/useDesignStore";

type PieceColor = "w" | "b";
type PieceType = "k" | "q" | "r" | "b" | "n" | "p";
export type PieceCode = `${PieceColor}${Uppercase<PieceType>}`;

const PIECE_CODE_MAP: Record<PieceColor, Record<PieceType, PieceCode>> = {
  w: { k: "wK", q: "wQ", r: "wR", b: "wB", n: "wN", p: "wP" },
  b: { k: "bK", q: "bQ", r: "bR", b: "bB", n: "bN", p: "bP" },
};

const PIECE_TYPE_MAP: Record<PieceCode, PieceType> = {
  wK: "k",
  wQ: "q",
  wR: "r",
  wB: "b",
  wN: "n",
  wP: "p",
  bK: "k",
  bQ: "q",
  bR: "r",
  bB: "b",
  bN: "n",
  bP: "p",
};

export function toPieceCode(color: PieceColor, type: PieceType): PieceCode {
  return PIECE_CODE_MAP[color][type];
}

interface ChessPieceProps {
  piece: PieceCode;
  variant?: "Modern" | "Classic" | "Bold" | "Minimal";
  className?: string;
}

export function ChessPiece({ piece, className, variant }: ChessPieceProps) {
  const set = useDesignStore((s) => variant ?? s.pieceSet);
  const isWhite = piece[0] === "w";
  const type = PIECE_TYPE_MAP[piece];

  const fill = isWhite ? "var(--piece-white-fill)" : "var(--piece-black-fill)";
  const stroke = isWhite
    ? "var(--piece-white-stroke)"
    : "var(--piece-black-stroke)";
  const detail = isWhite
    ? "var(--piece-white-stroke)"
    : "var(--piece-black-detail)";
  const shade = isWhite
    ? "var(--piece-white-shade)"
    : "var(--piece-black-shade)";

  if (set !== "Classic") {
    const minimal = set === "Minimal",
      bold = set === "Bold";
    const shapes = {
      p: "M14 37v-3c0-2 2-3 4-4l2-8a7 7 0 1 1 8 0l2 8c2 1 4 2 4 4v3l2 3H12z",
      r: "M10 8h7v6h4V8h6v6h4V8h7v11l-5 4 1 10 4 3v4H10v-4l4-3 1-10-5-4z",
      n: "M10 40v-4c0-5 6-7 11-10l3-6-9 6-6-1-2-5 9-9V5l6 4 4-3 1 4c10 4 12 12 11 24l2 6z",
      b: "M10 40v-4l8-4 1-5c-4-2-6-6-4-10 1-3 5-7 9-11l4 5-6 9 9-6c5 6 2 11-2 13l1 5 8 4v4z",
      q: "M11 40v-4l3-4-6-19 10 10 6-15 6 15 10-10-6 19 3 4v4z",
      k: "M13 40v-5l2-3C8 26 6 21 10 17c4-4 9-1 14 4 5-5 10-8 14-4 4 4 2 9-5 15l2 3v5z",
    };
    const edge = isWhite ? "#282633" : "#16151e";
    const ink = isWhite ? "#fff" : bold ? "#21212b" : "#373543";
    const line = isWhite ? "#302f3b" : "#16151e";
    return (
      <svg
        viewBox="0 0 48 48"
        className={className}
        aria-hidden="true"
        style={{
          filter: minimal ? "none" : "drop-shadow(0 1px 0 rgb(0 0 0 / .16))",
        }}
      >
        <g
          strokeLinejoin="round"
          strokeLinecap="round"
          fill={ink}
          stroke={edge}
          strokeWidth={bold ? 3 : 1.85}
        >
          {type === "k" && <path d="M24 19V6M19 11h10" strokeWidth="4" />}
          {!isWhite && !minimal && (
            <path
              d={shapes[type]}
              stroke="white"
              opacity=".35"
              strokeWidth={bold ? 5 : 4}
            />
          )}
          <path d={shapes[type]} />
          {type === "q" &&
            [
              [8, 12],
              [24, 8],
              [40, 12],
            ].map(([x, y]) => <circle key={x} cx={x} cy={y} r="2.7" />)}
          {type === "n" && (
            <>
              <path
                d="M16 16l3-1"
                stroke={isWhite ? edge : "#efedf4"}
                strokeWidth="2.2"
              />
              {!minimal && (
                <path d="M29 15q6 6 5 16" stroke={line} fill="none" />
              )}
            </>
          )}
          {!minimal && (
            <path
              d={
                type === "r"
                  ? "M15 23h18M14 33h20"
                  : type === "p"
                    ? "M18 30h12"
                    : type === "n"
                      ? "M11 35h27"
                      : type === "k"
                        ? "M15 32q9-4 18 0"
                        : type === "b"
                          ? "M19 28h10M18 32h12"
                          : "M14 32h20"
              }
              stroke={line}
              strokeWidth={bold ? 2.2 : 1.6}
              fill="none"
            />
          )}
        </g>
      </svg>
    );
  }

  return (
    <svg
      viewBox="2 2 41 41"
      className={className}
      aria-hidden="true"
      style={{
        filter: "drop-shadow(0 1px 0 rgba(0,0,0,.15))",
      }}
    >
      {type === "p" && (
        <g
          fill={fill}
          stroke={stroke}
          strokeWidth="2.0"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z" />
          <path
            d="M13 36.2h19"
            stroke={detail}
            strokeWidth="1.5"
            opacity="0.65"
          />
        </g>
      )}

      {type === "r" && (
        <g
          fill={fill}
          stroke={stroke}
          strokeWidth="2.0"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M9 39h27v-3H9v3zM12 36v-4h21v4H12zM11 14V9h4v2h5V9h5v2h5V9h4v5" />
          <path d="M34 14l-3 3H14l-3-3" />
          <path d="M31 17v12.5H14V17" />
          <path d="M31 29.5l1.5 2.5h-20l1.5-2.5" />
          <path
            d="M14 17h17M14 29.5h17"
            fill="none"
            stroke={detail}
            strokeWidth="1.4"
            opacity="0.7"
          />
        </g>
      )}

      {type === "n" && (
        <g
          fill={fill}
          stroke={stroke}
          strokeWidth="2.0"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21" />
          <path d="M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.042-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4.003 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-.994-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-1.992 2.5-3c1 0 1 3 1 3" />
          <circle cx="15" cy="15.5" r="1.25" fill={detail} stroke="none" />
          <path
            d="M24.55 10.4l-.45 1.45.5.15c3.15 1 5.65 2.49 7.9 6.75S35.75 29.06 35.25 39l-.05.5h2.25l.05-.5c.5-10.06-.88-16.85-3.25-21.34-2.37-4.49-5.79-6.64-9.19-7.16l-.51-.1z"
            fill={shade}
            stroke="none"
            opacity="0.55"
          />
        </g>
      )}

      {type === "b" && (
        <g
          fill={fill}
          stroke={stroke}
          strokeWidth="2.0"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.354.49-2.323.47-3-.5 1.354-1.94 3-2 3-2z" />
          <path d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z" />
          <circle cx="22.5" cy="8" r="2.5" />
          <path
            d="M17.5 26h10M15 30h15M22.5 15.5v5M20 18h5"
            fill="none"
            stroke={detail}
            strokeWidth="1.6"
          />
        </g>
      )}

      {type === "q" && (
        <g
          fill={fill}
          stroke={stroke}
          strokeWidth="2.0"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="6.5" cy="12" r="2.3" />
          <circle cx="14" cy="9" r="2.3" />
          <circle cx="22.5" cy="8" r="2.3" />
          <circle cx="31" cy="9" r="2.3" />
          <circle cx="38.5" cy="12" r="2.3" />
          <path d="M9 26c8.5-1.5 21-1.5 27 0l2.5-12.5L31 25l-.3-14.1-5.2 13.6-3-14.5-3 14.5-5.2-13.6L14 25 6.5 13.5 9 26z" />
          <path d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z" />
          <path
            d="M11.5 30c3.5-1 18.5-1 22 0M12 33.5c6-1 15-1 21 0"
            fill="none"
            stroke={detail}
            strokeWidth="1.4"
            opacity="0.75"
          />
        </g>
      )}

      {type === "k" && (
        <g
          fill={fill}
          stroke={stroke}
          strokeWidth="2.0"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path
            d="M22.5 11.63V6M20 8h5"
            fill="none"
            stroke={stroke}
            strokeWidth="2.2"
          />
          <path d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5" />
          <path d="M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10V37z" />
          <path
            d="M11.5 30c5.5-3 15.5-3 21 0M11.5 33.5c5.5-3 15.5-3 21 0M11.5 37c5.5-3 15.5-3 21 0"
            fill="none"
            stroke={detail}
            strokeWidth="1.4"
            opacity="0.75"
          />
        </g>
      )}
    </svg>
  );
}
