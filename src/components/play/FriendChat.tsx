"use client";

import { apiUrl } from "@/lib/api";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
  type RefObject,
} from "react";
import {
  Bell,
  BellSlash,
  ChatCircleDots,
  PaperPlaneRight,
  X,
  ListNumbers,
  LockSimple,
} from "@phosphor-icons/react";
import type { ChatMessage, PublicRoomSnapshot } from "@/lib/roomStore";
import { ClockPill } from "@/components/ui/ClockPill";
import styles from "./FriendChat.module.css";

type Thread = {
  matchId: string;
  chatRevision: number;
  messages: ChatMessage[];
};
type Draft = { matchId: string; text: string; clientId: string };
export type ChatDraftRef = RefObject<Draft | null>;
type Props = {
  room: PublicRoomSnapshot;
  seatToken: string;
  side: "w" | "b";
  serverTime: number;
  connected: boolean;
  draftRef: ChatDraftRef;
  onLatestMessage?: (msg: ChatMessage) => void;
  children?: ReactNode;
};

const desktop = "(min-width:901px) and (min-height:601px)";
function subscribeViewport(update: () => void) {
  const query = window.matchMedia(desktop);
  query.addEventListener("change", update);
  return () => query.removeEventListener("change", update);
}
const hasRoomForTabs = () => window.matchMedia(desktop).matches;
function newId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}
function remembered(key: string) {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}
function remember(key: string, value: string) {
  try {
    sessionStorage.setItem(key, value);
  } catch {
    /* Private browsing may disable storage. */
  }
}

// Keep chat on its own authenticated transport. A room event only signals that new text is available.
function useThread({ room, seatToken, connected }: Props) {
  const { code, matchId, chatRevision } = room;
  const [thread, setThread] = useState<Thread>({
    matchId,
    chatRevision: -1,
    messages: [],
  });
  const [loadError, setLoadError] = useState(false),
    [attempt, retry] = useState(0);
  const receive = useCallback(
    (incoming: Thread) => {
      if (incoming.matchId !== matchId) return;
      setLoadError(false);
      setThread((old) =>
        old.chatRevision >= incoming.chatRevision ? old : incoming,
      );
    },
    [matchId],
  );
  const request = useCallback(
    async (draft?: Draft, signal?: AbortSignal) => {
      const response = await fetch(apiUrl("/api/rooms/" + code + "/chat"), {
        method: draft ? "POST" : "GET",
        signal,
        cache: "no-store",
        headers: {
          Authorization: "Bearer " + seatToken,
          ...(draft ? { "Content-Type": "application/json" } : {}),
        },
        body: draft ? JSON.stringify(draft) : undefined,
      });
      if (!response.ok)
        throw Error(
          response.status === 429
            ? "Wait a few seconds before sending again."
            : "Could not send. Your message is still here.",
        );
      const data: Thread = await response.json();
      if (data.matchId !== matchId) throw Error("This match has ended.");
      receive(data);
    },
    [code, matchId, seatToken, receive],
  );
  useEffect(() => {
    if (!connected || thread.chatRevision >= chatRevision) return;
    const abort = new AbortController();
    void request(undefined, abort.signal).catch(() => {
      if (!abort.signal.aborted) setLoadError(true);
    });
    return () => abort.abort();
  }, [request, connected, chatRevision, thread.chatRevision, attempt]);
  return {
    messages: thread.messages,
    loading: thread.chatRevision < 0,
    request,
    loadError,
    reload: () => retry((n) => n + 1),
  };
}

