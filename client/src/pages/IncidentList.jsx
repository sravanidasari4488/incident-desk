import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import api from "../api/axios";
import Badge from "../components/Badge";
import { EmptyState, ErrorState, LoadingState } from "../components/AsyncState";
import {
  MAX_PAGE,
  SEVERITIES,
  SEVERITY_LABELS,
  STATUSES,
  STATUS_LABELS,
} from "../constants/incidents";
import { getErrorMessage } from "../utils/errors";

const PAGE_SIZE = 10;

export default function IncidentList() {
  const [searchParams, setSearchParams] = useSearchParams();
  const search = searchParams.get("search") || "";
  const status = searchParams.get("status") || "";
  const severity = searchParams.get("severity") || "";
  const page = Math.min(
    MAX_PAGE,
    Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1)
  );

  const [draftSearch, setDraftSearch] = useState(search);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setDraftSearch(search);
  }, [search]);

  const updateParams = (updates) => {
    const next = new URLSearchParams(searchParams);

    Object.entries(updates).forEach(([key, value]) => {
      if (value === "" || value == null) {
        next.delete(key);
      } else {
        next.set(key, String(value));
      }
    });

    setSearchParams(next);
  };

  const loadIncidents = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const { data: response } = await api.get("/api/incidents", {
        params: {
          search: search || undefined,
          status: status || undefined,
          severity: severity || undefined,
          page,
          limit: PAGE_SIZE,
        },
      });
      setData(response);
    } catch (err) {
      setData(null);
      setError(getErrorMessage(err, "Unable to load incidents"));
    } finally {
      setLoading(false);
    }
  }, [search, status, severity, page]);

  useEffect(() => {
    loadIncidents();
  }, [loadIncidents]);

  const handleFilterSubmit = (event) => {
    event.preventDefault();
    updateParams({
      search: draftSearch.trim(),
      status,
      severity,
      page: 1,
    });
  };

  const hasFilters = Boolean(search || status || severity);
  const incidents = data?.incidents ?? [];
  const totalPages = data?.totalPages ?? 0;

  return (
    <section className="page">
      <div className="page-header">
        <div>
          <h1>Incidents</h1>
          <p className="page-lead">
            Search, filter, and page through recorded incidents.
          </p>
        </div>
        <Link to="/incidents/new" className="btn">
          New incident
        </Link>
      </div>

      <form className="filters" onSubmit={handleFilterSubmit}>
        <label className="filter-field filter-search">
          <span>Search title</span>
          <input
            type="search"
            value={draftSearch}
            onChange={(event) => setDraftSearch(event.target.value)}
            placeholder="e.g. checkout latency"
          />
        </label>

        <label className="filter-field">
          <span>Status</span>
          <select
            value={status}
            onChange={(event) =>
              updateParams({ status: event.target.value, page: 1 })
            }
          >
            <option value="">All</option>
            {STATUSES.map((value) => (
              <option key={value} value={value}>
                {STATUS_LABELS[value]}
              </option>
            ))}
          </select>
        </label>

        <label className="filter-field">
          <span>Severity</span>
          <select
            value={severity}
            onChange={(event) =>
              updateParams({ severity: event.target.value, page: 1 })
            }
          >
            <option value="">All</option>
            {SEVERITIES.map((value) => (
              <option key={value} value={value}>
                {SEVERITY_LABELS[value]}
              </option>
            ))}
          </select>
        </label>

        <div className="filter-actions">
          <button type="submit" className="btn">
            Search
          </button>
          {hasFilters ? (
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setSearchParams({})}
            >
              Clear
            </button>
          ) : null}
        </div>
      </form>

      {loading ? <LoadingState label="Loading incidents…" /> : null}
      {!loading && error ? (
        <ErrorState message={error} onRetry={loadIncidents} />
      ) : null}
      {!loading && !error && incidents.length === 0 ? (
        <EmptyState
          title={hasFilters ? "No matching incidents" : "No incidents yet"}
          description={
            hasFilters
              ? "Try a different search or clear the filters."
              : "Create an incident to populate this list."
          }
          action={
            hasFilters ? (
              <button
                type="button"
                className="btn"
                onClick={() => setSearchParams({})}
              >
                Clear filters
              </button>
            ) : (
              <Link to="/incidents/new" className="btn">
                Create incident
              </Link>
            )
          }
        />
      ) : null}

      {!loading && !error && incidents.length > 0 ? (
        <>
          <p className="list-meta">
            Showing {incidents.length} of {data.total} incident
            {data.total === 1 ? "" : "s"}
          </p>

          <div className="table-wrap">
            <table className="incident-table">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Service</th>
                  <th>Severity</th>
                  <th>Status</th>
                  <th>Created</th>
                </tr>
              </thead>
              <tbody>
                {incidents.map((incident) => (
                  <tr key={incident._id}>
                    <td data-label="Title">
                      <Link
                        to={`/incidents/${incident._id}`}
                        className="incident-title"
                      >
                        {incident.title}
                      </Link>
                      {incident.relatedDeployment ? (
                        <span className="incident-meta">
                          Deploy: {incident.relatedDeployment}
                        </span>
                      ) : null}
                    </td>
                    <td data-label="Service">{incident.service}</td>
                    <td data-label="Severity">
                      <Badge
                        kind="severity"
                        value={incident.severity}
                        labels={SEVERITY_LABELS}
                      />
                    </td>
                    <td data-label="Status">
                      <Badge
                        kind="status"
                        value={incident.status}
                        labels={STATUS_LABELS}
                      />
                    </td>
                    <td data-label="Created">
                      {new Date(incident.createdAt).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalPages > 1 ? (
            <div className="pagination">
              <button
                type="button"
                className="btn btn-ghost"
                disabled={page <= 1}
                onClick={() => updateParams({ page: page - 1 })}
              >
                Previous
              </button>
              <span>
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                className="btn btn-ghost"
                disabled={page >= totalPages}
                onClick={() => updateParams({ page: page + 1 })}
              >
                Next
              </button>
            </div>
          ) : null}
        </>
      ) : null}
    </section>
  );
}
