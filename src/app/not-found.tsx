import Link from "next/link";

export default function NotFound() {
  return (
    <div className="loading">
      <div className="panel" style={{ maxWidth: 420, textAlign: "center" }}>
        <h2>Page not found</h2>
        <p className="muted mt-2 mb-5">
          That match link may have expired or the address is incorrect.
        </p>
        <div className="flex gap-3 justify-center">
          <Link href="/" className="primary">
            Back to home
          </Link>
          <Link href="/friends" className="sub">
            Play a friend
          </Link>
        </div>
      </div>
    </div>
  );
}
