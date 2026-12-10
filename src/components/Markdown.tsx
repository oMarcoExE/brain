import { Fragment, type ReactNode } from "react";

// Renderizador markdown pequeno e seguro (sem HTML cru): títulos, listas, citações,
// negrito, itálico, código, tarefas [ ] e ligações [[Título]] clicáveis.

interface Props {
  text: string;
  onLink: (title: string) => void;
  linkExists: (title: string) => boolean;
}

function inline(text: string, onLink: Props["onLink"], linkExists: Props["linkExists"], keyBase: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(\[\[([^\]]+)\]\]|\*\*([^*]+)\*\*|\*([^*]+)\*|`([^`]+)`)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const k = `${keyBase}-${i++}`;
    if (m[2]) {
      const title = m[2].trim();
      out.push(
        <button key={k} className={linkExists(title) ? "md-link" : "md-link missing"} onClick={() => onLink(title)}>
          {title}
        </button>,
      );
    } else if (m[3]) out.push(<strong key={k}>{m[3]}</strong>);
    else if (m[4]) out.push(<em key={k}>{m[4]}</em>);
    else if (m[5]) out.push(<code key={k}>{m[5]}</code>);
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function Markdown({ text, onLink, linkExists }: Props) {
  const lines = text.split("\n");
  const blocks: ReactNode[] = [];
  let list: ReactNode[] = [];
  const flush = (key: string) => {
    if (list.length) {
      blocks.push(<ul key={key}>{list}</ul>);
      list = [];
    }
  };
  lines.forEach((line, idx) => {
    const k = `l${idx}`;
    const trimmed = line.trim();
    const item = trimmed.match(/^[-*]\s+(\[( |x)\]\s+)?(.*)$/i);
    if (item) {
      const checkbox = item[1] ? <input type="checkbox" checked={item[2].toLowerCase() === "x"} readOnly /> : null;
      list.push(
        <li key={k} className={checkbox ? "md-task" : undefined}>
          {checkbox}
          <span>{inline(item[3], onLink, linkExists, k)}</span>
        </li>,
      );
      return;
    }
    flush(`ul${idx}`);
    if (!trimmed) return;
    const h = trimmed.match(/^(#{1,3})\s+(.*)$/);
    if (h) {
      const content = inline(h[2], onLink, linkExists, k);
      blocks.push(h[1].length === 1 ? <h2 key={k}>{content}</h2> : h[1].length === 2 ? <h3 key={k}>{content}</h3> : <h4 key={k}>{content}</h4>);
      return;
    }
    if (trimmed.startsWith(">")) {
      blocks.push(<blockquote key={k}>{inline(trimmed.replace(/^>\s?/, ""), onLink, linkExists, k)}</blockquote>);
      return;
    }
    blocks.push(<p key={k}>{inline(line, onLink, linkExists, k)}</p>);
  });
  flush("ul-end");
  return <div className="markdown">{blocks.length ? blocks.map((b, i) => <Fragment key={i}>{b}</Fragment>) : <p className="muted">Nota vazia.</p>}</div>;
}
