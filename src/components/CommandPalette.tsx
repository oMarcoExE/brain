import { useEffect, useMemo, useRef, useState } from "react";
import { play } from "../lib/sound";
import { categoryInfo, type Note } from "../lib/types";

export interface Command {
  id: string;
  label: string;
  hint?: string;
  run: () => void;
}

interface Props {
  open: boolean;
  onClose: () => void;
  notes: Note[];
  commands: Command[];
  onOpenNote: (id: string) => void;
  onCapture: (text: string) => void;
}

// Paleta ⌘K: busca notas, roda ações e, se nada combinar, captura o texto como ideia.
export function CommandPalette({ open, onClose, notes, commands, onOpenNote, onCapture }: Props) {
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQ("");
      setActive(0);
      setTimeout(() => input.current?.focus(), 10);
    }
  }, [open]);

  const items = useMemo(() => {
    const query = q.trim().toLowerCase();
    const cmd = commands
      .filter((c) => !query || c.label.toLowerCase().includes(query))
      .map((c) => ({ key: c.id, label: c.label, hint: c.hint ?? "Ação", color: undefined as string | undefined, run: c.run }));
    const found = notes
      .filter((n) => query && (n.title.toLowerCase().includes(query) || n.body.toLowerCase().includes(query)))
      .slice(0, 8)
      .map((n) => ({ key: n.id, label: n.title, hint: "Nota", color: categoryInfo(n.category).color, run: () => onOpenNote(n.id) }));
    const capture = query
      ? [{ key: "__capture", label: `Organizar como ideia: “${q.trim()}”`, hint: "Enter", color: undefined, run: () => onCapture(q.trim()) }]
      : [];
    return [...found, ...cmd, ...capture];
  }, [q, notes, commands, onOpenNote, onCapture]);

  if (!open) return null;

  const runItem = (i: number) => {
    const it = items[i];
    if (!it) return;
    play("open");
    onClose();
    it.run();
  };

  return (
    <div className="modal-backdrop palette-backdrop" onClick={onClose}>
      <div className="palette" role="dialog" aria-modal="true" aria-label="Paleta de comandos" onClick={(e) => e.stopPropagation()}>
        <input
          ref={input}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setActive(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") onClose();
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActive((a) => Math.min(a + 1, items.length - 1));
            }
            if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((a) => Math.max(a - 1, 0));
            }
            if (e.key === "Enter") runItem(active);
          }}
          placeholder="Buscar notas, ir para uma tela ou digitar uma ideia…"
          aria-label="Comando ou busca"
        />
        <ul>
          {items.map((it, i) => (
            <li key={it.key}>
              <button className={i === active ? "palette-item active" : "palette-item"} onMouseEnter={() => setActive(i)} onClick={() => runItem(i)}>
                {it.color && <span className="dot" style={{ background: it.color }} />}
                <span className="palette-label">{it.label}</span>
                <span className="palette-hint">{it.hint}</span>
              </button>
            </li>
          ))}
          {items.length === 0 && <li className="palette-empty">Digite para buscar ou criar.</li>}
        </ul>
      </div>
    </div>
  );
}
