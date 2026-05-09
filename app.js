const FALMOUTH_CENTER = [18.4936, -77.6559];
const STORAGE_KEY = "falmouth-ftth-fat-guide";
const MAP_PROVIDER_KEY = "falmouth-ftth-map-provider";
const SESSION_KEY = "falmouth-ftth-session";
const ACCESS_CODES = {
  view2026: { role: "viewer", label: "Viewer" },
  tech2026: { role: "technician", label: "Technician" },
  admin2026: { role: "admin", label: "Admin" }
};
const ROLE_PERMISSIONS = {
  viewer: { canAdd: false, canExport: false, canDelete: false },
  technician: { canAdd: true, canExport: true, canDelete: false },
  admin: { canAdd: true, canExport: true, canDelete: true }
};

const MAP_PROVIDERS = {
  satellite: {
    name: "Satellite",
    source: () =>
      new ol.source.XYZ({
        url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        maxZoom: 19,
        crossOrigin: "anonymous",
        attributions: "Imagery © Esri"
      })
  },
  carto: {
    name: "Standard",
    source: () =>
      new ol.source.XYZ({
        url: "https://{a-d}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png",
        maxZoom: 20,
        crossOrigin: "anonymous",
        attributions:
          '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> © <a href="https://carto.com/attributions">CARTO</a>'
      })
  },
  osm: {
    name: "OpenStreetMap",
    source: () => new ol.source.OSM({ crossOrigin: "anonymous" })
  },
  esri: {
    name: "Esri Streets",
    source: () =>
      new ol.source.XYZ({
        url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
        maxZoom: 20,
        crossOrigin: "anonymous",
        attributions: "Tiles © Esri"
      })
  }
};

const seedFats = [
  {
    id: crypto.randomUUID(),
    fatCode: "FAT-DEMO-01",
    fdtCode: "FDT-DEMO",
    area: "Falmouth Town",
    landmark: "Demo point near town center",
    poleNumber: "",
    status: "unverified",
    totalPorts: 8,
    usedPorts: 0,
    latitude: 18.4936,
    longitude: -77.6559,
    notes: "Delete or edit this sample when you start collecting real field data.",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  }
];

const state = {
  fats: loadFats(),
  features: new Map(),
  selectedId: null,
  addMode: false,
  session: loadSession()
};

const els = {
  authScreen: document.querySelector("#authScreen"),
  authForm: document.querySelector("#authForm"),
  accessCode: document.querySelector("#accessCode"),
  authError: document.querySelector("#authError"),
  mapBanner: document.querySelector("#mapBanner"),
  addFatBtn: document.querySelector("#addFatBtn"),
  exportBtn: document.querySelector("#exportBtn"),
  repairMapBtn: document.querySelector("#repairMapBtn"),
  locateBtn: document.querySelector("#locateBtn"),
  roleBadge: document.querySelector("#roleBadge"),
  signOutBtn: document.querySelector("#signOutBtn"),
  permissionNote: document.querySelector("#permissionNote"),
  searchInput: document.querySelector("#searchInput"),
  fdtFilter: document.querySelector("#fdtFilter"),
  statusFilter: document.querySelector("#statusFilter"),
  mapProvider: document.querySelector("#mapProvider"),
  totalCount: document.querySelector("#totalCount"),
  confirmedCount: document.querySelector("#confirmedCount"),
  issueCount: document.querySelector("#issueCount"),
  visibleCount: document.querySelector("#visibleCount"),
  fatList: document.querySelector("#fatList"),
  dialog: document.querySelector("#fatDialog"),
  form: document.querySelector("#fatForm"),
  dialogTitle: document.querySelector("#dialogTitle"),
  deleteBtn: document.querySelector("#deleteBtn"),
  fatId: document.querySelector("#fatId"),
  fatCode: document.querySelector("#fatCode"),
  fdtCode: document.querySelector("#fdtCode"),
  area: document.querySelector("#area"),
  landmark: document.querySelector("#landmark"),
  poleNumber: document.querySelector("#poleNumber"),
  status: document.querySelector("#status"),
  totalPorts: document.querySelector("#totalPorts"),
  usedPorts: document.querySelector("#usedPorts"),
  latitude: document.querySelector("#latitude"),
  longitude: document.querySelector("#longitude"),
  notes: document.querySelector("#notes")
};

if (!window.ol) {
  els.mapBanner.textContent = "Map library could not load. Check your connection and refresh.";
  throw new Error("OpenLayers failed to load");
}

