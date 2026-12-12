import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import api from "../api/axios";
import Badge from "../components/Badge";
import { EmptyState, ErrorState, LoadingState } from "../components/AsyncState";
import { useAuth } from "../context/AuthContext";
import {
  ALLOWED_TRANSITIONS,
  MAX_NOTE_LENGTH,
  SEVERITY_LABELS,
  STATUS_LABELS,
} from "../constants/incidents";
import { getErrorMessage } from "../utils/errors";

export default function IncidentDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [incident, setIncident] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [note, setNote] = useState("");
  const [statusBusy, setStatusBusy] = useState(false);
  const [noteBusy, setNoteBusy] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const loadIncident = useCallback(async () => {
    setLoading(true);
    setError("");
    setActionError("");

    try {
      const { data } = await api.get(`/api/incidents/${id}`);
      setIncident(data);
    } catch (err) {
      setIncident(null);
      setError(getErrorMessage(err, "Unable to load incident"));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadIncident();
  }, [loadIncident]);

  const allowedStatuses = incident
    ? ALLOWED_TRANSITIONS[incident.status] || []
    : [];
  const canDelete =
    incident && user?.id && String(incident.createdBy) === String(user.id);

  const handleStatusChange = async (nextStatus) => {
    setActionError("");
    setStatusBusy(true);

    try {
      const { data } = await api.patch(`/api/incidents/${id}/status`, {
        status: nextStatus,
        expectedStatus: incident.status,
      });
      setIncident(data);
    } catch (err) {
      setActionError(getErrorMessage(err, "Unable to update status"));
    } finally {
      setStatusBusy(false);
    }
  };

  const handleAddNote = async (event) => {
    event.preventDefault();
    setActionError("");

    if (!note.trim()) {
      setActionError("Note is required");
      return;
    }
    if (note.trim().length > MAX_NOTE_LENGTH) {
      setActionError(`Note must be at most ${MAX_NOTE_LENGTH} characters`);
      return;
    }

    setNoteBusy(true);

    try {
      const { data } = await api.post(`/api/incidents/${id}/notes`, {
        note: note.trim(),
      });
      setIncident(data);
      setNote("");
    } catch (err) {
      setActionError(getErrorMessage(err, "Unable to add note"));
    } finally {
      setNoteBusy(false);
    }
  };

  const handleDelete = async () => {
    const confirmed = window.confirm(
      "Delete this incident? This cannot be undone."
    );
    if (!confirmed) {
      return;
    }

    setActionError("");
    setDeleteBusy(true);

    try {
      await api.delete(`/api/incidents/${id}`);
      navigate("/incidents", { replace: true });
    } catch (err) {
      setActionError(getErrorMessage(err, "Unable to delete incident"));
      setDeleteBusy(false);
    }
  };

  return (
    <section className="page">
      <div className="page-header">
        <div>
          <p className="detail-back">
            <Link to="/incidents">← Back to incidents</Link>
          </p>
          <h1>{loading ? "Incident" : incident?.title || "Incident"}</h1>
          {!loading && incident ? (
            <p className="page-lead">
              {incident.service}
              {incident.relatedDeployment
                ? ` · Deploy ${incident.relatedDeployment}`
                : ""}
            </p>
          ) : null}
        </div>
        {canDelete ? (
          <button
            type="button"
            className="btn btn-danger"
            onClick={handleDelete}
            disabled={deleteBusy}
          >
            {deleteBusy ? "Deleting…" : "Delete"}
          </button>
        ) : null}
      </div>

      {loading ? <LoadingState label="Loading incident…" /> : null}
      {!loading && error ? (
        <ErrorState message={error} onRetry={loadIncident} />
      ) : null}
      {!loading && !error && !incident ? (
        <EmptyState
          title="Incident not found"
          description="It may have been deleted or the link is invalid."
          action={
            <Link to="/incidents" className="btn">
              Back to list
            </Link>
          }
        />
      ) : null}

      {!loading && !error && incident ? (
        <div className="detail-layout">
          {actionError ? <p className="form-error">{actionError}</p> : null}

          <article className="detail-panel">
            <div className="detail-badges">
              <Badge
                kind="status"
                value={incident.status}
                labels={STATUS_LABELS}
              />
              <Badge
                kind="severity"
                value={incident.severity}
                labels={SEVERITY_LABELS}
              />
            </div>

            <h2>Description</h2>
            <p className="detail-description">{incident.description}</p>

            <dl className="detail-meta">
              <div>
                <dt>Created</dt>
                <dd>{new Date(incident.createdAt).toLocaleString()}</dd>
              </div>
              <div>
                <dt>Updated</dt>
                <dd>{new Date(incident.updatedAt).toLocaleString()}</dd>
              </div>
            </dl>

            <div className="detail-actions">
              <h2>Change status</h2>
              <p className="field-hint">
                Only transitions allowed from{" "}
                <strong>{STATUS_LABELS[incident.status]}</strong> are shown.
              </p>
              <div className="action-row">
                {allowedStatuses.map((nextStatus) => (
                  <button
                    key={nextStatus}
                    type="button"
                    className="btn"
                    disabled={statusBusy}
                    onClick={() => handleStatusChange(nextStatus)}
                  >
                    Mark {STATUS_LABELS[nextStatus]}
                  </button>
                ))}
              </div>
            </div>
          </article>

          <aside className="detail-panel">
            <h2>Timeline</h2>
            {incident.timeline?.length ? (
              <ol className="timeline">
                {[...incident.timeline]
                  .slice()
                  .reverse()
                  .map((entry, index) => (
                    <li key={`${entry.at}-${index}`}>
                      <p className="timeline-note">{entry.note}</p>
                      <p className="timeline-meta">
                        {entry.at
                          ? new Date(entry.at).toLocaleString()
                          : "Unknown time"}
                      </p>
                    </li>
                  ))}
              </ol>
            ) : (
              <EmptyState
                title="No timeline entries"
                description="Status changes and notes will appear here."
              />
            )}

            <form className="note-form" onSubmit={handleAddNote}>
              <label>
                Add a note
                <textarea
                  rows={3}
                  maxLength={MAX_NOTE_LENGTH}
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  placeholder="What did you find or change?"
                />
              </label>
              <button type="submit" className="btn" disabled={noteBusy}>
                {noteBusy ? "Adding…" : "Add note"}
              </button>
            </form>
          </aside>
        </div>
      ) : null}
    </section>
  );
}
