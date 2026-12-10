export type Category = "projetos" | "estudos" | "conteudo" | "pessoal";

export const CATEGORIES: { id: Category; label: string; color: string; soft: string }[] = [
  { id: "projetos", label: "Projetos", color: "#8B7CFF", soft: "#ECE9FF" },
  { id: "estudos", label: "Estudos", color: "#5AA9FF", soft: "#E3EFFF" },
  { id: "conteudo", label: "Conteúdo", color: "#FF9F5A", soft: "#FFEBDC" },
  { id: "pessoal", label: "Pessoal", color: "#3DD6B0", soft: "#DDF6EE" },
];

export const categoryInfo = (c: Category) => CATEGORIES.find((x) => x.id === c) ?? CATEGORIES[3];

export interface Note {
  id: string;
  title: string;
  body: string; // markdown; [[Título]] cria ligação
  category: Category;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface Task {
  id: string;
  title: string;
  date: string | null; // AAAA-MM-DD
  time: string | null; // HH:MM; com horário vira evento
  category: Category;
  noteId: string | null;
  done: boolean;
  createdAt: string;
}

// Registro do que a IA fez com cada ideia digitada.
export interface InboxItem {
  id: string;
  raw: string;
  kind: "nota" | "tarefa" | "evento";
  summary: string;
  noteId: string | null;
  taskIds: string[];
  byAI: boolean;
  createdAt: string;
}

export interface BrainData {
  notes: Note[];
  tasks: Task[];
  inbox: InboxItem[];
}

export type View = "inicio" | "notas" | "grafo" | "planner" | "ajustes";