const baseLayer = new ol.layer.Tile({ source: providerSource(currentProvider()) });
const vectorSource = new ol.source.Vector();
const vectorLayer = new ol.layer.Vector({
  source: vectorSource,
  style: (feature) => markerStyle(feature.get("status"), feature.get("selected"))
});
const userSource = new ol.source.Vector();
const userLayer = new ol.layer.Vector({
  source: userSource,
  style: new ol.style.Style({
    image: new ol.style.Circle({
      radius: 8,
      fill: new ol.style.Fill({ color: "#ffffff" }),
      stroke: new ol.style.Stroke({ color: "#0b4f47", width: 3 })
    })
  })
});

const view = new ol.View({
  center: ol.proj.fromLonLat([FALMOUTH_CENTER[1], FALMOUTH_CENTER[0]]),
  zoom: 14,
  minZoom: 10,
  maxZoom: 20
});

const map = new ol.Map({
  target: "map",
  layers: [baseLayer, vectorLayer, userLayer],
  view,
  controls: ol.control.defaults.defaults({
    attribution: true,
    zoom: true,
    rotate: false
  })
});

const popup = document.createElement("div");
popup.className = "map-popup";
popup.hidden = true;
document.querySelector(".map-area").append(popup);

els.authForm.addEventListener("submit", handleLogin);
els.signOutBtn.addEventListener("click", signOut);
els.mapProvider.value = currentProvider();
els.addFatBtn.addEventListener("click", beginAddFat);
els.exportBtn.addEventListener("click", exportCsv);
els.repairMapBtn.addEventListener("click", () => repairMap(true));
els.locateBtn.addEventListener("click", locateUser);
els.searchInput.addEventListener("input", render);
els.fdtFilter.addEventListener("change", render);
els.statusFilter.addEventListener("change", render);
els.mapProvider.addEventListener("change", () => switchMapProvider(els.mapProvider.value, true));
els.form.addEventListener("submit", handleFormSubmit);
els.deleteBtn.addEventListener("click", deleteCurrentFat);

map.on("singleclick", (event) => {
  const feature = map.forEachFeatureAtPixel(event.pixel, (item) => item);
  if (feature) {
    const fat = state.fats.find((item) => item.id === feature.get("id"));
    if (fat) focusFat(fat, event.pixel);
    return;
  }

  if (state.addMode) {
    const [longitude, latitude] = ol.proj.toLonLat(event.coordinate);
    openFatDialog(null, { lat: latitude, lng: longitude });
  } else {
    hidePopup();
  }
});

window.addEventListener("resize", () => repairMap(false));
window.addEventListener("orientationchange", () => window.setTimeout(() => repairMap(false), 400));

render();
repairMap(false);
applyAccessState();

function currentProvider() {
  const saved = localStorage.getItem(MAP_PROVIDER_KEY);
  return MAP_PROVIDERS[saved] ? saved : "satellite";
}

function providerSource(providerKey) {
  return (MAP_PROVIDERS[providerKey] || MAP_PROVIDERS.satellite).source();
}

function switchMapProvider(providerKey, announce) {
  baseLayer.setSource(providerSource(providerKey));
  localStorage.setItem(MAP_PROVIDER_KEY, providerKey);
  repairMap(false);
  if (announce) showBanner(`Map source changed to ${MAP_PROVIDERS[providerKey].name}.`);
}

function repairMap(announce = true) {
  map.updateSize();
  map.renderSync();
  if (announce) showBanner("Map refreshed.");
}

function loadFats() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (!saved) return seedFats;

  try {
    const parsed = JSON.parse(saved);
    return Array.isArray(parsed) ? parsed : seedFats;
  } catch {
    return seedFats;
  }
}

function loadSession() {
  const saved = localStorage.getItem(SESSION_KEY);
  if (!saved) return null;

  try {
    const session = JSON.parse(saved);
    return ROLE_PERMISSIONS[session.role] ? session : null;
  } catch {
    return null;
  }
}

function handleLogin(event) {
  event.preventDefault();
  const code = els.accessCode.value.trim();
  const match = ACCESS_CODES[code];

  if (!match) {
    els.authError.textContent = "Access code not recognized.";
    els.accessCode.select();
    return;
  }

  state.session = {
    role: match.role,
    label: match.label,
    signedInAt: new Date().toISOString()
  };
  localStorage.setItem(SESSION_KEY, JSON.stringify(state.session));
  els.accessCode.value = "";
  els.authError.textContent = "";
  applyAccessState();
  showBanner(`Signed in as ${match.label}.`);
}

