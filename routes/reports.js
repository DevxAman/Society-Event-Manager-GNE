const express = require("express");
const path = require("path");
const fs = require("fs");
const Event = require("../models/Event");
const Report = require("../models/Report");
const { auth } = require("../middleware/auth");
const { generateReportHTML,generatePDF } = require("../utils/reportGenerator");

const router = express.Router();

router.get("/event/:eventId", auth, async (req, res) => {
  try {
    const event = await Event.findById(req.params.eventId);
    if (!event) return res.status(404).json({ error: "Event not found" });

    if (req.user.role !== "admin" && event.user.toString() !== req.user.id) {
      return res.status(403).json({ error: "Not authorized" });
    }

    const html = generateReportHTML(event.toObject());

    const report = await Report.findOne({ event: event._id });

    res.json({
      event,
      reportPreview: html,
      report: report
        ? {
            id: report._id,
            pdfPath: report.pdfPath,
            generatedAt: report.generatedAt,
          }
        : null,
    });
  } catch (err) {
    console.error("Report preview error:", err);
    res.status(500).json({ error: "Server error" });
  }
});

router.get("/event/:eventId/download", auth, async (req, res) => {
  try {
    const event = await Event.findById(req.params.eventId);
    if (!event) return res.status(404).json({ error: "Event not found" });

    if (req.user.role !== "admin" && event.user.toString() !== req.user.id) {
      return res.status(403).json({ error: "Not authorized" });
    }

    const report = await Report.findOne({ event: event._id });
    if (!report || !report.pdfPath) {
      return res.status(404).json({ error: "Report not generated yet" });
    }

    const dir = path.join(__dirname, "..", "uploads", "reports");

// ✅ ensure directory exists
if (!fs.existsSync(dir)) {
  fs.mkdirSync(dir, { recursive: true });
}

const pdfPath = path.join(dir, `report-${report._id}.pdf`);
    if (!fs.existsSync(pdfPath)) {
  console.log("PDF missing, regenerating...");

  // regenerate PDF automatically
  await generatePDF(event.toObject(), pdfPath);

  if (!fs.existsSync(pdfPath)) {
    return res.status(500).json({ error: "Failed to generate PDF" });
  }
}

    const safeName = (event.eventName || "event-report").replace(/[^a-zA-Z0-9_-]/g, "_");
    res.download(pdfPath, `${safeName}-report.pdf`);
  } catch (err) {
    console.error("Report download error:", err);
    res.status(500).json({ error: "Server error" });
  }
});

module.exports = router;
