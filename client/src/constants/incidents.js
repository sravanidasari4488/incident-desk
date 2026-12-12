export const STATUSES = ["open", "investigating", "resolved"];
export const SEVERITIES = ["low", "medium", "high", "critical"];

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
