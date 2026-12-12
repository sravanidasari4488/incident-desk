export const STATUSES = ["open", "investigating", "resolved"];
export const SEVERITIES = ["low", "medium", "high", "critical"];

export const MAX_TITLE_LENGTH = 200;
export const MAX_DESCRIPTION_LENGTH = 5000;
export const MAX_SERVICE_LENGTH = 100;
export const MAX_NOTE_LENGTH = 2000;
export const MAX_PAGE = 1000;

export const STATUS_LABELS = {
  open: "Open",
  investigating: "Investigating",
  resolved: "Resolved",
};

export const SEVERITY_LABELS = {
  low: "Low",
  medium: "Medium",
  high: "High",
  critical: "Critical",
};

// Mirrors server ALLOWED_TRANSITIONS — UI only; server still enforces.
export const ALLOWED_TRANSITIONS = {
  open: ["investigating", "resolved"],
  investigating: ["resolved", "open"],
  resolved: ["investigating"],
};
