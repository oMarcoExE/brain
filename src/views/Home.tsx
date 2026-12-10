import { useMemo } from "react";
import { CaptureBar, CategoryChips } from "../components/Common";
import { GearIcon, SearchIcon } from "../components/Icons";
import { LiveGraph } from "../components/LiveGraph";
import { WeekGrid } from "../components/WeekGrid";
import { greeting, longDate, startOfWeek, toISODate, weekLabel } from "../lib/dates";
import { useSettings } from "../lib/settings";
import { play } from "../lib/sound";
import { buildEdges, type Brain } from "../lib/store";
import { categoryInfo, type View } from "../lib/types";

interface Props {
  brain: Brain;
  busy: boolean;
  onCapture: (text: string) => void;
  onOpenNote: (id: string) => void;
  onNavigate: (v: View) => void;
  onPalette: () => void;
  onToggleTask: (id: string) => void;
}

const KIND_LABEL = { nota: "Nota", tarefa: "Tarefa", evento: "Evento" } as const;
const KIND_CLASS = { nota: "kind-nota", tarefa: "kind-tarefa", evento: "kind-evento" } as const;

export function Home({ brain, busy, onCapture, onOpenNote, onNavigate, onPalette, onToggleTask }: Props) {
  const { settings, accent } = useSettings();
  const { notes, tasks, inbox } = brain.data;
  const now = new Date();
  const today = toISODate(now);
  const monday = startOfWeek(now);
  const edges = useMemo(() => buildEdges(notes), [notes]);

  const todays = tasks.filter((t) => t.date === today);
  const doneToday = todays.filter((t) => t.done).length;
  const progress = todays.length ? doneToday / todays.length : 0;

  // "Do fundo da memória": uma nota antiga diferente a cada dia.
  const resurfaced = useMemo(() => {
    const old = [...notes].sort((a, b) => a.updatedAt.localeCompare(b.updatedAt)).slice(0, Math.max(3, Math.ceil(notes.length / 2)));
    if (!old.length) return null;
    const dayNumber = Math.floor(Date.now() / 86400000);
    return old[dayNumber % old.length];
  }, [notes]);

  return (
    <div className="page view-enter">
      <header className="page-header">
        <div>
          <span className="eyebrow">{longDate(now)}</span>
          <h1>
            {greeting(now)}
            {settings.name.trim() ? `, ${settings.name.trim()}` : ""}
          </h1>
        </div>
        <div className="header-actions">
          <button className="palette-trigger" onClick={onPalette}>
            <SearchIcon />
            <span>Buscar ou capturar</span>
            <kbd>⌘ K</kbd>
          </button>
          <button
            className="icon-btn"
            aria-label="Ajustes"
            onClick={() => {
              play("nav");
              onNavigate("ajustes");
            }}
          >
            <GearIcon />
          </button>
        </div>
      </header>

      <section className="hero rise" style={{ animationDelay: "40ms" }}>
        <div className="hero-graph">
          <LiveGraph
            notes={notes}
            edges={edges}
            mode="hero"
            accent={accent.color}
            animate={settings.animations}
            showLabels={settings.graphLabels}
            onOpen={onOpenNote}
            onSelect={(id) => id && play("tap")}
            ariaLabel="Grafo das suas notas"
          />
        </div>
        <div className="hero-content">
          <span className="eyebrow eyebrow-dark">Segundo cérebro · {notes.length} notas</span>
          <h2>Tudo que você pensou, ligado.</h2>
          <CategoryChips dark />
          <div className="hero-capture">
            <CaptureBar busy={busy} onSubmit={onCapture} />
          </div>
        </div>
      </section>

      <div className="row">
        <section className="card card-week rise" style={{ animationDelay: "120ms" }}>
          <div className="card-head">
            <h2>Semana · {weekLabel(monday)}</h2>
            <div className="today-progress" title={`${doneToday} de ${todays.length} feitas hoje`}>
              {todays.length > 0 && (
                <>
                  <svg width="28" height="28" viewBox="0 0 36 36" aria-hidden="true">
                    <circle cx="18" cy="18" r="14" className="ring-bg" />
                    <circle cx="18" cy="18" r="14" className="ring-fg" strokeDasharray={`${progress * 88} 88`} transform="rotate(-90 18 18)" />
                  </svg>
                  <span>
                    Hoje {doneToday}/{todays.length}
                  </span>
                </>
              )}
              <button className="link-btn" onClick={() => onNavigate("planner")}>
                Abrir planner
              </button>
            </div>
          </div>
          <WeekGrid monday={monday} tasks={tasks} compact onToggle={onToggleTask} />
        </section>

        <div className="stack">
          <section className="card card-inbox rise" style={{ animationDelay: "180ms" }}>
            <h2>Organizado pela IA</h2>
            {inbox.length === 0 && <p className="muted">O que você digitar no topo aparece aqui, já organizado.</p>}
            <ul className="inbox-list">
              {inbox.slice(0, 5).map((item, i) => (
                <li key={item.id} className="rise" style={{ animationDelay: `${220 + i * 40}ms` }}>
                  <button className="inbox-item" onClick={() => (item.noteId ? onOpenNote(item.noteId) : onNavigate("planner"))}>
                    <span className="inbox-raw">{item.raw}</span>
                    <span className={`inbox-kind ${KIND_CLASS[item.kind]}`}>{KIND_LABEL[item.kind]}</span>
                    <span className="inbox-summary">{item.summary}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>

          {resurfaced && (
            <section className="card card-memory rise" style={{ animationDelay: "240ms" }}>
              <span className="eyebrow">Do fundo da memória</span>
              <button className="memory-note" onClick={() => onOpenNote(resurfaced.id)}>
                <span className="dot" style={{ background: categoryInfo(resurfaced.category).color }} />
                <span>
                  <strong>{resurfaced.title}</strong>
                  <span className="memory-excerpt">{resurfaced.body.replace(/\[\[([^\]]+)\]\]/g, "$1").slice(0, 110) || "Nota vazia"}</span>
                </span>
              </button>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
