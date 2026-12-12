import { Router } from "express";
import mongoose from "mongoose";
import Incident, {
  SEVERITIES,
  STATUSES,
  MAX_TITLE_LENGTH,
  MAX_DESCRIPTION_LENGTH,
  MAX_SERVICE_LENGTH,
  MAX_NOTE_LENGTH,
  MAX_PAGE,
} from "../models/Incident.js";
import requireAuth from "../middleware/requireAuth.js";
import { createError } from "../utils/errors.js";
import { requireTrimmedString } from "../utils/strings.js";

const router = Router();

router.use(requireAuth);

const escapeRegExp = (text) =>
  String(text).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const assertValidId = (id) => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw createError(400, "Invalid incident id");
  }
};

const findIncidentOr404 = async (id) => {
  assertValidId(id);
  const incident = await Incident.findById(id);
  if (!incident) {
    throw createError(404, "Incident not found");
  }
  return incident;
};

const ALLOWED_TRANSITIONS = {
  open: ["investigating", "resolved"],
  investigating: ["resolved", "open"],
  resolved: ["investigating"],
};

router.post("/", async (req, res, next) => {
  try {
    const { title, description, service, relatedDeployment, severity } =
      req.body ?? {};

    const trimmedTitle = requireTrimmedString(title, "Title is required");
    if (trimmedTitle.length > MAX_TITLE_LENGTH) {
      throw createError(400, `Title must be at most ${MAX_TITLE_LENGTH} characters`);
    }

    const trimmedDescription = requireTrimmedString(
      description,
      "Description is required"
    );
    if (trimmedDescription.length > MAX_DESCRIPTION_LENGTH) {
      throw createError(400, `Description must be at most ${MAX_DESCRIPTION_LENGTH} characters`);
    }

    const trimmedService = requireTrimmedString(service, "Service is required");
    if (trimmedService.length > MAX_SERVICE_LENGTH) {
      throw createError(400, `Service must be at most ${MAX_SERVICE_LENGTH} characters`);
    }

    const trimmedSeverity = requireTrimmedString(
      severity,
      `Severity must be one of: ${SEVERITIES.join(", ")}`
    );
    if (!SEVERITIES.includes(trimmedSeverity)) {
      throw createError(
        400,
        `Severity must be one of: ${SEVERITIES.join(", ")}`
      );
    }

    if (
      relatedDeployment !== undefined &&
      relatedDeployment !== null &&
      String(relatedDeployment).length > 200
    ) {
      throw createError(
        400,
        "Related deployment must be at most 200 characters"
      );
    }

    const incident = await Incident.create({
      title: trimmedTitle,
      description: trimmedDescription,
      service: trimmedService,
      relatedDeployment:
        relatedDeployment === undefined || relatedDeployment === null
          ? undefined
          : String(relatedDeployment).trim() || undefined,
      severity: trimmedSeverity,
      status: "open",
      createdBy: req.userId,
      timeline: [{ note: "Incident created", author: req.userId }],
    });

    res.status(201).json(incident);
  } catch (err) {
    next(err);
  }
});

router.get("/", async (req, res, next) => {
  try {
    const filter = {};

    if (req.query.status !== undefined) {
      const status = String(req.query.status);
      if (STATUSES.includes(status)) {
        filter.status = status;
      } else {
        throw createError(400, `Status must be one of: ${STATUSES.join(", ")}`);
      }
    }
    if (req.query.severity !== undefined) {
      const severity = String(req.query.severity);
      if (SEVERITIES.includes(severity)) {
        filter.severity = severity;
      } else {
        throw createError(400, `Severity must be one of: ${SEVERITIES.join(", ")}`);
      }
    }
    if (req.query.search !== undefined) {
      const search = String(req.query.search).trim();
      if (search) {
        filter.title = new RegExp(escapeRegExp(search), "i");
      }
    }

    const page = Math.min(
      MAX_PAGE,
      Math.max(1, parseInt(String(req.query.page ?? "1"), 10) || 1)
    );
    const limit = Math.min(
      50,
      Math.max(1, parseInt(String(req.query.limit ?? "20"), 10) || 20)
    );
    const skip = (page - 1) * limit;

    const [incidents, total] = await Promise.all([
      Incident.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      Incident.countDocuments(filter),
    ]);

    res.json({
      incidents,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    });
  } catch (err) {
    next(err);
  }
});

