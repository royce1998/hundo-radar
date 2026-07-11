// app.js — wires up the map, spawn list, filters and live timers.

const State = {
  map: null,
  userMarker: null,
  userCircle: null,
  center: [37.7749, -122.4194], // default: San Francisco
  radiusM: 800,
  spawns: [],
  markers: new Map(),      // spawn.id -> Leaflet marker
  filters: {
    perfectOnly: true,
    minIv: 0,
    hideExpiring: false,
    search: ""
  },
  selectedId: null,
  autoRefresh: true
};

/* ---------- Map setup ---------- */

function initMap() {
  const map = L.map("map", { zoomControl: true, attributionControl: true })
    .setView(State.center, 15);

  L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", {
    subdomains: "abcd",
    maxZoom: 20,
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/">CARTO</a>'
  }).addTo(map);

  State.map = map;
  drawUser();
}

function drawUser() {
  const [lat, lng] = State.center;
  if (State.userMarker) State.map.removeLayer(State.userMarker);
  if (State.userCircle) State.map.removeLayer(State.userCircle);

  const icon = L.divIcon({
    className: "user-dot-wrap",
    html: '<div class="user-dot"></div>',
    iconSize: [22, 22],
    iconAnchor: [11, 11]
  });
  State.userMarker = L.marker([lat, lng], { icon, zIndexOffset: 1000 }).addTo(State.map);
  State.userCircle = L.circle([lat, lng], {
    radius: State.radiusM,
    color: "#4d90d5",
    weight: 1,
    fillColor: "#4d90d5",
    fillOpacity: 0.06
  }).addTo(State.map);
}

/* ---------- Spawn markers ---------- */

function markerIcon(spawn) {
  const perfect = spawn.ivPercent === 100;
  const ring = perfect ? "hundo" : `s${spawn.stars}`;
  const shiny = spawn.shiny ? '<span class="shiny">✦</span>' : "";
  return L.divIcon({
    className: "pkm-marker-wrap",
    html: `<div class="pkm-marker ${ring}">
             <img src="${spriteUrl(spawn.species.id)}" alt="${spawn.species.name}" loading="lazy"/>
             ${perfect ? '<span class="hundo-badge">100</span>' : ""}
             ${shiny}
           </div>`,
    iconSize: [48, 48],
    iconAnchor: [24, 24],
    popupAnchor: [0, -22]
  });
}

function renderMarkers() {
  const visible = filteredSpawns();
  const visibleIds = new Set(visible.map((s) => s.id));

  // Remove markers no longer visible.
  for (const [id, marker] of State.markers) {
    if (!visibleIds.has(id)) {
      State.map.removeLayer(marker);
      State.markers.delete(id);
    }
  }
  // Add/refresh markers.
  for (const spawn of visible) {
    if (State.markers.has(spawn.id)) continue;
    const marker = L.marker([spawn.lat, spawn.lng], {
      icon: markerIcon(spawn),
      zIndexOffset: spawn.ivPercent === 100 ? 900 : 500
    }).addTo(State.map);
    marker.on("click", () => selectSpawn(spawn.id, true));
    State.markers.set(spawn.id, marker);
  }
}

/* ---------- Filtering & sorting ---------- */

function filteredSpawns() {
  const f = State.filters;
  const now = Date.now();
  return State.spawns
    .filter((s) => s.despawnAt > now)
    .filter((s) => (f.perfectOnly ? s.ivPercent === 100 : s.ivPercent >= f.minIv))
    .filter((s) => (f.hideExpiring ? s.despawnAt - now > 120000 : true))
    .filter((s) =>
      f.search ? s.species.name.toLowerCase().includes(f.search.toLowerCase()) : true
    )
    .sort((a, b) => {
      if (b.ivPercent !== a.ivPercent) return b.ivPercent - a.ivPercent;
      return a.despawnAt - b.despawnAt;
    });
}

/* ---------- Time helpers ---------- */

function fmtCountdown(ms) {
  if (ms <= 0) return "expired";
  const s = Math.floor(ms / 1000);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, "0")}`;
}

function distanceLabel(spawn) {
  const d = haversine(State.center[0], State.center[1], spawn.lat, spawn.lng);
  return d < 1000 ? `${Math.round(d)} m` : `${(d / 1000).toFixed(1)} km`;
}

/* ---------- List rendering ---------- */

function typeChips(types) {
  return types
    .map(
      (t) =>
        `<span class="type-chip" style="background:${TYPE_COLORS[t] || "#777"}">${t}</span>`
    )
    .join("");
}

