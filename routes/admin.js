const express = require("express");
const path = require("path");
const fs = require("fs");
const archiver = require("archiver");
const User = require("../models/User");
const Event = require("../models/Event");
const Report = require("../models/Report");
const { adminAuth } = require("../middleware/adminAuth");
const { generateReportHTML, generatePDF } = require("../utils/reportGenerator");
console.log("archiver =", archiver);
console.log("type =", typeof archiver);
const router = express.Router();

router.get("/analytics", adminAuth, async (req, res) => {
  try {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfYear = new Date(now.getFullYear(), 0, 1);

    const [totalUsers, totalEvents, totalReports, reportsThisMonth, reportsThisYear] = await Promise.all([
      User.countDocuments(),
      Event.countDocuments(),
      Report.countDocuments(),
      Report.countDocuments({ generatedAt: { $gte: startOfMonth } }),
      Report.countDocuments({ generatedAt: { $gte: startOfYear } }),
    ]);

    res.json({ totalUsers, totalEvents, totalReports, reportsThisMonth, reportsThisYear });
  } catch (err) {
    console.error("Analytics error:", err);
    res.status(500).json({ error: "Server error" });
  }
});

router.get("/users", adminAuth, async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 20));
    const skip = (page - 1) * limit;
    const search = req.query.search || "";

    const match = {};
    if (search) {
      match.username = { $regex: search, $options: "i" };
    }

    const [users, total] = await Promise.all([
      User.find(match).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      User.countDocuments(match),
    ]);

    const userIds = users.map((u) => u._id);
    const eventCounts = await Event.aggregate([
      { $match: { user: { $in: userIds } } },
      { $group: { _id: "$user", count: { $sum: 1 } } },
    ]);
    const countMap = {};
    eventCounts.forEach((ec) => { countMap[ec._id.toString()] = ec.count; });

    const result = users.map((u) => ({
      _id: u._id,
      username: u.username,
      society: u.society,
      role: u.role,
      createdAt: u.createdAt,
      eventCount: countMap[u._id.toString()] || 0,
    }));

    res.json({ users: result, total, page, limit, pages: Math.ceil(total / limit) });
  } catch (err) {
    console.error("Admin users error:", err);
    res.status(500).json({ error: "Server error" });
  }
});

router.get("/users/past", adminAuth, async (req, res) => {
  try {
    const events = await Event.find().select("user eventName startDate status createdAt").lean();
    const userIds = [...new Set(events.map((e) => e.user.toString()))];
    const existingUsers = await User.find({ _id: { $in: userIds } }).select("_id").lean();
    const existingIds = new Set(existingUsers.map((u) => u._id.toString()));
    const orphanIds = userIds.filter((id) => !existingIds.has(id));

    const orphanMap = {};
    events.forEach((e) => {
      const uid = e.user.toString();
      if (orphanIds.includes(uid)) {
        if (!orphanMap[uid]) orphanMap[uid] = { userId: uid, events: [] };
        orphanMap[uid].events.push(e);
      }
    });

    const result = Object.values(orphanMap).map((entry) => ({
      userId: entry.userId,
      eventCount: entry.events.length,
      firstEventDate: entry.events.reduce((earliest, ev) => !earliest || ev.createdAt < earliest ? ev.createdAt : earliest, null),
      lastEventDate: entry.events.reduce((latest, ev) => !latest || ev.createdAt > latest ? ev.createdAt : latest, null),
      eventNames: [...new Set(entry.events.map((ev) => ev.eventName))],
    }));

    res.json({ pastUsers: result });
  } catch (err) {
    console.error("Admin past users error:", err);
    res.status(500).json({ error: "Server error" });
  }
});

router.get("/users/:id", adminAuth, async (req, res) => {
  try {
    const user = await User.findById(req.params.id).lean();
    if (!user) return res.status(404).json({ error: "User not found" });

    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 20));
    const skip = (page - 1) * limit;

    const [events, totalEvents] = await Promise.all([
      Event.find({ user: user._id }).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      Event.countDocuments({ user: user._id }),
    ]);

    const eventIds = events.map((e) => e._id);
    const reports = await Report.find({ event: { $in: eventIds } }).lean();
    const reportMap = {};
    reports.forEach((r) => { reportMap[r.event.toString()] = r; });

    const eventsWithReport = events.map((e) => ({
      _id: e._id,
      eventName: e.eventName,
      eventSubcategory: e.eventSubcategory,
      startDate: e.startDate,
      createdAt: e.createdAt,
      status: e.status,
      reportGenerated: e.reportGenerated,
      report: reportMap[e._id.toString()] || null,
    }));

    res.json({
      user: { _id: user._id, username: user.username, society: user.society, role: user.role, createdAt: user.createdAt },
      events: eventsWithReport,
      totalEvents,
      page,
      limit,
      pages: Math.ceil(totalEvents / limit),
    });
  } catch (err) {
    console.error("Admin user detail error:", err);
    res.status(500).json({ error: "Server error" });
  }
});