function signOut() {
  localStorage.removeItem(SESSION_KEY);
  state.session = null;
  state.addMode = false;
  hidePopup();
  applyAccessState();
}

function permissions() {
  return ROLE_PERMISSIONS[state.session?.role] || ROLE_PERMISSIONS.viewer;
}

function applyAccessState() {
  const isSignedIn = Boolean(state.session);
  const access = permissions();
  els.authScreen.hidden = isSignedIn;
  els.roleBadge.textContent = state.session?.label || "Guest";
  els.addFatBtn.disabled = !access.canAdd;
  els.exportBtn.disabled = !access.canExport;
  els.permissionNote.textContent = permissionText(state.session?.role);
  els.deleteBtn.disabled = !access.canDelete;
  repairMap(false);
}

function permissionText(role) {
  if (role === "admin") return "Admin access: add, edit, delete, export, and navigate.";
  if (role === "technician") return "Technician access: add, edit, export, and navigate. Delete is admin-only.";
  return "Viewer access: search and navigate only. Add/export require technician access.";
}

function saveFats() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.fats));
}

function beginAddFat() {
  if (!permissions().canAdd) {
    showBanner("You need technician or admin access to add FAT locations.");
    return;
  }
  state.addMode = true;
  hidePopup();
  showBanner("Add mode is on. Tap the map, or use the location button to capture GPS.");
}

function locateUser() {
  if (!navigator.geolocation) {
    showBanner("GPS is not available in this browser.");
    return;
  }

  showBanner("Getting your current location...");
  navigator.geolocation.getCurrentPosition(
    (position) => {
      const latitude = Number(position.coords.latitude.toFixed(6));
      const longitude = Number(position.coords.longitude.toFixed(6));
      const point = new ol.Feature({
        geometry: new ol.geom.Point(ol.proj.fromLonLat([longitude, latitude]))
      });
      userSource.clear();
      userSource.addFeature(point);
      view.animate({ center: ol.proj.fromLonLat([longitude, latitude]), zoom: Math.max(view.getZoom(), 17), duration: 250 });

      if (state.addMode) {
        openFatDialog(null, { lat: latitude, lng: longitude });
      } else {
        showBanner("Current location shown. Press Add FAT first to save a new field point.");
      }
    },
    () => showBanner("Could not get GPS location. You can still tap the map to place the FAT."),
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 15000 }
  );
}

function openFatDialog(fat = null, latlng = null) {
  if (!permissions().canAdd) {
    showBanner("You need technician or admin access to edit FAT records.");
    return;
  }
  state.addMode = false;
  hidePopup();

  const isEditing = Boolean(fat);
  els.dialogTitle.textContent = isEditing ? `Edit ${fat.fatCode}` : "Add FAT";
  els.deleteBtn.hidden = !isEditing || !permissions().canDelete;
  els.deleteBtn.disabled = !permissions().canDelete;
  els.fatId.value = fat?.id ?? "";
  els.fatCode.value = fat?.fatCode ?? nextFatCode();
  els.fdtCode.value = fat?.fdtCode ?? "";
  els.area.value = fat?.area ?? "";
  els.landmark.value = fat?.landmark ?? "";
  els.poleNumber.value = fat?.poleNumber ?? "";
  els.status.value = fat?.status ?? "unverified";
  els.totalPorts.value = fat?.totalPorts ?? "";
  els.usedPorts.value = fat?.usedPorts ?? "";
  els.latitude.value = fat?.latitude ?? Number(latlng?.lat ?? FALMOUTH_CENTER[0]).toFixed(6);
  els.longitude.value = fat?.longitude ?? Number(latlng?.lng ?? FALMOUTH_CENTER[1]).toFixed(6);
  els.notes.value = fat?.notes ?? "";
  els.dialog.showModal();
  els.fatCode.focus();
}