function renderList() {
  const list = filteredSpawns();
  const container = document.getElementById("spawn-list");
  const now = Date.now();

  document.getElementById("result-count").textContent = list.length;
  document.getElementById("hundo-count").textContent = State.spawns.filter(
    (s) => s.ivPercent === 100 && s.despawnAt > now
  ).length;

  if (list.length === 0) {
    container.innerHTML = `<div class="empty">No Pokémon match your filters right now.<br/>
      Try widening the IV range or scanning a new area.</div>`;
    return;
  }

  container.innerHTML = list
    .map((s) => {
      const perfect = s.ivPercent === 100;
      const remaining = s.despawnAt - now;
      const urgent = remaining < 120000;
      return `
      <div class="card ${perfect ? "perfect" : ""} ${State.selectedId === s.id ? "active" : ""}"
           data-id="${s.id}">
        <div class="card-sprite">
          <img src="${spriteUrl(s.species.id)}" alt="${s.species.name}"/>
          ${s.shiny ? '<span class="card-shiny">✦</span>' : ""}
        </div>
        <div class="card-body">
          <div class="card-top">
            <span class="card-name">${s.species.name}</span>
            <span class="iv-badge ${perfect ? "iv-perfect" : ""}">${s.ivPercent}%</span>
          </div>
          <div class="card-types">${typeChips(s.species.types)}</div>
          <div class="card-meta">
            <span title="Combat Power">⚔ CP ${s.cp}</span>
            <span title="Level">Lv ${s.level}</span>
            <span title="Distance">📍 ${distanceLabel(s)}</span>
            ${s.weatherBoosted ? '<span class="boost" title="Weather boosted">☀ boost</span>' : ""}
          </div>
          <div class="card-iv-detail">
            <span>ATK ${s.ivA}</span><span>DEF ${s.ivD}</span><span>STA ${s.ivS}</span>
            <span class="stars">${"★".repeat(s.stars)}${"☆".repeat(4 - s.stars)}</span>
          </div>
        </div>
        <div class="card-timer ${urgent ? "urgent" : ""}" data-despawn="${s.despawnAt}">
          <span class="timer-val">${fmtCountdown(remaining)}</span>
          <span class="timer-label">left</span>
        </div>
      </div>`;
    })
    .join("");

  container.querySelectorAll(".card").forEach((el) => {
    el.addEventListener("click", () => selectSpawn(el.dataset.id, true));
  });
}

/* ---------- Selection ---------- */

function selectSpawn(id, pan) {
  State.selectedId = id;
  const spawn = State.spawns.find((s) => s.id === id);
  if (spawn && pan) {
    State.map.setView([spawn.lat, spawn.lng], Math.max(State.map.getZoom(), 16), {
      animate: true
    });
    const marker = State.markers.get(id);
    if (marker) marker.openPopup?.();
  }
  renderList();
}

/* ---------- Live tick (timers) ---------- */

function tick() {
  const now = Date.now();
  let expired = false;
  document.querySelectorAll(".card-timer").forEach((el) => {
    const despawn = Number(el.dataset.despawn);
    const remaining = despawn - now;
    el.querySelector(".timer-val").textContent = fmtCountdown(remaining);
    if (remaining < 120000) el.classList.add("urgent");
    if (remaining <= 0) expired = true;
  });
  if (expired) {
    renderMarkers();
    renderList();
  }
}

/* ---------- Scan / refresh ---------- */

function scan() {
  const btn = document.getElementById("scan-btn");
  btn.classList.add("scanning");
  btn.disabled = true;

  setTimeout(() => {
    // Keep still-alive spawns, top up to the target count with fresh ones.
    const now = Date.now();
    const alive = State.spawns.filter((s) => s.despawnAt > now);
    const target = 100;
    const need = Math.max(0, target - alive.length);
    const fresh = generateSpawns(State.center[0], State.center[1], State.radiusM, need);
    State.spawns = [...alive, ...fresh];

    renderMarkers();
    renderList();
    btn.classList.remove("scanning");
    btn.disabled = false;
    flashStatus(`Scan complete — ${State.spawns.length} spawns found`);
  }, 900);
}

