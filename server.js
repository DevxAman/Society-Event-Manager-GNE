const express = require("express");
const path = require("path");
const connectDB = require("./config/database");
require("dotenv").config();

const app = express();

connectDB();

app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true, limit: "50mb" }));

// ===== STATIC FILES =====
app.use("/uploads", express.static("uploads"));
app.use("/Images", express.static("public/Images"));  // ✅ ADD THIS LINE
app.use(express.static("public"));

// ===== ROUTES =====
app.use("/api/auth", require("./routes/auth"));
app.use("/api/events", require("./routes/events"));
app.use("/api/reports", require("./routes/reports"));
app.use("/api/admin", require("./routes/admin"));

// ===== FRONTEND ROUTES =====
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.get("/dashboard", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "dashboard.html"));
});

app.get("/create-event", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "create-event.html"));
});

app.get("/all-events", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "all-events.html"));
});

// ===== START SERVER =====
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
});