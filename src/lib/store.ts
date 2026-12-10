import { useCallback, useEffect, useState } from "react";
import type { BrainData, Category, InboxItem, Note, Task } from "./types";

const STORAGE_KEY = "brain:data:v1";

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

const now = () => new Date().toISOString();

function seed(): BrainData {
  const t = now();
  const welcome: Note = {
    id: uid(),
    title: "Bem-vindo ao Brain",
    body:
      "Digite qualquer ideia na caixa do topo da tela Início. A IA transforma em nota, tarefa ou evento.\n\n" +
      "Para ligar notas, escreva o título entre colchetes duplos, como [[Como a IA organiza]] ou [[Planner]]. " +
      "As ligações aparecem no grafo.",
    category: "projetos",
    tags: ["comece-aqui"],
    createdAt: t,
    updatedAt: t,
  };
  const ai: Note = {
    id: uid(),
    title: "Como a IA organiza",
    body:
      "Cada ideia recebe um título, uma área (Projetos, Estudos, Conteúdo ou Pessoal), tags e ligações com notas que já existem. " +
      "Se a ideia tiver algo para fazer, a IA cria a tarefa no [[Planner]].\n\nA chave da API fica nas configurações (ícone de engrenagem).",
    category: "projetos",
    tags: ["ia"],
    createdAt: t,
    updatedAt: t,
  };
  const planner: Note = {
    id: uid(),
    title: "Planner",
    body: "A semana fica na tela Planner. Tarefas com horário aparecem como eventos. Volte para [[Bem-vindo ao Brain]].",
    category: "projetos",
    tags: ["planner"],
    createdAt: t,
    updatedAt: t,
  };
  return { notes: [welcome, ai, planner], tasks: [], inbox: [] };
}

function load(): BrainData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<BrainData>;
      return { notes: parsed.notes ?? [], tasks: parsed.tasks ?? [], inbox: parsed.inbox ?? [] };
    }
  } catch {
    // dado corrompido: começa do zero em vez de travar o app
  }
  return seed();
}

/** Ligações [[Título]] escritas no corpo de uma nota. */
export const extractLinks = (body: string) => {
  const out = new Set<string>();
  for (const m of body.matchAll(/\[\[([^\]]+)\]\]/g)) out.add(m[1].trim());
  return [...out];
};

const norm = (s: string) => s.trim().toLowerCase();

export const findNoteByTitle = (notes: Note[], title: string) => notes.find((n) => norm(n.title) === norm(title));

export interface GraphEdge {
  source: string;
  target: string;
}

export const buildEdges = (notes: Note[]): GraphEdge[] => {
  const edges: GraphEdge[] = [];
  const seen = new Set<string>();
  for (const n of notes) {
    for (const title of extractLinks(n.body)) {
      const target = findNoteByTitle(notes, title);
      if (!target || target.id === n.id) continue;
      const key = [n.id, target.id].sort().join("|");
      if (seen.has(key)) continue;
      seen.add(key);
      edges.push({ source: n.id, target: target.id });
    }
  }
  return edges;
};

export function useBrain() {
  const [data, setData] = useState<BrainData>(load);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }, [data]);

  const addNote = useCallback((partial: Partial<Note> & { title: string }) => {
    const t = now();
    const note: Note = { id: uid(), body: "", category: "pessoal", tags: [], createdAt: t, updatedAt: t, ...partial };
    setData((d) => ({ ...d, notes: [note, ...d.notes] }));
    return note;
  }, []);

  const updateNote = useCallback((id: string, patch: Partial<Note>) => {
    setData((d) => ({
      ...d,
      notes: d.notes.map((n) => (n.id === id ? { ...n, ...patch, updatedAt: now() } : n)),
    }));
  }, []);

  const deleteNote = useCallback((id: string) => {
    setData((d) => ({
      ...d,
      notes: d.notes.filter((n) => n.id !== id),
      tasks: d.tasks.map((t) => (t.noteId === id ? { ...t, noteId: null } : t)),
    }));
  }, []);

  const addTask = useCallback((partial: Partial<Task> & { title: string }) => {
    const task: Task = {
      id: uid(),
      date: null,
      time: null,
      category: "pessoal" as Category,
      noteId: null,
      done: false,
      createdAt: now(),
      ...partial,
    };
    setData((d) => ({ ...d, tasks: [...d.tasks, task] }));
    return task;
  }, []);

  const updateTask = useCallback((id: string, patch: Partial<Task>) => {
    setData((d) => ({ ...d, tasks: d.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)) }));
  }, []);

  const deleteTask = useCallback((id: string) => {
    setData((d) => ({ ...d, tasks: d.tasks.filter((t) => t.id !== id) }));
  }, []);

  const addInbox = useCallback((item: Omit<InboxItem, "id" | "createdAt">) => {
    setData((d) => ({ ...d, inbox: [{ ...item, id: uid(), createdAt: now() }, ...d.inbox].slice(0, 50) }));
  }, []);

  const replaceAll = useCallback((next: BrainData) => setData(next), []);
  const resetAll = useCallback(() => setData(seed()), []);

  return { data, addNote, updateNote, deleteNote, addTask, updateTask, deleteTask, addInbox, replaceAll, resetAll };
}

export type Brain = ReturnType<typeof useBrain>;