export function FriendChat(props: Props) {
  const {
    room,
    side,
    serverTime,
    children,
    connected,
    draftRef,
    onLatestMessage,
  } = props;
  const { matchId } = room;
  const inline =
    useSyncExternalStore(subscribeViewport, hasRoomForTabs, () => false) &&
    !!children;
  const { messages, loading, request, loadError, reload } = useThread(props);
  const [open, toggle] = useState(false);
  const readKey = "chesswink-chat-read-" + matchId;
  const [seen, setSeen] = useState(() => remembered(readKey));
  const [muted, setMuted] = useState(
    () => remembered(readKey + "-muted") === "1",
  );
  const [text, edit] = useState(() =>
    draftRef.current?.matchId === matchId ? draftRef.current.text : "",
  );
  const [sending, setSending] = useState(false),
    [error, setError] = useState("");
  const list = useRef<HTMLDivElement>(null),
    input = useRef<HTMLInputElement>(null);
  const follow = useRef(true);
  const opponent = (side === "w" ? room.blackName : room.whiteName) || "Friend";
  const received = messages.filter((m) => m.from !== side);
  const last = received.at(-1)?.id;
  const unread =
    muted || open
      ? 0
      : received.length - 1 - received.findIndex((m) => m.id === seen);
  useEffect(() => {
    const draft = draftRef.current;
    if (
      draft?.matchId === matchId &&
      messages.some((m) => m.clientId === draft.clientId)
    ) {
      draftRef.current = null;
      edit((current) => (current === draft.text ? "" : current));
    }
  }, [draftRef, matchId, messages]);
  const newestMessage = messages.at(-1);
  useEffect(() => {
    if (newestMessage && onLatestMessage && !muted && !open) {
      onLatestMessage(newestMessage);
    }
  }, [newestMessage, onLatestMessage, muted, open]);
  useEffect(() => {
    if (open && last) {
      setSeen(last);
      remember(readKey, last);
    }
  }, [open, last, readKey]);
  useEffect(() => {
    if (!open) return;
    const el = list.current;
    if (el && (follow.current || messages.at(-1)?.from === side))
      el.scrollTop = el.scrollHeight;
  }, [messages, open, side, inline]);
  function show(value: boolean) {
    follow.current = true;
    toggle(value);
    if (value && loadError) reload();
  }
  async function submit() {
    if (!text.trim() || sending) return;
    const draft = draftRef.current;
    if (!draft || draft.matchId !== matchId) return;
    setSending(true);
    setError("");
    try {
      await request({ ...draft, text: draft.text.trim() });
      // The incoming thread clears this draft by its stable clientId. This also
      // covers a component remount while the request is still in flight.
    } catch (err) {
      setError(
        err instanceof Error &&
          (err.message.startsWith("Wait") ||
            err.message === "This match has ended.")
          ? err.message
          : "Message not sent. Check your connection and retry.",
      );
    } finally {
      setSending(false);
      input.current?.focus({ preventScroll: true });
    }
  }
  const trigger = (
    <button
      className={inline ? styles.tab : "sub " + styles.trigger}
      type="button"
      aria-label={unread ? "Chat, " + unread + " unread" : "Chat"}
      aria-pressed={inline ? open : undefined}
      aria-haspopup={inline ? undefined : "dialog"}
      onClick={() => show(true)}
    >
      <ChatCircleDots size={21} weight={open ? "fill" : "bold"} />
      Chat
      {unread > 0 && <b className={styles.unread}>{unread}</b>}
    </button>
  );
  const playing = room.status === "playing";
  const turn = room.fen.split(" ")[1];
  const active = turn === side;
  const left =
    (side === "w" ? room.whiteMs : room.blackMs) -
    (active && room.turnStartedAt
      ? Math.max(0, serverTime - room.turnStartedAt)
      : 0);
  const body = (
    <div className={styles.body}>
      <div className={styles.top}>
        <div className={styles.name}>
          <strong dir="auto">
            {opponent === "Guest" ? "Friend" : opponent}
          </strong>
          <small>
            {!connected
              ? "Reconnecting…"
              : !inline && playing
                ? active
                  ? "Your move"
                  : "Friend’s move"
                : muted
                  ? "Notifications muted"
                  : "Only you two"}
          </small>
        </div>
        {!inline &&
          playing &&
          (room.whiteBaseMs > 0 || room.blackBaseMs > 0) && (
            <ClockPill active={active} timeMs={left} />
          )}
        <button
          type="button"
          className="icon"
          aria-label={muted ? "Unmute chat" : "Mute chat"}
          title={muted ? "Unmute chat" : "Mute chat"}
          onClick={() => {
            remember(readKey + "-muted", muted ? "0" : "1");
            setMuted(!muted);
          }}
        >
          {muted ? <BellSlash weight="fill" /> : <Bell />}
        </button>
        {!inline && (
          <button
            type="button"
            className="icon"
            aria-label="Close chat"
            onClick={() => show(false)}
          >
            <X />
          </button>
        )}
      </div>
      <div
        ref={list}
        role="log"
        aria-label="Match messages"
        aria-live={muted ? "off" : "polite"}
        className={styles.log}
        onScroll={(e) => {
          const el = e.currentTarget;
          follow.current =
            el.scrollHeight - el.scrollTop - el.clientHeight < 48;
        }}
      >
        {!messages.length && !loadError && (
          <div className={styles.empty}>
            <ChatCircleDots size={32} weight="duotone" />
            <strong>{loading ? "Opening chat…" : "Say hello"}</strong>
            <span>
              <LockSimple size={14} /> Only the two players can read this chat.
            </span>
          </div>
        )}
        {messages.map((m) => (
          <div key={m.id} className={styles.message} data-own={m.from === side}>
            <p dir="auto">{m.text}</p>
            <time dateTime={new Date(m.at).toISOString()}>
              <span className="sr-only">
                {m.from === side ? "You" : opponent}{" "}
              </span>
              {new Date(m.at).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </time>
          </div>
        ))}
      </div>
      {loadError && (
        <button className="sub" onClick={reload}>
          Refresh messages
        </button>
      )}
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      <form
        className={styles.form}
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <input
          ref={input}
          type="text"
          aria-label="Message your friend"
          maxLength={560}
          placeholder="Message your friend"
          autoComplete="off"
          value={text}
          readOnly={sending}
          onChange={(e) => {
            const value = Array.from(e.target.value).slice(0, 280).join("");
            edit(value);
            setError("");
            draftRef.current = { matchId, clientId: newId(), text: value };
          }}
        />
        {Array.from(text).length > 240 && (
          <small>{280 - Array.from(text).length}</small>
        )}
        <button
          aria-label={error ? "Retry sending" : "Send message"}
          type="submit"
          disabled={sending || !text.trim()}
          className={styles.send}
        >
          <PaperPlaneRight weight="fill" size={21} />
        </button>
      </form>
    </div>
  );
  if (!inline)
    return (
      <>
        {trigger}
        {open && <ChatSheet close={() => show(false)}>{body}</ChatSheet>}
      </>
    );
  return (
    <section className={styles.panel}>
      <div className="segments" role="group" aria-label="Match panel">
        <button type="button" aria-pressed={!open} onClick={() => show(false)}>
          <ListNumbers size={20} />
          Moves
        </button>
        {trigger}
      </div>
      {open ? body : children}
    </section>
  );
}

function ChatSheet({
  children,
  close,
}: {
  children: ReactNode;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!,
      previous = document.activeElement;
    const viewport = window.visualViewport;
    const resize = () => {
      const height = viewport?.height ?? window.innerHeight;
      dialog.style.setProperty("--chat-height", height + "px");
      dialog.style.top = height + (viewport?.offsetTop ?? 0) + "px";
    };
    resize();
    dialog.showModal();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    viewport?.addEventListener("resize", resize);
    viewport?.addEventListener("scroll", resize);
    return () => {
      viewport?.removeEventListener("resize", resize);
      viewport?.removeEventListener("scroll", resize);
      dialog.close();
      document.body.style.overflow = overflow;
      if (previous instanceof HTMLElement)
        previous.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label="Friend chat"
      className={styles.dialog}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      {children}
    </dialog>
  );
}
