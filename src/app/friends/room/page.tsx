"use client";
import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { FriendRoomView } from "@/components/play/FriendRoomView";

function RoomQueryLoader() {
  const params = useSearchParams();
  const code = (params.get("code") ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (code.length !== 6) {
    return (
      <div className="wrap">
        <section className="panel empty">
          <h2>Enter a valid 6-character match code to join a friend room.</h2>
          <Link className="primary mt-4" href="/friends">
            Back to Friends
          </Link>
        </section>
      </div>
    );
  }
  return <FriendRoomView code={code} />;
}

export default function FriendsRoomPage() {
  return (
    <Suspense
      fallback={
        <div className="loading">
          <p>Joining game…</p>
        </div>
      }
    >
      <RoomQueryLoader />
    </Suspense>
  );
}
