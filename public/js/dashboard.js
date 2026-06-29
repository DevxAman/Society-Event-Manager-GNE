const societyConfig = {
  csi: { name: "CSI - GNDEC Chapter", logo: "Images/CSIFINALLOGO (1).png", description: "Since 1965" },
  datascience: { name: "Data Science Club", logo: "Images/datascience-logo.png", description: "" },
  iste: { name: "ISTE", logo: "Images/iste-logo.png", description: "" },
  ncc: { name: "NCC", logo: "Images/ncc-logo.png", description: "" },
  nss: { name: "NSS", logo: "Images/nss-logo.png", description: "" },
  sports: { name: "Sports Committee", logo: "Images/sports-logo.png", description: "" },
  cultural: { name: "Cultural Committee", logo: "Images/cultural-logo.png", description: "" },
};

function getToken() {
  return localStorage.getItem("token");
}

function setSocietyHeader(societyKey) {
  const config = societyConfig[societyKey];
  if (config) {
    const logoImg = document.getElementById("societyLogo");
    const nameElement = document.getElementById("societyName");
    if (logoImg) {
      logoImg.src = config.logo;
      logoImg.alt = config.name;
      logoImg.style.display = "inline-block";
    }
    if (nameElement) {
      nameElement.innerHTML = config.name;
    }
  }
}

function updateUserDisplay(societyKey) {
  const userDisplay = document.getElementById("userDisplay");
  const societyNames = {
    csi: "CSI Member",
    datascience: "Data Science Club",
    iste: "ISTE Member",
    ncc: "NCC Cadet",
    nss: "NSS Volunteer",
    sports: "Sports Committee",
    cultural: "Cultural Committee",
  };
  if (userDisplay) {
    const userName = societyNames[societyKey] || societyKey;
    userDisplay.textContent = userName;
  }
}

// Get society from URL
const urlParams = new URLSearchParams(window.location.search);
const userSociety = urlParams.get("society") || localStorage.getItem("userSociety") || "csi";

localStorage.setItem("userSociety", userSociety);

setSocietyHeader(userSociety);
updateUserDisplay(userSociety);

// ===== EVENTS DATA =====
let allEvents = [];
let refreshInterval = null;

// ===== PAGINATION VARIABLES =====
let currentPage = 1;
let pageSize = 25;
let filteredEvents = [];

// ===== LOAD EVENTS =====
window.addEventListener("DOMContentLoaded", function() {
  const token = getToken();
  if (!token) {
    window.location.href = "index.html";
    return;
  }
  loadEvents();
  startAutoRefresh();
});

async function loadEvents() {
  const token = getToken();
  if (!token) {
    window.location.href = "index.html";
    return;
  }

  try {
    const response = await fetch("/api/events", {
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json"
      }
    });

    if (response.status === 401) {
      localStorage.removeItem("token");
      window.location.href = "index.html";
      return;
    }

    allEvents = await response.json();
    console.log(`✅ ${allEvents.length} events loaded`);
    
    // Reset to first page when loading new data
    currentPage = 1;
    renderTable(allEvents);
  } catch (error) {
    console.error("Error loading events:", error);
    const tbody = document.getElementById("eventsTableBody");
    tbody.innerHTML = `<tr><td colspan="9" style="text-align:center; padding:20px; color:#c00;">⚠️ Error loading events. Please refresh.</td></tr>`;
  }
}

