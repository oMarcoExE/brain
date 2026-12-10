import { useCallback, useEffect, useMemo, useState } from "react";
import { CommandPalette, type Command } from "./components/CommandPalette";
import { BottomNav, Toast } from "./components/Common";
import { Confetti } from "./components/Confetti";
import { UpdateBanner } from "./components/UpdateBanner";
import { useUpdater } from "./lib/updater";
import { getApiKey, organizeOffline, organizeWithAI, type Organized } from "./lib/ai";
import { toISODate } from "./lib/dates";
import { SettingsContext, useSettingsState } from "./lib/settings";
import { configureSound, play } from "./lib/sound";
import { findNoteByTitle, useBrain } from "./lib/store";
import { CATEGORIES, categoryInfo, type View } from "./lib/types";
import { GraphView } from "./views/GraphView";
import { Home } from "./views/Home";
import { Notes } from "./views/Notes";
import { Planner } from "./views/Planner";
import { Settings } from "./views/Settings";

const VIEWS: View[] = ["inicio", "notas", "grafo", "planner", "ajustes"];

export default function App() {
  const settingsApi = useSettingsState();
  const { settings, accent } = settingsApi;
  const brain = useBrain();
  const updater = useUpdater();
  const [view, setView] = useState<View>("inicio");
  const [selectedNote, setSelectedNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [palette, setPalette] = useState(false);
  const [toast, setToast] = useState<{ text: string; tone: "info" | "error" } | null>(null);
  const [confetti, setConfetti] = useState(0);

  useEffect(() => configureSound({ enabled: settings.sounds, volume: settings.volume }), [settings.sounds, settings.volume]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4200);
    return () => clearTimeout(t);
  }, [toast]);

  const say = (text: string, tone: "info" | "error" = "info") => setToast({ text, tone });

  const openNote = useCallback((id: string) => {
    setSelectedNote(id);
    setView("notas");
  }, []);

  const newNote = useCallback(() => {
    play("pop");
    setSelectedNote(brain.addNote({ title: "Nova nota" }).id);
    setView("notas");
  }, [brain]);

  /** Marca/desmarca tarefa; terminar a última do dia solta confete. */
  const toggleTask = (id: string) => {
    const task = brain.data.tasks.find((t) => t.id === id);
    if (!task) return;
    const done = !task.done;
    brain.updateTask(id, { done });
    if (!done) {
      play("uncheck");
      return;
    }
    const today = toISODate(new Date());
    const todays = brain.data.tasks.filter((t) => t.date === today);
    const allDone = task.date === today && todays.length > 0 && todays.every((t) => t.id === id || t.done);
    if (allDone && settings.animations) {
      play("success");
      setConfetti((c) => c + 1);
      say("Dia zerado! Todas as tarefas de hoje feitas.");
    } else {
      play("check");
    }
  };

  /** Recebe a ideia crua, organiza (IA ou modo simples) e salva notas e tarefas. */
  const capture = async (raw: string) => {
    setBusy(true);
    const titles = brain.data.notes.map((n) => n.title);
    let result: Organized;
    let byAI = false;
    let failed = false;
    try {
      if (getApiKey()) {
        result = await organizeWithAI(raw, titles);
        byAI = true;
      } else {
        result = organizeOffline(raw);
      }
    } catch (err) {
      failed = true;
      result = organizeOffline(raw);
      say(`A IA falhou (${err instanceof Error ? err.message : "erro"}). Organizei do jeito simples.`, "error");
    }

    let noteId: string | null = null;
    if (result.kind === "nota") {
      // Garante que as ligações sugeridas apareçam no corpo como [[Título]].
      const valid = result.links.filter((t) => findNoteByTitle(brain.data.notes, t));
      const missing = valid.filter((t) => !result.body.toLowerCase().includes(`[[${t.toLowerCase()}]]`));
      const body = missing.length ? `${result.body}\n\nRelacionado: ${missing.map((t) => `[[${t}]]`).join(" · ")}` : result.body;
      noteId = brain.addNote({ title: result.title, body, category: result.category, tags: result.tags }).id;
    }
    const taskIds = result.tasks.map((t) => brain.addTask({ title: t.title, date: t.date, time: t.time, category: result.category, noteId }).id);
    brain.addInbox({ raw, kind: result.kind, summary: result.summary, noteId, taskIds, byAI });
    if (failed) play("error");
    else {
      play("success");
      if (!getApiKey()) say("Sem chave da IA: organizei do jeito simples. Configure em Ajustes.");
      else say(`${result.title} · ${categoryInfo(result.category).label}`);
    }
    setBusy(false);
  };

  // Atalhos: ⌘K paleta, ⌘1..5 telas, ⌘N nova nota.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey)) return;
      const k = e.key.toLowerCase();
      if (k === "k") {
        e.preventDefault();
        play("open");
        setPalette((p) => !p);
      } else if (k === "n") {
        e.preventDefault();
        newNote();
      } else if (/^[1-5]$/.test(k)) {
        e.preventDefault();
        play("nav");
        setView(VIEWS[Number(k) - 1]);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [newNote]);

  const commands: Command[] = useMemo(
    () => [
      { id: "go-inicio", label: "Ir para Início", hint: "⌘1", run: () => setView("inicio") },
      { id: "go-notas", label: "Ir para Notas", hint: "⌘2", run: () => setView("notas") },
      { id: "go-grafo", label: "Ir para Grafo", hint: "⌘3", run: () => setView("grafo") },
      { id: "go-planner", label: "Ir para Planner", hint: "⌘4", run: () => setView("planner") },
      { id: "go-ajustes", label: "Ir para Ajustes", hint: "⌘5", run: () => setView("ajustes") },
      { id: "new-note", label: "Nova nota", hint: "⌘N", run: newNote },
      {
        id: "random",
        label: "Abrir uma nota aleatória",
        hint: "Surpresa",
        run: () => {
          const list = brain.data.notes;
          if (list.length) openNote(list[Math.floor(Math.random() * list.length)].id);
        },
      },
      {
        id: "theme",
        label: settingsApi.dark ? "Mudar para tema claro" : "Mudar para tema escuro",
        hint: "Tema",
        run: () => settingsApi.update({ theme: settingsApi.dark ? "claro" : "escuro" }),
      },
      {
        id: "sounds",
        label: settings.sounds ? "Desligar sons" : "Ligar sons",
        hint: "Som",
        run: () => settingsApi.update({ sounds: !settings.sounds }),
      },
    ],
    [brain.data.notes, newNote, openNote, settings.sounds, settingsApi],
  );

  return (
    <SettingsContext.Provider value={settingsApi}>
      <div className={view === "grafo" ? "app app-graph" : "app"}>
        {view === "inicio" && (
          <Home
            brain={brain}
            busy={busy}
            onCapture={capture}
            onOpenNote={openNote}
            onNavigate={setView}
            onPalette={() => {
              play("open");
              setPalette(true);
            }}
            onToggleTask={toggleTask}
          />
        )}
        {view === "notas" && <Notes brain={brain} selectedId={selectedNote} onSelect={setSelectedNote} />}
        {view === "grafo" && <GraphView brain={brain} onOpenNote={openNote} />}
        {view === "planner" && <Planner brain={brain} onToggleTask={toggleTask} />}
        {view === "ajustes" && <Settings brain={brain} updater={updater} onToast={(m) => say(m)} />}
        <BottomNav view={view} onChange={setView} />
        <CommandPalette
          open={palette}
          onClose={() => setPalette(false)}
          notes={brain.data.notes}
          commands={commands}
          onOpenNote={openNote}
          onCapture={(text) => {
            setView("inicio");
            void capture(text);
          }}
        />
        <UpdateBanner updater={updater} />
        <Toast message={toast?.text ?? null} tone={toast?.tone} />
        <Confetti burstKey={confetti} colors={[accent.color, ...CATEGORIES.map((c) => c.color)]} />
      </div>
    </SettingsContext.Provider>
  );
}
