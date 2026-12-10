import type { Updater } from "../lib/updater";

// Aviso flutuante quando há versão nova.
export function UpdateBanner({ updater }: { updater: Updater }) {
  const { state } = updater;
  if (state.status !== "available" && state.status !== "downloading" && state.status !== "ready") return null;
  return (
    <div className="update-banner pop-in" role="status">
      {state.status === "available" && (
        <>
          <div>
            <strong>Brain {state.version} chegou</strong>
            <span>Atualiza em segundos e reabre sozinho.</span>
          </div>
          <button className="btn btn-ghost-dark" onClick={updater.dismiss}>
            Depois
          </button>
          <button className="btn btn-accent" onClick={() => void updater.install()}>
            Atualizar
          </button>
        </>
      )}
      {state.status === "downloading" && (
        <div className="update-progress">
          <strong>Baixando atualização… {Math.round(state.progress * 100)}%</strong>
          <span className="update-bar">
            <span style={{ width: `${Math.round(state.progress * 100)}%` }} />
          </span>
        </div>
      )}
      {state.status === "ready" && <strong>Pronto! Reabrindo o Brain…</strong>}
    </div>
  );
}
