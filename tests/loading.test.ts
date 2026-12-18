import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { runInNewContext } from "node:vm";
import { GET, OPTIONS } from "../src/app/api/ready/route";

const workerSource = readFileSync(
  resolve(import.meta.dirname, "../public/sw.js"),
  "utf8",
);

interface WorkerRequest {
  method: string;
  mode: string;
  url: string;
  signal?: AbortSignal;
}

interface WorkerEvent {
  request: WorkerRequest;
  respondWith: (response: Promise<Response>) => void;
}

function loadWorker(networkFetch: typeof fetch) {
  const listeners = new Map<string, (event: WorkerEvent) => void>();
  const cacheHtml = new Response(
    "<!doctype html><html><head><title>ChessWink</title></head><body>wake</body></html>",
    { headers: { "Content-Type": "text/html; charset=utf-8" } },
  );
  const caches = {
    open: async () => ({ match: async () => cacheHtml.clone() }),
    keys: async () => ["chesswink-wake-v1"],
    delete: async () => true,
  };
  const self = {
    location: { origin: "https://chesswink.onrender.com" },
    addEventListener: (type: string, listener: (event: WorkerEvent) => void) => listeners.set(type, listener),
    clients: { claim: async () => undefined },
    skipWaiting: async () => undefined,
  };
  const FastRequest = class {
    method: string;
    mode: string;
    url: string;
    signal?: AbortSignal;
    constructor(request: WorkerRequest, init: { signal: AbortSignal }) {
      this.method = request.method;
      this.mode = request.mode;
      this.url = request.url;
      this.signal = init.signal;
    }
  };
  const nativeSetTimeout = globalThis.setTimeout;
  const nativeClearTimeout = globalThis.clearTimeout;
  runInNewContext(workerSource, {
    self,
    caches,
    URL,
    Request: FastRequest,
    Response,
    AbortController,
    fetch: networkFetch,
    setTimeout: (callback: () => void, delay: number) => nativeSetTimeout(callback, Math.min(delay, 20)),
    clearTimeout: nativeClearTimeout,
  });

  return async (request: { method?: string; mode?: string; url: string }) => {
    let responsePromise: Promise<Response> | undefined;
    listeners.get("fetch")?.({
      request: {
        method: request.method ?? "GET",
        mode: request.mode ?? "navigate",
        url: request.url,
      },
      respondWith: (response: Promise<Response>) => { responsePromise = response; },
    });
    return responsePromise;
  };
}

const response = (status: number, body: string, headers: Record<string, string> = {}) =>
  new Response(body, { status, headers: { "Content-Type": "text/html; charset=utf-8", ...headers } });

test("service worker passes a marked app document through unchanged", async () => {
  const appResponse = response(200, "app document", { "X-ChessWink-Document": "chesswink-document-v1" });
  const navigate = loadWorker(async () => appResponse);
  const result = await navigate({ url: "https://chesswink.onrender.com/friends?tab=online" });
  assert.equal(result, appResponse);
  assert.equal(await result?.text(), "app document");
});

test("service worker replaces unmarked provider HTML on known app routes", async () => {
  for (const status of [200, 503]) {
    const navigate = loadWorker(async () => response(status, "provider sleep page"));
    const result = await navigate({ url: "https://chesswink.onrender.com/play/room-42?side=black" });
    assert.equal(result?.status, 200);
    assert.equal(result?.headers.get("X-ChessWink-Wake"), "cold-start");
    assert.match(await result!.text(), /name="chesswink-wake-fallback"/);
  }
});

