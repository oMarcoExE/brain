import { useState } from "react";
import { play } from "../lib/sound";
import { CATEGORIES, type Category, type View } from "../lib/types";
import { SparkIcon } from "./Icons";

const NAV: { id: View; label: string; key: string }[] = [
  { id: "inicio", label: "Início", key: "1" },
  { id: "notas", label: "Notas", key: "2" },
  { id: "grafo", label: "Grafo", key: "3" },
  { id: "planner", label: "Planner", key: "4" },
  { id: "ajustes", label: "Ajustes", key: "5" },
];

export function BottomNav({ view, onChange }: { view: View; onChange: (v: View) => void }) {
  const index = NAV.findIndex((n) => n.id === view);
  return (
    <nav className="bottom-nav" aria-label="Seções">
      <span className="bottom-nav-pill" style={{ transform: `translateX(${index * 100}%)` }} aria-hidden="true" />
      {NAV.map((n) => (
        <button
          key={n.id}
          className={view === n.id ? "bottom-nav-item active" : "bottom-nav-item"}
          aria-current={view === n.id ? "page" : undefined}
          title={`${n.label} (⌘${n.key})`}
          onClick={() => {
            if (n.id !== view) play("nav");
            onChange(n.id);
          }}
        >
          {n.label}
        </button>
      ))}
    </nav>
  );
}

export function CategoryChips({ hidden, onToggle, dark = false }: { hidden?: Set<Category>; onToggle?: (c: Category) => void; dark?: boolean }) {
  return (
    <div className="chips">
      {CATEGORIES.map((c) => {
        const off = hidden?.has(c.id);
        return (
          <button
            key={c.id}
            className={`chip ${dark ? "chip-dark" : ""} ${off ? "chip-off" : ""}`}
            onClick={() => {
              play("tap");
              onToggle?.(c.id);
            }}
            aria-pressed={onToggle ? !off : undefined}
            disabled={!onToggle}
          >
            <span className="dot" style={{ background: c.color }} />
            {c.label}
          </button>
        );
      })}
    </div>
  );
}

export function CaptureBar({ busy, onSubmit }: { busy: boolean; onSubmit: (text: string) => void }) {
  const [text, setText] = useState("");
  const submit = () => {
    if (!text.trim() || busy) return;
    play("capture");
    onSubmit(text);
    setText("");
  };
  return (
    <form
      className={busy ? "capture busy" : "capture"}
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <label className="sr-only" htmlFor="capture-input">
        Nova ideia
      </label>
      <span className="capture-icon">
        <SparkIcon />
      </span>
      <input
        id="capture-input"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={busy ? "A IA está organizando…" : "Despeje uma ideia, a IA organiza…"}
        autoComplete="off"
      />
      <button type="submit" className="btn btn-accent" disabled={busy || !text.trim()}>
        {busy ? <span className="spinner" aria-label="Organizando" /> : "Organizar"}
      </button>
    </form>
  );
}

export function Toast({ message, tone = "info" }: { message: string | null; tone?: "info" | "error" }) {
  if (!message) return null;
  return (
    <div className={`toast toast-${tone}`} role="status" key={message}>
      {message}
    </div>
  );
}
