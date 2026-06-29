const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const Event = require("../models/Event");
const Report = require("../models/Report");
const { auth } = require("../middleware/auth");
const { generateReportHTML, generatePDF } = require("../utils/reportGenerator");

const router = express.Router();

const uploadsDir = path.join(__dirname, "..", "uploads");
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => {
    const uniqueName = `${Date.now()}-${Math.round(Math.random() * 1e9)}${path.extname(file.originalname)}`;
    cb(null, uniqueName);
  },
});

const fileFilter = (req, file, cb) => {
  const allowed = /jpeg|jpg|png|gif|webp|pdf/;
  const extOk = allowed.test(path.extname(file.originalname).toLowerCase());
  const mimeOk = allowed.test(file.mimetype.split("/")[1]);
  if (extOk || mimeOk) {
    cb(null, true);
  } else {
    cb(new Error("Only image files and PDFs are allowed"), false);
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 10 * 1024 * 1024 },
});

router.post("/", auth, upload.fields([
  { name: "poster", maxCount: 1 },
  { name: "photos", maxCount: 10 },
]), async (req, res) => {
  try {
    const body = JSON.parse(req.body.data || "{}");

    const files = req.files || {};
    const posterFile = files.poster ? files.poster[0] : null;
    const photoFiles = files.photos || [];

    const eventData = {
      user: req.user.id,
      status: "completed",
      eventName: body.eventName || "",
      eventDescription: body.eventDescription || "",
      organizingSociety: body.organizingSociety || "",
      eventSubcategory: body.eventSubcategory || "",
      eventLevel: body.eventLevel || "",
      eventMode: body.eventMode || "",
      locationType: body.locationType || "within",
      withinVenue: body.withinVenue || "",
      outsideInstituteName: body.outsideInstituteName || "",
      outsideAddress: body.outsideAddress || "",
      outsideDistrict: body.outsideDistrict || "",
      outsideState: body.outsideState || "",
      outsidePincode: body.outsidePincode || "",
      startDate: body.startDate || null,
      endDate: body.endDate || null,
      startTime: body.startTime || "",
      endTime: body.endTime || "",
      coordinatorName: body.coordinatorName || "",
      objectives: body.objectives || "",
      experts: body.experts || [],
      totalParticipants: Number(body.totalParticipants) || 0,
      participantLevel: body.participantLevel || "",
      hasExternal: body.hasExternal || "",
      participantDescription: body.participantDescription || "",
      externalParticipants: Number(body.externalParticipants) || 0,
      externalDescription: body.externalDescription || "",
      eventType: body.eventType || "",
      participationType: body.participationType || "",
      winnersData: body.winnersData || [],
      eventRemarks: body.eventRemarks || "",
      societySpecific: {
        techOutcomes: body.techOutcomes || "",
        toolsUsed: body.toolsUsed || "",
        prizeDetails: body.prizeDetails || "",
        judges: body.judges || "",
        campType: body.campType || "",
        cadetsCount: Number(body.cadetsCount) || 0,
        nccAchievements: body.nccAchievements || "",
        serviceType: body.serviceType || "",
        beneficiaries: Number(body.beneficiaries) || 0,
        volunteers: Number(body.volunteers) || 0,
      },
    };

    if (posterFile) {
      eventData.poster = `uploads/${posterFile.filename}`;
    }

    if (photoFiles.length > 0) {
      eventData.photos = photoFiles.map((f) => `uploads/${f.filename}`);
    }

    const event = await Event.create(eventData);

    const html = generateReportHTML(event.toObject());
    const pdfDir = path.join(uploadsDir, "reports");
    if (!fs.existsSync(pdfDir)) {
      fs.mkdirSync(pdfDir, { recursive: true });
    }
    const pdfFilename = `report-${event._id}.pdf`;
    const pdfPath = path.join(pdfDir, pdfFilename);

    let report = await Report.findOne({ event: event._id });
    if (!report) {
      report = await Report.create({ event: event._id, pdfPath: `uploads/reports/${pdfFilename}` });
    }

    await generatePDF(event.toObject(), pdfPath);

    event.reportGenerated = true;
    event.reportGeneratedAt = new Date();
    await event.save();

    report.generatedAt = new Date();
    await report.save();

    res.status(201).json({
      message: "Event submitted successfully",
      event,
      reportPreview: html,
      report: {
        id: report._id,
        pdfPath: report.pdfPath,
        generatedAt: report.generatedAt,
      },
    });
  } catch (err) {
    console.error("Create event error:", err);
    res.status(500).json({ error: err.message || "Server error" });
  }
});

router.get("/", auth, async (req, res) => {
  try {
    const filter = {};
    if (req.query.status) filter.status = req.query.status;
    if (req.query.society) filter.organizingSociety = req.query.society;

    if (req.user.role !== "admin") {
      filter.user = req.user.id;
    }

    const events = await Event.find(filter).sort({ updatedAt: -1 });
    res.json(events);
  } catch (err) {
    console.error("List events error:", err);
    res.status(500).json({ error: "Server error" });
  }
});