test("service worker preserves marked app errors, real 404s, and unrelated routes", async () => {
  const appError = response(503, "app error", { "X-ChessWink-Document": "chesswink-document-v1" });
  const errorNavigator = loadWorker(async () => appError);
  assert.equal(await errorNavigator({ url: "https://chesswink.onrender.com/games" }), appError);

  const notFound = response(404, "not found");
  const notFoundNavigator = loadWorker(async () => notFound);
  assert.equal(await notFoundNavigator({ url: "https://chesswink.onrender.com/bots" }), notFound);

  let fetched = false;
  const unrelatedNavigator = loadWorker(async () => { fetched = true; return response(503, "unrelated"); });
  const unrelated = await unrelatedNavigator({ url: "https://chesswink.onrender.com/api/ready" });
  assert.equal(unrelated, undefined);
  assert.equal(fetched, false);

  const nestedNavigator = await loadWorker(async () => response(503, "unrelated"))({
    url: "https://chesswink.onrender.com/not-a-route",
  });
  assert.equal(nestedNavigator, undefined);
});

test("service worker falls back for an offline app navigation and ignores subresources", async () => {
  const navigate = loadWorker(async () => { throw new TypeError("offline"); });
  const result = await navigate({ url: "https://chesswink.onrender.com/puzzles?daily=1" });
  assert.equal(result?.headers.get("X-ChessWink-Wake"), "cold-start");
  assert.match(await result!.text(), /name="chesswink-wake-fallback"/);

  const resourceNavigator = await navigate({
    mode: "cors",
    url: "https://chesswink.onrender.com/friends",
  });
  assert.equal(resourceNavigator, undefined);
});

test("readiness handler returns exact no-store cross-origin JSON", async () => {
  const ready = GET(new Request("http://localhost/api/ready"));
  assert.equal(ready.status, 200);
  assert.deepEqual(await ready.json(), { ready: true });
  assert.match(ready.headers.get("Cache-Control") ?? "", /no-store/);
  assert.equal(ready.headers.get("Access-Control-Allow-Origin"), "*");

  const preflight = OPTIONS();
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get("Access-Control-Allow-Methods"), "GET, OPTIONS");
});

const wakeHtml = readFileSync(
  resolve(import.meta.dirname, "../public/start/index.html"),
  "utf8",
);
const wakeScriptMatch = wakeHtml.match(/<script>([\s\S]*?)<\/script>/);
const wakeScript = wakeScriptMatch?.[1] ?? "";

function runWakePage(options: {
  href: string;
  origin: string;
  isWorkerWake?: boolean;
  online?: boolean;
  previousWake?: { target: string; at: number } | null;
  fetchImpl: typeof fetch;
}) {
  const elements = {
    status: {
      textContent: "Waking server…",
      classList: {
        classes: new Set<string>(),
        add(c: string) { this.classes.add(c); },
        remove(c: string) { this.classes.delete(c); },
      },
    },
    track: { hidden: false },
    retry: {
      textContent: "Try again",
      hidden: true,
      dataset: {} as Record<string, string>,
      listeners: new Map<string, () => void>(),
      addEventListener(event: string, fn: () => void) {
        this.listeners.set(event, fn);
      },
      click() {
        this.listeners.get("click")?.();
      },
    },
    main: {
      attrs: new Map<string, string>([["aria-busy", "true"]]),
      setAttribute(name: string, value: string) { this.attrs.set(name, value); },
    },
  };
  const parsed = new URL(options.href);
  let replacedTarget: string | null = null;
  const storage = new Map<string, string>();
  if (options.previousWake) {
    storage.set("chesswink-wake-target", JSON.stringify(options.previousWake));
  }
  const navigatorState = { onLine: options.online ?? true };
  const nativeSetTimeout = globalThis.setTimeout;
  const nativeClearTimeout = globalThis.clearTimeout;

  runInNewContext(wakeScript, {
    document: {
      getElementById: (id: string) =>
        id === "status" ? elements.status : id === "track" ? elements.track : id === "retry" ? elements.retry : null,
      querySelector: (selector: string) => {
        if (selector === "main") return elements.main;
        if (selector === 'meta[name="chesswink-wake-fallback"]') return options.isWorkerWake ? {} : null;
        return null;
      },
    },
    location: {
      href: options.href,
      origin: options.origin,
      search: parsed.search,
      replace: (url: string) => { replacedTarget = url; },
    },
    navigator: navigatorState,
    sessionStorage: {
      getItem: (k: string) => storage.get(k) ?? null,
      setItem: (k: string, v: string) => storage.set(k, v),
      removeItem: (k: string) => storage.delete(k),
    },
    URLSearchParams,
    AbortController,
    Date,
    fetch: options.fetchImpl,
    setTimeout: (cb: () => void, ms: number) => nativeSetTimeout(cb, Math.min(ms, 10)),
    clearTimeout: nativeClearTimeout,
  });

  return {
    elements,
    navigatorState,
    getReplacedTarget: () => replacedTarget,
    wait: (ms = 40) => new Promise((resolve) => nativeSetTimeout(resolve, ms)),
  };
}

