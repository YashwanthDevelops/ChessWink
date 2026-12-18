"use client";

import { useEffect, useRef } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, Handshake, X } from "@phosphor-icons/react";
import { useEffectiveReducedMotion } from "@/components/providers/ThemeProvider";
import { soundEngine } from "@/lib/sound";
import styles from "./DrawOfferBanner.module.css";

export function DrawOfferBanner({
  kind,
  opponentName,
  busy = false,
  onAccept,
  onDecline,
}: {
  kind: "incoming" | "outgoing" | null;
  opponentName: string;
  busy?: boolean;
  onAccept: () => void;
  onDecline: () => void;
}) {
  const reduced = useEffectiveReducedMotion();
  const prevKind = useRef<typeof kind>(null);

  useEffect(() => {
    if (kind === "incoming" && prevKind.current !== "incoming") {
      soundEngine.play("click");
    }
    prevKind.current = kind;
  }, [kind]);

  const cleanOpponent =
    opponentName && opponentName !== "Guest" ? opponentName : "Your friend";

  return (
    <div className={styles.anchor} aria-live="assertive">
      <AnimatePresence mode="wait">
        {kind && (
          <motion.div
            key={kind}
            role="status"
            className={styles.banner}
            data-kind={kind}
            initial={
              reduced
                ? { opacity: 0 }
                : { opacity: 0, y: -18, scale: 0.92 }
            }
            animate={
              reduced ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }
            }
            exit={
              reduced
                ? { opacity: 0 }
                : { opacity: 0, y: -14, scale: 0.94 }
            }
            transition={
              reduced
                ? { duration: 0.14 }
                : { type: "spring", stiffness: 460, damping: 30, mass: 0.75 }
            }
          >
            <span className={styles.badge} aria-hidden="true">
              <Handshake size={20} weight="fill" />
            </span>
            <div className={styles.copy}>
              <strong>
                {kind === "incoming"
                  ? `${cleanOpponent} offered a draw`
                  : "Draw offer sent"}
              </strong>
              <small>
                {kind === "incoming"
                  ? "Accept to end in a draw, or decline to keep playing."
                  : `Waiting for ${cleanOpponent} to respond…`}
              </small>
            </div>
            <div className={styles.actions}>
              {kind === "incoming" ? (
                <>
                  <button
                    type="button"
                    className={styles.accept}
                    disabled={busy}
                    onClick={onAccept}
                  >
                    <Check size={16} weight="bold" />
                    Accept
                  </button>
                  <button
                    type="button"
                    className={styles.decline}
                    disabled={busy}
                    onClick={onDecline}
                  >
                    <X size={16} weight="bold" />
                    Decline
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className={styles.decline}
                  disabled={busy}
                  onClick={onDecline}
                >
                  Cancel
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