// ===== RENDER TABLE WITH PAGINATION =====
function renderTable(events) {
  const tbody = document.getElementById("eventsTableBody");
  
  // Store filtered events for pagination
  filteredEvents = events || [];
  
  // Calculate pagination
  const totalPages = Math.ceil(filteredEvents.length / pageSize);
  if (currentPage > totalPages) currentPage = Math.max(1, totalPages);
  
  const start = (currentPage - 1) * pageSize;
  const end = Math.min(start + pageSize, filteredEvents.length);
  const pageEvents = filteredEvents.slice(start, end);
  
  if (!pageEvents || pageEvents.length === 0) {
    tbody.innerHTML = `<tr><td colspan="9" style="text-align:center; padding:30px; color:#999;">📭 No events found. Create your first event!</td></tr>`;
    updatePaginationControls();
    return;
  }

  let html = "";
  pageEvents.forEach((event, index) => {
    // Status badge - Only Draft and Completed
    let statusClass = "";
    let statusLabel = event.status || "Unknown";
    if (statusLabel === "completed") {
      statusClass = "status-completed";
    } else if (statusLabel === "draft") {
      statusClass = "status-draft";
    } else if (statusLabel === "approved") {
      statusClass = "status-approved";
    } else if (statusLabel === "rejected") {
      statusClass = "status-rejected";
    } else {
      statusClass = "status-draft";
      statusLabel = "Draft";
    }

    const statusBadge = `<span class="status-badge ${statusClass}">${statusLabel.charAt(0).toUpperCase() + statusLabel.slice(1)}</span>`;
    const venue = event.withinVenue || event.outsideInstituteName || "-";
    const date = event.startDate ? new Date(event.startDate).toLocaleDateString() : "-";
    const coordinator = event.coordinatorName || "-";

    // Action Buttons
    const editBtn = `<a href="#" onclick="editEvent('${event._id}')" class="btn-sm-blue">Edit</a>`;
    
    let downloadBtn = '';
    if (event.status === "completed") {
      downloadBtn = `<a href="#" onclick="downloadReport('${event._id}')" class="btn-sm-green">Download Report</a>`;
    } else {
      downloadBtn = `<span style="color:#999; font-size:11px;">Not available</span>`;
    }

    const deleteBtn = `<a href="#" onclick="deleteEvent('${event._id}')" class="btn-sm-red">🗑</a>`;

    // Global index for S.No.
    const globalIndex = start + index + 1;

    html += `
      <tr>
        <td>${globalIndex}</td>
        <td><strong>${event.eventName || "Untitled Event"}</strong></td>
        <td>${event.eventSubcategory || "-"}</td>
        <td>${date}</td>
        <td>${venue}</td>
        <td>${event.organizingSociety || "-"}</td>
        <td>${coordinator}</td>
        <td>${statusBadge}</td>
        <td>
          <div class="action-btns">
            ${editBtn}
            ${downloadBtn}
            ${deleteBtn}
          </div>
        </td>
      </tr>
    `;
  });

  tbody.innerHTML = html;
  updatePaginationControls();
}

// ===== TOGGLE FILTER PANEL =====
function toggleFilterPanel() {
  const panel = document.getElementById("filterPanel");
  if (panel) {
    if (panel.style.display === "none" || panel.style.display === "") {
      panel.style.display = "block";
    } else {
      panel.style.display = "none";
    }
  }
}

// ===== APPLY FILTERS WITH PAGINATION RESET =====
function applyFilters() {
  const searchTerm = document.getElementById("searchInput").value.toLowerCase().trim();
  const selectedSociety = document.getElementById("filterSociety").value;
  const filterDateFrom = document.getElementById("filterDateFrom")?.value || "";
  const filterDateTo = document.getElementById("filterDateTo")?.value || "";
  const filterStatus = document.getElementById("filterStatus")?.value || "";

  let filtered = allEvents;

  if (searchTerm) {
    filtered = filtered.filter(e => e.eventName && e.eventName.toLowerCase().includes(searchTerm));
  }

  if (selectedSociety) {
    let societyValues = [];
    if (selectedSociety === "Technical Society") {
      societyValues = ["Data Science Club", "ISTE", "Causmic Club"];
    } else if (selectedSociety === "Sports / Cultural") {
      societyValues = ["Sports Committee", "Cultural Committee"];
    } else if (selectedSociety === "NCC") {
      societyValues = ["NCC"];
    } else if (selectedSociety === "NSS") {
      societyValues = ["NSS"];
    }
    filtered = filtered.filter(e => societyValues.includes(e.organizingSociety));
  }

  if (filterDateFrom) {
    const fromDate = new Date(filterDateFrom);
    filtered = filtered.filter(e => {
      if (!e.startDate) return false;
      const eventDate = new Date(e.startDate);
      return eventDate >= fromDate;
    });
  }
  
  if (filterDateTo) {
    const toDate = new Date(filterDateTo);
    toDate.setHours(23, 59, 59);
    filtered = filtered.filter(e => {
      if (!e.startDate) return false;
      const eventDate = new Date(e.startDate);
      return eventDate <= toDate;
    });
  }

  if (filterStatus) {
    filtered = filtered.filter(e => e.status === filterStatus);
  }

  // Reset to first page when applying filters
  currentPage = 1;
  renderTable(filtered);
  
  const panel = document.getElementById("filterPanel");
  if (panel) panel.style.display = "none";
}

// ===== RESET FILTERS WITH PAGINATION RESET =====
function resetFilters() {
  document.getElementById("searchInput").value = "";
  
  const society = document.getElementById("filterSociety");
  const dateFrom = document.getElementById("filterDateFrom");
  const dateTo = document.getElementById("filterDateTo");
  const status = document.getElementById("filterStatus");
  
  if (society) society.value = "";
  if (dateFrom) dateFrom.value = "";
  if (dateTo) dateTo.value = "";
  if (status) status.value = "";
  
  const panel = document.getElementById("filterPanel");
  if (panel) panel.style.display = "none";
  
  currentPage = 1;
  renderTable(allEvents);
}

