const jwt = require("jsonwebtoken");

const JWT_SECRET = process.env.JWT_SECRET || "gndec-event-manager-secret-key-2026";

function auth(req, res, next) {
  let token = req.query.token;
  if (!token) {
    const header = req.headers.authorization;
    if (header && header.startsWith("Bearer ")) {
      token = header.split(" ")[1];
    }
  }

  if (!token) {
    return res.status(401).json({ error: "No token provided" });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
}

module.exports = { auth, JWT_SECRET };
