import { useEffect, useRef } from "react";
import {
  forceCollide,
  forceLink,
  forceManyBody,
  forceSimulation,
  forceX,
  forceY,
  type Simulation,
  type SimulationLinkDatum,
  type SimulationNodeDatum,
} from "d3-force";
import type { GraphEdge } from "../lib/store";
import { categoryInfo, type Category, type Note } from "../lib/types";

interface GNode extends SimulationNodeDatum {
  id: string;
  title: string;
  category: Category;
  degree: number;
  born: number;
  seed: number;
}
type GLink = SimulationLinkDatum<GNode> & { key: string };

export interface Physics {
  repulsion: number; // força de repulsão (positiva)
  distance: number; // tamanho das ligações
  gravity: number; // puxão para o centro
}

export const DEFAULT_PHYSICS: Physics = { repulsion: 260, distance: 90, gravity: 0.06 };

interface Props {
  notes: Note[];
  edges: GraphEdge[];
  mode?: "hero" | "full";
  selectedId?: string | null;
  focusId?: string | null;
  onSelect?: (id: string | null) => void;
  onOpen?: (id: string) => void;
  hiddenCategories?: Set<Category>;
  physics?: Physics;
  showLabels?: boolean;
  animate?: boolean;
  accent: string;
  /** Mude o número para dar um "chacoalhão" na física. */
  shakeKey?: number;
  /** Mude o número para reenquadrar o grafo. */
  fitKey?: number;
  onNodeDrop?: () => void;
  ariaLabel?: string;
}

const easeOutBack = (x: number) => 1 + 2.70158 * Math.pow(x - 1, 3) + 1.70158 * Math.pow(x - 1, 2);
const radius = (n: GNode) => Math.min(6 + n.degree * 2.2, 18);
const hash = (s: string) => {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return (Math.abs(h) % 1000) / 1000;
};

