"use client";

import * as React from "react";
import { Chess, type Square } from "chess.js";
import { AnimatePresence, motion, useMotionValue } from "motion/react";
import { Crown, Skull } from "@phosphor-icons/react";
import { ChessPiece, type PieceCode } from "@/components/chess/ChessPiece";
import { MoveClassificationFX } from "@/components/play/MoveClassificationFX";
import type { MoveClassification } from "@/lib/tokens";
import { EASE_DECISIVE, SPRINGS } from "@/lib/motion";
import { soundEngine } from "@/lib/sound";
import { useEffectiveReducedMotion } from "@/components/providers/ThemeProvider";
import { cn } from "@/lib/cn";

const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"] as const;
const RANKS = ["8", "7", "6", "5", "4", "3", "2", "1"] as const;

export interface BoardArrow {
  from: Square;
  to: Square;
  color?: string;
}

export interface TempoBoardProps {
  fen: string;
  orientation?: "w" | "b";
  interactive?: boolean;
  allowedColor?: "w" | "b" | "both";
  showLegalDots?: boolean;
  lastMove?: { from: Square; to: Square } | null;
  hintSquares?: { from: Square; to: Square } | null;
  arrows?: BoardArrow[];
  /** Optional on-board per-move classification badge & FX */
  moveBadge?: {
    square: Square;
    classification: MoveClassification;
    fxKey: number;
  } | null;
  /** Optional winner/loser king badges on game end */
  endgameBadges?: {
    winnerKingSquare: Square | null;
    loserKingSquare: Square | null;
  } | null;
  onMove?: (
    from: Square,
    to: Square,
    promotion?: "q" | "r" | "b" | "n"
  ) => void;
  className?: string;
}

interface PieceItem {
  id: string;
  piece: PieceCode;
  square: Square;
}

function squareToVisual(
  sq: Square,
  orientation: "w" | "b"
): { col: number; row: number } {
  const f = FILES.indexOf(sq[0] as (typeof FILES)[number]);
  const r = RANKS.indexOf(sq[1] as (typeof RANKS)[number]);
  return orientation === "w" ? { col: f, row: r } : { col: 7 - f, row: 7 - r };
}

function visualToSquare(
  col: number,
  row: number,
  orientation: "w" | "b"
): Square | null {
  if (col < 0 || col > 7 || row < 0 || row > 7) return null;
  const f = orientation === "w" ? col : 7 - col;
  const r = orientation === "w" ? row : 7 - row;
  return `${FILES[f]}${RANKS[r]}` as Square;
}

function extractPieces(chess: Chess): PieceItem[] {
  const out: PieceItem[] = [];
  const board = chess.board();
  const seen: Record<string, number> = {};
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const cell = board[r][c];
      if (!cell) continue;
      const code = `${cell.color}${cell.type.toUpperCase()}` as PieceCode;
      seen[code] = (seen[code] ?? 0) + 1;
      out.push({ id: `${code}-${seen[code]}`, piece: code, square: cell.square });
    }
  }
  return out;
}

/**
 * Reconcile piece IDs across consecutive FENs so moving pieces glide smoothly
 * from origin square to destination square without remounting.
 */
