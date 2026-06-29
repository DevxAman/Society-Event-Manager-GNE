const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("./models/User");

mongoose.connect("mongodb://127.0.0.1:27017/gndec-events");

async function seed() {
  try {
    const existing = await User.findOne({ username: "admin" });
    if (existing) {
      console.log("Admin user already exists, skipping creation.");
    } else {
      const user = new User({
        username: "admin",
        password: "admin123",
        society: "Admin",
        role: "admin",
      });
      await user.save();
      console.log("Admin user created: username=admin, password=admin123");
    }

    const societies = [
      { username: "csi_user", society: "csi" },
      { username: "datascience_user", society: "datascience" },
      { username: "iste_user", society: "iste" },
      { username: "ncc_user", society: "ncc" },
      { username: "nss_user", society: "nss" },
      { username: "sports_user", society: "sports" },
      { username: "cultural_user", society: "cultural" },
    ];

    for (const s of societies) {
      const exists = await User.findOne({ username: s.username });
      if (!exists) {
        const u = new User({ username: s.username, password: "user123", society: s.society, role: "user" });
        await u.save();
        console.log(`User created: ${s.username} (${s.society})`);
      }
    }

    console.log("Seed completed.");
    mongoose.disconnect();
  } catch (err) {
    console.error("Seed error:", err);
    mongoose.disconnect();
  }
}

seed();