router.delete("/users/:id", adminAuth, async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ error: "User not found" });
    if (user.role === "admin") return res.status(403).json({ error: "Cannot delete admin users" });

    const eventIds = (await Event.find({ user: user._id }).distinct("_id"));
    await Event.deleteMany({ user: user._id });
    await Report.deleteMany({ event: { $in: eventIds } });
    await User.deleteOne({ _id: user._id });

    res.json({ message: "User deleted successfully" });
  } catch (err) {
    console.error("Admin delete user error:", err);
    res.status(500).json({ error: "Server error" });
  }
});

router.get("/events", adminAuth, async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 20));
    const skip = (page - 1) * limit;
    const { search, society, status } = req.query;

    const match = {};
    if (search) {
      if (/^[a-f0-9]{24}$/i.test(search)) {
        match.user = search;
      } else {
        match.eventName = { $regex: search, $options: "i" };
      }
    }
    if (society) match.organizingSociety = society;
    if (status) match.status = status;

    const [events, total] = await Promise.all([
      Event.find(match).sort({ createdAt: -1 }).skip(skip).limit(limit).populate("user", "username society").lean(),
      Event.countDocuments(match),
    ]);

    const eventIds = events.map((e) => e._id);
    const reports = await Report.find({ event: { $in: eventIds } }).lean();
    const reportMap = {};
    reports.forEach((r) => { reportMap[r.event.toString()] = r; });

    const result = events.map((e) => ({
      _id: e._id,
      eventName: e.eventName,
      organizingSociety: e.organizingSociety,
      eventSubcategory: e.eventSubcategory,
      startDate: e.startDate,
      status: e.status,
      reportGenerated: e.reportGenerated || !!reportMap[e._id.toString()],
      createdAt: e.createdAt,
      user: e.user ? { _id: e.user._id, username: e.user.username, society: e.user.society } : null,
      report: reportMap[e._id.toString()] || null,
    }));

    res.json({ events: result, total, page, limit, pages: Math.ceil(total / limit) });
  } catch (err) {
    console.error("Admin events error:", err);
    res.status(500).json({ error: "Server error" });
  }
});

router.get("/events/:id", adminAuth, async (req, res) => {
  try {
    const event = await Event.findById(req.params.id).populate("user", "username society").lean();
    if (!event) return res.status(404).json({ error: "Event not found" });

    const report = await Report.findOne({ event: event._id }).lean();
    const html = generateReportHTML(event);

    res.json({ event, reportPreview: html, report: report || null });
  } catch (err) {
    console.error("Admin event detail error:", err);
    res.status(500).json({ error: "Server error" });
  }
});

router.get("/events/:id/report", adminAuth, async (req, res) => {
  try {
    const event = await Event.findById(req.params.id).lean();
    if (!event) return res.status(404).json({ error: "Event not found" });

    const report = await Report.findOne({ event: event._id }).lean();
    const html = generateReportHTML(event);

    res.json({ reportPreview: html, report: report || null });
  } catch (err) {
    console.error("Admin report preview error:", err);
    res.status(500).json({ error: "Server error" });
  }
});

