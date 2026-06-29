let selectedSocietyType = null;
let eventId = null;
let pincodeResponseData = null;
let lastSubmittedEventId = null;
let autoSaveInterval = null;
let saveTimeout = null;
let currentUserSociety = null;
let currentUserSocietyType = null;

// ============================================
// HELPER FUNCTIONS (Frontend)
// ============================================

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

function getToken() {
  return localStorage.getItem("token");
}

function getAuthHeaders() {
  const token = getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

// ============================================
// GET USER SOCIETY FROM LOGIN
// ============================================

function getUserSociety() {
  const society = localStorage.getItem("userSociety");
  return society || "csi";
}

function getUserSocietyDisplay() {
  const societyMap = {
    "csi": "CSI - Computer Society of India",
    "datascience": "Data Science Club",
    "iste": "ISTE",
    "ncc": "NCC",
    "nss": "NSS",
    "sports": "Sports Committee",
    "cultural": "Cultural Committee"
  };
  const society = getUserSociety();
  return societyMap[society] || society;
}

function getSocietyTypeFromUser() {
  const society = getUserSociety();
  const typeMap = {
    "csi": "technical",
    "datascience": "technical",
    "iste": "technical",
    "ncc": "ncc",
    "nss": "nss",
    "sports": "sports_cultural",
    "cultural": "sports_cultural"
  };
  return typeMap[society] || "technical";
}

function getSocietyValueFromUser() {
  const society = getUserSociety();
  const valueMap = {
    "csi": "CSI - Computer Society of India",
    "datascience": "Data Science Club",
    "iste": "ISTE",
    "ncc": "NCC",
    "nss": "NSS",
    "sports": "Sports Committee",
    "cultural": "Cultural Committee"
  };
  return valueMap[society] || "CSI - Computer Society of India";
}

// ============================================
// INITIALIZE FORM WITH USER'S SOCIETY
// ============================================

function initializeForm() {
  const society = getUserSociety();
  const societyDisplay = getUserSocietyDisplay();
  const societyType = getSocietyTypeFromUser();
  const societyValue = getSocietyValueFromUser();
  
  currentUserSociety = society;
  currentUserSocietyType = societyType;
  selectedSocietyType = societyType;
  
  const displayElement = document.getElementById("userSocietyDisplay");
  if (displayElement) {
    displayElement.textContent = societyDisplay;
  }
  
  let hiddenInput = document.getElementById("selectedSocietyHidden");
  if (!hiddenInput) {
    hiddenInput = document.createElement("input");
    hiddenInput.type = "hidden";
    hiddenInput.id = "selectedSocietyHidden";
    document.getElementById("eventForm").appendChild(hiddenInput);
  }
  hiddenInput.value = societyValue;
  
  document.getElementById("step1Cards").style.display = "none";
  document.getElementById("step2Form").style.display = "block";
  
  populateEventTypeDropdown(societyType);
  loadDynamicForm(societyType);
}

// ============================================
// AUTO-SAVE FUNCTIONS
// ============================================

function autoSaveDraft() {
  const eventName = document.getElementById('eventName')?.value;
  if (!eventName || eventName.trim() === '') {
    return;
  }

  const formData = getFormData();
  formData.timestamp = new Date().toISOString();
  formData.selectedSociety = selectedSocietyType;
  formData.userSociety = currentUserSociety;
  
  localStorage.setItem('eventDraft', JSON.stringify(formData));
  showSaveIndicator('💾 Auto-saved');
}

function getFormData() {
  const getValue = (id, dflt = "") => {
    const el = document.getElementById(id);
    return el ? el.value || dflt : dflt;
  };
  
  const getNumber = (id, dflt = "0") => {
    const el = document.getElementById(id);
    return el ? el.value || dflt : dflt;
  };
  
  const safeGet = (id) => document.getElementById(id);

  const hasExperts = safeGet("hasExperts")?.value;
  let expertData = [];
  if (hasExperts === "yes") {
    const expertCount = parseInt(safeGet("expertCount")?.value) || 0;
    for (let i = 1; i <= expertCount; i++) {
      const name = safeGet(`expertName_${i}`)?.value;
      const affiliation = safeGet(`expertAffiliation_${i}`)?.value;
      if (name || affiliation) {
        expertData.push({ name: name || "-", affiliation: affiliation || "-" });
      }
    }
  }

  let winnersData = [];
  const eventType = getValue("eventType");
  const participationType = safeGet("participationType")?.value;
  
  if (eventType === "Competitive" && participationType === "Individual") {
    const positionCount = parseInt(safeGet("positionCount")?.value) || 0;
    for (let i = 1; i <= positionCount; i++) {
      const name = safeGet(`winnerName_${i}`)?.value;
      if (name && name !== "") {
        winnersData.push({
          type: "individual",
          position: safeGet(`positionName_${i}`)?.value || `${i}`,
          members: [{
            name: name,
            urn: safeGet(`winnerURN_${i}`)?.value || "-",
            branch: safeGet(`winnerBranch_${i}`)?.value || "-"
          }]
        });
      }
    }
  }

  const isManual = safeGet("manualLocation")?.checked;
  let outsideDistrict, outsideState;
  if (isManual) {
    outsideDistrict = getValue("manualDistrict");
    outsideState = getValue("manualState");
  } else {
    outsideDistrict = getValue("outsideDistrict");
    outsideState = getValue("outsideState");
  }

  return {
    eventName: getValue("eventName"),
    eventDescription: getValue("eventDescription"),
    locationType: getValue("locationType"),
    venue: getValue("venue"),
    outsideInstituteName: getValue("outsideInstituteName"),
    outsidePincode: getValue("outsidePincode"),
    outsideDistrict: outsideDistrict,
    outsideState: outsideState,
    startDate: getValue("startDate"),
    endDate: getValue("endDate"),
    startTime: getValue("startTime"),
    endTime: getValue("endTime"),
    eventMode: getValue("eventMode"),
    coordinatorName: getValue("coordinatorName"),
    objectives: getValue("objectives"),
    eventLevel: getValue("eventLevel"),
    eventSubcategory: getValue("eventSubcategory"),
    totalParticipants: getNumber("totalParticipants"),
    participantLevel: getValue("participantLevel"),
    hasExternal: safeGet("hasExternal")?.value || "",
    participantDescription: getValue("participantDescription"),
    externalParticipants: getNumber("externalParticipants"),
    externalDescription: getValue("externalDescription"),
    eventType: getValue("eventType"),
    participationType: participationType,
    winnersData: winnersData,
    eventRemarks: getValue("eventRemarks"),
    hasExperts: hasExperts,
    expertCount: safeGet("expertCount")?.value || "0",
    expertData: expertData,
    techOutcomes: getValue("techOutcomes"),
    toolsUsed: getValue("toolsUsed"),
    prizeDetails: getValue("prizeDetails"),
    judges: getValue("judges"),
    campType: getValue("campType"),
    cadetsCount: getNumber("cadetsCount"),
    nccAchievements: getValue("nccAchievements"),
    serviceType: getValue("serviceType"),
    beneficiaries: getNumber("beneficiaries"),
    volunteers: getNumber("volunteers"),
    isManualLocation: isManual || false,
    userSociety: currentUserSociety,
  };
}

function restoreDraft() {
  const saved = localStorage.getItem('eventDraft');
  if (!saved) return false;
  
  try {
    const data = JSON.parse(saved);
    const savedTime = new Date(data.timestamp);
    const now = new Date();
    const hoursDiff = (now - savedTime) / (1000 * 60 * 60);
    
    if (hoursDiff > 24) {
      localStorage.removeItem('eventDraft');
      return false;
    }
    
    return data;
  } catch(e) {
    return false;
  }
}

function showSaveIndicator(message) {
  const indicator = document.getElementById('saveIndicator');
  const status = document.getElementById('saveStatus');
  const time = document.getElementById('saveTime');
  
  if (!indicator) return;
  
  indicator.style.display = 'block';
  if (status) status.textContent = message;
  if (time) {
    const now = new Date();
    time.textContent = now.toLocaleTimeString();
  }
  
  clearTimeout(window.indicatorTimeout);
  window.indicatorTimeout = setTimeout(() => {
    indicator.style.display = 'none';
  }, 3000);
}

function loadDraft() {
  const draftData = restoreDraft();
  if (!draftData) return false;
  
  const savedTime = new Date(draftData.timestamp);
  const timeStr = savedTime.toLocaleString();
  
  if (!confirm(`📝 You have a saved draft from ${timeStr}. Do you want to restore it?`)) {
    return false;
  }
  
  if (draftData.userSociety) {
    currentUserSociety = draftData.userSociety;
  }
  
  const fieldMappings = {
    'eventName': draftData.eventName,
    'eventDescription': draftData.eventDescription,
    'locationType': draftData.locationType,
    'venue': draftData.venue,
    'outsideInstituteName': draftData.outsideInstituteName,
    'outsidePincode': draftData.outsidePincode,
    'outsideDistrict': draftData.outsideDistrict,
    'outsideState': draftData.outsideState,
    'startDate': draftData.startDate,
    'endDate': draftData.endDate,
    'startTime': draftData.startTime,
    'endTime': draftData.endTime,
    'eventMode': draftData.eventMode,
    'coordinatorName': draftData.coordinatorName,
    'objectives': draftData.objectives,
    'eventLevel': draftData.eventLevel,
    'eventSubcategory': draftData.eventSubcategory,
    'totalParticipants': draftData.totalParticipants,
    'participantLevel': draftData.participantLevel,
    'hasExternal': draftData.hasExternal,
    'participantDescription': draftData.participantDescription,
    'externalParticipants': draftData.externalParticipants,
    'externalDescription': draftData.externalDescription,
    'eventType': draftData.eventType,
    'participationType': draftData.participationType,
    'eventRemarks': draftData.eventRemarks,
    'techOutcomes': draftData.techOutcomes,
    'toolsUsed': draftData.toolsUsed,
    'prizeDetails': draftData.prizeDetails,
    'judges': draftData.judges,
    'campType': draftData.campType,
    'cadetsCount': draftData.cadetsCount,
    'nccAchievements': draftData.nccAchievements,
    'serviceType': draftData.serviceType,
    'beneficiaries': draftData.beneficiaries,
    'volunteers': draftData.volunteers,
  };
  
  Object.keys(fieldMappings).forEach(id => {
    const el = document.getElementById(id);
    if (el && fieldMappings[id] !== undefined && fieldMappings[id] !== null) {
      el.value = fieldMappings[id];
    }
  });
  
  if (draftData.isManualLocation) {
    const manualCheckbox = document.getElementById("manualLocation");
    if (manualCheckbox) {
      manualCheckbox.checked = true;
      toggleLocationMode();
    }
  }
  
  if (draftData.hasExperts === "yes") {
    const hasExpertsEl = document.getElementById("hasExperts");
    if (hasExpertsEl) hasExpertsEl.value = "yes";
    toggleExpertFields();
    
    const expertCountEl = document.getElementById("expertCount");
    if (expertCountEl && draftData.expertCount) {
      expertCountEl.value = draftData.expertCount;
      generateExpertFields();
      
      if (draftData.expertData && draftData.expertData.length > 0) {
        draftData.expertData.forEach((ex, i) => {
          const nameEl = document.getElementById(`expertName_${i + 1}`);
          const affEl = document.getElementById(`expertAffiliation_${i + 1}`);
          if (nameEl) nameEl.value = ex.name || '';
          if (affEl) affEl.value = ex.affiliation || '';
        });
      }
    }
  }
  
  toggleLocationFields();
  toggleParticipantFields();
  toggleResultsFields();
  
  if (draftData.participationType === "Individual") {
    toggleParticipationType();
    if (draftData.winnersData && draftData.winnersData.length > 0) {
      const positionCount = document.getElementById("positionCount");
      if (positionCount) {
        positionCount.value = draftData.winnersData.length;
        generatePositionWinners();
        
        draftData.winnersData.forEach((w, i) => {
          const nameEl = document.getElementById(`winnerName_${i + 1}`);
          const urnEl = document.getElementById(`winnerURN_${i + 1}`);
          const branchEl = document.getElementById(`winnerBranch_${i + 1}`);
          const posEl = document.getElementById(`positionName_${i + 1}`);
          
          if (nameEl && w.members[0]) nameEl.value = w.members[0].name || '';
          if (urnEl && w.members[0]) urnEl.value = w.members[0].urn || '';
          if (branchEl && w.members[0]) branchEl.value = w.members[0].branch || '';
          if (posEl) posEl.value = w.position || '';
        });
      }
    }
  }
  
  showSaveIndicator('📝 Draft restored');
  return true;
}

function clearDraft() {
  localStorage.removeItem('eventDraft');
  localStorage.removeItem('eventDraftId');
}

function startAutoSave() {
  if (autoSaveInterval) clearInterval(autoSaveInterval);
  
  autoSaveInterval = setInterval(() => {
    const step2Form = document.getElementById("step2Form");
    if (step2Form && step2Form.style.display === "block") {
      autoSaveDraft();
    }
  }, 30000);
}

// ============================================
// EXISTING FUNCTIONS
// ============================================

function toggleExpertFields() {
  const hasExperts = document.getElementById("hasExperts").value;
  const expertCountDiv = document.getElementById("expertCountDiv");
  const expertsContainer = document.getElementById("expertsContainer");
  if (hasExperts === "yes") {
    expertCountDiv.style.display = "block";
    generateExpertFields();
  } else {
    expertCountDiv.style.display = "none";
    expertsContainer.innerHTML = "";
  }
}

function generateExpertFields() {
  const count = parseInt(document.getElementById("expertCount").value) || 1;
  const expertsContainer = document.getElementById("expertsContainer");
  let html = "<h6>Expert/Guest Details</h6>";
  for (let i = 1; i <= count; i++) {
    html += `
      <div style="border:1px solid #ddd; padding:15px; margin-bottom:15px; border-radius:5px;">
        <strong>Expert/Guest ${i}</strong>
        <div class="form-group">
          <label>Name</label>
          <input type="text" id="expertName_${i}" class="form-control">
        </div>
        <div class="form-group">
          <label>Designation & Affiliation</label>
          <input type="text" id="expertAffiliation_${i}" class="form-control">
        </div>
      </div>`;
  }
  expertsContainer.innerHTML = html;
}

async function fetchLocationByPincode() {
  const pincode = document.getElementById("outsidePincode").value.trim();
  const districtInput = document.getElementById("outsideDistrict");
  const stateInput = document.getElementById("outsideState");
  if (pincode.length !== 6) {
    alert("Please enter a valid 6-digit pincode");
    return;
  }
  try {
    districtInput.value = "Loading...";
    stateInput.value = "Loading...";
    const response = await fetch(`https://api.postalpincode.in/pincode/${pincode}`);
    const data = await response.json();
    if (data[0].Status === "Success") {
      const po = data[0].PostOffice[0];
      districtInput.value = po.District || "";
      stateInput.value = po.State || "";
      alert(`Location found: ${po.District}, ${po.State}`);
    } else {
      alert("Pincode not found. Please check.");
      districtInput.value = "";
      stateInput.value = "";
    }
  } catch (error) {
    console.error("Error:", error);
    alert("Error fetching location data.");
    districtInput.value = "";
    stateInput.value = "";
  }
}

function populateEventTypeDropdown(societyType) {
  const dropdown = document.getElementById("eventSubcategory");
  if (!dropdown) return;
  dropdown.innerHTML = '<option value="">Select Event Type</option>';
  let options = [];
  switch (societyType) {
    case "technical":
      options = ["Hackathon", "Expert Talk Session", "Coding Competition", "Technical Quiz", "Project Exhibition", "Innovation Challenge", "AI/ML Event", "Cybersecurity Event", "Robotics Event", "Tech Fest"];
      break;
    case "sports_cultural":
      options = ["Cricket", "Football", "Volleyball", "Basketball", "Badminton", "Chess", "Table Tennis", "Dance Competition", "Music Competition", "Singing Event", "Drama", "Art Exhibition", "Literary Event", "Freshers", "Farewell"];
      break;
    case "ncc":
      options = ["Camp", "Parade", "Military Training", "Awareness Rally", "Leadership Camp"];
      break;
    case "nss":
      options = ["Blood Donation", "Tree Plantation", "Cleanliness Drive", "Awareness Campaign", "Health Camp", "Community Service"];
      break;
    default:
      options = [];
  }
  options.forEach((opt) => {
    const el = document.createElement("option");
    el.value = opt;
    el.textContent = opt;
    dropdown.appendChild(el);
  });
}

function loadDynamicForm(society) {
  const container = document.getElementById("dynamicFields");
  if (!container) return;
  let html = "";
  if (society === "technical") {
    html = `
      <div class="form-group"><label>Technical Outcomes</label><textarea id="techOutcomes" class="form-control" rows="3"></textarea></div>
      <div class="form-group"><label>Tools / Technologies Used</label><input type="text" id="toolsUsed" class="form-control"></div>`;
  } else if (society === "sports_cultural") {
    html = `
      <div class="form-group"><label>Winner Details</label><textarea id="prizeDetails" class="form-control" rows="3"></textarea></div>
      <div class="form-group"><label>Judges</label><input type="text" id="judges" class="form-control"></div>`;
  } else if (society === "ncc") {
    html = `
      <div class="form-group"><label>Camp / Training Type</label><input type="text" id="campType" class="form-control"></div>
      <div class="form-group"><label>Cadets Participated</label><input type="number" id="cadetsCount" class="form-control"></div>
      <div class="form-group"><label>Achievements</label><textarea id="nccAchievements" class="form-control" rows="3"></textarea></div>`;
  } else if (society === "nss") {
    html = `
      <div class="form-group"><label>Service Activity</label><input type="text" id="serviceType" class="form-control"></div>
      <div class="form-group"><label>Beneficiaries Served</label><input type="number" id="beneficiaries" class="form-control"></div>
      <div class="form-group"><label>Volunteers</label><input type="number" id="volunteers" class="form-control"></div>`;
  }
  container.innerHTML = html;
}

function toggleLocationFields() {
  const locationType = document.getElementById("locationType").value;
  const withinDiv = document.getElementById("withinVenueDiv");
  const outsideDiv = document.getElementById("outsideVenueDiv");
  if (locationType === "within") {
    withinDiv.style.display = "block";
    outsideDiv.style.display = "none";
  } else if (locationType === "outside") {
    withinDiv.style.display = "none";
    outsideDiv.style.display = "block";
  } else {
    withinDiv.style.display = "block";
    outsideDiv.style.display = "none";
  }
}

function toggleLocationMode() {
  const isManual = document.getElementById("manualLocation").checked;
  document.getElementById("apiLocationMode").style.display = isManual ? "none" : "block";
  document.getElementById("manualLocationMode").style.display = isManual ? "block" : "none";
}

function toggleParticipantFields() {
  const hasExternal = document.getElementById("hasExternal").value;
  const generalDiv = document.getElementById("generalParticipantDiv");
  const externalDiv = document.getElementById("externalDetailsDiv");
  if (hasExternal === "no") {
    generalDiv.style.display = "block";
    externalDiv.style.display = "none";
    document.getElementById("externalParticipants").value = "0";
    document.getElementById("externalDescription").value = "";
  } else if (hasExternal === "yes") {
    generalDiv.style.display = "none";
    externalDiv.style.display = "block";
    document.getElementById("participantDescription").value = "";
  } else {
    generalDiv.style.display = "none";
    externalDiv.style.display = "none";
  }
}

function toggleResultsFields() {
  const eventType = document.getElementById("eventType").value;
  const competitiveSection = document.getElementById("competitiveSection");
  if (eventType === "Competitive") {
    competitiveSection.style.display = "block";
  } else {
    competitiveSection.style.display = "none";
    document.getElementById("individualParticipation").style.display = "none";
    document.getElementById("teamParticipation").style.display = "none";
  }
}

function toggleParticipationType() {
  const participationType = document.getElementById("participationType").value;
  const individualDiv = document.getElementById("individualParticipation");
  const teamDiv = document.getElementById("teamParticipation");
  if (participationType === "Individual") {
    individualDiv.style.display = "block";
    teamDiv.style.display = "none";
    generatePositionWinners();
  } else if (participationType === "Team") {
    individualDiv.style.display = "none";
    teamDiv.style.display = "block";
    generateTeamPositions();
  } else {
    individualDiv.style.display = "none";
    teamDiv.style.display = "none";
  }
}

function generatePositionWinners() {
  const count = parseInt(document.getElementById("positionCount").value) || 1;
  const container = document.getElementById("positionsContainer");
  let html = "";
  for (let i = 1; i <= count; i++) {
    html += `
      <div class="position-card" id="positionCard_${i}">
        <h6>Position ${i}</h6>
        <div class="form-group"><label>Position (e.g., 1st, 2nd, 3rd)</label><input type="text" id="positionName_${i}" class="form-control" placeholder="e.g., 1st, 2nd, Winner, Runner-up"></div>
        <div class="form-group"><label>Student Name *</label><input type="text" id="winnerName_${i}" class="form-control" placeholder="Enter student name"></div>
        <div class="form-group"><label>URN (University Roll Number)</label><input type="text" id="winnerURN_${i}" class="form-control" placeholder="e.g., 2215001"></div>
        <div class="form-group">
          <label>Branch</label>
          <select id="winnerBranch_${i}" class="form-control" onchange="toggleOtherBranch(${i})">
            <option value="">Select Branch</option>
            <option value="CSE">CSE</option><option value="IT">IT</option><option value="ECE">ECE</option><option value="ME">ME</option><option value="CE">CE</option><option value="Other">Other</option>
          </select>
        </div>
        <div id="otherBranchDiv_${i}" style="display:none;"><div class="form-group"><label>Please specify branch</label><input type="text" id="winnerOtherBranch_${i}" class="form-control" placeholder="Enter branch name"></div></div>
      </div>`;
  }
  container.innerHTML = html;
}

function generateTeamPositions() {
  const positionCount = parseInt(document.getElementById("teamPositionCount").value) || 1;
  const container = document.getElementById("teamPositionsContainer");
  let html = "";
  for (let i = 1; i <= positionCount; i++) {
    html += `
      <div class="team-position-card" id="teamPositionCard_${i}">
        <h6>Position ${i}</h6>
        <div class="form-group"><label>Position (e.g., 1st, 2nd, 3rd)</label><input type="text" id="teamPositionName_${i}" class="form-control" placeholder="e.g., 1st, 2nd, Winner, Runner-up"></div>
        <div class="form-group"><label>Number of team members</label><input type="number" id="teamMemberCount_${i}" class="form-control" min="1" max="20" value="1" onchange="generateTeamMembers(${i})"></div>
        <div id="teamMembersContainer_${i}"></div>
      </div>`;
  }
  container.innerHTML = html;
  for (let i = 1; i <= positionCount; i++) {
    generateTeamMembers(i);
  }
}

function generateTeamMembers(positionIndex) {
  const memberCount = parseInt(document.getElementById(`teamMemberCount_${positionIndex}`).value) || 1;
  const container = document.getElementById(`teamMembersContainer_${positionIndex}`);
  let html = "";
  for (let j = 1; j <= memberCount; j++) {
    html += `
      <div class="member-card">
        <strong>Member ${j}</strong>
        <div class="form-group"><label>Name *</label><input type="text" id="teamWinnerName_${positionIndex}_${j}" class="form-control" placeholder="Enter student name"></div>
        <div class="form-group"><label>URN</label><input type="text" id="teamWinnerURN_${positionIndex}_${j}" class="form-control" placeholder="e.g., 2215001"></div>
        <div class="form-group">
          <label>Branch</label>
          <select id="teamWinnerBranch_${positionIndex}_${j}" class="form-control" onchange="toggleTeamOtherBranch(${positionIndex}, ${j})">
            <option value="">Select Branch</option>
            <option value="CSE">CSE</option><option value="IT">IT</option><option value="ECE">ECE</option><option value="ME">ME</option><option value="CE">CE</option><option value="Other">Other</option>
          </select>
        </div>
        <div id="teamOtherBranchDiv_${positionIndex}_${j}" style="display:none;"><div class="form-group"><label>Please specify branch</label><input type="text" id="teamWinnerOtherBranch_${positionIndex}_${j}" class="form-control" placeholder="Enter branch name"></div></div>
      </div>`;
  }
  container.innerHTML = html;
}

function toggleOtherBranch(index) {
  const branchSelect = document.getElementById(`winnerBranch_${index}`);
  const otherDiv = document.getElementById(`otherBranchDiv_${index}`);
  if (branchSelect.value === "Other") {
    otherDiv.style.display = "block";
  } else {
    otherDiv.style.display = "none";
    document.getElementById(`winnerOtherBranch_${index}`).value = "";
  }
}

function toggleTeamOtherBranch(positionIndex, memberIndex) {
  const branchSelect = document.getElementById(`teamWinnerBranch_${positionIndex}_${memberIndex}`);
  const otherDiv = document.getElementById(`teamOtherBranchDiv_${positionIndex}_${memberIndex}`);
  if (branchSelect.value === "Other") {
    otherDiv.style.display = "block";
  } else {
    otherDiv.style.display = "none";
    document.getElementById(`teamWinnerOtherBranch_${positionIndex}_${memberIndex}`).value = "";
  }
}

function getPositionSuffix(num) {
  if (num === 1) return "st";
  if (num === 2) return "nd";
  if (num === 3) return "rd";
  return "th";
}

// ============================================
// PREVIEW AND SUBMIT FUNCTIONS
// ============================================

function previewEvent() {
  const getValue = (id, dflt = "") => {
    const el = document.getElementById(id);
    return el ? el.value || dflt : dflt;
  };
  const getNumber = (id, dflt = "0") => {
    const el = document.getElementById(id);
    return el ? el.value || dflt : dflt;
  };

  const hasExperts = document.getElementById("hasExperts")?.value;
  let expertData = [];
  if (hasExperts === "yes") {
    const expertCount = parseInt(document.getElementById("expertCount")?.value) || 0;
    for (let i = 1; i <= expertCount; i++) {
      const name = document.getElementById(`expertName_${i}`)?.value;
      const affiliation = document.getElementById(`expertAffiliation_${i}`)?.value;
      if (name || affiliation) {
        expertData.push({ name: name || "-", affiliation: affiliation || "-" });
      }
    }
  }

  const isManual = document.getElementById("manualLocation")?.checked;
  let locationType = getValue("locationType");
  let withinVenue = getValue("venue");
  let outsideInstituteName = getValue("outsideInstituteName");
  let outsidePincode = getValue("outsidePincode");
  let outsideDistrict, outsideState;
  if (isManual) {
    outsideDistrict = getValue("manualDistrict");
    outsideState = getValue("manualState");
  } else {
    outsideDistrict = getValue("outsideDistrict");
    outsideState = getValue("outsideState");
  }

  const totalParticipants = getNumber("totalParticipants");
  const participantLevel = getValue("participantLevel");
  const hasExternal = document.getElementById("hasExternal")?.value;
  let participantDescription = "";
  let externalParticipants = "0";
  let externalDescription = "";
  if (hasExternal === "no") {
    participantDescription = getValue("participantDescription");
  } else if (hasExternal === "yes") {
    externalParticipants = getNumber("externalParticipants");
    externalDescription = getValue("externalDescription");
  }

  const eventType = getValue("eventType");
  const participationType = document.getElementById("participationType")?.value;
  let winnersData = [];
  if (eventType === "Competitive" && participationType === "Individual") {
    const positionCount = parseInt(document.getElementById("positionCount")?.value) || 0;
    for (let i = 1; i <= positionCount; i++) {
      const positionName = document.getElementById(`positionName_${i}`)?.value;
      const name = document.getElementById(`winnerName_${i}`)?.value;
      const urn = document.getElementById(`winnerURN_${i}`)?.value;
      let branch = document.getElementById(`winnerBranch_${i}`)?.value;
      if (branch === "Other") branch = document.getElementById(`winnerOtherBranch_${i}`)?.value || "Other";
      if (name && name !== "") {
        winnersData.push({
          type: "individual",
          position: positionName || `${i}${getPositionSuffix(i)}`,
          members: [{ name, urn: urn || "-", branch: branch || "-" }],
        });
      }
    }
  } else if (eventType === "Competitive" && participationType === "Team") {
    const positionCount = parseInt(document.getElementById("teamPositionCount")?.value) || 0;
    for (let i = 1; i <= positionCount; i++) {
      const positionName = document.getElementById(`teamPositionName_${i}`)?.value;
      const memberCount = parseInt(document.getElementById(`teamMemberCount_${i}`)?.value) || 0;
      const members = [];
      for (let j = 1; j <= memberCount; j++) {
        const name = document.getElementById(`teamWinnerName_${i}_${j}`)?.value;
        const urn = document.getElementById(`teamWinnerURN_${i}_${j}`)?.value;
        let branch = document.getElementById(`teamWinnerBranch_${i}_${j}`)?.value;
        if (branch === "Other") branch = document.getElementById(`teamWinnerOtherBranch_${i}_${j}`)?.value || "Other";
        if (name && name !== "") {
          members.push({ name, urn: urn || "-", branch: branch || "-" });
        }
      }
      if (members.length > 0) {
        winnersData.push({ type: "team", position: positionName || `${i}${getPositionSuffix(i)}`, members });
      }
    }
  }

  const eventRemarks = getValue("eventRemarks");

  const eventData = {
    eventName: getValue("eventName"),
    eventDescription: getValue("eventDescription"),
    organizingSociety: getValue("selectedSocietyHidden"),
    eventSubcategory: getValue("eventSubcategory"),
    startDate: getValue("startDate"),
    endDate: getValue("endDate"),
    startTime: getValue("startTime"),
    endTime: getValue("endTime"),
    locationType: locationType,
    withinVenue: withinVenue,
    outsideInstituteName: outsideInstituteName,
    outsideDistrict: outsideDistrict,
    outsideState: outsideState,
    outsidePincode: outsidePincode,
    coordinatorName: getValue("coordinatorName"),
    objectives: getValue("objectives"),
    eventLevel: getValue("eventLevel"),
    eventMode: getValue("eventMode"),
    totalParticipants: totalParticipants,
    participantLevel: participantLevel,
    hasExternal: hasExternal,
    participantDescription: participantDescription,
    externalParticipants: externalParticipants,
    externalDescription: externalDescription,
    eventType: eventType,
    participationType: participationType,
    winnersData: winnersData,
    eventRemarks: eventRemarks,
    techOutcomes: getValue("techOutcomes"),
    toolsUsed: getValue("toolsUsed"),
    prizeDetails: getValue("prizeDetails"),
    judges: getValue("judges"),
    campType: getValue("campType"),
    cadetsCount: getNumber("cadetsCount"),
    nccAchievements: getValue("nccAchievements"),
    serviceType: getValue("serviceType"),
    beneficiaries: getNumber("beneficiaries"),
    volunteers: getNumber("volunteers"),
    expertData: expertData,
  };

  generatePreviewHTML(eventData);
}

function generatePreviewHTML(eventData) {
  const societyDisplay = getUserSocietyDisplay();
  
  let html = `
    <div style="font-family:'Segoe UI',Arial,sans-serif;max-width:900px;margin:0 auto;padding:20px;background:#fff;color:#333;font-size:13px;line-height:1.8;">
      <div style="text-align:center;border-bottom:2px solid #1a3a5c;padding-bottom:10px;margin-bottom:15px;">
        <div style="display:flex;align-items:center;justify-content:center;gap:12px;margin-bottom:3px;">
          <img src="/Images/gne_logo.png" alt="GNDEC Logo" style="height:45px;width:auto;">
          <div>
            <div style="font-size:18px;font-weight:700;color:#1a3a5c;">GURU NANAK DEV ENGINEERING COLLEGE</div>
            <div style="font-size:9px;color:#555;">An autonomous college u/s UGC Act- 1956 [2(f) and 12(B)]</div>
            <div style="font-size:9px;color:#555;">Gill Park, Ludhiana, Punjab – 141006</div>
          </div>
        </div>
      </div>
      
      <div style="font-size:16px;font-weight:700;color:#1a3a5c;margin:8px 0 2px 0;">
        EVENT NAME: <span style="font-weight:400;color:#333;">${esc(eventData.eventName || "Not specified")}</span>
      </div>
      
      <div style="font-size:13px;font-weight:600;color:#2a7fc1;margin-bottom:8px;">
        SOCIETY NAME: <span style="font-weight:400;color:#333;">${esc(societyDisplay)}</span>
      </div>
      
      <div style="margin-bottom:8px;">
        <div><strong>Type of Event:</strong> ${esc(fmt(eventData.eventSubcategory))}</div>
        <div><strong>Date:</strong> ${fmtDate(eventData.startDate)}${eventData.endDate && eventData.endDate !== eventData.startDate ? " to " + fmtDate(eventData.endDate) : ""}</div>
        <div><strong>Timing:</strong> ${esc(fmt(eventData.startTime))} to ${esc(fmt(eventData.endTime))}</div>
        <div><strong>Venue:</strong> ${eventData.locationType === "outside" ? esc(fmt(eventData.outsideInstituteName)) + ", " + esc(fmt(eventData.outsideDistrict)) + ", " + esc(fmt(eventData.outsideState)) : esc(fmt(eventData.withinVenue))}</div>
      </div>
      
      <div style="margin-top:8px;padding-top:8px;border-top:1px solid #ddd;">
        <div style="font-weight:600;font-size:14px;color:#1a3a5c;margin-bottom:4px;">BRIEF DETAILS OF EVENT:</div>
        <div style="font-size:12px;line-height:1.7;text-align:justify;">${esc(fmt(eventData.eventDescription))}</div>
      </div>
      
      <div style="margin-top:8px;padding-top:8px;border-top:1px solid #ddd;">
        <div style="font-weight:600;font-size:14px;color:#1a3a5c;margin-bottom:4px;">PARTICIPATION SUMMARY:</div>
        <div style="font-size:12px;">
          <div><strong>Total Participants:</strong> ${eventData.totalParticipants || 0}</div>
          <div><strong>Participant Level:</strong> ${esc(fmt(eventData.participantLevel))}</div>
        </div>
      </div>
      
      <div style="margin-top:8px;padding-top:8px;border-top:1px solid #1a3a5c;font-size:9px;color:#888;text-align:center;">
        Report generated on ${new Date().toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}
      </div>
    </div>
  `;
  
  document.getElementById("reportPreview").innerHTML = html;
  document.getElementById("step2Form").style.display = "none";
  document.getElementById("step3Preview").style.display = "block";
}

function goBackToForm() {
  document.getElementById("step3Preview").style.display = "none";
  document.getElementById("step2Form").style.display = "block";
}

// ============================================
// VALIDATION FUNCTIONS
// ============================================

function validateRequiredFields() {
  const requiredFields = document.querySelectorAll('#eventForm [required]');
  let isValid = true;
  let firstInvalid = null;
  let errorMessages = [];

  requiredFields.forEach(field => {
    if (field.style.display === 'none' || field.disabled) return;
    
    let parent = field.parentElement;
    while (parent) {
      if (parent.style.display === 'none') return;
      parent = parent.parentElement;
    }

    if (field.id === 'outsideDistrict' || field.id === 'outsideState') {
      const locationType = document.getElementById('locationType').value;
      const isManual = document.getElementById('manualLocation').checked;
      if (locationType !== 'outside' || isManual) return;
      
      if (!field.value || field.value.trim() === '') {
        isValid = false;
        field.style.borderColor = '#d9534f';
        if (!firstInvalid) firstInvalid = field;
        const label = field.previousElementSibling?.textContent || field.id || 'Field';
        errorMessages.push(`${label} is required`);
        return;
      }
      return;
    }

    if (field.id === 'venue') {
      const locationType = document.getElementById('locationType').value;
      if (locationType !== 'within') return;
    }

    if (field.id === 'manualCity' || field.id === 'manualDistrict' || field.id === 'manualState') {
      const locationType = document.getElementById('locationType').value;
      const isManual = document.getElementById('manualLocation').checked;
      if (locationType !== 'outside' || !isManual) return;
    }

    if (field.value === null || field.value.trim() === '') {
      isValid = false;
      field.style.borderColor = '#d9534f';
      if (!firstInvalid) firstInvalid = field;
      const label = field.previousElementSibling?.textContent || field.id || 'Field';
      errorMessages.push(`${label} is required`);
    } else {
      field.style.borderColor = '';
    }
  });

  const locationType = document.getElementById('locationType').value;
  if (!locationType) {
    isValid = false;
    document.getElementById('locationType').style.borderColor = '#d9534f';
    if (!firstInvalid) firstInvalid = document.getElementById('locationType');
    errorMessages.push('Location Type is required');
  } else if (locationType === 'within') {
    const venue = document.getElementById('venue');
    if (!venue.value || venue.value.trim() === '') {
      isValid = false;
      venue.style.borderColor = '#d9534f';
      if (!firstInvalid) firstInvalid = venue;
      errorMessages.push('Venue is required for on-campus events');
    }
  } else if (locationType === 'outside') {
    const isManual = document.getElementById('manualLocation').checked;
    if (isManual) {
      const manualFields = ['manualCity', 'manualDistrict', 'manualState'];
      manualFields.forEach(id => {
        const field = document.getElementById(id);
        if (!field.value || field.value.trim() === '') {
          isValid = false;
          field.style.borderColor = '#d9534f';
          if (!firstInvalid) firstInvalid = field;
          const label = field.previousElementSibling?.textContent || id || 'Field';
          errorMessages.push(`${label} is required`);
        }
      });
    } else {
      const outsideInstitute = document.getElementById('outsideInstituteName');
      const pincode = document.getElementById('outsidePincode');
      const district = document.getElementById('outsideDistrict');
      const state = document.getElementById('outsideState');
      
      if (!outsideInstitute.value || outsideInstitute.value.trim() === '') {
        isValid = false;
        outsideInstitute.style.borderColor = '#d9534f';
        if (!firstInvalid) firstInvalid = outsideInstitute;
        errorMessages.push('Institute Name is required');
      }
      if (!pincode.value || pincode.value.trim() === '' || pincode.value.length !== 6) {
        isValid = false;
        pincode.style.borderColor = '#d9534f';
        if (!firstInvalid) firstInvalid = pincode;
        errorMessages.push('Valid 6-digit Pincode is required');
      }
      if (!district.value || district.value.trim() === '') {
        isValid = false;
        district.style.borderColor = '#d9534f';
        if (!firstInvalid) firstInvalid = district;
        errorMessages.push('District is required (use manual entry if API fails)');
      }
      if (!state.value || state.value.trim() === '') {
        isValid = false;
        state.style.borderColor = '#d9534f';
        if (!firstInvalid) firstInvalid = state;
        errorMessages.push('State is required (use manual entry if API fails)');
      }
    }
  }

  const eventType = document.getElementById('eventType').value;
  if (eventType === 'Competitive') {
    const participationType = document.getElementById('participationType').value;
    if (!participationType) {
      isValid = false;
      document.getElementById('participationType').style.borderColor = '#d9534f';
      if (!firstInvalid) firstInvalid = document.getElementById('participationType');
      errorMessages.push('Participation Type is required for competitive events');
    }
  }

  if (!isValid && firstInvalid) {
    if (errorMessages.length > 0) {
      alert(`Please fix the following errors:\n\n${errorMessages.join('\n')}`);
    }
    firstInvalid.focus();
    firstInvalid.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  return isValid;
}

// ============================================
// DOWNLOAD REPORT
// ============================================

async function downloadReport(eventId) {
  const token = getToken();
  if (!token) {
    alert("Please login first");
    window.location.href = "index.html";
    return;
  }

  try {
    const res = await fetch(`/api/reports/event/${eventId}/download`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!res.ok) {
      const err = await res.json();
      alert(err.error || "Download failed");
      return;
    }

    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);

    const eventName = document.getElementById('eventName')?.value || 'event-report';
    const safeName = eventName.replace(/[^a-zA-Z0-9_-]/g, "_");
    
    const a = document.createElement("a");
    a.href = url;
    a.download = `${safeName}-report.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();

    window.URL.revokeObjectURL(url);
  } catch (err) {
    console.error("Download error:", err);
    alert("Error downloading report. Please try again.");
  }
}

// ============================================
// SAVE DRAFT
// ============================================

async function saveDraft() {
  const token = getToken();
  if (!token) {
    alert("Please login first");
    window.location.href = "index.html";
    return;
  }

  const getValue = (id, dflt = "") => {
    const el = document.getElementById(id);
    return el ? el.value || dflt : dflt;
  };

  const getNumber = (id, dflt = "0") => {
    const el = document.getElementById(id);
    return el ? el.value || dflt : dflt;
  };

  const safeGet = (id) => document.getElementById(id);

  const hasExperts = safeGet("hasExperts")?.value;
  let expertData = [];

  if (hasExperts === "yes") {
    const expertCount = parseInt(safeGet("expertCount")?.value) || 0;
    for (let i = 1; i <= expertCount; i++) {
      const name = safeGet(`expertName_${i}`)?.value;
      const affiliation = safeGet(`expertAffiliation_${i}`)?.value;
      if (name || affiliation) {
        expertData.push({
          name: name || "-",
          affiliation: affiliation || "-",
        });
      }
    }
  }

  const isManual = safeGet("manualLocation")?.checked;
  let outsideDistrict, outsideState;

  if (isManual) {
    outsideDistrict = getValue("manualDistrict");
    outsideState = getValue("manualState");
  } else {
    outsideDistrict = getValue("outsideDistrict");
    outsideState = getValue("outsideState");
  }

  const eventType = getValue("eventType");
  const participationType = safeGet("participationType")?.value;

  let winnersData = [];

  if (eventType === "Competitive" && participationType === "Individual") {
    const positionCount = parseInt(safeGet("positionCount")?.value) || 0;
    for (let i = 1; i <= positionCount; i++) {
      const positionName = safeGet(`positionName_${i}`)?.value;
      const name = safeGet(`winnerName_${i}`)?.value;
      const urn = safeGet(`winnerURN_${i}`)?.value;
      let branch = safeGet(`winnerBranch_${i}`)?.value;
      if (branch === "Other") {
        branch = safeGet(`winnerOtherBranch_${i}`)?.value || "Other";
      }
      if (name) {
        winnersData.push({
          type: "individual",
          position: positionName || `${i}`,
          members: [{ name, urn: urn || "-", branch: branch || "-" }],
        });
      }
    }
  }

  const dataObj = {
    eventName: getValue("eventName"),
    eventDescription: getValue("eventDescription"),
    organizingSociety: getValue("selectedSocietyHidden"),
    eventSubcategory: getValue("eventSubcategory"),
    startDate: getValue("startDate"),
    endDate: getValue("endDate"),
    startTime: getValue("startTime"),
    endTime: getValue("endTime"),
    locationType: getValue("locationType"),
    withinVenue: getValue("venue"),
    outsideInstituteName: getValue("outsideInstituteName"),
    outsideDistrict,
    outsideState,
    outsidePincode: getValue("outsidePincode"),
    coordinatorName: getValue("coordinatorName"),
    objectives: getValue("objectives"),
    eventLevel: getValue("eventLevel"),
    eventMode: getValue("eventMode"),
    totalParticipants: getNumber("totalParticipants"),
    participantLevel: getValue("participantLevel"),
    hasExternal: safeGet("hasExternal")?.value || "",
    participantDescription:
      safeGet("hasExternal")?.value === "no"
        ? getValue("participantDescription")
        : "",
    externalParticipants:
      safeGet("hasExternal")?.value === "yes"
        ? getNumber("externalParticipants")
        : "0",
    externalDescription:
      safeGet("hasExternal")?.value === "yes"
        ? getValue("externalDescription")
        : "",
    eventType,
    participationType,
    winnersData,
    eventRemarks: getValue("eventRemarks"),
    experts: expertData,
    techOutcomes: getValue("techOutcomes"),
    toolsUsed: getValue("toolsUsed"),
    prizeDetails: getValue("prizeDetails"),
    judges: getValue("judges"),
    campType: getValue("campType"),
    cadetsCount: getNumber("cadetsCount"),
    nccAchievements: getValue("nccAchievements"),
    serviceType: getValue("serviceType"),
    beneficiaries: getNumber("beneficiaries"),
    volunteers: getNumber("volunteers"),
    status: "draft"
  };

  const formData = new FormData();
  formData.append("data", JSON.stringify(dataObj));

  const posterInput = safeGet("poster");
  if (posterInput?.files[0]) {
    formData.append("poster", posterInput.files[0]);
  }

  const photosInput = safeGet("eventPhotos");
  if (photosInput?.files) {
    for (let i = 0; i < photosInput.files.length; i++) {
      formData.append("photos", photosInput.files[i]);
    }
  }

  const draftId = localStorage.getItem("eventDraftId");
  const isEditing = draftId && draftId !== "null";

  try {
    let response;
    let url = "/api/events";
    let method = "POST";

    if (isEditing) {
      url = `/api/events/${draftId}`;
      method = "PUT";
      response = await fetch(url, {
        method: method,
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
    } else {
      response = await fetch(url, {
        method: method,
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
    }

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || "Failed to save draft");
    }

    if (result.event && result.event._id) {
      localStorage.setItem("eventDraftId", result.event._id);
    }

    alert("✅ Draft saved successfully! You can continue editing later.");
    
    if (confirm("Do you want to go to Dashboard or continue editing?")) {
      window.location.href = "dashboard.html";
    }
    
  } catch (err) {
    alert("❌ Error saving draft: " + err.message);
    console.error(err);
  }
}

function validateAndSaveDraft() {
  const eventName = document.getElementById("eventName")?.value;
  if (!eventName || eventName.trim() === '') {
    alert("⚠️ Please enter at least the Event Name before saving as draft.");
    document.getElementById("eventName").focus();
    document.getElementById("eventName").style.borderColor = '#d9534f';
    return;
  }
  
  saveDraft();
}

// ============================================
// SUBMIT EVENT
// ============================================

async function submitEvent() {
  const token = getToken();
  if (!token) {
    alert("Please login first");
    window.location.href = "index.html";
    return;
  }

  clearDraft();

  const getValue = (id, dflt = "") => {
    const el = document.getElementById(id);
    return el ? el.value || dflt : dflt;
  };

  const getNumber = (id, dflt = "0") => {
    const el = document.getElementById(id);
    return el ? el.value || dflt : dflt;
  };

  const safeGet = (id) => document.getElementById(id);

  const hasExperts = safeGet("hasExperts")?.value;
  let expertData = [];

  if (hasExperts === "yes") {
    const expertCount = parseInt(safeGet("expertCount")?.value) || 0;
    for (let i = 1; i <= expertCount; i++) {
      const name = safeGet(`expertName_${i}`)?.value;
      const affiliation = safeGet(`expertAffiliation_${i}`)?.value;
      if (name || affiliation) {
        expertData.push({
          name: name || "-",
          affiliation: affiliation || "-",
        });
      }
    }
  }

  const isManual = safeGet("manualLocation")?.checked;
  let outsideDistrict, outsideState;

  if (isManual) {
    outsideDistrict = getValue("manualDistrict");
    outsideState = getValue("manualState");
  } else {
    outsideDistrict = getValue("outsideDistrict");
    outsideState = getValue("outsideState");
  }

  const eventType = getValue("eventType");
  const participationType = safeGet("participationType")?.value;

  let winnersData = [];

  if (eventType === "Competitive" && participationType === "Individual") {
    const positionCount = parseInt(safeGet("positionCount")?.value) || 0;
    for (let i = 1; i <= positionCount; i++) {
      const positionName = safeGet(`positionName_${i}`)?.value;
      const name = safeGet(`winnerName_${i}`)?.value;
      const urn = safeGet(`winnerURN_${i}`)?.value;
      let branch = safeGet(`winnerBranch_${i}`)?.value;
      if (branch === "Other") {
        branch = safeGet(`winnerOtherBranch_${i}`)?.value || "Other";
      }
      if (name) {
        winnersData.push({
          type: "individual",
          position: positionName || `${i}`,
          members: [{ name, urn: urn || "-", branch: branch || "-" }],
        });
      }
    }
  }

  const dataObj = {
    eventName: getValue("eventName"),
    eventDescription: getValue("eventDescription"),
    organizingSociety: getValue("selectedSocietyHidden"),
    eventSubcategory: getValue("eventSubcategory"),
    startDate: getValue("startDate"),
    endDate: getValue("endDate"),
    startTime: getValue("startTime"),
    endTime: getValue("endTime"),
    locationType: getValue("locationType"),
    withinVenue: getValue("venue"),
    outsideInstituteName: getValue("outsideInstituteName"),
    outsideDistrict,
    outsideState,
    outsidePincode: getValue("outsidePincode"),
    coordinatorName: getValue("coordinatorName"),
    objectives: getValue("objectives"),
    eventLevel: getValue("eventLevel"),
    eventMode: getValue("eventMode"),
    totalParticipants: getNumber("totalParticipants"),
    participantLevel: getValue("participantLevel"),
    hasExternal: safeGet("hasExternal")?.value || "",
    participantDescription:
      safeGet("hasExternal")?.value === "no"
        ? getValue("participantDescription")
        : "",
    externalParticipants:
      safeGet("hasExternal")?.value === "yes"
        ? getNumber("externalParticipants")
        : "0",
    externalDescription:
      safeGet("hasExternal")?.value === "yes"
        ? getValue("externalDescription")
        : "",
    eventType,
    participationType,
    winnersData,
    eventRemarks: getValue("eventRemarks"),
    experts: expertData,
    techOutcomes: getValue("techOutcomes"),
    toolsUsed: getValue("toolsUsed"),
    prizeDetails: getValue("prizeDetails"),
    judges: getValue("judges"),
    campType: getValue("campType"),
    cadetsCount: getNumber("cadetsCount"),
    nccAchievements: getValue("nccAchievements"),
    serviceType: getValue("serviceType"),
    beneficiaries: getNumber("beneficiaries"),
    volunteers: getNumber("volunteers"),
  };

  const formData = new FormData();
  formData.append("data", JSON.stringify(dataObj));

  const posterInput = safeGet("poster");
  if (posterInput?.files[0]) {
    formData.append("poster", posterInput.files[0]);
  }

  const photosInput = safeGet("eventPhotos");
  if (photosInput?.files) {
    for (let i = 0; i < photosInput.files.length; i++) {
      formData.append("photos", photosInput.files[i]);
    }
  }

  try {
    const response = await fetch("/api/events", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: formData,
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || "Submission failed");
    }

    lastSubmittedEventId = result.event._id;

    const reportPreview = safeGet("reportPreview");
    if (reportPreview) {
      reportPreview.innerHTML = result.reportPreview;
    }

    const submitBtn = document.getElementById("submitBtn");
    if (submitBtn) submitBtn.style.display = "none";

    let downloadSection = safeGet("downloadReportSection");

    if (!downloadSection) {
      downloadSection = document.createElement("div");
      downloadSection.id = "downloadReportSection";
      downloadSection.style.textAlign = "right";
      downloadSection.style.marginTop = "15px";

      const container =
        document.querySelector("#step3Preview .panel-body") ||
        safeGet("step3Preview");

      if (container) {
        container.appendChild(downloadSection);
      }
    }

    downloadSection.innerHTML = `
      <button class="btn btn-success" onclick="window.downloadReport('${result.event._id}')">
        <i class="icon-download-alt icon-white"></i> Download Report (PDF)
      </button>
      <a href="dashboard.html" class="btn btn-primary" style="margin-left: 10px;">
        <i class="icon-dashboard icon-white"></i> Go to Dashboard
      </a>
    `;

    const step3Preview = safeGet("step3Preview");
    if (step3Preview) step3Preview.style.display = "block";

    alert("✅ Event submitted successfully! Report generated.");
  } catch (err) {
    alert("❌ Error: " + err.message);
    console.error(err);
  }
}

// ============================================
// VALIDATE FUNCTIONS
// ============================================

function validateAndPreview() {
  if (validateRequiredFields()) {
    previewEvent();
    autoSaveDraft();
  }
}

function validateAndSubmit() {
  if (validateRequiredFields()) {
    submitEvent();
  }
}

// ============================================
// WINDOW LOAD HANDLER
// ============================================

window.addEventListener("DOMContentLoaded", function() {
  const token = getToken();
  if (!token) {
    window.location.href = "index.html";
    return;
  }
  
  initializeForm();
  
  const viewReportId = localStorage.getItem("viewReportId");
  const eventDraftId = localStorage.getItem("eventDraftId");
  
  if (viewReportId) {
    localStorage.removeItem("viewReportId");
    fetchEventForView(viewReportId);
    return;
  }
  
  if (eventDraftId && eventDraftId !== "null") {
    localStorage.removeItem("eventDraftId");
    fetchEventForEdit(eventDraftId);
    return;
  }
  
  loadDraft();
  startAutoSave();
  
  document.addEventListener('input', function(e) {
    if (e.target.closest('#eventForm')) {
      clearTimeout(saveTimeout);
      saveTimeout = setTimeout(autoSaveDraft, 2000);
    }
  });
  
  window.addEventListener('beforeunload', function() {
    autoSaveDraft();
  });
});

// ============================================
// FETCH FUNCTIONS
// ============================================

async function fetchEventForView(eventId) {
  const token = getToken();
  if (!token) {
    alert("Please login first");
    window.location.href = "index.html";
    return;
  }

  try {
    const res = await fetch(`/api/reports/event/${eventId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);

    document.getElementById("step1Cards").style.display = "none";
    document.getElementById("step2Form").style.display = "none";
    document.getElementById("step3Preview").style.display = "block";

    document.getElementById("reportPreview").innerHTML = data.reportPreview;
    
    const oldBtn = document.getElementById("downloadReportSection");
    if (oldBtn) oldBtn.remove();

    let actionDiv = document.querySelector("#step3Preview .panel-body") || document.getElementById("step3Preview");
    const btnDiv = document.createElement("div");
    btnDiv.id = "downloadReportSection";
    btnDiv.style.textAlign = "right";
    btnDiv.style.marginTop = "15px";
    btnDiv.innerHTML = `
      <button class="btn btn-success" onclick="window.downloadReport('${eventId}')">
        <i class="icon-download-alt icon-white"></i> Download Report (PDF)
      </button>
      <a href="dashboard.html" class="btn btn-primary" style="margin-left: 10px;">
        <i class="icon-dashboard icon-white"></i> Go to Dashboard
      </a>
    `;
    actionDiv.appendChild(btnDiv);
  } catch (err) {
    alert("Error loading report: " + err.message);
    window.location.href = "dashboard.html";
  }
}

async function fetchEventForEdit(eventId) {
  const token = getToken();
  if (!token) return;

  try {
    const res = await fetch(`/api/events/${eventId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    console.log("Loaded draft for editing:", data);
    
    populateFormWithDraft(data);
    
  } catch (err) {
    console.error("Error loading draft:", err);
    alert("Error loading draft: " + err.message);
  }
}

function populateFormWithDraft(data) {
  document.getElementById("step1Cards").style.display = "none";
  document.getElementById("step2Form").style.display = "block";
  
  const fields = {
    'eventName': data.eventName || '',
    'eventDescription': data.eventDescription || '',
    'locationType': data.locationType || '',
    'venue': data.withinVenue || '',
    'outsideInstituteName': data.outsideInstituteName || '',
    'outsidePincode': data.outsidePincode || '',
    'outsideDistrict': data.outsideDistrict || '',
    'outsideState': data.outsideState || '',
    'startDate': data.startDate ? new Date(data.startDate).toISOString().split('T')[0] : '',
    'endDate': data.endDate ? new Date(data.endDate).toISOString().split('T')[0] : '',
    'startTime': data.startTime || '',
    'endTime': data.endTime || '',
    'eventMode': data.eventMode || '',
    'coordinatorName': data.coordinatorName || '',
    'objectives': data.objectives || '',
    'eventLevel': data.eventLevel || '',
    'eventSubcategory': data.eventSubcategory || '',
    'totalParticipants': data.totalParticipants || 0,
    'participantLevel': data.participantLevel || '',
    'hasExternal': data.hasExternal || '',
    'participantDescription': data.participantDescription || '',
    'externalParticipants': data.externalParticipants || 0,
    'externalDescription': data.externalDescription || '',
    'eventType': data.eventType || '',
    'participationType': data.participationType || '',
    'eventRemarks': data.eventRemarks || '',
  };
  
  Object.keys(fields).forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = fields[id];
  });
  
  toggleLocationFields();
  toggleParticipantFields();
  toggleResultsFields();
  
  if (data.experts && data.experts.length > 0) {
    document.getElementById("hasExperts").value = "yes";
    toggleExpertFields();
    const expertCount = data.experts.length;
    document.getElementById("expertCount").value = expertCount;
    generateExpertFields();
    
    data.experts.forEach((ex, i) => {
      const nameEl = document.getElementById(`expertName_${i + 1}`);
      const affEl = document.getElementById(`expertAffiliation_${i + 1}`);
      if (nameEl) nameEl.value = ex.name || '';
      if (affEl) affEl.value = ex.affiliation || '';
    });
  }
  
  const societySpecific = data.societySpecific || {};
  const ssFields = {
    'techOutcomes': societySpecific.techOutcomes || '',
    'toolsUsed': societySpecific.toolsUsed || '',
    'prizeDetails': societySpecific.prizeDetails || '',
    'judges': societySpecific.judges || '',
    'campType': societySpecific.campType || '',
    'cadetsCount': societySpecific.cadetsCount || 0,
    'nccAchievements': societySpecific.nccAchievements || '',
    'serviceType': societySpecific.serviceType || '',
    'beneficiaries': societySpecific.beneficiaries || 0,
    'volunteers': societySpecific.volunteers || 0,
  };
  
  Object.keys(ssFields).forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = ssFields[id];
  });
  
  alert("📝 Draft loaded successfully! Continue editing.");
}

// ============================================
// EXPOSE FUNCTIONS TO GLOBAL SCOPE
// ============================================

window.validateAndPreview = validateAndPreview;
window.validateAndSubmit = validateAndSubmit;
window.validateAndSaveDraft = validateAndSaveDraft;
window.downloadReport = downloadReport;
window.toggleLocationFields = toggleLocationFields;
window.toggleLocationMode = toggleLocationMode;
window.toggleParticipantFields = toggleParticipantFields;
window.toggleResultsFields = toggleResultsFields;
window.toggleParticipationType = toggleParticipationType;
window.toggleExpertFields = toggleExpertFields;
window.toggleOtherBranch = toggleOtherBranch;
window.toggleTeamOtherBranch = toggleTeamOtherBranch;
window.fetchLocationByPincode = fetchLocationByPincode;
window.generatePositionWinners = generatePositionWinners;
window.generateTeamPositions = generateTeamPositions;
window.generateTeamMembers = generateTeamMembers;
window.goBackToForm = goBackToForm;
window.previewEvent = previewEvent;
window.autoSaveDraft = autoSaveDraft;
window.saveDraft = saveDraft;
window.validateRequiredFields = validateRequiredFields;
window.submitEvent = submitEvent;