router.get("/:id", auth, async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) return res.status(404).json({ error: "Event not found" });

    if (req.user.role !== "admin" && event.user.toString() !== req.user.id) {
      return res.status(403).json({ error: "Not authorized" });
    }

    res.json(event);
  } catch (err) {
    console.error("Get event error:", err);
    res.status(500).json({ error: "Server error" });
  }
});

router.put("/:id", auth, upload.fields([
  { name: "poster", maxCount: 1 },
  { name: "photos", maxCount: 10 },
]), async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) return res.status(404).json({ error: "Event not found" });

    if (req.user.role !== "admin" && event.user.toString() !== req.user.id) {
      return res.status(403).json({ error: "Not authorized" });
    }

    const body = JSON.parse(req.body.data || "{}");

    const updateFields = [
      "eventName", "eventDescription", "organizingSociety", "eventSubcategory",
      "eventLevel", "eventMode", "locationType", "withinVenue",
      "outsideInstituteName", "outsideAddress", "outsideDistrict", "outsideState",
      "outsidePincode", "startTime", "endTime", "coordinatorName", "objectives",
      "participantLevel", "hasExternal", "participantDescription", "externalDescription",
      "eventType", "participationType", "eventRemarks",
    ];

    updateFields.forEach((field) => {
      if (body[field] !== undefined) event[field] = body[field];
    });

    if (body.startDate) event.startDate = body.startDate;
    if (body.endDate) event.endDate = body.endDate;
    if (body.totalParticipants !== undefined) event.totalParticipants = Number(body.totalParticipants);
    if (body.externalParticipants !== undefined) event.externalParticipants = Number(body.externalParticipants);
    if (body.experts) event.experts = body.experts;
    if (body.winnersData) event.winnersData = body.winnersData;

    if (body.techOutcomes !== undefined || body.toolsUsed !== undefined ||
        body.prizeDetails !== undefined || body.judges !== undefined ||
        body.campType !== undefined || body.cadetsCount !== undefined ||
        body.nccAchievements !== undefined || body.serviceType !== undefined ||
        body.beneficiaries !== undefined || body.volunteers !== undefined) {
      if (!event.societySpecific) event.societySpecific = {};
      if (body.techOutcomes !== undefined) event.societySpecific.techOutcomes = body.techOutcomes;
      if (body.toolsUsed !== undefined) event.societySpecific.toolsUsed = body.toolsUsed;
      if (body.prizeDetails !== undefined) event.societySpecific.prizeDetails = body.prizeDetails;
      if (body.judges !== undefined) event.societySpecific.judges = body.judges;
      if (body.campType !== undefined) event.societySpecific.campType = body.campType;
      if (body.cadetsCount !== undefined) event.societySpecific.cadetsCount = Number(body.cadetsCount);
      if (body.nccAchievements !== undefined) event.societySpecific.nccAchievements = body.nccAchievements;
      if (body.serviceType !== undefined) event.societySpecific.serviceType = body.serviceType;
      if (body.beneficiaries !== undefined) event.societySpecific.beneficiaries = Number(body.beneficiaries);
      if (body.volunteers !== undefined) event.societySpecific.volunteers = Number(body.volunteers);
    }

    const files = req.files || {};
    if (files.poster && files.poster[0]) {
      event.poster = `uploads/${files.poster[0].filename}`;
    }
    if (files.photos && files.photos.length > 0) {
      event.photos = [...(event.photos || []), ...files.photos.map((f) => `uploads/${f.filename}`)];
    }

    event.status = body.status || event.status;
    await event.save();

    if (event.status === "completed" && !event.reportGenerated) {
      const html = generateReportHTML(event.toObject());
      const pdfDir = path.join(uploadsDir, "reports");
      if (!fs.existsSync(pdfDir)) fs.mkdirSync(pdfDir, { recursive: true });
      const pdfFilename = `report-${event._id}.pdf`;
      const pdfPath = path.join(pdfDir, pdfFilename);
      await generatePDF(event.toObject(), pdfPath);

      let report = await Report.findOne({ event: event._id });
      if (!report) {
        report = await Report.create({ event: event._id, pdfPath: `uploads/reports/${pdfFilename}` });
      }
      report.generatedAt = new Date();
      await report.save();

      event.reportGenerated = true;
      event.reportGeneratedAt = new Date();
      await event.save();
    }

    res.json({ message: "Event updated", event });
  } catch (err) {
    console.error("Update event error:", err);
    res.status(500).json({ error: err.message || "Server error" });
  }
});

router.delete("/:id", auth, async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) return res.status(404).json({ error: "Event not found" });

    if (req.user.role !== "admin" && event.user.toString() !== req.user.id) {
      return res.status(403).json({ error: "Not authorized" });
    }

    await Report.deleteOne({ event: event._id });
    await Event.deleteOne({ _id: event._id });

    res.json({ message: "Event deleted" });
  } catch (err) {
    console.error("Delete event error:", err);
    res.status(500).json({ error: "Server error" });
  }
});

module.exports = router;