router.get("/events/:id/report/download", adminAuth, async (req, res) => {
  try {
    const event = await Event.findById(req.params.id).lean();
    if (!event) return res.status(404).json({ error: "Event not found" });

    let report = await Report.findOne({ event: event._id });

    if (!report || !report.pdfPath || !fs.existsSync(path.join(__dirname, "..", report.pdfPath))) {
      const pdfDir = path.join(__dirname, "..", "uploads", "reports");
      if (!fs.existsSync(pdfDir)) fs.mkdirSync(pdfDir, { recursive: true });
      const pdfFilename = `report-${event._id}.pdf`;
      const pdfPath = path.join(pdfDir, pdfFilename);
      await generatePDF(event, pdfPath);

      if (!report) {
        report = await Report.create({ event: event._id, pdfPath: `uploads/reports/${pdfFilename}` });
      } else {
        report.pdfPath = `uploads/reports/${pdfFilename}`;
        report.generatedAt = new Date();
        await report.save();
      }

      await Event.updateOne({ _id: event._id }, { reportGenerated: true, reportGeneratedAt: new Date() });
    }

    const pdfPath = path.join(__dirname, "..", report.pdfPath);
    if (!fs.existsSync(pdfPath)) {
      return res.status(404).json({ error: "PDF file not found" });
    }

    const safeName = (event.eventName || "event-report").replace(/[^a-zA-Z0-9_-]/g, "_");
    res.download(pdfPath, `${safeName}-report.pdf`);
  } catch (err) {
    console.error("Admin report download error:", err);
    res.status(500).json({ error: "Server error" });
  }
});

router.post("/reports/download/bulk", adminAuth, async (req, res) => {
  try {
    const { periodType, startDate, endDate } = req.body;

    if (!startDate || !endDate) {
      return res.status(400).json({ error: "startDate and endDate are required" });
    }

    const start = new Date(startDate);
    const end = new Date(endDate);
    end.setHours(23, 59, 59, 999);

    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      return res.status(400).json({ error: "Invalid date format" });
    }

    const events = await Event.find({
      reportGenerated: true,
      reportGeneratedAt: { $gte: start, $lte: end },
    }).lean();

    if (events.length === 0) {
      return res.status(404).json({ error: "No reports found for the selected period" });
    }

    const eventIds = events.map((e) => e._id);
    const reports = await Report.find({ event: { $in: eventIds } }).lean();
    const reportMap = {};
    reports.forEach((r) => { reportMap[r.event.toString()] = r; });

    const pdfDir = path.join(__dirname, "..", "uploads", "reports");
    if (!fs.existsSync(pdfDir)) { fs.mkdirSync(pdfDir, { recursive: true }); }

    // Ensure all PDFs exist on disk before streaming
    const pdfEntries = [];
    for (const event of events) {
      let report = reportMap[event._id.toString()];
      let pdfPath = report && report.pdfPath ? path.join(__dirname, "..", report.pdfPath) : null;

      if (!pdfPath || !fs.existsSync(pdfPath)) {
        const pdfFilename = `report-${event._id}.pdf`;
        pdfPath = path.join(pdfDir, pdfFilename);
        await generatePDF(event, pdfPath);
        if (!report) {
          report = await Report.create({ event: event._id, pdfPath: `uploads/reports/${pdfFilename}` });
        } else {
          await Report.updateOne(
            { _id: report._id },
            { pdfPath: `uploads/reports/${pdfFilename}`, generatedAt: new Date() }
          );
        }
        await Event.updateOne({ _id: event._id }, { reportGenerated: true, reportGeneratedAt: new Date() });
      }

      const safeName = (event.eventName || "event").replace(/[^a-zA-Z0-9_-]/g, "_") + "_" + event._id;
      pdfEntries.push({ path: pdfPath, name: `${safeName}-report.pdf` });
    }

    // Stream the ZIP
    res.setHeader("Content-Type", "application/zip");
    const periodLabel = periodType === "weekly" ? "weekly" : periodType === "monthly" ? "monthly" : "yearly";
    res.setHeader("Content-Disposition", `attachment; filename="reports-${periodLabel}-${start.toISOString().split("T")[0]}-to-${end.toISOString().split("T")[0]}.zip"`);

    const archive = archiver("zip", { zlib: { level: 5 } });
    archive.pipe(res);
    archive.on("error", (er) => { process.stderr.write("ARCHIVER ERR: " + (er.stack || er) + "\n"); });

    for (const entry of pdfEntries) {
      archive.file(entry.path, { name: entry.name });
    }

    if (pdfEntries.length === 0) {
      archive.append("No report PDF files found.", { name: "README.txt" });
    }

    archive.finalize();
  } catch (err) {
    process.stderr.write("BULK ERR: " + (err.stack || err) + "\n");
    if (!res.headersSent) {
      res.status(500).json({ error: err.message });
    }
  }
});

module.exports = router;
