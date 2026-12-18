"use client";

import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowRight, User, X } from "@phosphor-icons/react";
import { soundEngine } from "@/lib/sound";
import { useDesignStore } from "@/store/useDesignStore";
import styles from "./NamePromptModal.module.css";

const PLACEHOLDER_NAMES = /^(guest|player\s*1|friend)$/i;

/**
 * Returns true when the stored display name is empty or a generic placeholder
 * so the player should be prompted for a real name before starting/joining.
 */
export function isPlaceholderDisplayName(name: string | null | undefined): boolean {
  const trimmed = (name ?? "").trim();
  return !trimmed || PLACEHOLDER_NAMES.test(trimmed);
}

/**
 * Waits for Zustand's persist middleware to rehydrate from localStorage so
 * returning players who already set a name never see a flash of the prompt.
 */
export function useStoreHydrated(): boolean {
  const [hydrated, setHydrated] = React.useState(() =>
    typeof window !== "undefined" ? useDesignStore.persist.hasHydrated() : false,
  );

  React.useEffect(() => {
    if (useDesignStore.persist.hasHydrated()) {
      setHydrated(true);
      return;
    }
    const unsub = useDesignStore.persist.onFinishHydration(() => {
      setHydrated(true);
    });
    return () => {
      unsub();
    };
  }, []);

  return hydrated;
}

interface NamePromptModalProps {
  open: boolean;
  eyebrow?: string;
  title: string;
  subtitle: string;
  submitLabel: string;
  initialValue?: string;
  secondaryLabel?: string;
  busy?: boolean;
  onSubmit: (name: string) => void;
  onDismiss?: () => void;
}

export function NamePromptModal({
  open,
  eyebrow = "CHESSWINK",
  title,
  subtitle,
  submitLabel,
  initialValue = "",
  secondaryLabel,
  busy = false,
  onSubmit,
  onDismiss,
}: NamePromptModalProps) {
  const reducedMotion = useReducedMotion();
  const [value, setValue] = React.useState(() =>
    isPlaceholderDisplayName(initialValue) ? "" : initialValue.trim(),
  );
  const [error, setError] = React.useState<string | null>(null);
  const inputRef = React.useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    if (!open) return;
    setValue(isPlaceholderDisplayName(initialValue) ? "" : initialValue.trim());
    setError(null);
    const id = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 60);
    return () => window.clearTimeout(id);
  }, [open, initialValue]);

  React.useEffect(() => {
    if (!open || !onDismiss) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onDismiss();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onDismiss]);

  const trimmed = value.trim();
  const canSubmit = trimmed.length > 0 && !busy;
  const initialLetter = trimmed ? trimmed[0].toUpperCase() : "";

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!trimmed) {
      setError("Enter a name to continue.");
      inputRef.current?.focus();
      return;
    }
    if (PLACEHOLDER_NAMES.test(trimmed)) {
      setError("Pick a personal name instead of a placeholder.");
      inputRef.current?.focus();
      return;
    }
    soundEngine.play("click");
    onSubmit(trimmed.slice(0, 20));
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className={styles.backdrop}
          role="dialog"
          aria-modal="true"
          aria-labelledby="cw-name-prompt-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reducedMotion ? 0.12 : 0.18, ease: "easeOut" }}
          onClick={
            onDismiss
              ? (e) => {
                  if (e.target === e.currentTarget) onDismiss();
                }
              : undefined
          }
        >
          <motion.div
            className={styles.card}
            initial={
              reducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: 18, scale: 0.96 }
            }
            animate={
              reducedMotion
                ? { opacity: 1 }
                : { opacity: 1, y: 0, scale: 1 }
            }
            exit={
              reducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: 10, scale: 0.97 }
            }
            transition={
              reducedMotion
                ? { duration: 0.12 }
                : { type: "spring", stiffness: 420, damping: 32, mass: 0.8 }
            }
          >
            {onDismiss && (
              <button
                type="button"
                className={styles.closeBtn}
                onClick={onDismiss}
                aria-label="Close"
              >
                <X size={15} weight="bold" />
              </button>
            )}

            <div className={styles.header}>
              <span className={styles.eyebrow}>
                <span className={styles.dot} aria-hidden="true" />
                {eyebrow}
              </span>
              <h2 id="cw-name-prompt-title" className={styles.title}>
                {title}
              </h2>
              <p className={styles.subtitle}>{subtitle}</p>
            </div>

            <form className={styles.form} onSubmit={handleSubmit} noValidate>
              <div className={styles.inputShell}>
                <div
                  className={
                    styles.avatar + (initialLetter ? " " + styles.avatarActive : "")
                  }
                  aria-hidden="true"
                >
                  {initialLetter ? (
                    <motion.span
                      key={initialLetter}
                      initial={reducedMotion ? false : { scale: 0.72, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ duration: 0.14, ease: "easeOut" }}
                    >
                      {initialLetter}
                    </motion.span>
                  ) : (
                    <User size={17} weight="bold" />
                  )}
                </div>

                <input
                  ref={inputRef}
                  type="text"
                  className={styles.input}
                  value={value}
                  onChange={(e) => {
                    setValue(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="Your name"
                  maxLength={20}
                  autoComplete="nickname"
                  autoCorrect="off"
                  spellCheck={false}
                  aria-label="Your display name"
                />

                {value.length > 0 && (
                  <span className={styles.counter} aria-hidden="true">
                    {value.length}/20
                  </span>
                )}
              </div>

              {error && (
                <p role="alert" className={styles.error}>
                  {error}
                </p>
              )}

              <div className={styles.actions}>
                <button
                  type="submit"
                  className={styles.submitBtn}
                  disabled={!canSubmit}
                >
                  {submitLabel}
                  <ArrowRight size={16} weight="bold" />
                </button>

                {onDismiss && secondaryLabel && (
                  <button
                    type="button"
                    className={styles.secondaryBtn}
                    onClick={onDismiss}
                  >
                    {secondaryLabel}
                  </button>
                )}
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
