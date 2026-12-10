import { useMemo, useState } from "react";
import { CategoryChips } from "../components/Common";
import { SearchIcon } from "../components/Icons";
import { DEFAULT_PHYSICS, LiveGraph, type Physics } from "../components/LiveGraph";
import { useSettings } from "../lib/settings";
import { play } from "../lib/sound";
import { buildEdges, extractLinks, type Brain } from "../lib/store";
import { categoryInfo, type Category } from "../lib/types";

interface Props {
  brain: Brain;
  onOpenNote: (id: string) => void;
}

const PRESETS: { id: string; label: string; physics: Physics }[] = [
  { id: "calmo", label: "Calmo", physics: DEFAULT_PHYSICS },
  { id: "galaxia", label: "Galáxia", physics: { repulsion: 520, distance: 140, gravity: 0.03 } },
  { id: "cacho", label: "Cacho", physics: { repulsion: 90, distance: 45, gravity: 0.14 } },
];

export function GraphView({ brain, onOpenNote }: Props) {
  const { settings, accent, update } = useSettings();
  const { notes } = brain.data;
  const edges = useMemo(() => buildEdges(notes), [notes]);
  const [hidden, setHidden] = useState<Set<Category>>(new Set());
  const [selected, setSelected] = useState<string | null>(null);
  const [physics, setPhysics] = useState<Physics>(DEFAULT_PHYSICS);
  const [shakeKey, setShakeKey] = useState(0);
  const [fitKey, setFitKey] = useState(0);
  const [query, setQuery] = useState("");
  const [focusId, setFocusId] = useState<string | null>(null);
  const [panel, setPanel] = useState(false);
  const note = notes.find((n) => n.id === selected) ?? null;

  const orphans = notes.filter((n) => !edges.some((e) => e.source === n.id || e.target === n.id)).length;

  const toggle = (c: Category) =>
    setHidden((h) => {
      const next = new Set(h);
      if (next.has(c)) next.delete(c);
      else next.add(c);
      return next;
    });

  const search = (q: string) => {
    setQuery(q);
    const found = q.trim() ? notes.find((n) => n.title.toLowerCase().includes(q.trim().toLowerCase())) : null;
    if (found) {
      setFocusId(found.id);
      setSelected(found.id);
    }
  };

  return (
    <div className="graph-page view-enter">
      <header className="graph-page-header">
        <div className="graph-title">
          <h1>Grafo</h1>
          <span className="graph-stats">
            {notes.length} notas · {edges.length} ligações{orphans ? ` · ${orphans} soltas` : ""}
          </span>
        </div>
        <CategoryChips dark hidden={hidden} onToggle={toggle} />
      </header>

      <div className="graph-page-canvas">
        <LiveGraph
          notes={notes}
          edges={edges}
          mode="full"
          accent={accent.color}
          animate={settings.animations}
          showLabels={settings.graphLabels}
          selectedId={selected}
          focusId={focusId}
          onSelect={(id) => {
            if (id) play("tap");
            setSelected(id);
          }}
          onOpen={(id) => {
            play("open");
            onOpenNote(id);
          }}
          onNodeDrop={() => play("pop")}
          hiddenCategories={hidden}
          physics={physics}
          shakeKey={shakeKey}
          fitKey={fitKey}
        />
      </div>

      <div className="graph-toolbar">
        <label className="graph-search">
          <SearchIcon />
          <span className="sr-only">Achar nota no grafo</span>
          <input value={query} onChange={(e) => search(e.target.value)} placeholder="Achar nota…" />
        </label>
        <button
          className="btn btn-ghost-dark"
          onClick={() => {
            play("whoosh");
            setShakeKey((k) => k + 1);
          }}
        >
          Chacoalhar
        </button>
        <button
          className="btn btn-ghost-dark"
          onClick={() => {
            play("tap");
            setFitKey((k) => k + 1);
          }}
        >
          Centralizar
        </button>
        <button className={panel ? "btn btn-accent" : "btn btn-ghost-dark"} aria-expanded={panel} onClick={() => setPanel((p) => !p)}>
          Física
        </button>
      </div>

      {panel && (
        <div className="physics-panel">
          <div className="segmented segmented-dark" role="radiogroup" aria-label="Estilo">
            {PRESETS.map((p) => (
              <button
                key={p.id}
                role="radio"
                aria-checked={physics === p.physics}
                className={physics === p.physics ? "active" : ""}
                onClick={() => {
                  play("pop");
                  setPhysics(p.physics);
                }}
              >
                {p.label}
              </button>
            ))}
          </div>
          <label className="slider">
            <span>Repulsão</span>
            <input type="range" min={30} max={800} value={physics.repulsion} onChange={(e) => setPhysics({ ...physics, repulsion: Number(e.target.value) })} />
          </label>
          <label className="slider">
            <span>Distância das ligações</span>
            <input type="range" min={20} max={240} value={physics.distance} onChange={(e) => setPhysics({ ...physics, distance: Number(e.target.value) })} />
          </label>
          <label className="slider">
            <span>Gravidade</span>
            <input
              type="range"
              min={0}
              max={0.3}
              step={0.01}
              value={physics.gravity}
              onChange={(e) => setPhysics({ ...physics, gravity: Number(e.target.value) })}
            />
          </label>
          <label className="toggle toggle-dark">
            <input type="checkbox" checked={settings.graphLabels} onChange={(e) => update({ graphLabels: e.target.checked })} />
            <span className="toggle-track" aria-hidden="true" />
            <span>Nomes</span>
          </label>
          <p className="graph-hint">Arraste um nó para prender. Alt+clique solta. Clique duplo abre a nota.</p>
        </div>
      )}

      {note && (
        <article className="graph-card pop-in" key={note.id}>
          <span className="graph-card-cat">
            <span className="dot" style={{ background: categoryInfo(note.category).color }} />
            {categoryInfo(note.category).label}
          </span>
          <h2>{note.title}</h2>
          <p>{note.body.replace(/\[\[([^\]]+)\]\]/g, "$1").slice(0, 220) || "Nota vazia."}</p>
          {extractLinks(note.body).length > 0 && <p className="graph-card-links">Ligada a {extractLinks(note.body).join(", ")}</p>}
          <div className="graph-card-actions">
            <button
              className="btn btn-accent"
              onClick={() => {
                play("open");
                onOpenNote(note.id);
              }}
            >
              Abrir nota
            </button>
            <button className="btn btn-ghost-dark" onClick={() => setSelected(null)}>
              Fechar
            </button>
          </div>
        </article>
      )}
    </div>
  );
}