function flashStatus(msg) {
  const el = document.getElementById("status-toast");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove("show"), 2600);
}

/* ---------- Geolocation ---------- */

function locateUser() {
  if (!navigator.geolocation) {
    flashStatus("Geolocation not supported — using default location");
    return;
  }
  flashStatus("Locating you…");
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      State.center = [pos.coords.latitude, pos.coords.longitude];
      State.map.setView(State.center, 15);
      drawUser();
      State.spawns = generateSpawns(State.center[0], State.center[1], State.radiusM, 100);
      renderMarkers();
      renderList();
      flashStatus("Location found — scanning your area");
    },
    () => flashStatus("Location blocked — using default (San Francisco)"),
    { enableHighAccuracy: true, timeout: 8000 }
  );
}

/* ---------- Controls wiring ---------- */

function wireControls() {
  const perfectToggle = document.getElementById("perfect-only");
  const minIv = document.getElementById("min-iv");
  const minIvVal = document.getElementById("min-iv-val");
  const hideExpiring = document.getElementById("hide-expiring");
  const search = document.getElementById("search");

  perfectToggle.addEventListener("change", (e) => {
    State.filters.perfectOnly = e.target.checked;
    document.getElementById("iv-slider-row").style.opacity = e.target.checked ? 0.4 : 1;
    minIv.disabled = e.target.checked;
    renderMarkers();
    renderList();
  });

  minIv.addEventListener("input", (e) => {
    State.filters.minIv = Number(e.target.value);
    minIvVal.textContent = `${e.target.value}%`;
    renderMarkers();
    renderList();
  });

  hideExpiring.addEventListener("change", (e) => {
    State.filters.hideExpiring = e.target.checked;
    renderMarkers();
    renderList();
  });

  search.addEventListener("input", (e) => {
    State.filters.search = e.target.value.trim();
    renderMarkers();
    renderList();
  });

  document.getElementById("scan-btn").addEventListener("click", scan);
  document.getElementById("locate-btn").addEventListener("click", locateUser);

  // Radius selector
  document.getElementById("radius").addEventListener("change", (e) => {
    State.radiusM = Number(e.target.value);
    drawUser();
    flashStatus(`Search radius set to ${State.radiusM} m — rescan to apply`);
  });

  wireBottomSheet();
}

/* ---------- Mobile bottom-sheet drag ---------- */

function wireBottomSheet() {
  const panel = document.getElementById("panel");
  const handle = document.getElementById("panel-handle");
  if (!handle) return;

  let startY = 0;
  let dragging = false;

  const onStart = (y) => { startY = y; dragging = true; };
  const onEnd = (y) => {
    if (!dragging) return;
    dragging = false;
    const dy = y - startY;
    if (dy < -40) {
      panel.classList.add("expanded");
      panel.classList.remove("collapsed");
    } else if (dy > 40) {
      if (panel.classList.contains("expanded")) {
        panel.classList.remove("expanded");
      } else {
        panel.classList.add("collapsed");
      }
    }
  };

  handle.addEventListener("touchstart", (e) => onStart(e.touches[0].clientY), { passive: true });
  handle.addEventListener("touchend", (e) => onEnd(e.changedTouches[0].clientY));
  handle.addEventListener("mousedown", (e) => onStart(e.clientY));
  window.addEventListener("mouseup", (e) => onEnd(e.clientY));
  // Tap toggles collapsed state quickly.
  handle.addEventListener("click", () => {
    panel.classList.toggle("collapsed");
    panel.classList.remove("expanded");
  });
}

/* ---------- Boot ---------- */

function boot() {
  initMap();
  wireControls();
  State.spawns = generateSpawns(State.center[0], State.center[1], State.radiusM, 100);
  renderMarkers();
  renderList();
  setInterval(tick, 1000);
  // Auto top-up expired spawns every 45s so the map stays alive.
  setInterval(() => {
    const now = Date.now();
    const alive = State.spawns.filter((s) => s.despawnAt > now);
    if (alive.length < 60) {
      const fresh = generateSpawns(
        State.center[0],
        State.center[1],
        State.radiusM,
        100 - alive.length
      );
      State.spawns = [...alive, ...fresh];
      renderMarkers();
      renderList();
    }
  }, 45000);
}

document.addEventListener("DOMContentLoaded", boot);
