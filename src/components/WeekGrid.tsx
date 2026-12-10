import { toISODate, weekDays, weekdayShort } from "../lib/dates";
import { categoryInfo, type Task } from "../lib/types";

interface Props {
  monday: Date;
  tasks: Task[];
  onToggle?: (id: string) => void;
  onDelete?: (id: string) => void;
  onAddForDay?: (date: string) => void;
  compact?: boolean;
}

const byTime = (a: Task, b: Task) => (a.time ?? "99").localeCompare(b.time ?? "99") || a.createdAt.localeCompare(b.createdAt);

export function WeekGrid({ monday, tasks, onToggle, onDelete, onAddForDay, compact = false }: Props) {
  const today = toISODate(new Date());
  return (
    <div className="week-scroll">
      <div className={compact ? "week-grid compact" : "week-grid"}>
        {weekDays(monday).map((d) => {
          const iso = toISODate(d);
          const dayTasks = tasks.filter((t) => t.date === iso).sort(byTime);
          const isToday = iso === today;
          return (
            <div key={iso} className={isToday ? "week-day today" : "week-day"}>
              <div className="week-day-head">
                <span>
                  {weekdayShort(d)} {d.getDate()}
                  {isToday ? " · HOJE" : ""}
                </span>
                {onAddForDay && (
                  <button className="icon-btn-sm" aria-label={`Adicionar tarefa em ${iso}`} onClick={() => onAddForDay(iso)}>
                    +
                  </button>
                )}
              </div>
              {dayTasks.length === 0 && <div className="week-empty">Livre</div>}
              {dayTasks.map((t) => {
                const info = categoryInfo(t.category);
                const isEvent = !!t.time;
                return (
                  <div
                    key={t.id}
                    className={`week-task ${t.done ? "done" : ""} ${isEvent ? "event" : ""}`}
                    style={isEvent ? { borderColor: info.color } : { background: isToday ? info.color : info.soft }}
                  >
                    <label className="week-task-main">
                      {onToggle && <input type="checkbox" checked={t.done} onChange={() => onToggle(t.id)} />}
                      <span>
                        {t.title}
                        {t.time && <span className="week-task-time">{t.time}</span>}
                      </span>
                    </label>
                    {onDelete && (
                      <button className="icon-btn-sm subtle" aria-label={`Apagar ${t.title}`} onClick={() => onDelete(t.id)}>
                        ×
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}
