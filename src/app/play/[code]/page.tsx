"use client";
import { useParams } from "next/navigation";
import { FriendRoomView } from "@/components/play/FriendRoomView";

export default function FriendRoomPage() {
  const { code } = useParams<{ code: string }>();
  return <FriendRoomView code={code ?? ""} />;
}