export function LiveGraph(props: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  // Props mais recentes, lidas pelo loop de desenho sem recriar a simulação.
  const live = useRef(props);
  live.current = props;

  const sim = useRef<Simulation<GNode, GLink> | null>(null);
  const nodes = useRef(new Map<string, GNode>());
  const links = useRef<GLink[]>([]);
  const view = useRef({ k: 1, x: 0, y: 0 });
  const size = useRef({ w: 0, h: 0 });
  const hover = useRef<string | null>(null);
  const fitted = useRef(false);
  const drag = useRef<{ kind: "node"; node: GNode; moved: boolean } | { kind: "pan"; sx: number; sy: number; vx: number; vy: number } | null>(
    null,
  );
  const lastClick = useRef({ id: "", t: 0 });

  // Cria a simulação uma única vez.
  useEffect(() => {
    const s = forceSimulation<GNode, GLink>([])
      .force("link", forceLink<GNode, GLink>([]).id((d) => d.id))
      .force("charge", forceManyBody<GNode>())
      .force("x", forceX<GNode>(0))
      .force("y", forceY<GNode>(0))
      .force("collide", forceCollide<GNode>().radius((d) => radius(d) + 14))
      .alphaDecay(0.03)
      .velocityDecay(0.35);
    sim.current = s;
    return () => {
      s.stop();
    };
  }, []);

  // Física ajustável.
  useEffect(() => {
    const s = sim.current;
    if (!s) return;
    const p = props.physics ?? DEFAULT_PHYSICS;
    (s.force("charge") as ReturnType<typeof forceManyBody<GNode>>).strength(-p.repulsion);
    (s.force("link") as ReturnType<typeof forceLink<GNode, GLink>>).distance(p.distance).strength(0.5);
    (s.force("x") as ReturnType<typeof forceX<GNode>>).strength(p.gravity);
    (s.force("y") as ReturnType<typeof forceY<GNode>>).strength(p.gravity);
    s.alpha(Math.max(s.alpha(), 0.4)).restart();
  }, [props.physics]);

  // Atualiza nós e ligações mantendo a posição de quem já existia.
  const dataKey = props.notes.map((n) => n.id + n.title + n.category).join() + "|" + props.edges.map((e) => e.source + e.target).join();
  useEffect(() => {
    const s = sim.current;
    if (!s) return;
    const degree = new Map<string, number>();
    for (const e of props.edges) {
      degree.set(e.source, (degree.get(e.source) ?? 0) + 1);
      degree.set(e.target, (degree.get(e.target) ?? 0) + 1);
    }
    const next = new Map<string, GNode>();
    const now = performance.now();
    const isFirst = nodes.current.size === 0;
    props.notes.forEach((n, i) => {
      const old = nodes.current.get(n.id);
      if (old) {
        old.title = n.title;
        old.category = n.category;
        old.degree = degree.get(n.id) ?? 0;
        next.set(n.id, old);
        return;
      }
      // Nó novo nasce perto de um vizinho (ou do centro) e "brota" com animação.
      const neighborId = props.edges.find((e) => e.source === n.id || e.target === n.id);
      const anchor = neighborId ? nodes.current.get(neighborId.source === n.id ? neighborId.target : neighborId.source) : undefined;
      const angle = i * 2.4;
      next.set(n.id, {
        id: n.id,
        title: n.title,
        category: n.category,
        degree: degree.get(n.id) ?? 0,
        born: isFirst ? now - 10000 : now,
        seed: hash(n.id),
        x: (anchor?.x ?? 0) + Math.cos(angle) * (isFirst ? 40 + i * 8 : 30),
        y: (anchor?.y ?? 0) + Math.sin(angle) * (isFirst ? 40 + i * 8 : 30),
      });
    });
    nodes.current = next;
    links.current = props.edges
      .filter((e) => next.has(e.source) && next.has(e.target))
      .map((e) => ({ source: e.source, target: e.target, key: e.source + "|" + e.target }));
    s.nodes([...next.values()]);
    (s.force("link") as ReturnType<typeof forceLink<GNode, GLink>>).links(links.current);
    if (isFirst) {
      for (let i = 0; i < 200; i++) s.tick();
      fitted.current = false;
    }
    s.alpha(isFirst ? 0.1 : 0.5).restart();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataKey]);

  // Chacoalhão.
  useEffect(() => {
    if (!props.shakeKey || !sim.current) return;
    for (const n of nodes.current.values()) {
      n.fx = null;
      n.fy = null;
      n.vx = (Math.random() - 0.5) * 40;
      n.vy = (Math.random() - 0.5) * 40;
    }
    sim.current.alpha(1).restart();
  }, [props.shakeKey]);

  useEffect(() => {
    if (props.fitKey) fitted.current = false;
  }, [props.fitKey]);

  // Centraliza no nó buscado.
  useEffect(() => {
    const id = props.focusId;
    if (!id) return;
    const n = nodes.current.get(id);
    if (!n) return;
    const v = view.current;
    const k = Math.max(v.k, 1.3);
    view.current = { k, x: size.current.w / 2 - (n.x ?? 0) * k, y: size.current.h / 2 - (n.y ?? 0) * k };
  }, [props.focusId]);

  // Loop de desenho + tamanho do canvas.
  useEffect(() => {
    const canvas = canvasRef.current!;
    const wrap = wrapRef.current!;
    const ctx2 = canvas.getContext("2d")!;
    let raf = 0;

    const resize = () => {
      const r = wrap.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      size.current = { w: r.width, h: r.height };
      canvas.width = Math.max(1, Math.floor(r.width * dpr));
      canvas.height = Math.max(1, Math.floor(r.height * dpr));
      canvas.style.width = `${r.width}px`;
      canvas.style.height = `${r.height}px`;
      ctx2.setTransform(dpr, 0, 0, dpr, 0, 0);
      fitted.current = false;
    };
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);
    resize();

    const fit = () => {
      const list = [...nodes.current.values()];
      if (!list.length || size.current.w === 0) return;
      const xs = list.map((n) => n.x ?? 0);
      const ys = list.map((n) => n.y ?? 0);
      const minX = Math.min(...xs) - 60;
      const maxX = Math.max(...xs) + 60;
      const minY = Math.min(...ys) - 60;
      const maxY = Math.max(...ys) + 60;
      const hero = live.current.mode === "hero";
      // Na faixa do Início, o grafo ocupa a parte da direita.
      const areaX = hero && size.current.w > 720 ? size.current.w * 0.4 : 0;
      const areaW = size.current.w - areaX;
      const k = Math.min(areaW / (maxX - minX), size.current.h / (maxY - minY), 1.6);
      view.current = {
        k,
        x: areaX + areaW / 2 - ((minX + maxX) / 2) * k,
        y: size.current.h / 2 - ((minY + maxY) / 2) * k,
      };
      fitted.current = true;
    };

    const draw = (t: number) => {
      const p = live.current;
      const s = sim.current;
      if (s && !drag.current) {
        s.alphaTarget(p.animate === false ? 0 : 0.012);
        if (p.animate !== false && s.alpha() < 0.005) s.alpha(0.02).restart();
      }
      if (!fitted.current) fit();
      const { w, h } = size.current;
      const v = view.current;
      ctx2.clearRect(0, 0, w, h);
      ctx2.save();
      ctx2.translate(v.x, v.y);
      ctx2.scale(v.k, v.k);

      const hidden = p.hiddenCategories;
      const visible = (n: GNode) => !hidden?.has(n.category);
      const focus = hover.current ?? p.selectedId ?? null;
      const neighbors = new Set<string>();
      if (focus) {
        for (const l of links.current) {
          const a = (l.source as GNode).id;
          const b = (l.target as GNode).id;
          if (a === focus) neighbors.add(b);
          if (b === focus) neighbors.add(a);
        }
      }

      // Ligações e "sinapses" correndo por elas.
      for (const l of links.current) {
        const a = l.source as GNode;
        const b = l.target as GNode;
        if (!visible(a) || !visible(b)) continue;
        const lit = focus && (a.id === focus || b.id === focus);
        ctx2.strokeStyle = lit ? p.accent : focus ? "rgba(42,48,71,0.45)" : "#2A3047";
        ctx2.lineWidth = (lit ? 1.8 : 1) / Math.sqrt(v.k);
        ctx2.beginPath();
        ctx2.moveTo(a.x!, a.y!);
        ctx2.lineTo(b.x!, b.y!);
        ctx2.stroke();
        if (p.animate !== false) {
          const speed = lit ? 0.0009 : 0.00035;
          const f = (t * speed + hash(l.key)) % 1;
          ctx2.fillStyle = lit ? p.accent : "rgba(154,163,184,0.55)";
          ctx2.beginPath();
          ctx2.arc(a.x! + (b.x! - a.x!) * f, a.y! + (b.y! - a.y!) * f, (lit ? 2.2 : 1.4) / Math.sqrt(v.k), 0, Math.PI * 2);
          ctx2.fill();
        }
      }

      // Nós.
      const labelAlpha = Math.min(1, Math.max(0, (v.k - 0.45) / 0.35));
      for (const n of nodes.current.values()) {
        if (!visible(n)) continue;
        const info = categoryInfo(n.category);
        const age = (t - n.born) / 600;
        const grow = age >= 1 ? 1 : easeOutBack(Math.max(0, age));
        const breathe = p.animate === false ? 1 : 1 + Math.sin(t / 900 + n.seed * 6.28) * 0.06;
        const r = radius(n) * grow * breathe;
        const isFocus = n.id === focus;
        const dim = focus && !isFocus && !neighbors.has(n.id);
        ctx2.globalAlpha = dim ? 0.3 : 1;
        if (isFocus || age < 2) {
          ctx2.fillStyle = info.color;
          ctx2.globalAlpha = (dim ? 0.3 : 1) * (isFocus ? 0.2 : Math.max(0, 0.5 - age / 4));
          ctx2.beginPath();
          ctx2.arc(n.x!, n.y!, r + (isFocus ? 10 : 6 + age * 10), 0, Math.PI * 2);
          ctx2.fill();
          ctx2.globalAlpha = dim ? 0.3 : 1;
        }
        ctx2.fillStyle = info.color;
        ctx2.beginPath();
        ctx2.arc(n.x!, n.y!, Math.max(0.5, r), 0, Math.PI * 2);
        ctx2.fill();
        if (n.id === p.selectedId || n.fx != null) {
          ctx2.strokeStyle = n.id === p.selectedId ? "#E7E9F0" : "rgba(231,233,240,0.5)";
          ctx2.lineWidth = 2 / v.k;
          ctx2.setLineDash(n.fx != null && n.id !== p.selectedId ? [3 / v.k, 3 / v.k] : []);
          ctx2.stroke();
          ctx2.setLineDash([]);
        }
        const showLabel = p.showLabels !== false && (labelAlpha > 0 || isFocus || neighbors.has(n.id));
        if (showLabel) {
          const a = isFocus || neighbors.has(n.id) ? 1 : labelAlpha;
          ctx2.globalAlpha = (dim ? 0.3 : 1) * a;
          ctx2.fillStyle = isFocus ? "#E7E9F0" : "#9AA3B8";
          ctx2.font = `${isFocus ? 600 : 500} ${12 / Math.sqrt(v.k)}px Inter, system-ui, sans-serif`;
          ctx2.textAlign = "center";
          const label = n.title.length > 30 ? n.title.slice(0, 29) + "…" : n.title;
          ctx2.fillText(label, n.x!, n.y! + r + 14 / Math.sqrt(v.k));
        }
        ctx2.globalAlpha = 1;
      }
      ctx2.restore();
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  // Interação: arrastar nós, mover o mapa, zoom.
  const toWorld = (cx: number, cy: number) => {
    const v = view.current;
    return { x: (cx - v.x) / v.k, y: (cy - v.y) / v.k };
  };
  const hit = (cx: number, cy: number) => {
    const { x, y } = toWorld(cx, cy);
    let best: GNode | null = null;
    let bestD = Infinity;
    for (const n of nodes.current.values()) {
      if (live.current.hiddenCategories?.has(n.category)) continue;
      const d = Math.hypot((n.x ?? 0) - x, (n.y ?? 0) - y);
      const r = radius(n) + 6 / view.current.k;
      if (d < r && d < bestD) {
        best = n;
        bestD = d;
      }
    }
    return best;
  };
  const local = (e: React.PointerEvent | React.WheelEvent) => {
    const r = canvasRef.current!.getBoundingClientRect();
    return { cx: e.clientX - r.left, cy: e.clientY - r.top };
  };

  const onPointerDown = (e: React.PointerEvent) => {
    const { cx, cy } = local(e);
    const n = hit(cx, cy);
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    if (n) {
      if (e.altKey) {
        n.fx = null;
        n.fy = null;
        sim.current?.alpha(0.3).restart();
        return;
      }
      drag.current = { kind: "node", node: n, moved: false };
      n.fx = n.x;
      n.fy = n.y;
      sim.current?.alphaTarget(0.3).restart();
    } else {
      drag.current = { kind: "pan", sx: cx, sy: cy, vx: view.current.x, vy: view.current.y };
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const { cx, cy } = local(e);
    const d = drag.current;
    if (d?.kind === "node") {
      const { x, y } = toWorld(cx, cy);
      d.node.fx = x;
      d.node.fy = y;
      d.moved = true;
      return;
    }
    if (d?.kind === "pan") {
      view.current = { ...view.current, x: d.vx + (cx - d.sx), y: d.vy + (cy - d.sy) };
      fitted.current = true;
      return;
    }
    const n = hit(cx, cy);
    hover.current = n?.id ?? null;
    canvasRef.current!.style.cursor = n ? "pointer" : "grab";
  };

  const onPointerUp = (e: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    sim.current?.alphaTarget(live.current.animate === false ? 0 : 0.012);
    if (d?.kind === "node") {
      if (d.moved) {
        // Fica preso onde foi solto (Alt+clique solta).
        live.current.onNodeDrop?.();
        return;
      }
      d.node.fx = null;
      d.node.fy = null;
      const now = performance.now();
      if (lastClick.current.id === d.node.id && now - lastClick.current.t < 350) {
        live.current.onOpen?.(d.node.id);
      } else {
        live.current.onSelect?.(d.node.id);
      }
      lastClick.current = { id: d.node.id, t: now };
    } else if (d?.kind === "pan") {
      const { cx, cy } = local(e);
      if (Math.hypot(cx - d.sx, cy - d.sy) < 4) live.current.onSelect?.(null);
    }
  };

  const onWheel = (e: React.WheelEvent) => {
    if (live.current.mode === "hero" && !e.ctrlKey && !e.metaKey) return;
    const { cx, cy } = local(e);
    const v = view.current;
    const k = Math.min(4, Math.max(0.2, v.k * Math.exp(-e.deltaY * 0.0015)));
    const wx = (cx - v.x) / v.k;
    const wy = (cy - v.y) / v.k;
    view.current = { k, x: cx - wx * k, y: cy - wy * k };
    fitted.current = true;
  };

  return (
    <div ref={wrapRef} className="live-graph">
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={props.ariaLabel ?? "Grafo de notas"}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerLeave={() => (hover.current = null)}
        onWheel={onWheel}
      />
      {props.notes.length === 0 && <div className="graph-empty">Suas notas aparecem aqui conforme você escreve.</div>}
    </div>
  );
}
