import mongoose from "mongoose";

const SEVERITIES = ["low", "medium", "high", "critical"];
const STATUSES = ["open", "investigating", "resolved"];

const MAX_TITLE_LENGTH = 200;
const MAX_DESCRIPTION_LENGTH = 5000;
const MAX_SERVICE_LENGTH = 100;
const MAX_NOTE_LENGTH = 2000;
const MAX_PAGE = 1000;

const timelineEntrySchema = new mongoose.Schema(
  {
    note: {
      type: String,
      required: true,
      trim: true,
      maxlength: MAX_NOTE_LENGTH,
    },
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    at: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const incidentSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: MAX_TITLE_LENGTH,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: MAX_DESCRIPTION_LENGTH,
    },
    service: {
      type: String,
      required: true,
      trim: true,
      maxlength: MAX_SERVICE_LENGTH,
    },
    relatedDeployment: {
      type: String,
      trim: true,
      maxlength: 200,
    },
    severity: {
      type: String,
      required: true,
      enum: SEVERITIES,
    },
    status: {
      type: String,
      enum: STATUSES,
      default: "open",
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    timeline: {
      type: [timelineEntrySchema],
      default: [],
    },
  },
  { timestamps: true }
);

const Incident = mongoose.model("Incident", incidentSchema);

export {
  SEVERITIES,
  STATUSES,
  MAX_TITLE_LENGTH,
  MAX_DESCRIPTION_LENGTH,
  MAX_SERVICE_LENGTH,
  MAX_NOTE_LENGTH,
  MAX_PAGE,
};
export default Incident;
