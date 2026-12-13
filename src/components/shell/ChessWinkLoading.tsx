import styles from "./ChessWinkLoading.module.css";

const SQUARES = [
  { r: 0, c: 0, rank: "4" },
  { r: 0, c: 1 },
  { r: 0, c: 2 },
  { r: 0, c: 3 },
  { r: 1, c: 0, rank: "3" },
  { r: 1, c: 1 },
  { r: 1, c: 2 },
  { r: 1, c: 3 },
  { r: 2, c: 0, rank: "2" },
  { r: 2, c: 1 },
  { r: 2, c: 2 },
  { r: 2, c: 3 },
  { r: 3, c: 0, rank: "1", file: "a" },
  { r: 3, c: 1, file: "b" },
  { r: 3, c: 2, file: "c" },
  { r: 3, c: 3, file: "d" },
];

/** Clean ChessWink loading shell featuring only the animated 4x4 chessboard. */
export function ChessWinkLoading() {
  return (
    <div className={styles.screen} aria-busy="true" aria-label="Loading ChessWink">
      <div className={styles.boardFrame} aria-hidden="true">
        <div className={styles.board}>
          {SQUARES.map((sq, index) => {
            const light = (sq.r + sq.c) % 2 === 0;
            return (
              <span
                key={index}
                className={light ? styles.light : styles.dark}
              >
                {sq.rank && (
                  <em className={styles.coordRank}>{sq.rank}</em>
                )}
                {sq.file && (
                  <em className={styles.coordFile}>{sq.file}</em>
                )}
              </span>
            );
          })}

          <span className={`${styles.highlight} ${styles.hlKnight}`} />
          <span className={`${styles.highlight} ${styles.hlBishop}`} />
          <span className={`${styles.highlight} ${styles.hlRook}`} />

          {/* White Knight: b1 -> c3 */}
          <svg
            className={`${styles.piece} ${styles.knight}`}
            viewBox="0 0 48 48"
          >
            <g
              fill="#fff"
              stroke="#282633"
              strokeWidth="1.85"
              strokeLinejoin="round"
              strokeLinecap="round"
            >
              <path d="M10 40v-4c0-5 6-7 11-10l3-6-9 6-6-1-2-5 9-9V5l6 4 4-3 1 4c10 4 12 12 11 24l2 6z" />
              <path d="M16 16l3-1" strokeWidth="2.2" />
              <path
                d="M29 15q6 6 5 16M11 35h27"
                fill="none"
                stroke="#302f3b"
                strokeWidth="1.6"
              />
            </g>
          </svg>

          {/* Black Bishop: a4 -> c2 */}
          <svg
            className={`${styles.piece} ${styles.bishop}`}
            viewBox="0 0 48 48"
          >
            <g
              fill="#373543"
              stroke="#16151e"
              strokeWidth="1.85"
              strokeLinejoin="round"
              strokeLinecap="round"
            >
              <path
                d="M10 40v-4l8-4 1-5c-4-2-6-6-4-10 1-3 5-7 9-11l4 5-6 9 9-6c5 6 2 11-2 13l1 5 8 4v4z"
                stroke="#fff"
                opacity=".32"
                strokeWidth="3.8"
              />
              <path d="M10 40v-4l8-4 1-5c-4-2-6-6-4-10 1-3 5-7 9-11l4 5-6 9 9-6c5 6 2 11-2 13l1 5 8 4v4z" />
              <path
                d="M19 28h10M18 32h12"
                fill="none"
                stroke="#16151e"
                strokeWidth="1.6"
              />
            </g>
          </svg>

          {/* White Rook: d1 -> d3 */}
          <svg
            className={`${styles.piece} ${styles.rook}`}
            viewBox="0 0 48 48"
          >
            <g
              fill="#fff"
              stroke="#282633"
              strokeWidth="1.85"
              strokeLinejoin="round"
              strokeLinecap="round"
            >
              <path d="M10 8h7v6h4V8h6v6h4V8h7v11l-5 4 1 10 4 3v4H10v-4l4-3 1-10-5-4z" />
              <path
                d="M15 23h18M14 33h20"
                fill="none"
                stroke="#302f3b"
                strokeWidth="1.6"
              />
            </g>
          </svg>
        </div>
      </div>
      <span className={styles.srOnly} role="status">
        Loading ChessWink
      </span>
    </div>
  );
}
