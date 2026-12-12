"use client";
import Link from "next/link";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="loading">
      <div className="panel" style={{ maxWidth: 420, textAlign: "center" }}>
        <h2>Something went wrong</h2>
        <p className="muted mt-2 mb-5">
          Your saved games and settings are safe on this device.
        </p>
        <div className="flex gap-3 justify-center">
          <button type="button" className="primary" onClick={reset}>
            Try again
          </button>
          <Link href="/" className="sub">
            Home
          </Link>
        </div>
      </div>
    </div>
  );
}
