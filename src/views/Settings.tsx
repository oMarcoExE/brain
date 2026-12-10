import { useRef, useState } from "react";
import { getApiKey, setApiKey } from "../lib/ai";
import { ACCENTS, useSettings, type ThemeMode } from "../lib/settings";
import { configureSound, play } from "../lib/sound";
import type { Brain } from "../lib/store";
import type { BrainData } from "../lib/types";
import type { Updater } from "../lib/updater";

const THEMES: { id: ThemeMode; label: string }[] = [
  { id: "claro", label: "Claro" },
  { id: "escuro", label: "Escuro" },
  { id: "sistema", label: "Igual ao sistema" },
];

export function Settings({ brain, updater, onToast }: { brain: Brain; updater: Updater; onToast: (m: string) => void }) {
  const { settings, update } = useSettings();
  const [key, setKey] = useState(getApiKey());
  const [showKey, setShowKey] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const exportData = () => {
    const blob = new Blob([JSON.stringify(brain.data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `brain-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    play("success");
  };

  const importData = async (file: File) => {
    try {
      const parsed = JSON.parse(await file.text()) as Partial<BrainData>;
      if (!Array.isArray(parsed.notes)) throw new Error("arquivo sem notas");
      if (!confirm(`Substituir tudo pelas ${parsed.notes.length} notas do backup?`)) return;
      brain.replaceAll({ notes: parsed.notes, tasks: parsed.tasks ?? [], inbox: parsed.inbox ?? [] });
      onToast("Backup restaurado.");
      play("success");
    } catch (e) {
      onToast(`Não consegui ler o backup (${e instanceof Error ? e.message : "erro"}).`);
      play("error");
    }
  };

  const counts = brain.data;

  return (
    <div className="page settings-page view-enter">
      <header className="page-header">
        <div>
          <span className="eyebrow">Ajustes</span>
          <h1>Do seu jeito</h1>
        </div>
      </header>

      <div className="settings-grid">
        <section className="card">
          <h2>Você</h2>
          <label className="field">
            <span>Como devo te chamar</span>
            <input value={settings.name} onChange={(e) => update({ name: e.target.value })} />
          </label>
        </section>

        <section className="card">
          <h2>Aparência</h2>
          <div className="field">
            <span>Tema</span>
            <div className="segmented" role="radiogroup" aria-label="Tema">
              {THEMES.map((t) => (
                <button
                  key={t.id}
                  role="radio"
                  aria-checked={settings.theme === t.id}
                  className={settings.theme === t.id ? "active" : ""}
                  onClick={() => {
                    play("tap");
                    update({ theme: t.id });
                  }}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
          <div className="field">
            <span>Cor de destaque</span>
            <div className="swatches" role="radiogroup" aria-label="Cor de destaque">
              {ACCENTS.map((a) => (
                <button
                  key={a.id}
                  role="radio"
                  aria-checked={settings.accent === a.id}
                  aria-label={a.label}
                  title={a.label}
                  className={settings.accent === a.id ? "swatch active" : "swatch"}
                  style={{ background: a.color }}
                  onClick={() => {
                    play("pop");
                    update({ accent: a.id });
                  }}
                />
              ))}
            </div>
          </div>
          <label className="toggle">
            <input type="checkbox" checked={settings.animations} onChange={(e) => update({ animations: e.target.checked })} />
            <span className="toggle-track" aria-hidden="true" />
            <span>Animações</span>
          </label>
          <label className="toggle">
            <input type="checkbox" checked={settings.graphLabels} onChange={(e) => update({ graphLabels: e.target.checked })} />
            <span className="toggle-track" aria-hidden="true" />
            <span>Nomes das notas no grafo</span>
          </label>
        </section>

        <section className="card">
          <h2>Sons</h2>
          <label className="toggle">
            <input
              type="checkbox"
              checked={settings.sounds}
              onChange={(e) => {
                update({ sounds: e.target.checked });
                configureSound({ enabled: e.target.checked, volume: settings.volume });
                if (e.target.checked) play("success");
              }}
            />
            <span className="toggle-track" aria-hidden="true" />
            <span>Efeitos sonoros</span>
          </label>
          <label className="field">
            <span>Volume · {Math.round(settings.volume * 100)}%</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.volume}
              disabled={!settings.sounds}
              onChange={(e) => update({ volume: Number(e.target.value) })}
              onPointerUp={() => play("check")}
            />
          </label>
          <div className="sound-test">
            <button className="btn btn-ghost" onClick={() => play("success")}>
              Testar
            </button>
          </div>
        </section>

        <section className="card">
          <h2>Inteligência artificial</h2>
          <p className="muted small">
            A IA usa a API da Anthropic (Claude). Crie uma chave em console.anthropic.com. Ela fica salva só neste computador.
          </p>
          <label className="field">
            <span>Chave da API</span>
            <div className="key-row">
              <input type={showKey ? "text" : "password"} value={key} onChange={(e) => setKey(e.target.value)} placeholder="sk-ant-…" autoComplete="off" />
              <button className="btn btn-ghost" onClick={() => setShowKey((s) => !s)}>
                {showKey ? "Esconder" : "Mostrar"}
              </button>
            </div>
          </label>
          <div>
            <button
              className="btn btn-dark"
              onClick={() => {
                setApiKey(key);
                onToast(key.trim() ? "Chave salva. A IA está pronta." : "Chave removida. Organizo sem IA.");
                play("success");
              }}
            >
              Salvar chave
            </button>
          </div>
        </section>

        <section className="card">
          <h2>Seus dados</h2>
          <p className="muted small">
            {counts.notes.length} notas, {counts.tasks.length} tarefas. Tudo fica neste computador.
          </p>
          <div className="btn-row">
            <button className="btn btn-ghost" onClick={exportData}>
              Exportar backup
            </button>
            <button className="btn btn-ghost" onClick={() => fileInput.current?.click()}>
              Importar backup
            </button>
            <input
              ref={fileInput}
              type="file"
              accept="application/json"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void importData(f);
                e.target.value = "";
              }}
            />
          </div>
          <button
            className="btn btn-danger"
            onClick={() => {
              if (confirm("Apagar todas as notas e tarefas? Isso não tem volta (exporte um backup antes).")) {
                brain.resetAll();
                play("whoosh");
                onToast("Tudo apagado. Começando do zero.");
              }
            }}
          >
            Apagar tudo
          </button>
        </section>

        <section className="card">
          <h2>Atualizações</h2>
          <p className="muted small">
            {updater.version ? `Você está na versão ${updater.version}. ` : ""}O Brain confere sozinho ao abrir e a cada 6 horas.
          </p>
          <div className="btn-row">
            <button
              className="btn btn-dark"
              disabled={updater.state.status === "checking" || updater.state.status === "downloading"}
              onClick={() => {
                play("tap");
                void updater.check();
              }}
            >
              {updater.state.status === "checking" ? "Procurando…" : "Procurar atualização"}
            </button>
          </div>
          {updater.state.status === "none" && <p className="muted small">Tudo em dia. Você já tem a versão mais nova.</p>}
          {updater.state.status === "available" && <p className="small">Versão {updater.state.version} disponível. Use o aviso no canto da tela.</p>}
          {updater.state.status === "error" && <p className="small error-text">Não deu para conferir agora: {updater.state.message}</p>}
        </section>

        <section className="card">
          <h2>Atalhos</h2>
          <dl className="shortcuts">
            <dt>⌘ K</dt>
            <dd>Paleta: buscar, navegar ou capturar ideia</dd>
            <dt>⌘ 1 a 5</dt>
            <dd>Trocar de tela</dd>
            <dt>⌘ N</dt>
            <dd>Nova nota</dd>
            <dt>Grafo</dt>
            <dd>Arraste nós, roda do mouse dá zoom, clique duplo abre, Alt+clique solta um nó preso</dd>
          </dl>
        </section>
      </div>
    </div>
  );
}
