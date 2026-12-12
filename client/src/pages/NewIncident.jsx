import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../api/axios";
import { SEVERITIES, SEVERITY_LABELS, MAX_TITLE_LENGTH, MAX_DESCRIPTION_LENGTH, MAX_SERVICE_LENGTH } from "../constants/incidents";
import { getErrorMessage } from "../utils/errors";

const INITIAL_FORM = {
  title: "",
  description: "",
  service: "",
  relatedDeployment: "",
  severity: "medium",
};

export default function NewIncident() {
  const navigate = useNavigate();
  const [form, setForm] = useState(INITIAL_FORM);
  const [clientError, setClientError] = useState("");
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const updateField = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
  };

  const validate = () => {
    if (!form.title.trim()) {
      return "Title is required";
    }
    if (form.title.trim().length > MAX_TITLE_LENGTH) {
      return `Title must be at most ${MAX_TITLE_LENGTH} characters`;
    }
    if (!form.description.trim()) {
      return "Description is required";
    }
    if (form.description.trim().length > MAX_DESCRIPTION_LENGTH) {
      return `Description must be at most ${MAX_DESCRIPTION_LENGTH} characters`;
    }
    if (!form.service.trim()) {
      return "Service is required";
    }
    if (form.service.trim().length > MAX_SERVICE_LENGTH) {
      return `Service must be at most ${MAX_SERVICE_LENGTH} characters`;
    }
    if (!SEVERITIES.includes(form.severity)) {
      return "Severity is required";
    }
    if (form.relatedDeployment.length > 200) {
      return "Related deployment must be at most 200 characters";
    }
    return "";
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setServerError("");

    const validationMessage = validate();
    if (validationMessage) {
      setClientError(validationMessage);
      return;
    }

    setClientError("");
    setSubmitting(true);

    try {
      const payload = {
        title: form.title.trim(),
        description: form.description.trim(),
        service: form.service.trim(),
        severity: form.severity,
      };

      const relatedDeployment = form.relatedDeployment.trim();
      if (relatedDeployment) {
        payload.relatedDeployment = relatedDeployment;
      }

      await api.post("/api/incidents", payload);
      navigate("/incidents", { replace: true });
    } catch (err) {
      setServerError(getErrorMessage(err, "Unable to create incident"));
    } finally {
      setSubmitting(false);
    }
  };

  const error = clientError || serverError;

  return (
    <section className="page page-narrow">
      <div className="page-header">
        <div>
          <h1>New incident</h1>
          <p className="page-lead">
            Capture what broke, which service it hit, and how severe it is.
          </p>
        </div>
        <Link to="/incidents" className="btn btn-ghost">
          Back to list
        </Link>
      </div>

      <form className="incident-form" onSubmit={handleSubmit} noValidate>
        {error ? <p className="form-error">{error}</p> : null}

        <label>
          Title
          <input
            type="text"
            value={form.title}
            onChange={updateField("title")}
            maxLength={MAX_TITLE_LENGTH}
            required
          />
        </label>

        <label>
          Description
          <textarea
            rows={5}
            value={form.description}
            onChange={updateField("description")}
            required
            maxLength={MAX_DESCRIPTION_LENGTH}
          />
        </label>

        <div className="form-row">
          <label>
            Service
            <input
              type="text"
              value={form.service}
              onChange={updateField("service")}
              required
              maxLength={MAX_SERVICE_LENGTH}
            />
          </label>

          <label>
            Severity
            <select
              value={form.severity}
              onChange={updateField("severity")}
              required
            >
              {SEVERITIES.map((value) => (
                <option key={value} value={value}>
                  {SEVERITY_LABELS[value]}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label>
          Related deployment
          <span className="field-hint">Optional · max 200 characters</span>
          <input
            type="text"
            value={form.relatedDeployment}
            onChange={updateField("relatedDeployment")}
            maxLength={200}
            placeholder="e.g. deploy-2026-03-11-a3f2"
          />
          <span className="field-count">
            {form.relatedDeployment.length}/200
          </span>
        </label>

        <div className="form-actions">
          <button type="submit" className="btn" disabled={submitting}>
            {submitting ? "Creating…" : "Create incident"}
          </button>
          <Link to="/incidents" className="btn btn-ghost">
            Cancel
          </Link>
        </div>
      </form>
    </section>
  );
}
