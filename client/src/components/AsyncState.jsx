export function LoadingState({ label = "Loading…" }) {
  return (
    <div className="state-panel state-loading" role="status">
      {label}
    </div>
  );
}

export function EmptyState({ title, description, action }) {
  return (
    <div className="state-panel state-empty">
      <h2>{title}</h2>
      {description ? <p>{description}</p> : null}
      {action}
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="state-panel state-error" role="alert">
      <p>{message}</p>
      {onRetry ? (
        <button type="button" className="btn" onClick={onRetry}>
          Try again
        </button>
      ) : null}
    </div>
  );
}