function reconcilePieces(
  prev: PieceItem[],
  nextChess: Chess,
  lastMove?: { from: Square; to: Square } | null
): PieceItem[] {
  const board = nextChess.board();
  const targetMap = new Map<Square, PieceCode>();
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const cell = board[r][c];
      if (cell) {
        targetMap.set(
          cell.square,
          `${cell.color}${cell.type.toUpperCase()}` as PieceCode
        );
      }
    }
  }

  // If this looks like a single standard move from prev -> next, preserve exact IDs!
  if (lastMove) {
    const movedPrev = prev.find((p) => p.square === lastMove.from);
    const destCode = targetMap.get(lastMove.to);
    if (movedPrev && destCode) {
      const nextList: PieceItem[] = [];
      const usedTargets = new Set<Square>();

      // Move main piece
      nextList.push({ id: movedPrev.id, piece: destCode, square: lastMove.to });
      usedTargets.add(lastMove.to);

      // Handle castling rook smoothly
      const castlingRooks: [Square, Square, Square, Square][] = [
        ["e1", "g1", "h1", "f1"],
        ["e1", "c1", "a1", "d1"],
        ["e8", "g8", "h8", "f8"],
        ["e8", "c8", "a8", "d8"],
      ];
      let rookFrom: Square | null = null;
      let rookTo: Square | null = null;
      for (const [kf, kt, rf, rt] of castlingRooks) {
        if (lastMove.from === kf && lastMove.to === kt) {
          rookFrom = rf;
          rookTo = rt;
        }
      }
      if (rookFrom && rookTo) {
        const rookPrev = prev.find((p) => p.square === rookFrom);
        const rookCode = targetMap.get(rookTo);
        if (rookPrev && rookCode) {
          nextList.push({ id: rookPrev.id, piece: rookCode, square: rookTo });
          usedTargets.add(rookTo);
        }
      }

      // Keep all stationary pieces with identical IDs
      for (const item of prev) {
        if (item.square === lastMove.from || item.square === rookFrom) continue;
        const codeNow = targetMap.get(item.square);
        if (codeNow && codeNow === item.piece && !usedTargets.has(item.square)) {
          nextList.push(item);
          usedTargets.add(item.square);
        }
      }

      // If every target square matched, return smooth reconciled list!
      if (usedTargets.size === targetMap.size) {
        return nextList;
      }
    }
  }

  // Otherwise match stationary squares first, then fresh IDs (e.g., jumping to arbitrary move in summary)
  const kept: PieceItem[] = [];
  const usedTargets = new Set<Square>();
  const usedIds = new Set<string>();

  for (const item of prev) {
    const code = targetMap.get(item.square);
    if (code && code === item.piece && !usedTargets.has(item.square)) {
      kept.push(item);
      usedTargets.add(item.square);
      usedIds.add(item.id);
    }
  }

  let extra = 0;
  for (const [sq, code] of targetMap.entries()) {
    if (usedTargets.has(sq)) continue;
    // Try to reuse a departed same-piece ID for smooth single-step scrubbing
    const reuse = prev.find(
      (p) => p.piece === code && !usedIds.has(p.id)
    );
    if (reuse) {
      usedIds.add(reuse.id);
      kept.push({ id: reuse.id, piece: code, square: sq });
    } else {
      kept.push({ id: `${code}-${sq}-${extra++}`, piece: code, square: sq });
    }
  }

  return kept;
}