function handleFormSubmit(event) {
  if (event.submitter?.value === "cancel") return;
  event.preventDefault();

  const now = new Date().toISOString();
  const id = els.fatId.value || crypto.randomUUID();
  const existing = state.fats.find((fat) => fat.id === id);
  const record = {
    id,
    fatCode: els.fatCode.value.trim(),
    fdtCode: els.fdtCode.value.trim(),
    area: els.area.value.trim(),
    landmark: els.landmark.value.trim(),
    poleNumber: els.poleNumber.value.trim(),
    status: els.status.value,
    totalPorts: numberOrBlank(els.totalPorts.value),
    usedPorts: numberOrBlank(els.usedPorts.value),
    latitude: Number(els.latitude.value),
    longitude: Number(els.longitude.value),
    notes: els.notes.value.trim(),
    createdAt: existing?.createdAt ?? now,
    updatedAt: now
  };

  if (!Number.isFinite(record.latitude) || !Number.isFinite(record.longitude)) {
    showBanner("Latitude and longitude must be valid numbers.");
    return;
  }

  if (existing) {
    state.fats = state.fats.map((fat) => (fat.id === id ? record : fat));
  } else {
    state.fats = [record, ...state.fats];
  }

  state.selectedId = id;
  saveFats();
  els.dialog.close();
  showBanner(`${record.fatCode} saved.`);
  render();
  focusFat(record);
}

function deleteCurrentFat() {
  if (!permissions().canDelete) {
    showBanner("Delete is admin-only.");
    return;
  }
  const id = els.fatId.value;
  const fat = state.fats.find((item) => item.id === id);
  if (!id || !fat) return;

  if (!window.confirm(`Delete ${fat.fatCode}?`)) return;

  state.fats = state.fats.filter((item) => item.id !== id);
  state.selectedId = null;
  saveFats();
  els.dialog.close();
  hidePopup();
  showBanner(`${fat.fatCode} deleted.`);
  render();
}

function render() {
  renderFilters();
  const filtered = filteredFats();
  renderStats(filtered);
  renderMarkers(filtered);
  renderList(filtered);
  repairMap(false);
}

function filteredFats() {
  const query = els.searchInput.value.trim().toLowerCase();
  const fdt = els.fdtFilter.value;
  const status = els.statusFilter.value;

  return state.fats.filter((fat) => {
    const text = [fat.fatCode, fat.fdtCode, fat.area, fat.landmark, fat.poleNumber, fat.status, fat.notes]
      .join(" ")
      .toLowerCase();

    return (!query || text.includes(query)) && (!fdt || fat.fdtCode === fdt) && (!status || fat.status === status);
  });
}

function renderStats(filtered) {
  els.totalCount.textContent = state.fats.length;
  els.confirmedCount.textContent = state.fats.filter((fat) => fat.status === "confirmed").length;
  els.issueCount.textContent = state.fats.filter((fat) => fat.status === "issue").length;
  els.visibleCount.textContent = `${filtered.length} shown`;
}

function renderFilters() {
  const current = els.fdtFilter.value;
  const fdts = [...new Set(state.fats.map((fat) => fat.fdtCode).filter(Boolean))].sort();
  els.fdtFilter.innerHTML = '<option value="">All FDTs</option>';
  fdts.forEach((fdt) => {
    const option = document.createElement("option");
    option.value = fdt;
    option.textContent = fdt;
    els.fdtFilter.append(option);
  });
  els.fdtFilter.value = fdts.includes(current) ? current : "";
}

function renderMarkers(fats) {
  vectorSource.clear();
  state.features.clear();

  fats.forEach((fat) => {
    const feature = new ol.Feature({
      geometry: new ol.geom.Point(ol.proj.fromLonLat([fat.longitude, fat.latitude])),
      id: fat.id,
      status: fat.status,
      selected: fat.id === state.selectedId
    });
    vectorSource.addFeature(feature);
    state.features.set(fat.id, feature);
  });
}

function renderList(fats) {
  els.fatList.innerHTML = "";

  if (!fats.length) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.textContent = "No FAT locations match the current search. Add a FAT or clear the filters.";
    els.fatList.append(empty);
    return;
  }

  fats.forEach((fat) => {
    const card = document.createElement("button");
    card.type = "button";
    card.className = `fat-card ${fat.id === state.selectedId ? "active" : ""}`;
    card.innerHTML = `
      <div class="fat-card-head">
        <div>
          <h3>${escapeHtml(fat.fatCode)}</h3>
          <p>${escapeHtml(fat.fdtCode || "No FDT")} · ${escapeHtml(fat.area || "Area needed")}</p>
        </div>
        <span class="status-pill status-${fat.status}">${statusLabel(fat.status)}</span>
      </div>
      <p>${escapeHtml(fat.landmark || "Landmark needed")}</p>
      <p>${portsText(fat)}</p>
    `;
    card.addEventListener("click", () => focusFat(fat));
    els.fatList.append(card);
  });
}

