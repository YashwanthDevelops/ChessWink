import Image from "next/image";
import styles from "./ChessWinkLoading.module.css";

/** Minimal branded loading shell matching the app canvas. */
export function ChessWinkLoading() {
  return (
    <div className={styles.screen} aria-busy="true" aria-label="Loading ChessWink">
      <div className={styles.stack}>
        <Image
          className={styles.mark}
          src="/start/wake-mark.svg"
          alt="ChessWink"
          width={44}
          height={44}
          priority
        />
        <div className={styles.track} aria-hidden="true">
          <span className={styles.bar} />
        </div>
        <span className={styles.srOnly} role="status">
          Loading ChessWink
        </span>
      </div>
    </div>
  );
}