// ===== ACTIONS =====

// Edit Event
function editEvent(eventId) {
  console.log("Edit Event:", eventId);
  localStorage.removeItem("viewReportId");
  localStorage.setItem("eventDraftId", eventId);
  window.location.href = "/create-event.html";
}

// Delete Event
async function deleteEvent(eventId) {
  const event = allEvents.find(e => e._id === eventId);
  const eventName = event?.eventName || "this event";
  
  if (!confirm(`⚠️ Are you sure you want to delete "${eventName}"?\n\nThis action cannot be undone!`)) {
    return;
  }

  const token = getToken();
  if (!token) {
    alert("Please login first");
    window.location.href = "index.html";
    return;
  }

  try {
    const response = await fetch(`/api/events/${eventId}`, {
      method: "DELETE",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json"
      }
    });

    if (!response.ok) {
      const error = await response.json();
      alert(error.error || "Delete failed");
      return;
    }

    alert(`✅ "${eventName}" deleted successfully!`);
    loadEvents();
    
  } catch (error) {
    console.error("Delete error:", error);
    alert("❌ Error deleting event. Please try again.");
  }
}

// Download Report
async function downloadReport(eventId) {
  console.log("Download Report:", eventId);
  const token = getToken();
  
  if (!token) {
    alert("Please login first");
    window.location.href = "index.html";
    return;
  }

  try {
    const response = await fetch(`/api/reports/event/${eventId}/download`, {
      method: "GET",
      headers: {
        "Authorization": `Bearer ${token}`
      }
    });

    if (!response.ok) {
      const error = await response.json();
      alert(error.error || "Download failed");
      return;
    }

    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    
    const event = allEvents.find(e => e._id === eventId);
    const fileName = (event?.eventName || "event-report").replace(/[^a-zA-Z0-9_-]/g, "_");
    a.download = `${fileName}-report.pdf`;
    
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  } catch (error) {
    console.error("Download error:", error);
    alert("Error downloading report. Please try again.");
  }
}

// ===== PAGINATION FUNCTIONS =====

function changePageSize() {
  const select = document.getElementById('pageSizeSelect');
  if (select) {
    pageSize = parseInt(select.value);
    currentPage = 1;
    renderTable(filteredEvents);
  }
}

function goToPage(page) {
  const totalPages = Math.ceil(filteredEvents.length / pageSize);
  if (page < 1 || page > totalPages) return;
  currentPage = page;
  renderTable(filteredEvents);
}

function updatePaginationControls() {
  const totalPages = Math.ceil(filteredEvents.length / pageSize);
  const prevBtn = document.getElementById('prevPageBtn');
  const nextBtn = document.getElementById('nextPageBtn');
  const pageInfo = document.getElementById('pageInfo');
  
  if (prevBtn) prevBtn.disabled = currentPage <= 1;
  if (nextBtn) nextBtn.disabled = currentPage >= totalPages || totalPages === 0;
  
  if (pageInfo) {
    if (filteredEvents.length === 0) {
      pageInfo.textContent = 'No events found';
    } else {
      const start = (currentPage - 1) * pageSize + 1;
      const end = Math.min(currentPage * pageSize, filteredEvents.length);
      pageInfo.textContent = `Showing ${start}-${end} of ${filteredEvents.length} events`;
    }
  }
}

// ===== AUTO-REFRESH =====
function startAutoRefresh() {
  if (refreshInterval) clearInterval(refreshInterval);
  
  refreshInterval = setInterval(() => {
    if (!document.hidden) {
      loadEvents();
    }
  }, 30000);
}

// Refresh when tab becomes visible
document.addEventListener("visibilitychange", function() {
  if (!document.hidden) {
    loadEvents();
    console.log("🔄 Tab visible - events refreshed");
  }
});

// Cleanup
window.addEventListener("beforeunload", function() {
  if (refreshInterval) {
    clearInterval(refreshInterval);
    refreshInterval = null;
  }
});

// ===== SEARCH ON ENTER =====
document.addEventListener("DOMContentLoaded", function() {
  const searchInput = document.getElementById("searchInput");
  if (searchInput) {
    searchInput.addEventListener("keyup", function(e) {
      if (e.key === "Enter") {
        applyFilters();
      }
    });
  }
});