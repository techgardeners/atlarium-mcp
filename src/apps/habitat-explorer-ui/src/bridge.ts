import { App as McpApp } from "@modelcontextprotocol/ext-apps";
import { version } from "../../../../package.json";
import { useEffect, useMemo, useState } from "react";

import { extractPayload, type ToolPayload } from "./data";

export type HostSnapshot = {
  payload?: ToolPayload;
  history?: ToolPayload[];
  theme: "light" | "dark";
  displayMode: OpenAiDisplayMode;
  maxHeight?: number;
  safeArea?: OpenAiSafeArea;
  locale: string;
  widgetState: Record<string, unknown>;
};

function readHostSnapshot(override?: Partial<OpenAiHost>): HostSnapshot {
  const host = { ...(window.openai ?? {}), ...(override ?? {}) };
  return {
    payload: extractPayload(host.toolOutput ?? host.toolResponseMetadata),
    theme: host.theme === "dark" ? "dark" : "light",
    displayMode: host.displayMode ?? "inline",
    maxHeight: typeof host.maxHeight === "number" ? host.maxHeight : undefined,
    safeArea: host.safeArea,
    locale: host.locale ?? navigator.language ?? "en",
    widgetState: host.widgetState ?? {},
  };
}

let requestSequence = 0;
let connection: McpApp | undefined;

