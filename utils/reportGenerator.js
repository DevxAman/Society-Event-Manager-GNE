const PDFDocument = require("pdfkit");
const path = require("path");
const fs = require("fs");

function fmt(val, fallback = "—") {
  return val && val !== "" ? val : fallback;
}

function fmtDate(d) {
  if (!d) return "—";
  const dt = new Date(d);
  return dt.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
}

function esc(str) {
  return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

// ============================================
// GET SOCIETY LOGO
// ============================================

function getSocietyLogo(societyName) {
  const logoMap = {
    "CSI - Computer Society of India": "/Images/CSIFINALLOGO (1).png",
    "CSI": "/Images/CSIFINALLOGO (1).png",
    "Data Science Club": "/Images/datascience-logo.png",
    "ISTE": "/Images/iste-logo.png",
    "NCC": "/Images/ncc-logo.png",
    "NSS": "/Images/nss-logo.png",
    "Sports Committee": "/Images/sports-logo.png",
    "Cultural Committee": "/Images/cultural-logo.png",
  };
  return logoMap[societyName] || null;
}

// ============================================
// HTML REPORT (Matches Template)
// ============================================

function generateReportHTML(eventData) {
  const e = eventData;
  const ss = e.societySpecific || {};
  const societyLogo = getSocietyLogo(e.organizingSociety);

  // Get full society name for display
  const societyDisplay = e.organizingSociety || "Society Name";

  let header = `
    <div style="text-align:center;border-bottom:2px solid #1a3a5c;padding-bottom:10px;margin-bottom:15px;">
      <div style="display:flex;align-items:center;justify-content:center;gap:12px;margin-bottom:3px;">
        <img src="/Images/gne_logo.png" alt="GNDEC Logo" style="height:45px;width:auto;">
        <div>
          <div style="font-size:18px;font-weight:700;color:#1a3a5c;letter-spacing:1px;">GURU NANAK DEV ENGINEERING COLLEGE</div>
          <div style="font-size:9px;color:#555;">An autonomous college u/s UGC Act- 1956 [2(f) and 12(B)]</div>
          <div style="font-size:9px;color:#555;">Gill Park, Ludhiana, Punjab – 141006</div>
        </div>
        ${societyLogo ? `<img src="${societyLogo}" alt="Society Logo" style="height:40px;width:auto;">` : ''}
      </div>
    </div>

    <div style="font-family:'Segoe UI',Arial,sans-serif;max-width:900px;margin:0 auto;padding:10px 30px;background:#fff;color:#333;font-size:13px;line-height:1.8;">

    <!-- EVENT NAME -->
    <div style="font-size:16px;font-weight:700;color:#1a3a5c;margin:8px 0 2px 0;">
      EVENT NAME: <span style="font-weight:400;color:#333;">${esc(e.eventName || "Not specified")}</span>
    </div>

    <!-- SOCIETY NAME -->
    <div style="font-size:13px;font-weight:600;color:#2a7fc1;margin-bottom:8px;">
      SOCIETY NAME: <span style="font-weight:400;color:#333;">${esc(societyDisplay)}</span>
    </div>

    <!-- EVENT DETAILS -->
    <div style="margin-bottom:8px;">
      <div><strong>Type of Event:</strong> ${esc(fmt(e.eventSubcategory))}</div>
      <div><strong>Date:</strong> ${fmtDate(e.startDate)}${e.endDate && e.endDate !== e.startDate ? " to " + fmtDate(e.endDate) : ""}</div>
      <div><strong>Timing:</strong> ${esc(fmt(e.startTime))} to ${esc(fmt(e.endTime))}</div>
      <div><strong>Venue:</strong> ${e.locationType === "outside" ? esc(fmt(e.outsideInstituteName)) + ", " + esc(fmt(e.outsideDistrict)) + ", " + esc(fmt(e.outsideState)) : esc(fmt(e.withinVenue))}</div>
    </div>

    <!-- DESCRIPTION -->
    <div style="margin-top:8px;padding-top:8px;border-top:1px solid #ddd;">
      <div style="font-weight:600;font-size:14px;color:#1a3a5c;margin-bottom:4px;">BRIEF DETAILS OF EVENT:</div>
      <div style="font-size:12px;line-height:1.7;text-align:justify;">${esc(fmt(e.eventDescription))}</div>
    </div>`;

  // ===== HIGHLIGHTS =====
  let highlights = [];
  if (e.objectives) highlights.push(esc(e.objectives));
  if (e.eventRemarks) highlights.push(esc(e.eventRemarks));
  
  if (highlights.length > 0) {
    header += `<div style="margin-top:6px;">
      <div style="font-weight:600;font-size:13px;color:#1a3a5c;margin-bottom:2px;">Highlights:</div>
      <ul style="margin:0;padding-left:20px;font-size:12px;line-height:1.6;">`;
    highlights.forEach(h => {
      header += `<li>${h}</li>`;
    });
    header += `</ul></div>`;
  }

  // ===== EXPERTS =====
  if (e.experts && e.experts.length > 0) {
    header += `<div style="margin-top:6px;">
      <div style="font-weight:600;font-size:13px;color:#1a3a5c;margin-bottom:2px;">Expert/Guest Details:</div>`;
    e.experts.forEach((ex, i) => {
      header += `<div style="font-size:12px;padding:1px 10px;">• ${esc(fmt(ex.name))}${ex.affiliation ? ' (' + esc(ex.affiliation) + ')' : ''}</div>`;
    });
    header += `</div>`;
  }

  // ===== PARTICIPATION =====
  header += `<div style="margin-top:8px;padding-top:8px;border-top:1px solid #ddd;">
    <div style="font-weight:600;font-size:14px;color:#1a3a5c;margin-bottom:4px;">PARTICIPATION SUMMARY:</div>
    <div style="font-size:12px;">
      <div><strong>Total Participants:</strong> ${e.totalParticipants || 0}</div>
      <div><strong>Participant Level:</strong> ${esc(fmt(e.participantLevel))}</div>`;
  
  if (e.hasExternal === "yes") {
    header += `<div><strong>External Participants:</strong> ${e.externalParticipants || 0}</div>`;
    if (e.externalDescription) {
      header += `<div><strong>External Description:</strong> ${esc(e.externalDescription)}</div>`;
    }
  } else if (e.hasExternal === "no" && e.participantDescription) {
    header += `<div><strong>Participant Description:</strong> ${esc(e.participantDescription)}</div>`;
  }
  
  header += `</div></div>`;

  // ===== RESULTS =====
  header += `<div style="margin-top:8px;padding-top:8px;border-top:1px solid #ddd;">
    <div style="font-weight:600;font-size:14px;color:#1a3a5c;margin-bottom:4px;">RESULTS & ACHIEVEMENTS:</div>
    <div style="font-size:12px;">`;
  
  if (e.eventType === "Non-Competitive") {
    header += `<div>This was a <strong>Non-Competitive</strong> event.</div>`;
  } else if (e.eventType === "Competitive") {
    header += `<div><strong>Type:</strong> Competitive</div>`;
    if (e.participationType) {
      header += `<div><strong>Participation Type:</strong> ${esc(e.participationType)}</div>`;
    }
    if (e.winnersData && e.winnersData.length > 0) {
      e.winnersData.forEach((w) => {
        header += `<div style="margin-top:4px;"><strong>${esc(w.position)} Position:</strong></div>`;
        w.members.forEach((m, idx) => {
          header += `<div style="padding-left:20px;font-size:11px;">${idx+1}. ${esc(fmt(m.name))}${m.urn ? ' (URN: ' + esc(m.urn) + ')' : ''}${m.branch ? ' - ' + esc(m.branch) : ''}</div>`;
        });
      });
    }
  }
  
  header += `</div></div>`;

  // ===== SOCIETY SPECIFIC =====
  const ssItems = [];
  if (ss.techOutcomes) ssItems.push(["Technical Outcomes", ss.techOutcomes]);
  if (ss.toolsUsed) ssItems.push(["Tools/Technologies Used", ss.toolsUsed]);
  if (ss.prizeDetails) ssItems.push(["Prize/Winner Details", ss.prizeDetails]);
  if (ss.judges) ssItems.push(["Judges", ss.judges]);
  if (ss.campType) ssItems.push(["Camp/Training Type", ss.campType]);
  if (ss.cadetsCount) ssItems.push(["Cadets Participated", String(ss.cadetsCount)]);
  if (ss.nccAchievements) ssItems.push(["NCC Achievements", ss.nccAchievements]);
  if (ss.serviceType) ssItems.push(["Service Activity", ss.serviceType]);
  if (ss.beneficiaries) ssItems.push(["Beneficiaries Served", String(ss.beneficiaries)]);
  if (ss.volunteers) ssItems.push(["Volunteers", String(ss.volunteers)]);

  if (ssItems.length > 0) {
    header += `<div style="margin-top:8px;padding-top:8px;border-top:1px solid #ddd;">
      <div style="font-weight:600;font-size:14px;color:#1a3a5c;margin-bottom:4px;">SOCIETY SPECIFIC DETAILS:</div>
      <div style="font-size:12px;">`;
    ssItems.forEach(([key, val]) => {
      header += `<div><strong>${key}:</strong> ${esc(val)}</div>`;
    });
    header += `</div></div>`;
  }

  // ===== FOOTER =====
  const now = new Date();
  header += `
    <div style="margin-top:15px;padding-top:8px;border-top:1px solid #1a3a5c;font-size:9px;color:#888;text-align:center;">
      Report generated on ${now.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}
    </div>
  </div>`;

  return header;
}

// ============================================
// PDF GENERATION (Matches Template)
// ============================================

async function generatePDF(eventData, outputPath) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ 
        size: "A4", 
        margin: 50, 
        info: { Title: "GNDEC Event Report" } 
      });
      const stream = fs.createWriteStream(outputPath);
      doc.pipe(stream);
      const e = eventData;
      const ss = e.societySpecific || {};
      const pageWidth = 545;
      const leftMargin = 50;

      // ===== HEADER WITH LOGOS =====
      // Left Logo
      const logoPath = path.join(__dirname, "..", "public", "Images", "gne_logo.png");
      let startY = doc.y;
      
      if (fs.existsSync(logoPath)) {
        try {
          doc.image(logoPath, leftMargin, startY, { width: 45 });
        } catch (err) { /* skip */ }
      }

      // College Header
      doc.fontSize(14).fillColor("#1a3a5c").font("Helvetica-Bold").text(
        "GURU NANAK DEV ENGINEERING COLLEGE", 
        leftMargin + 55, 
        startY,
        { width: pageWidth - leftMargin - 100, align: "center" }
      );
      doc.fontSize(8).fillColor("#555").font("Helvetica").text(
        "An autonomous college u/s UGC Act- 1956 [2(f) and 12(B)]", 
        { align: "center" }
      );
      doc.fontSize(8).fillColor("#555").font("Helvetica").text(
        "Gill Park, Ludhiana, Punjab – 141006", 
        { align: "center" }
      );
      
      // Right Logo (Society)
      const societyLogo = getSocietyLogo(e.organizingSociety);
      if (societyLogo) {
        const societyLogoPath = path.join(__dirname, "..", "public", societyLogo);
        if (fs.existsSync(societyLogoPath)) {
          try {
            doc.image(societyLogoPath, pageWidth - 50, startY, { width: 40 });
          } catch (err) { /* skip */ }
        }
      }

      doc.moveDown(0.5);

      // ===== EVENT NAME =====
      doc.fontSize(13).fillColor("#1a3a5c").font("Helvetica-Bold").text(
        `EVENT NAME: ${e.eventName || "Not specified"}`,
        { align: "left" }
      );
      doc.moveDown(0.1);

      // ===== SOCIETY NAME =====
      doc.fontSize(11).fillColor("#2a7fc1").font("Helvetica-Bold").text(
        `SOCIETY NAME: ${e.organizingSociety || "Society Name"}`,
        { align: "left" }
      );
      doc.moveDown(0.3);

      // ===== EVENT DETAILS =====
      doc.fontSize(10).font("Helvetica").fillColor("#333");
      doc.text(`Type of Event: ${fmt(e.eventSubcategory)}`);
      doc.text(`Date: ${fmtDate(e.startDate)}${e.endDate && e.endDate !== e.startDate ? " to " + fmtDate(e.endDate) : ""}`);
      doc.text(`Timing: ${fmt(e.startTime)} to ${fmt(e.endTime)}`);
      if (e.locationType === "outside") {
        doc.text(`Venue: ${fmt(e.outsideInstituteName)}, ${fmt(e.outsideDistrict)}, ${fmt(e.outsideState)}`);
      } else {
        doc.text(`Venue: ${fmt(e.withinVenue)}`);
      }
      doc.moveDown(0.3);

      // ===== DESCRIPTION =====
      doc.fontSize(11).fillColor("#1a3a5c").font("Helvetica-Bold").text("BRIEF DETAILS OF EVENT:");
      doc.fontSize(10).font("Helvetica").fillColor("#333").text(fmt(e.eventDescription), { align: "justify" });
      doc.moveDown(0.2);

      // ===== HIGHLIGHTS =====
      let hasHighlights = false;
      if (e.objectives || e.eventRemarks) {
        doc.fontSize(11).fillColor("#1a3a5c").font("Helvetica-Bold").text("Highlights:");
        doc.fontSize(10).font("Helvetica").fillColor("#333");
        if (e.objectives) {
          doc.text(`• ${e.objectives}`, { indent: 10 });
        }
        if (e.eventRemarks) {
          doc.text(`• ${e.eventRemarks}`, { indent: 10 });
        }
        doc.moveDown(0.2);
      }

      // ===== EXPERTS =====
      if (e.experts && e.experts.length > 0) {
        doc.fontSize(11).fillColor("#1a3a5c").font("Helvetica-Bold").text("Expert/Guest Details:");
        doc.fontSize(10).font("Helvetica").fillColor("#333");
        e.experts.forEach((ex) => {
          doc.text(`• ${fmt(ex.name)}${ex.affiliation ? ' (' + fmt(ex.affiliation) + ')' : ''}`, { indent: 10 });
        });
        doc.moveDown(0.2);
      }

      // ===== PARTICIPATION =====
      doc.fontSize(11).fillColor("#1a3a5c").font("Helvetica-Bold").text("PARTICIPATION SUMMARY:");
      doc.fontSize(10).font("Helvetica").fillColor("#333");
      doc.text(`Total Participants: ${e.totalParticipants || 0}`);
      doc.text(`Participant Level: ${fmt(e.participantLevel)}`);
      if (e.hasExternal === "yes") {
        doc.text(`External Participants: ${e.externalParticipants || 0}`);
        if (e.externalDescription) {
          doc.text(`External Description: ${fmt(e.externalDescription)}`);
        }
      } else if (e.hasExternal === "no" && e.participantDescription) {
        doc.text(`Participant Description: ${fmt(e.participantDescription)}`);
      }
      doc.moveDown(0.2);

      // ===== RESULTS =====
      doc.fontSize(11).fillColor("#1a3a5c").font("Helvetica-Bold").text("RESULTS & ACHIEVEMENTS:");
      doc.fontSize(10).font("Helvetica").fillColor("#333");
      
      if (e.eventType === "Non-Competitive") {
        doc.text("This was a Non-Competitive event.");
      } else if (e.eventType === "Competitive") {
        doc.text(`Type: Competitive`);
        if (e.participationType) {
          doc.text(`Participation Type: ${fmt(e.participationType)}`);
        }
        if (e.winnersData && e.winnersData.length > 0) {
          e.winnersData.forEach((w) => {
            doc.fontSize(10).font("Helvetica-Bold").fillColor("#1a3a5c").text(`${w.position} Position:`);
            doc.fontSize(9).font("Helvetica").fillColor("#333");
            w.members.forEach((m, idx) => {
              doc.text(`${idx+1}. ${fmt(m.name)}${m.urn ? ' (URN: ' + fmt(m.urn) + ')' : ''}${m.branch ? ' - ' + fmt(m.branch) : ''}`, { indent: 15 });
            });
          });
        }
      }
      doc.moveDown(0.2);

      // ===== SOCIETY SPECIFIC =====
      const ssItems = [];
      if (ss.techOutcomes) ssItems.push(["Technical Outcomes", ss.techOutcomes]);
      if (ss.toolsUsed) ssItems.push(["Tools/Technologies Used", ss.toolsUsed]);
      if (ss.prizeDetails) ssItems.push(["Prize/Winner Details", ss.prizeDetails]);
      if (ss.judges) ssItems.push(["Judges", ss.judges]);
      if (ss.campType) ssItems.push(["Camp/Training Type", ss.campType]);
      if (ss.cadetsCount) ssItems.push(["Cadets Participated", String(ss.cadetsCount)]);
      if (ss.nccAchievements) ssItems.push(["NCC Achievements", ss.nccAchievements]);
      if (ss.serviceType) ssItems.push(["Service Activity", ss.serviceType]);
      if (ss.beneficiaries) ssItems.push(["Beneficiaries Served", String(ss.beneficiaries)]);
      if (ss.volunteers) ssItems.push(["Volunteers", String(ss.volunteers)]);

      if (ssItems.length > 0) {
        doc.fontSize(11).fillColor("#1a3a5c").font("Helvetica-Bold").text("SOCIETY SPECIFIC DETAILS:");
        doc.fontSize(10).font("Helvetica").fillColor("#333");
        ssItems.forEach(([key, val]) => {
          doc.text(`${key}: ${fmt(val)}`);
        });
        doc.moveDown(0.2);
      }

      // ===== FOOTER =====
      doc.moveDown(0.5);
      doc.strokeColor("#1a3a5c").lineWidth(1).moveTo(leftMargin, doc.y).lineTo(pageWidth, doc.y).stroke();
      doc.moveDown(0.1);
      const now = new Date();
      doc.fontSize(7).fillColor("#888").font("Helvetica").text(
        `Report generated on ${now.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}`,
        { align: "center" }
      );

      doc.end();
      stream.on("finish", resolve);
      stream.on("error", reject);
    } catch (err) {
      reject(err);
    }
  });
}

module.exports = { generateReportHTML, generatePDF };