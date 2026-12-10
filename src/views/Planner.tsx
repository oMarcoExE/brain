import { useState } from "react";
import { ChevronLeft, ChevronRight } from "../components/Icons";
import { WeekGrid } from "../components/WeekGrid";
import { addDays, startOfWeek, toISODate, weekLabel } from "../lib/dates";
import { play } from "../lib/sound";
import type { Brain } from "../lib/store";
import { CATEGORIES, type Category } from "../lib/types";

export function Planner({ brain, onToggleTask }: { brain: Brain; onToggleTask: (id: string) => void }) {
  const { tasks } = brain.data;
  const [monday, setMonday] = useState(() => startOfWeek(new Date()));
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(toISODate(new Date()));
  const [time, setTime] = useState("");
  const [category, setCategory] = useState<Category>("pessoal");
  const undated = tasks.filter((t) => !t.date && !t.done);

  const add = () => {
    if (!title.trim()) return;
    brain.addTask({ title: title.trim(), date: date || null, time: time || null, category });
    play("pop");
    setTitle("");
    setTime("");
  };

  return (
    <div className="page view-enter">
      <header className="page-header">
        <div>
          <span className="eyebrow">Planner</span>
          <h1>Semana · {weekLabel(monday)}</h1>
        </div>
        <div className="week-nav">
          <button className="icon-btn" aria-label="Semana anterior" onClick={() => {
              play("nav");
              setMonday((m) => addDays(m, -7));
            }}>
            <ChevronLeft />
          </button>
          <button className="btn btn-ghost" onClick={() => setMonday(startOfWeek(new Date()))}>
            Hoje
          </button>
          <button className="icon-btn" aria-label="Próxima semana" onClick={() => {
              play("nav");
              setMonday((m) => addDays(m, 7));
            }}>
            <ChevronRight />
          </button>
        </div>
      </header>

      <form
        className="card add-task"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <label className="field grow">
          <span>Tarefa ou evento</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex.: Gravar vídeo" />
        </label>
        <label className="field">
          <span>Dia</span>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <label className="field">
          <span>Horário (opcional)</span>
          <input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
        </label>
        <label className="field">
          <span>Área</span>
          <select value={category} onChange={(e) => setCategory(e.target.value as Category)}>
            {CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="btn btn-dark" disabled={!title.trim()}>
          Adicionar
        </button>
      </form>

      <section className="card">
        <WeekGrid
          monday={monday}
          tasks={tasks}
          onToggle={onToggleTask}
          onDelete={(id) => {
            play("whoosh");
            brain.deleteTask(id);
          }}
          onAddForDay={(d) => {
            setDate(d);
            document.querySelector<HTMLInputElement>(".add-task input")?.focus();
          }}
        />
      </section>

      {undated.length > 0 && (
        <section className="card">
          <h2>Sem data</h2>
          <ul className="undated">
            {undated.map((t) => (
              <li key={t.id}>
                <label className="task-line">
                  <input type="checkbox" checked={t.done} onChange={() => onToggleTask(t.id)} />
                  <span>{t.title}</span>
                </label>
                <input
                  type="date"
                  aria-label={`Dia para ${t.title}`}
                  onChange={(e) => brain.updateTask(t.id, { date: e.target.value || null })}
                />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