// NOTE: /stats must be registered before /:id — Express matches in
// registration order, so /:id first would swallow "stats" as an id.
router.get("/stats", async (_req, res, next) => {
  try {
    const [total, byStatusResult, bySeverityResult] = await Promise.all([
      Incident.countDocuments(),
      Incident.aggregate([
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),
      Incident.aggregate([
        { $group: { _id: "$severity", count: { $sum: 1 } } },
      ]),
    ]);

    const byStatus = { open: 0, investigating: 0, resolved: 0 };
    for (const row of byStatusResult) {
      if (row._id in byStatus) {
        byStatus[row._id] = row.count;
      }
    }

    const bySeverity = { low: 0, medium: 0, high: 0, critical: 0 };
    for (const row of bySeverityResult) {
      if (row._id in bySeverity) {
        bySeverity[row._id] = row.count;
      }
    }

    res.json({ total, byStatus, bySeverity });
  } catch (err) {
    next(err);
  }
});

router.get("/:id", async (req, res, next) => {
  try {
    const incident = await findIncidentOr404(req.params.id);
    res.json(incident);
  } catch (err) {
    next(err);
  }
});

router.patch("/:id/status", async (req, res, next) => {
  try {
    const { id } = req.params;
    assertValidId(id);

    const { status: requestedStatus, expectedStatus: requestedExpected } =
      req.body ?? {};

    const nextStatus = requireTrimmedString(
      requestedStatus,
      `Status must be one of: ${STATUSES.join(", ")}`
    );
    if (!STATUSES.includes(nextStatus)) {
      throw createError(400, `Status must be one of: ${STATUSES.join(", ")}`);
    }

    // Validate expectedStatus if provided, and use it for atomic conditional update
    let expectedStatus;
    if (requestedExpected !== undefined && requestedExpected !== null) {
      expectedStatus = requireTrimmedString(
        requestedExpected,
        `Status must be one of: ${STATUSES.join(", ")}`
      );
      if (!STATUSES.includes(expectedStatus)) {
        throw createError(400, `Status must be one of: ${STATUSES.join(", ")}`);
      }
      // Pre-check transition from expected status
      const allowed = ALLOWED_TRANSITIONS[expectedStatus] ?? [];
      if (!allowed.includes(nextStatus)) {
        throw createError(
          400,
          `Cannot change status from ${expectedStatus} to ${nextStatus}`
        );
      }
    }

    // Build conditional filter: match id and expected current status
    let filter;
    if (expectedStatus !== undefined) {
      filter = { _id: id, status: expectedStatus };
    } else {
      // No expectedStatus: allow any predecessor status
      const predecessors = Object.entries(ALLOWED_TRANSITIONS)
        .filter(([_, allowed]) => allowed.includes(nextStatus))
        .map(([from]) => from);
      filter = { _id: id, status: { $in: predecessors } };
    }

    // Atomic conditional update; return the pre-update doc so the timeline
    // note can use the status that was actually replaced.
    let previous = await Incident.findOneAndUpdate(
      filter,
      { $set: { status: nextStatus } },
      { new: false, runValidators: true }
    );

    if (!previous) {
      const incident = await Incident.findById(id);
      if (!incident) {
        throw createError(404, "Incident not found");
      }

      if (expectedStatus === undefined) {
        const allowedFromCurrent = ALLOWED_TRANSITIONS[incident.status] ?? [];
        if (!allowedFromCurrent.includes(nextStatus)) {
          throw createError(
            400,
            `Cannot change status from ${incident.status} to ${nextStatus}`
          );
        }

        // Rare race: status changed to another valid predecessor. Retry once.
        const retriedPrevious = await Incident.findOneAndUpdate(
          { _id: id, status: incident.status },
          { $set: { status: nextStatus } },
          { new: false, runValidators: true }
        );
        if (!retriedPrevious) {
          const latest = await Incident.findById(id);
          if (!latest) {
            throw createError(404, "Incident not found");
          }
          throw createError(
            400,
            `Cannot change status from ${latest.status} to ${nextStatus}`
          );
        }
        previous = retriedPrevious;
      } else {
        // expectedStatus was sent but no longer matches the current status
        throw createError(
          409,
          `Incident status changed to ${incident.status}`
        );
      }
    }

    const updated = await Incident.findByIdAndUpdate(
      id,
      {
        $push: {
          timeline: {
            note: `Status changed from ${previous.status} to ${nextStatus}`,
            author: req.userId,
          },
        },
      },
      { new: true }
    );

    res.json(updated);
  } catch (err) {
    next(err);
  }
});

router.post("/:id/notes", async (req, res, next) => {
  try {
    const incident = await findIncidentOr404(req.params.id);

    const { note } = req.body ?? {};
    const trimmedNote = requireTrimmedString(note, "Note is required");
    if (trimmedNote.length > MAX_NOTE_LENGTH) {
      throw createError(
        400,
        `Note must be at most ${MAX_NOTE_LENGTH} characters`
      );
    }

    incident.timeline.push({
      note: trimmedNote,
      author: req.userId,
    });
    await incident.save();

    res.json(incident);
  } catch (err) {
    next(err);
  }
});

router.delete("/:id", async (req, res, next) => {
  try {
    const incident = await findIncidentOr404(req.params.id);

    if (String(incident.createdBy) !== String(req.userId)) {
      throw createError(403, "Only the creator can delete this incident");
    }

    await incident.deleteOne();
    res.json({ message: "Incident deleted" });
  } catch (err) {
    next(err);
  }
});

export default router;
