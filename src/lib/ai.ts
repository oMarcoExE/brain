import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { addDays, toISODate } from "./dates";
import type { Category } from "./types";

const KEY_STORAGE = "brain:anthropic-key";
const MODEL = "claude-opus-5-5";

export const getApiKey = () => localStorage.getItem(KEY_STORAGE) ?? "";
export const setApiKey = (k: string) => {
  if (k.trim()) localStorage.setItem(KEY_STORAGE, k.trim());
  else localStorage.removeItem(KEY_STORAGE);
};

const OrganizedSchema = z.object({
  kind: z.enum(["nota", "tarefa", "evento"]),
  title: z.string(),
  category: z.enum(["projetos", "estudos", "conteudo", "pessoal"]),
  tags: z.array(z.string()),
  summary: z.string(),
  body: z.string(),
  links: z.array(z.string()),
  tasks: z.array(
    z.object({
      title: z.string(),
      date: z.string().nullable(),
      time: z.string().nullable(),
    }),
  ),
});

export type Organized = z.infer<typeof OrganizedSchema>;

const SYSTEM = `Você organiza as ideias soltas de uma pessoa num app de segundo cérebro.
Recebe o texto cru que ela digitou, a data de hoje e os títulos das notas que já existem.
Responda sempre em português do Brasil.

- kind: "evento" se tem dia e horário marcados (reunião, consulta); "tarefa" se é algo para fazer sem ser uma ideia a desenvolver; senão "nota".
- title: curto e claro, sem ponto final.
- category: projetos (coisas que ela está construindo), estudos (aprender, pesquisar), conteudo (vídeos, posts, roteiros) ou pessoal (saúde, casa, compras, rotina).
- tags: até 3, minúsculas, sem #.
- summary: uma frase dizendo o que você fez, ex.: "Nota em Projetos ligada a Planner".
- body: o texto da nota em markdown, reescrito de forma limpa mas fiel ao que ela disse. Quando citar uma nota que existe, escreva o título exato entre [[ ]]. Para tarefa ou evento, uma linha basta.
- links: títulos EXATOS de notas existentes que têm relação real. Nunca invente títulos.
- tasks: o que precisa ser feito. date em AAAA-MM-DD (resolva "amanhã", "sexta" etc. a partir de hoje) ou null; time em HH:MM ou null. Para kind "evento" ou "tarefa", inclua a própria ação aqui.`;

export async function organizeWithAI(raw: string, existingTitles: string[]): Promise<Organized> {
  const apiKey = getApiKey();
  if (!apiKey) throw new Error("sem-chave");
  // App de desktop pessoal: a chave fica só neste computador.
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true });
  const today = new Date();
  const response = await client.messages.parse({
    model: MODEL,
    max_tokens: 4000,
    output_config: { effort: "low", format: zodOutputFormat(OrganizedSchema) },
    system: SYSTEM,
    messages: [
      {
        role: "user",
        content:
          `Hoje: ${toISODate(today)} (${today.toLocaleDateString("pt-BR", { weekday: "long" })}).\n` +
          `Notas existentes: ${existingTitles.length ? existingTitles.map((t) => `"${t}"`).join(", ") : "nenhuma"}.\n\n` +
          `Ideia:\n${raw}`,
      },
    ],
  });
  if (response.stop_reason === "refusal") throw new Error("A IA recusou organizar este texto.");
  if (!response.parsed_output) throw new Error("A IA não devolveu um resultado válido.");
  return response.parsed_output;
}

/** Organização simples sem IA, usada quando não há chave configurada ou a chamada falha. */
export function organizeOffline(raw: string): Organized {
  const text = raw.trim();
  const lower = text.toLowerCase();
  const today = new Date();
  let date: string | null = null;
  if (/\bhoje\b/.test(lower)) date = toISODate(today);
  else if (/\bamanh[ãa]\b/.test(lower)) date = toISODate(addDays(today, 1));
  else {
    const days = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
    const alt = ["domingo", "segunda", "terca", "quarta", "quinta", "sexta", "sabado"];
    const idx = days.findIndex((d, i) => lower.includes(d) || lower.includes(alt[i]));
    if (idx >= 0) {
      const diff = (idx - today.getDay() + 7) % 7 || 7;
      date = toISODate(addDays(today, diff));
    }
  }
  const timeMatch = lower.match(/\b(\d{1,2})(?:h|:)(\d{2})?\b/);
  const time = timeMatch ? `${timeMatch[1].padStart(2, "0")}:${timeMatch[2] ?? "00"}` : null;
  const kind: Organized["kind"] = date && time ? "evento" : date ? "tarefa" : "nota";
  const category: Category = /v[íi]deo|roteiro|post|canal|youtube/.test(lower)
    ? "conteudo"
    : /estudar|aprender|curso|ler |pesquisa/.test(lower)
      ? "estudos"
      : /app|projeto|prot[óo]tipo|c[óo]digo/.test(lower)
        ? "projetos"
        : "pessoal";
  const title = text.replace(/^ideia:\s*/i, "").split(/[.\n]/)[0].slice(0, 70) || "Ideia sem título";
  return {
    kind,
    title: title.charAt(0).toUpperCase() + title.slice(1),
    category,
    tags: [],
    summary: "Organizado sem IA (configure a chave para resultados melhores)",
    body: text,
    links: [],
    tasks: kind === "nota" ? [] : [{ title: title.charAt(0).toUpperCase() + title.slice(1), date, time }],
  };
}
