import { useMemo, useState } from "react";
import { PlusIcon, SearchIcon, TrashIcon } from "../components/Icons";
import { Markdown } from "../components/Markdown";
import { play } from "../lib/sound";
import { shortDate } from "../lib/dates";
import { extractLinks, findNoteByTitle, type Brain } from "../lib/store";
import { CATEGORIES, categoryInfo, type Category } from "../lib/types";

interface Props {
  brain: Brain;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
}

export function Notes({ brain, selectedId, onSelect }: Props) {
  const { notes, tasks } = brain.data;
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState<"editar" | "ler">("editar");
  const note = notes.find((n) => n.id === selectedId) ?? null;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = [...notes].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    if (!q) return list;
    return list.filter((n) => n.title.toLowerCase().includes(q) || n.body.toLowerCase().includes(q) || n.tags.some((t) => t.includes(q)));
  }, [notes, query]);

  const outgoing = note ? extractLinks(note.body) : [];
  const backlinks = note
    ? notes.filter((n) => n.id !== note.id && extractLinks(n.body).some((t) => t.toLowerCase() === note.title.toLowerCase()))
    : [];
  const linkedTasks = note ? tasks.filter((t) => t.noteId === note.id) : [];

  const openOrCreate = (title: string) => {
    const existing = findNoteByTitle(notes, title);
    if (existing) onSelect(existing.id);
    else onSelect(brain.addNote({ title, category: note?.category ?? "pessoal" }).id);
  };

  return (
    <div className="page notes-page view-enter">
      <aside className="card notes-list">
        <div className="card-head">
          <h2>Notas</h2>
          <button className="icon-btn" aria-label="Nova nota" onClick={() => {
              play("pop");
              setMode("editar");
              onSelect(brain.addNote({ title: "Nova nota" }).id);
            }}>
            <PlusIcon />
          </button>
        </div>
        <label className="search">
          <SearchIcon />
          <span className="sr-only">Buscar notas</span>
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar notas, tags…" />
        </label>
        <ul>
          {filtered.map((n) => (
            <li key={n.id}>
              <button
                className={n.id === selectedId ? "note-row active" : "note-row"}
                onClick={() => {
                  play("tap");
                  onSelect(n.id);
                }}
              >
                <span className="dot" style={{ background: categoryInfo(n.category).color }} />
                <span className="note-row-title">{n.title}</span>
              </button>
            </li>
          ))}
          {filtered.length === 0 && <li className="muted small">Nada encontrado.</li>}
        </ul>
      </aside>

      {note ? (
        <section className="card note-editor pop-in" key={note.id}>
          <div className="note-meta">
            <select
              aria-label="Área"
              value={note.category}
              onChange={(e) => brain.updateNote(note.id, { category: e.target.value as Category })}
            >
              {CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
            <input
              aria-label="Tags"
              className="tags-input"
              value={note.tags.join(", ")}
              onChange={(e) =>
                brain.updateNote(note.id, {
                  tags: e.target.value
                    .split(",")
                    .map((t) => t.trim().replace(/^#/, ""))
                    .filter(Boolean),
                })
              }
              placeholder="tags, separadas por vírgula"
            />
            <div className="segmented" role="radiogroup" aria-label="Modo">
              {(["editar", "ler"] as const).map((m) => (
                <button
                  key={m}
                  role="radio"
                  aria-checked={mode === m}
                  className={mode === m ? "active" : ""}
                  onClick={() => {
                    play("tap");
                    setMode(m);
                  }}
                >
                  {m === "editar" ? "Editar" : "Ler"}
                </button>
              ))}
            </div>
            <button
              className="icon-btn subtle"
              aria-label="Apagar nota"
              onClick={() => {
                if (confirm(`Apagar "${note.title}"?`)) {
                  brain.deleteNote(note.id);
                  onSelect(null);
                }
              }}
            >
              <TrashIcon />
            </button>
          </div>
          <input
            aria-label="Título"
            className="note-title"
            value={note.title}
            onChange={(e) => brain.updateNote(note.id, { title: e.target.value })}
          />
          {mode === "editar" ? (
            <>
              <textarea
                aria-label="Conteúdo da nota"
                className="note-body"
                value={note.body}
                onChange={(e) => brain.updateNote(note.id, { body: e.target.value })}
                placeholder="Escreva aqui. Use [[Título de outra nota]] para criar uma ligação. Markdown funciona: # título, **negrito**, - lista."
              />
              <select
                className="link-picker"
                aria-label="Ligar a outra nota"
                value=""
                onChange={(e) => {
                  if (!e.target.value) return;
                  const sep = note.body && !note.body.endsWith("\n") ? " " : "";
                  brain.updateNote(note.id, { body: `${note.body}${sep}[[${e.target.value}]]` });
                  play("pop");
                }}
              >
                <option value="">+ Ligar a outra nota…</option>
                {notes
                  .filter((n) => n.id !== note.id && !outgoing.some((t) => t.toLowerCase() === n.title.toLowerCase()))
                  .map((n) => (
                    <option key={n.id} value={n.title}>
                      {n.title}
                    </option>
                  ))}
              </select>
            </>
          ) : (
            <Markdown text={note.body} onLink={openOrCreate} linkExists={(t) => !!findNoteByTitle(notes, t)} />
          )}
          <div className="note-links">
            <div>
              <h3>Ligações</h3>
              {outgoing.length === 0 && <p className="muted small">Escreva [[Título]] para ligar.</p>}
              {outgoing.map((t) => {
                const exists = !!findNoteByTitle(notes, t);
                return (
                  <button key={t} className={exists ? "link-pill" : "link-pill missing"} onClick={() => openOrCreate(t)}>
                    {t}
                    {!exists && " · criar"}
                  </button>
                );
              })}
            </div>
            <div>
              <h3>Citada em</h3>
              {backlinks.length === 0 && <p className="muted small">Nenhuma nota liga para esta.</p>}
              {backlinks.map((b) => (
                <button key={b.id} className="link-pill" onClick={() => onSelect(b.id)}>
                  {b.title}
                </button>
              ))}
            </div>
            <div>
              <h3>Tarefas</h3>
              {linkedTasks.length === 0 && <p className="muted small">Sem tarefas.</p>}
              {linkedTasks.map((t) => (
                <label key={t.id} className="task-line">
                  <input type="checkbox" checked={t.done} onChange={() => {
                      play(t.done ? "uncheck" : "check");
                      brain.updateTask(t.id, { done: !t.done });
                    }} />
                  <span>
                    {t.title}
                    {t.date && <span className="muted small"> · {shortDate(t.date)}</span>}
                  </span>
                </label>
              ))}
            </div>
          </div>
        </section>
      ) : (
        <section className="card note-editor empty">
          <p className="muted">Escolha uma nota ou crie uma nova.</p>
        </section>
      )}
    </div>
  );
}