export function TempoBoard({
  fen,
  orientation = "w",
  interactive = true,
  allowedColor = "both",
  showLegalDots = true,
  lastMove = null,
  hintSquares = null,
  arrows = [],
  moveBadge = null,
  endgameBadges = null,
  onMove,
  className,
}: TempoBoardProps) {
  const reduced = useEffectiveReducedMotion();
  const boardRef = React.useRef<HTMLDivElement>(null);

  const chess = React.useMemo(() => {
    try {
      return new Chess(fen);
    } catch {
      return new Chess();
    }
  }, [fen]);

  const [pieces, setPieces] = React.useState<PieceItem[]>(() =>
    extractPieces(chess)
  );
  const [selectedSquare, setSelectedSquare] = React.useState<Square | null>(null);
  const [pendingPromotion, setPendingPromotion] = React.useState<{
    from: Square;
    to: Square;
    color: "w" | "b";
  } | null>(null);

  // User right-click drawn arrows & highlighted squares
  const [userArrows, setUserArrows] = React.useState<BoardArrow[]>([]);
  const rightDragStart = React.useRef<Square | null>(null);

  // Pointer drag physics (zero React re-renders during drag via MotionValues!)
  const [dragging, setDragging] = React.useState<{
    square: Square;
    piece: PieceCode;
  } | null>(null);
  const dragX = useMotionValue(0);
  const dragY = useMotionValue(0);
  const dragMovedRef = React.useRef(false);
  const dragOriginPointer = React.useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  React.useEffect(() => {
    setPieces((prev) => reconcilePieces(prev, chess, lastMove));
    setSelectedSquare(null);
    setPendingPromotion(null);
    setUserArrows([]);
  }, [chess, lastMove]);

  const canControlColor = React.useCallback(
    (c: "w" | "b") => {
      if (!interactive) return false;
      if (chess.turn() !== c) return false;
      return allowedColor === "both" || allowedColor === c;
    },
    [interactive, chess, allowedColor]
  );

  const legalTargets = React.useMemo(() => {
    if (!selectedSquare) return new Map<Square, { capture: boolean; promotion: boolean }>();
    const moves = chess.moves({ square: selectedSquare, verbose: true });
    const map = new Map<Square, { capture: boolean; promotion: boolean }>();
    for (const m of moves) {
      map.set(m.to, {
        capture: Boolean(m.captured),
        promotion: Boolean(m.promotion),
      });
    }
    return map;
  }, [chess, selectedSquare]);

  const kingInCheckSquare = React.useMemo<Square | null>(() => {
    if (!chess.inCheck()) return null;
    const turn = chess.turn();
    const k = pieces.find((p) => p.piece === (`${turn}K` as PieceCode));
    return k?.square ?? null;
  }, [chess, pieces]);

  const attemptMove = React.useCallback(
    (from: Square, to: Square) => {
      const moves = chess.moves({ square: from, verbose: true });
      const match = moves.find((m) => m.to === to);
      if (!match) return false;

      if (match.promotion) {
        setPendingPromotion({ from, to, color: chess.turn() });
        setSelectedSquare(null);
        return true;
      }

      setSelectedSquare(null);
      onMove?.(from, to);
      return true;
    },
    [chess, onMove]
  );

  const getSquareFromClient = (clientX: number, clientY: number): Square | null => {
    const rect = boardRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return null;
    const col = Math.floor(((clientX - rect.left) / rect.width) * 8);
    const row = Math.floor(((clientY - rect.top) / rect.height) * 8);
    return visualToSquare(col, row, orientation);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pendingPromotion) return;

    // Right-click arrow start
    if (e.button === 2) {
      rightDragStart.current = getSquareFromClient(e.clientX, e.clientY);
      return;
    }
    if (e.button !== 0) return;

    setUserArrows([]);
    const sq = getSquareFromClient(e.clientX, e.clientY);
    if (!sq) return;

    // If clicking a legal target of already-selected piece, move immediately!
    if (selectedSquare && legalTargets.has(sq)) {
      attemptMove(selectedSquare, sq);
      return;
    }

    const cell = chess.get(sq);
    if (cell && canControlColor(cell.color)) {
      const code = `${cell.color}${cell.type.toUpperCase()}` as PieceCode;
      const rect = boardRef.current?.getBoundingClientRect();
      if (rect) {
        dragX.set(e.clientX - rect.left);
        dragY.set(e.clientY - rect.top);
      }
      dragOriginPointer.current = { x: e.clientX, y: e.clientY };
      dragMovedRef.current = false;
      setDragging({ square: sq, piece: code });

      if (selectedSquare !== sq) {
        soundEngine.play("click");
        setSelectedSquare(sq);
      }
      e.currentTarget.setPointerCapture(e.pointerId);
    } else {
      setSelectedSquare(null);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging || !boardRef.current) return;
    const rect = boardRef.current.getBoundingClientRect();
    dragX.set(e.clientX - rect.left);
    dragY.set(e.clientY - rect.top);
    const dx = e.clientX - dragOriginPointer.current.x;
    const dy = e.clientY - dragOriginPointer.current.y;
    if (dx * dx + dy * dy > 36) {
      dragMovedRef.current = true;
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button === 2 && rightDragStart.current) {
      const endSq = getSquareFromClient(e.clientX, e.clientY);
      if (endSq && endSq !== rightDragStart.current) {
        setUserArrows((prev) => {
          const exists = prev.some(
            (a) => a.from === rightDragStart.current && a.to === endSq
          );
          return exists
            ? prev.filter(
                (a) => !(a.from === rightDragStart.current && a.to === endSq)
              )
            : [...prev, { from: rightDragStart.current!, to: endSq }];
        });
      }
      rightDragStart.current = null;
      return;
    }

    if (!dragging) return;
    const targetSq = getSquareFromClient(e.clientX, e.clientY);
    const originSq = dragging.square;
    const wasDrag = dragMovedRef.current;
    setDragging(null);

    if (targetSq && targetSq !== originSq && wasDrag) {
      attemptMove(originSq, targetSq);
    }
  };

  const allArrows = [...arrows, ...userArrows];

  return (
    <div
      ref={boardRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onContextMenu={(e) => e.preventDefault()}
      className={cn(
        "relative aspect-square w-full select-none touch-none overflow-hidden",
        className
      )}
    >
      {/* 64 Squares */}
      <div className="grid grid-cols-8 grid-rows-8 size-full">
        {Array.from({ length: 64 }).map((_, idx) => {
          const row = Math.floor(idx / 8);
          const col = idx % 8;
          const sq = visualToSquare(col, row, orientation)!;
          const isLight = (row + col) % 2 === 0;
          const isSelected = selectedSquare === sq;
          const isLastMove = lastMove?.from === sq || lastMove?.to === sq;
          const isHint = hintSquares?.from === sq || hintSquares?.to === sq;
          const targetInfo = showLegalDots ? legalTargets.get(sq) : undefined;
          const isCheck = kingInCheckSquare === sq;

          return (
            <div
              key={sq}
              data-square={sq}
              aria-label={`Square ${sq}`}
              className={cn(
                "relative size-full flex items-center justify-center",
                interactive && "cursor-pointer",
                isCheck && "square-in-check"
              )}
              style={{
                backgroundColor: isLight
                  ? "var(--board-light)"
                  : "var(--board-dark)",
              }}
            >
              {isLastMove && (
                <span
                  className="pointer-events-none absolute inset-0"
                  style={{ backgroundColor: "var(--board-last-move)" }}
                />
              )}

              {(isSelected || isHint) && (
                <span
                  className="pointer-events-none absolute inset-0"
                  style={{ backgroundColor: "var(--board-selected)" }}
                />
              )}

              {/* Take Take Take Corner Coordinates: Rank top-right, File bottom-left */}
              {col === 7 && (
                <span
                  className="pointer-events-none absolute top-[2px] right-[3px] font-mono text-[10px] font-bold leading-none opacity-85"
                  style={{
                    color: isLight
                      ? "var(--board-coord-on-light)"
                      : "var(--board-coord-on-dark)",
                  }}
                >
                  {sq[1]}
                </span>
              )}
              {row === 7 && (
                <span
                  className="pointer-events-none absolute bottom-[2px] left-[3px] font-mono text-[10px] font-bold leading-none uppercase opacity-85"
                  style={{
                    color: isLight
                      ? "var(--board-coord-on-light)"
                      : "var(--board-coord-on-dark)",
                  }}
                >
                  {sq[0]}
                </span>
              )}

              {/* Legal quiet dot (~27% square size) */}
              {targetInfo && !targetInfo.capture && (
                <motion.span
                  initial={reduced ? { opacity: 0 } : { scale: 0.45, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={SPRINGS.selectionSnap}
                  className="pointer-events-none relative z-20 size-[28%] rounded-full"
                  style={{ backgroundColor: "var(--board-hint-dot)" }}
                />
              )}

              {/* Legal capture ring */}
              {targetInfo && targetInfo.capture && (
                <motion.span
                  initial={reduced ? { opacity: 0 } : { scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={SPRINGS.selectionSnap}
                  className="pointer-events-none relative z-20 size-[88%] rounded-full border-[5px]"
                  style={{ borderColor: "var(--board-hint-ring)" }}
                />
              )}
            </div>
          );
        })}
      </div>

      {/* BOLD PIECES LAYER — ZERO percentage padding! SVG fills 88% of each square! */}
      <div className="pointer-events-none absolute inset-0">
        <AnimatePresence initial={false}>
          {pieces.map((item) => {
            const { col, row } = squareToVisual(item.square, orientation);
            const isBeingDragged =
              dragging?.square === item.square && dragMovedRef.current;
            const isSelected = selectedSquare === item.square && !isBeingDragged;

            return (
              <motion.div
                key={item.id}
                initial={false}
                animate={{
                  x: `${col * 100}%`,
                  y: `${row * 100}%`,
                  scale: isSelected && !reduced ? 1.07 : 1,
                  opacity: isBeingDragged ? 0.18 : 1,
                }}
                exit={{ opacity: 0 }}
                transition={
                  reduced
                    ? SPRINGS.reducedFade
                    : {
                        x: SPRINGS.pieceGlide,
                        y: SPRINGS.pieceGlide,
                        scale: SPRINGS.selectionSnap,
                        opacity: SPRINGS.captureFade,
                      }
                }
                className="absolute top-0 left-0 size-[12.5%] flex items-center justify-center"
                style={{ zIndex: isSelected ? 24 : 15 }}
              >
                <ChessPiece piece={item.piece} className="w-[88%] h-[88%]" />
              </motion.div>
            );
          })}
        </AnimatePresence>

        {/* Actively Dragged Floating Piece (120fps MotionValue GPU follow) */}
        {dragging && dragMovedRef.current && (
          <motion.div
            className="pointer-events-none absolute top-0 left-0 size-[12.5%] flex items-center justify-center z-40"
            style={{
              x: dragX,
              y: dragY,
              translateX: "-50%",
              translateY: "-58%",
              scale: reduced ? 1 : 1.15,
            }}
          >
            <ChessPiece piece={dragging.piece} className="w-[92%] h-[92%]" />
          </motion.div>
        )}

        {/* Crisp SVG Tactical & Refutation Arrows */}
        {allArrows.length > 0 && (
          <svg
            viewBox="0 0 800 800"
            className="pointer-events-none absolute inset-0 size-full z-25"
          >
            {allArrows.map((arrow, i) => {
              const a = squareToVisual(arrow.from, orientation);
              const b = squareToVisual(arrow.to, orientation);
              const x1 = a.col * 100 + 50;
              const y1 = a.row * 100 + 50;
              const x2 = b.col * 100 + 50;
              const y2 = b.row * 100 + 50;
              const dx = x2 - x1;
              const dy = y2 - y1;
              const len = Math.hypot(dx, dy) || 1;
              const ux = dx / len;
              const uy = dy / len;
              const endX = x2 - ux * 24;
              const endY = y2 - uy * 24;
              const headLen = 28;
              const headW = 20;
              const leftX = endX - uy * headW;
              const leftY = endY + ux * headW;
              const rightX = endX + uy * headW;
              const rightY = endY - ux * headW;
              const tipX = endX + ux * headLen;
              const tipY = endY + uy * headLen;
              const fill = arrow.color ?? "var(--board-arrow)";

              return (
                <motion.g
                  key={`${arrow.from}-${arrow.to}-${i}`}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 0.92 }}
                  transition={{ duration: 0.16, ease: EASE_DECISIVE }}
                >
                  <line
                    x1={x1}
                    y1={y1}
                    x2={endX}
                    y2={endY}
                    stroke={fill}
                    strokeWidth="16"
                    strokeLinecap="round"
                  />
                  <polygon
                    points={`${tipX},${tipY} ${leftX},${leftY} ${rightX},${rightY}`}
                    fill={fill}
                  />
                </motion.g>
              );
            })}
          </svg>
        )}

        {/* Per-Move Distinct Classification Microanimation FX */}
        <AnimatePresence>
          {moveBadge && (
            <MoveClassificationFX
              classification={moveBadge.classification}
              col={squareToVisual(moveBadge.square, orientation).col}
              row={squareToVisual(moveBadge.square, orientation).row}
              fxKey={moveBadge.fxKey}
            />
          )}
        </AnimatePresence>

        {/* Take Take Take Endgame King Trophy / Defeat Badges */}
        {endgameBadges?.winnerKingSquare && (
          <div
            className="pointer-events-none absolute z-35 size-[12.5%]"
            style={{
              left: `${squareToVisual(endgameBadges.winnerKingSquare, orientation).col * 12.5}%`,
              top: `${squareToVisual(endgameBadges.winnerKingSquare, orientation).row * 12.5}%`,
            }}
          >
            <motion.span
              initial={{ scale: 0.4, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={SPRINGS.badgePop}
              className="absolute -top-1.5 -right-1.5 flex size-6 items-center justify-center rounded-[7px] shadow-md ring-2 ring-white"
              style={{ backgroundColor: "var(--accent-primary)", color: "#FFFFFF" }}
            >
              <Crown weight="fill" className="size-3.5" />
            </motion.span>
          </div>
        )}

        {endgameBadges?.loserKingSquare && (
          <div
            className="pointer-events-none absolute z-35 size-[12.5%]"
            style={{
              left: `${squareToVisual(endgameBadges.loserKingSquare, orientation).col * 12.5}%`,
              top: `${squareToVisual(endgameBadges.loserKingSquare, orientation).row * 12.5}%`,
            }}
          >
            <motion.span
              initial={{ scale: 0.4, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={SPRINGS.badgePop}
              className="absolute -top-1.5 -right-1.5 flex size-6 items-center justify-center rounded-[7px] shadow-md ring-2 ring-white"
              style={{ backgroundColor: "var(--move-blunder)", color: "#FFFFFF" }}
            >
              <Skull weight="fill" className="size-3.5" />
            </motion.span>
          </div>
        )}
      </div>

      {/* Inline Pawn Promotion Picker anchored neatly to promotion file */}
      <AnimatePresence>
        {pendingPromotion && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-45 bg-black/50 flex items-center justify-center"
            onClick={() => setPendingPromotion(null)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              transition={SPRINGS.panelMorph}
              onClick={(e) => e.stopPropagation()}
              className="flex items-center gap-2 rounded-[20px] p-2.5 shadow-2xl border border-white/15"
              style={{ backgroundColor: "var(--arena-sheet)" }}
            >
              {(["q", "r", "b", "n"] as const).map((promo) => (
                <button
                  key={promo}
                  type="button"
                  onClick={() => {
                    const { from, to } = pendingPromotion;
                    setPendingPromotion(null);
                    onMove?.(from, to, promo);
                  }}
                  aria-label={`Promote to ${promo}`}
                  className="focus-ring flex size-14 items-center justify-center rounded-[14px] bg-white/10 hover:bg-white/20 cursor-pointer transition-colors"
                >
                  <ChessPiece
                    piece={`${pendingPromotion.color}${promo.toUpperCase()}` as PieceCode}
                    className="size-12"
                  />
                </button>
              ))}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