test("wake launcher polls through 503 cold start, preserves safe deep links, and redirects automatically", async () => {
  let calls = 0;
  const probedUrls: string[] = [];
  const page = runWakePage({
    href: "https://start.chesswink.example/?to=/games?review=42",
    origin: "https://start.chesswink.example",
    fetchImpl: async (input) => {
      probedUrls.push(String(input));
      calls++;
      if (calls === 1) return response(503, "waking");
      return new Response(JSON.stringify({ ready: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    },
  });
  await page.wait(60);
  assert.equal(calls, 2);
  assert.equal(probedUrls[0], "https://chesswink.onrender.com/api/ready");
  assert.equal(page.getReplacedTarget(), "https://chesswink.onrender.com/games?review=42");

  const unsafe = runWakePage({
    href: "https://start.chesswink.example/?to=//evil.example/phish",
    origin: "https://start.chesswink.example",
    fetchImpl: async () =>
      new Response(JSON.stringify({ ready: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
  });
  await unsafe.wait(40);
  assert.equal(unsafe.getReplacedTarget(), "https://chesswink.onrender.com/");
});

test("service-worker wake preserves exact deep link, handles offline recovery, and guards redirect loops", async () => {
  const probedUrls: string[] = [];
  const offlinePage = runWakePage({
    href: "http://localhost:3000/play/room-7?side=black",
    origin: "http://localhost:3000",
    isWorkerWake: true,
    online: false,
    fetchImpl: async (input) => {
      probedUrls.push(String(input));
      return new Response(JSON.stringify({ ready: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    },
  });
  await offlinePage.wait(30);
  assert.equal(offlinePage.elements.track.hidden, true);
  assert.equal(offlinePage.elements.retry.hidden, false);
  assert.match(offlinePage.elements.status.textContent, /offline/i);
  assert.equal(offlinePage.getReplacedTarget(), null);

  offlinePage.navigatorState.onLine = true;
  offlinePage.elements.retry.click();
  await offlinePage.wait(40);
  assert.equal(probedUrls[0], "http://localhost:3000/api/ready");
  assert.equal(offlinePage.getReplacedTarget(), "http://localhost:3000/play/room-7?side=black");

  const loopGuard = runWakePage({
    href: "http://localhost:3000/games",
    origin: "http://localhost:3000",
    isWorkerWake: true,
    previousWake: { target: "http://localhost:3000/games", at: Date.now() },
    fetchImpl: async () =>
      new Response(JSON.stringify({ ready: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
  });
  await loopGuard.wait(30);
  assert.equal(loopGuard.getReplacedTarget(), null);
  assert.equal(loopGuard.elements.retry.hidden, false);
  assert.equal(loopGuard.elements.retry.textContent, "Continue to ChessWink");
});

test("loading screens honor prefers-reduced-motion", () => {
  const loadingCss = readFileSync(
    resolve(import.meta.dirname, "../src/components/shell/ChessWinkLoading.module.css"),
    "utf8",
  );
  assert.match(wakeHtml, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);
  assert.match(loadingCss, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);
  assert.match(loadingCss, /data-reduce-motion="true"/);
});