function focusFat(fat, pixel = null) {
  state.selectedId = fat.id;
  state.features.forEach((feature) => feature.set("selected", feature.get("id") === fat.id));
  vectorLayer.changed();
  view.animate({
    center: ol.proj.fromLonLat([fat.longitude, fat.latitude]),
    zoom: Math.max(view.getZoom(), 17),
    duration: 250
  });
  renderList(filteredFats());
  showPopup(fat, pixel);
}

function showPopup(fat, pixel = null) {
  const mapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${fat.latitude},${fat.longitude}`;
  popup.innerHTML = `
    <div class="popup-title">${escapeHtml(fat.fatCode)}</div>
    <div class="popup-meta">
      <span><strong>FDT:</strong> ${escapeHtml(fat.fdtCode || "Needed")}</span>
      <span><strong>Area:</strong> ${escapeHtml(fat.area || "Needed")}</span>
      <span><strong>Landmark:</strong> ${escapeHtml(fat.landmark || "Needed")}</span>
      <span><strong>Ports:</strong> ${portsText(fat)}</span>
      <span><strong>Status:</strong> ${statusLabel(fat.status)}</span>
    </div>
    <div class="popup-actions">
      <a class="primary-link" href="${mapsUrl}" target="_blank" rel="noreferrer">Directions</a>
      <button type="button" data-edit="${fat.id}">Edit</button>
    </div>
  `;
  popup.querySelector("[data-edit]").addEventListener("click", () => openFatDialog(fat));
  popup.hidden = false;

  const targetPixel = pixel || map.getPixelFromCoordinate(ol.proj.fromLonLat([fat.longitude, fat.latitude]));
  const mapRect = document.querySelector("#map").getBoundingClientRect();
  popup.style.left = `${Math.min(Math.max(targetPixel[0] + 14, 12), mapRect.width - 280)}px`;
  popup.style.top = `${Math.min(Math.max(targetPixel[1] - 20, 70), mapRect.height - 210)}px`;
}

function hidePopup() {
  popup.hidden = true;
}

function markerStyle(status, selected) {
  const color =
    {
      confirmed: "#15803d",
      unverified: "#4b5563",
      issue: "#b3261e"
    }[status] || "#4b5563";

  return new ol.style.Style({
    image: new ol.style.Circle({
      radius: selected ? 11 : 9,
      fill: new ol.style.Fill({ color }),
      stroke: new ol.style.Stroke({ color: "#ffffff", width: selected ? 4 : 3 })
    })
  });
}

function nextFatCode() {
  return `FAT-${String(state.fats.length + 1).padStart(3, "0")}`;
}

function numberOrBlank(value) {
  return value === "" ? "" : Number(value);
}

function statusLabel(status) {
  return { confirmed: "Confirmed", unverified: "Unverified", issue: "Issue" }[status] ?? "Unverified";
}

function portsText(fat) {
  const used = fat.usedPorts === "" || fat.usedPorts == null ? "?" : fat.usedPorts;
  const total = fat.totalPorts === "" || fat.totalPorts == null ? "?" : fat.totalPorts;
  return `${used}/${total} used`;
}

function showBanner(message) {
  els.mapBanner.textContent = message;
  window.clearTimeout(showBanner.timeout);
  showBanner.timeout = window.setTimeout(() => {
    els.mapBanner.innerHTML = "Tap <strong>Add FAT</strong>, use GPS or click the map, then save field details.";
  }, 5000);
}

function exportCsv() {
  if (!permissions().canExport) {
    showBanner("You need technician or admin access to export CSV data.");
    return;
  }
  const headers = [
    "fat_code",
    "fdt_code",
    "area",
    "landmark",
    "pole_number",
    "status",
    "used_ports",
    "total_ports",
    "latitude",
    "longitude",
    "notes",
    "created_at",
    "updated_at"
  ];
  const rows = state.fats.map((fat) => [
    fat.fatCode,
    fat.fdtCode,
    fat.area,
    fat.landmark,
    fat.poleNumber,
    fat.status,
    fat.usedPorts,
    fat.totalPorts,
    fat.latitude,
    fat.longitude,
    fat.notes,
    fat.createdAt,
    fat.updatedAt
  ]);
  const csv = [headers, ...rows].map((row) => row.map(csvCell).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `falmouth-fat-guide-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
  showBanner("CSV export downloaded.");
}

function csvCell(value) {
  return `"${String(value ?? "").replaceAll('"', '""')}"`;
}

function escapeHtml(value) {
  const div = document.createElement("div");
  div.textContent = value ?? "";
  return div.innerHTML;
}
