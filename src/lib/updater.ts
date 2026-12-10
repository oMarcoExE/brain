import { useCallback, useEffect, useState } from "react";

// Atualização automática via plugin do Tauri. No navegador (npm run dev) não faz nada.
const isTauri = () => typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

export type UpdateState =
  | { status: "idle" }
  | { status: "checking" }
  | { status: "none" }
  | { status: "available"; version: string; notes: string }
  | { status: "downloading"; progress: number }
  | { status: "ready" }
  | { status: "error"; message: string };

type PendingUpdate = Awaited<ReturnType<typeof import("@tauri-apps/plugin-updater").check>>;

let pending: PendingUpdate = null;

export function useUpdater() {
  const [state, setState] = useState<UpdateState>({ status: "idle" });
  const [version, setVersion] = useState<string>("");

  const check = useCallback(async (silent = false) => {
    if (!isTauri()) {
      if (!silent) setState({ status: "error", message: "Atualizações só funcionam no app instalado." });
      return;
    }
    if (!silent) setState({ status: "checking" });
    try {
      const { check: checkUpdate } = await import("@tauri-apps/plugin-updater");
      pending = await checkUpdate();
      if (pending) setState({ status: "available", version: pending.version, notes: pending.body ?? "" });
      else setState(silent ? { status: "idle" } : { status: "none" });
    } catch (e) {
      if (!silent) setState({ status: "error", message: e instanceof Error ? e.message : String(e) });
    }
  }, []);

  const install = useCallback(async () => {
    if (!pending) return;
    try {
      let total = 0;
      let got = 0;
      setState({ status: "downloading", progress: 0 });
      await pending.downloadAndInstall((ev) => {
        if (ev.event === "Started") total = ev.data.contentLength ?? 0;
        if (ev.event === "Progress") {
          got += ev.data.chunkLength;
          setState({ status: "downloading", progress: total ? got / total : 0 });
        }
      });
      setState({ status: "ready" });
      const { relaunch } = await import("@tauri-apps/plugin-process");
      await relaunch();
    } catch (e) {
      setState({ status: "error", message: e instanceof Error ? e.message : String(e) });
    }
  }, []);

  // Confere ao abrir o app e depois a cada 6 horas, sem incomodar se não houver nada.
  useEffect(() => {
    if (!isTauri()) return;
    void import("@tauri-apps/api/app").then(({ getVersion }) => getVersion().then(setVersion));
    const first = setTimeout(() => void check(true), 4000);
    const every = setInterval(() => void check(true), 6 * 60 * 60 * 1000);
    return () => {
      clearTimeout(first);
      clearInterval(every);
    };
  }, [check]);

  return { state, version, check, install, dismiss: () => setState({ status: "idle" }) };
}

export type Updater = ReturnType<typeof useUpdater>;
