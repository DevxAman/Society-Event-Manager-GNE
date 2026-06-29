const { auth } = require("./auth");

function adminAuth(req, res, next) {
  auth(req, res, (err) => {
    if (err) return;
    if (req.user.role !== "admin") {
      return res.status(403).json({ error: "Admin access required" });
    }
    next();
  });
}

module.exports = { adminAuth };