export function useOpenAiHost() {
  const [snapshot, setSnapshot] = useState<HostSnapshot>(() => readHostSnapshot());

  useEffect(() => {
    const onGlobals = (event: Event) => {
      const globals = (event as OpenAiSetGlobalsEvent).detail?.globals;
      const next = readHostSnapshot(globals);
      if (globals && ("toolOutput" in globals || "toolResponseMetadata" in globals)) {
        requestSequence++;
        setSnapshot(next);
      } else {
        setSnapshot(current => ({ ...next, payload: current.payload ?? next.payload, history: current.history }));
      }
    };
    const onNavigate = (event: Event) => {
      const payload = (event as CustomEvent<ToolPayload | null>).detail;
      setSnapshot(current => {
        const history = [...(current.history ?? [])];
        if (!payload) return { ...current, payload: history.pop() ?? current.payload, history };
        if (current.payload) history.push(current.payload);
        return { ...current, payload, history: history.slice(-6) };
      });
    };
    // A standard MCP Apps host waits for ui/notifications/initialized
    // before delivering the result. Install handlers before connecting.
    let disposed = false;
    const app = window.parent === window ? undefined :
      new McpApp({ name: "Atlarium Habitat Explorer", version }, {}, { autoResize: !window.openai?.notifyIntrinsicHeight });
    if (app) {
      const syncContext = () => {
        const ctx = app.getHostContext();
        if (disposed || !ctx) return;
        setSnapshot(current => ({
          ...current,
          locale: ctx.locale ?? current.locale,
          theme: ctx.theme ?? current.theme,
          displayMode: ctx.displayMode ?? current.displayMode,
        }));
      };
      app.onhostcontextchanged = syncContext;
      app.ontoolresult = result => {
        const payload = extractPayload(result);
        if (!payload || disposed) return;
        requestSequence++;
        setSnapshot(current => ({ ...current, payload, history: [] }));
      };
      // React development StrictMode may immediately tear down the first mount.
      queueMicrotask(() => {
        if (disposed) return;
        void app.connect().then(() => {
          if (disposed) return;
          connection = app;
          syncContext();
        }).catch(() => {
          // Legacy hosts can still supply window.openai without an MCP handshake.
          if (!disposed && !window.openai) {
            setSnapshot(current => ({ ...current, payload: current.payload ?? { tool: "unknown", data: {}, isError: true } }));
          }
        });
      });
    }

    window.addEventListener("atlarium:navigate", onNavigate);
    window.addEventListener("openai:set_globals", onGlobals, { passive: true });
    const retry = window.setTimeout(() => setSnapshot(current => (current.payload || connection) ? current : readHostSnapshot()), 120);
    return () => {
      window.clearTimeout(retry);
      window.removeEventListener("atlarium:navigate", onNavigate);
      window.removeEventListener("openai:set_globals", onGlobals);
      disposed = true;
      if (connection === app) connection = undefined;
      void app?.close();
    };
  }, []);

  useEffect(() => {
    const notify = window.openai?.notifyIntrinsicHeight;
    if (!notify || typeof ResizeObserver === "undefined") return;
    const target = document.querySelector<HTMLElement>(".app-shell") ?? document.getElementById("root");
    if (!target) return;
    let frame = 0;
    let lastHeight = -1;
    const measure = () => {
      frame = window.requestAnimationFrame(() => {
        const contentHeight = Math.ceil(
          Math.max(target.getBoundingClientRect().height, target.scrollHeight),
        );
        const height = snapshot.displayMode === "fullscreen" && snapshot.maxHeight
          ? Math.max(contentHeight, snapshot.maxHeight)
          : contentHeight;
        if (height > 0 && height !== lastHeight) {
          lastHeight = height;
          notify(height);
        }
      });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(target);
    measure();
    return () => {
      observer.disconnect();
      window.cancelAnimationFrame(frame);
    };
  }, [snapshot.payload, snapshot.displayMode, snapshot.maxHeight]);

  return useMemo(() => snapshot, [snapshot]);
}

export function canCallTool() {
  return Boolean(window.openai?.callTool || connection?.getHostCapabilities()?.serverTools);
}

export async function callTool(name: string, args: Record<string, unknown>) {
  if (!canCallTool()) return;
  const sequence = ++requestSequence;
  let payload: ToolPayload | undefined;
  try {
    payload = extractPayload(await (window.openai?.callTool
      ? window.openai.callTool(name, args)
      : connection?.callServerTool({ name, arguments: args })));
  } catch {
    payload = { tool: name, data: {}, isError: true };
  }
  if (sequence === requestSequence && payload) {
    window.dispatchEvent(new CustomEvent("atlarium:navigate", {
      detail: { ...payload, tool: name, language: payload.language ?? args.language },
    }));
  }
}

export function goBack() {
  requestSequence++;
  window.dispatchEvent(new CustomEvent("atlarium:navigate", { detail: null }));
}

export function persistWidgetState(state: Record<string, unknown>) {
  window.openai?.setWidgetState?.({ ...(window.openai.widgetState ?? {}), ...state });
}

export async function requestDisplayMode(mode: "inline" | "fullscreen") {
  if (typeof window.openai?.requestDisplayMode !== "function") return false;
  await window.openai.requestDisplayMode({ mode });
  persistWidgetState({ displayMode: mode });
  return true;
}

export function canRequestDisplayMode() {
  return typeof window.openai?.requestDisplayMode === "function";
}

export function sendFollowUp(prompt: string) {
  if (typeof window.openai?.sendFollowUpMessage !== "function") return false;
  void window.openai.sendFollowUpMessage({ prompt, scrollToBottom: true });
  return true;
}

export async function openProductPage(url: string): Promise<boolean> {
  try {
    // Only attribute a user-initiated click. Never copy arbitrary host names,
    // tool arguments or conversation identifiers into the campaign.
    const host = connection?.getHostVersion()?.name.toLowerCase();
    const source = host?.includes("codex") ? "codex"
      : host?.includes("chatgpt") || window.openai?.openExternal ? "chatgpt.com" : "mcp-apps";
    const target = new URL(url);
    target.search = new URLSearchParams({
      utm_source: source,
      utm_medium: "ai-assistant",
      utm_campaign: "atlarium-product-card",
    }).toString();
    // ChatGPT adds the private conversation URL by default. The editorial
    // product page has no return flow, so explicitly opt out when supported.
    if (window.openai?.openExternal) {
      await window.openai.openExternal({ href: target.href, redirectUrl: false });
      return true;
    }
    if (connection?.getHostCapabilities()?.openLinks) {
      return !(await connection.openLink({ url: target.href })).isError;
    }
  } catch {
    // Do not bypass the host if it declines or cannot open the link.
  }
  return false;
}
