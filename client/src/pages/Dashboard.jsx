import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/axios";
import { EmptyState, ErrorState, LoadingState } from "../components/AsyncState";
import {
  SEVERITIES,
  SEVERITY_LABELS,
  STATUSES,
  STATUS_LABELS,
} from "../constants/incidents";
import { getErrorMessage } from "../utils/errors";

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadStats = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const { data } = await api.get("/api/incidents/stats");
      setStats(data);
    } catch (err) {
      setStats(null);
      setError(getErrorMessage(err, "Unable to load dashboard"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  return (
    <section className="page">
      <div className="page-header">
        <div>
          <h1>Dashboard</h1>
          <p className="page-lead">A snapshot of incidents across your services.</p>
        </div>
        <Link to="/incidents/new" className="btn">
          New incident
        </Link>
      </div>

      {loading ? <LoadingState label="Loading counts…" /> : null}
      {!loading && error ? (
        <ErrorState message={error} onRetry={loadStats} />
      ) : null}
      {!loading && !error && stats?.total === 0 ? (
        <EmptyState
          title="No incidents yet"
          description="Create the first incident to start tracking status and severity."
          action={
            <Link to="/incidents/new" className="btn">
              Create incident
            </Link>
          }
        />
      ) : null}

      {!loading && !error && stats && stats.total > 0 ? (
        <div className="dashboard-grid">
          <article className="stat-block stat-block-total">
            <p className="stat-label">Total incidents</p>
            <p className="stat-value">{stats.total}</p>
            <Link to="/incidents">View all</Link>
          </article>

          <article className="stat-group">
            <h2>By status</h2>
            <ul className="stat-list">
              {STATUSES.map((status) => (
                <li key={status}>
                  <Link
                    to={`/incidents?status=${status}`}
                    className="stat-row"
                  >
                    <span>{STATUS_LABELS[status]}</span>
                    <strong>{stats.byStatus?.[status] ?? 0}</strong>
                  </Link>
                </li>
              ))}
            </ul>
          </article>

          <article className="stat-group">
            <h2>By severity</h2>
            <ul className="stat-list">
              {SEVERITIES.map((severity) => (
                <li key={severity}>
                  <Link
                    to={`/incidents?severity=${severity}`}
                    className="stat-row"
                  >
                    <span>{SEVERITY_LABELS[severity]}</span>
                    <strong>{stats.bySeverity?.[severity] ?? 0}</strong>
                  </Link>
                </li>
              ))}
            </ul>
          </article>
        </div>
      ) : null}
    </section>
  );
}
