import { createContext, useContext, useEffect, useState } from "react";

export type ThemeMode = "claro" | "escuro" | "sistema";

export const ACCENTS = [
  { id: "violeta", label: "Violeta", color: "#8B7CFF", ink: "#4B3FD1" },
  { id: "limao", label: "Limão", color: "#C8EE4A", ink: "#4D6300" },
  { id: "ceu", label: "Céu", color: "#5AA9FF", ink: "#1F5FB0" },
  { id: "coral", label: "Coral", color: "#FF8A65", ink: "#B0401C" },
  { id: "menta", label: "Menta", color: "#3DD6B0", ink: "#0F7A5F" },
] as const;

export type AccentId = (typeof ACCENTS)[number]["id"];

export interface Settings {
  name: string;
  theme: ThemeMode;
  accent: AccentId;
  sounds: boolean;
  volume: number; // 0..1
  animations: boolean;
  graphLabels: boolean;
}

const KEY = "brain:settings:v1";

const DEFAULTS: Settings = {
  name: "Marco",
  theme: "claro",
  accent: "violeta",
  sounds: true,
  volume: 0.5,
  animations: true,
  graphLabels: true,
};

function load(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...DEFAULTS, ...(JSON.parse(raw) as Partial<Settings>) };
  } catch {
    // ignora configurações corrompidas
  }
  return DEFAULTS;
}

export function useSettingsState() {
  const [settings, setSettings] = useState<Settings>(load);
  const [systemDark, setSystemDark] = useState(() => window.matchMedia("(prefers-color-scheme: dark)").matches);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const on = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(settings));
  }, [settings]);

  const dark = settings.theme === "escuro" || (settings.theme === "sistema" && systemDark);
  const accent = ACCENTS.find((a) => a.id === settings.accent) ?? ACCENTS[0];

  // Aplica tema e cor no documento inteiro via variáveis CSS.
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = dark ? "dark" : "light";
    root.dataset.motion = settings.animations ? "on" : "off";
    root.style.setProperty("--accent", accent.color);
    root.style.setProperty("--accent-ink", dark ? accent.color : accent.ink);
  }, [dark, accent, settings.animations]);

  const update = (patch: Partial<Settings>) => setSettings((s) => ({ ...s, ...patch }));
  return { settings, update, dark, accent };
}

export type SettingsApi = ReturnType<typeof useSettingsState>;

export const SettingsContext = createContext<SettingsApi | null>(null);

export const useSettings = () => {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error("SettingsContext ausente");
  return ctx;
};
