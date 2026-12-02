const BASE_URL = "https://kenallebih.vercel.app";
const STORAGE_KEY = "kenalLebih_clients_v1";
const DB_NAME = "KenalLebihDB";
const DB_STORE = "mindTargets";

const DEFAULT_CLIENTS = [
  {
    name: "Prabroro",
    company: "Sawit Abadi",
    role: "Pemimpin Perusahaan",
    slug: "prabroro",
    ig: "https://instagram.com/prabroro",
    linkedin: "https://linkedin.com/in/prabroro"
  },
  {
    name: "Nadia Putri",
    company: "Creative Studio",
    role: "UI/UX Designer",
    slug: "nadia",
    ig: "https://instagram.com/nadiaputri",
    linkedin: "https://linkedin.com/in/nadiaputri"
  },
  {
    name: "Bima Pratama",
    company: "Lab Media Vokasi",
    role: "Creative Technologist",
    slug: "bima",
    ig: "https://instagram.com/bimapratama",
    linkedin: "https://linkedin.com/in/bimapratama"
  }
];

const CANVA_MOCK_DESIGNS = [
  {
    id: "DAHb72RtmZU",
    title: "Sawit Abadi — Corporate Navy Gold",
    bg: "#f8fafc",
    primary: "#1e3a5f",
    secondary: "#c29b70"
  },
  {
    id: "DAGx91KlpQW",
    title: "Midnight Tech — Dark Neon Accent",
    bg: "#0f172a",
    primary: "#38bdf8",
    secondary: "#818cf8"
  },
  {
    id: "DAFm44VbnRT",
    title: "Emerald Minimalist — Clean Studio",
    bg: "#ecfdf5",
    primary: "#065f46",
    secondary: "#10b981"
  }
];

let clients = loadClients();
let compiledSlugs = new Set();
let customUploadedImage = null;
let canvaConnected = false;

// ==================== INDEXEDDB HELPER (BRIDGE KE WEBAR) ====================
function openMindDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(DB_STORE)) {
        db.createObjectStore(DB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function saveMindToDB(slug, uint8Bytes) {
  const db = await openMindDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DB_STORE, "readwrite");
    tx.objectStore(DB_STORE).put(uint8Bytes, slug);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function getMindFromDB(slug) {
  const db = await openMindDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DB_STORE, "readonly");
    const req = tx.objectStore(DB_STORE).get(slug);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
}

async function getAllCompiledSlugs() {
  try {
    const db = await openMindDB();
    return new Promise((resolve) => {
      const tx = db.transaction(DB_STORE, "readonly");
      const req = tx.objectStore(DB_STORE).getAllKeys();
      req.onsuccess = () => resolve(new Set(req.result || []));
      req.onerror = () => resolve(new Set());
    });
  } catch {
    return new Set();
  }
}

// ==================== STORAGE ====================
function loadClients() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return JSON.parse(saved);
  } catch (e) {
    console.warn("Gagal membaca localStorage:", e);
  }
  return [...DEFAULT_CLIENTS];
}

function saveClients() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(clients));
}

function slugify(text) {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function getClientUrl(slug) {
  return `${BASE_URL}/?user=${encodeURIComponent(slug)}`;
}

// ==================== TAB NAVIGATION ====================
document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => switchTab(btn.dataset.tab));
});

function switchTab(tabName) {
  document.querySelectorAll(".tab-view").forEach((v) => v.classList.add("hidden"));
  document.getElementById(`view-${tabName}`).classList.remove("hidden");

  document.querySelectorAll(".tab-btn").forEach((b) => {
    const active = b.dataset.tab === tabName;
    b.className = active
      ? "tab-btn px-3 py-2 rounded-lg text-xs sm:text-sm font-medium bg-indigo-600 text-white"
      : "tab-btn px-3 py-2 rounded-lg text-xs sm:text-sm font-medium text-slate-300 hover:bg-slate-800";
  });

  if (tabName === "studio") {
    populateSelectors();
    drawCardCanvas();
    refreshMindarStatusUI();
  } else if (tabName === "sim") {
    populateSelectors();
    updateSimPreview();
  }
}

// ==================== PROFIL KLIEN ====================
const clientForm = document.getElementById("client-form");
const inputName = document.getElementById("input-name");
const inputCompany = document.getElementById("input-company");
const inputRole = document.getElementById("input-role");
const inputSlug = document.getElementById("input-slug");
const inputIg = document.getElementById("input-ig");
const inputLinkedin = document.getElementById("input-linkedin");
const editIndexInput = document.getElementById("edit-index");
const formTitle = document.getElementById("form-title");
const btnCancelEdit = document.getElementById("btn-cancel-edit");
const btnSubmitClient = document.getElementById("btn-submit-client");

inputName.addEventListener("input", () => {
  if (editIndexInput.value === "-1") {
    inputSlug.value = slugify(inputName.value);
  }
});

clientForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const entry = {
    name: inputName.value.trim(),
    company: inputCompany.value.trim(),
    role: inputRole.value.trim(),
    slug: slugify(inputSlug.value || inputName.value),
    ig: inputIg.value.trim(),
    linkedin: inputLinkedin.value.trim()
  };

  const idx = parseInt(editIndexInput.value, 10);
  if (idx >= 0) {
    clients[idx] = entry;
  } else {
    clients.unshift(entry);
  }

  saveClients();
  resetClientForm();
  renderClients();
  populateSelectors();
});

btnCancelEdit.addEventListener("click", resetClientForm);

function resetClientForm() {
  clientForm.reset();
  editIndexInput.value = "-1";
  formTitle.textContent = "Tambah Profil Baru";
  btnSubmitClient.textContent = "Simpan Profil Klien";
  btnCancelEdit.classList.add("hidden");
}

function renderClients() {
  const listEl = document.getElementById("client-list");
  document.getElementById("stat-total").textContent = clients.length;

  if (clients.length === 0) {
    listEl.innerHTML = `<p class="text-sm text-slate-400 text-center py-8">Belum ada klien. Tambahkan lewat form di kiri.</p>`;
    return;
  }

  listEl.innerHTML = clients
    .map((c, i) => {
      const isCompiled = compiledSlugs.has(c.slug);
      const badge = isCompiled
        ? `<span class="text-[10px] px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">MindAR Ready ✓</span>`
        : `<span class="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-400">Belum Compile</span>`;

      return `
      <div class="p-4 rounded-xl bg-slate-950 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div class="min-w-0">
          <div class="flex items-center gap-2 flex-wrap">
            <h3 class="font-semibold text-sm text-white">${escapeHtml(c.name)}</h3>
            <span class="text-[11px] px-2 py-0.5 rounded bg-slate-800 text-slate-300">${escapeHtml(c.role)} • ${escapeHtml(c.company)}</span>
            ${badge}
          </div>
          <p class="text-xs font-mono text-indigo-400 mt-1 truncate">${getClientUrl(c.slug)}</p>
          <div class="flex items-center gap-3 mt-1.5 text-[11px] text-slate-400">
            <a href="${escapeHtml(c.ig)}" target="_blank" class="hover:text-pink-400">Instagram ↗</a>
            <a href="${escapeHtml(c.linkedin)}" target="_blank" class="hover:text-sky-400">LinkedIn ↗</a>
            ${isCompiled ? `<a href="./index.html?user=${encodeURIComponent(c.slug)}" target="_blank" class="text-emerald-400 hover:underline font-medium">Buka WebAR ↗</a>` : ""}
          </div>
        </div>
        <div class="flex items-center gap-2 shrink-0 flex-wrap">
          <button onclick="openInStudio(${i})" class="px-2.5 py-1.5 rounded-lg bg-indigo-600/20 text-indigo-300 border border-indigo-500/30 hover:bg-indigo-600/30 text-xs font-medium">
            Desain & AR
          </button>
          <button onclick="openNfcModal(${i})" class="px-2.5 py-1.5 rounded-lg bg-amber-600/20 text-amber-300 border border-amber-500/30 hover:bg-amber-600/30 text-xs font-medium">
            QR & NFC
          </button>
          <button onclick="editClient(${i})" class="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs">
            Edit
          </button>
          <button onclick="deleteClient(${i})" class="px-2.5 py-1.5 rounded-lg bg-rose-600/20 text-rose-300 hover:bg-rose-600/30 text-xs">
            Hapus
          </button>
        </div>
      </div>`;
    })
    .join("");
}

window.editClient = function (idx) {
  const c = clients[idx];
  inputName.value = c.name;
  inputCompany.value = c.company;
  inputRole.value = c.role;
  inputSlug.value = c.slug;
  inputIg.value = c.ig;
  inputLinkedin.value = c.linkedin;
  editIndexInput.value = idx;
  formTitle.textContent = `Edit Profil: ${c.name}`;
  btnSubmitClient.textContent = "Update Profil";
  btnCancelEdit.classList.remove("hidden");
};

window.deleteClient = function (idx) {
  if (!confirm(`Hapus profil "${clients[idx].name}"?`)) return;
  clients.splice(idx, 1);
  saveClients();
  renderClients();
  populateSelectors();
};

window.openInStudio = function (idx) {
  switchTab("studio");
  const select = document.getElementById("studio-client-select");
  select.value = idx;
  loadClientIntoStudio(idx);
};

// Export data.json
document.getElementById("btn-export-json").addEventListener("click", () => {
  const payload = {};
  clients.forEach((c) => {
    payload[c.slug] = {
      name: c.name,
      company: c.company,
      role: c.role,
      target: `./clients/${c.slug}/targets.mind`,
      ig: c.ig,
      linkedin: c.linkedin
    };
  });

  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "data.json";
  a.click();
  URL.revokeObjectURL(a.href);
});

// ==================== MODAL QR & NFC ====================
const modalNfc = document.getElementById("modal-nfc");

window.openNfcModal = function (idx) {
  const c = clients[idx];
  const url = getClientUrl(c.slug);
  document.getElementById("modal-title").textContent = `QR & NFC — ${c.name}`;
  document.getElementById("modal-url-input").value = url;

  const byteSize = new TextEncoder().encode(url.replace(/^https:\/\//, "")).length + 5;
  document.getElementById("modal-ndef-info").innerText =
    `TNF: 0x01 (Well-Known) | Type: "U" (URI)\nPrefix: 0x04 (https://)\nEstimasi Ukuran: ${byteSize} / 504 Bytes (Aman untuk NTAG215)`;

  const qrCanvas = document.getElementById("modal-qr-canvas");
  drawQrToCanvas(qrCanvas, url, 0, 0, 180, "#000000", "#ffffff");
  modalNfc.classList.remove("hidden");
};

document.getElementById("btn-close-modal").addEventListener("click", () => {
  modalNfc.classList.add("hidden");
});

document.getElementById("btn-copy-url").addEventListener("click", async () => {
  const input = document.getElementById("modal-url-input");
  await navigator.clipboard.writeText(input.value);
  const btn = document.getElementById("btn-copy-url");
  btn.textContent = "Tersalin!";
  setTimeout(() => (btn.textContent = "Salin"), 1500);
});

function drawQrToCanvas(canvas, text, x, y, size, darkColor = "#0f172a", lightColor = "#ffffff") {
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = lightColor;
  ctx.fillRect(x, y, size, size);

  if (typeof qrcode !== "undefined") {
    const qr = qrcode(0, "M");
    qr.addData(text);
    qr.make();
    const count = qr.getModuleCount();
    const pad = Math.floor(size * 0.06);
    const cell = (size - pad * 2) / count;
    ctx.fillStyle = darkColor;
    for (let r = 0; r < count; r++) {
      for (let c = 0; c < count; c++) {
        if (qr.isDark(r, c)) {
          ctx.fillRect(x + pad + c * cell, y + pad + r * cell, Math.ceil(cell), Math.ceil(cell));
        }
      }
    }
  }
}

// ==================== STUDIO DESAIN & AUTO-COMPILE MINDAR ====================
const studioSelect = document.getElementById("studio-client-select");
const cardName = document.getElementById("card-name");
const cardRole = document.getElementById("card-role");
const cardCompany = document.getElementById("card-company");
const cardBg = document.getElementById("card-bg");
const cardPrimary = document.getElementById("card-primary");
const cardSecondary = document.getElementById("card-secondary");
const cardShowQr = document.getElementById("card-show-qr");
const cardCustomImgInput = document.getElementById("card-custom-img");
const btnResetImg = document.getElementById("btn-reset-img");
const cardCanvas = document.getElementById("card-canvas");

const mindarStatusBadge = document.getElementById("mindar-status-badge");
const btnCompileMindar = document.getElementById("btn-compile-mindar");
const compileProgressWrap = document.getElementById("compile-progress-wrap");
const compileProgressBar = document.getElementById("compile-progress-bar");
const compileProgressPct = document.getElementById("compile-progress-pct");
const compileProgressText = document.getElementById("compile-progress-text");
const mindarConnectedActions = document.getElementById("mindar-connected-actions");
const btnTestWebar = document.getElementById("btn-test-webar");
const btnDownloadMind = document.getElementById("btn-download-mind");
const mindarFilePathHint = document.getElementById("mindar-file-path-hint");

function getCurrentStudioClient() {
  const idx = parseInt(studioSelect.value, 10) || 0;
  return clients[idx] || DEFAULT_CLIENTS[0];
}

function populateSelectors() {
  const prevStudio = studioSelect.value;
  const opts = clients
    .map((c, i) => `<option value="${i}">${escapeHtml(c.name)} (${escapeHtml(c.company)})</option>`)
    .join("");
  studioSelect.innerHTML = opts;
  document.getElementById("sim-client-select").innerHTML = opts;

  if (prevStudio && clients[prevStudio]) {
    studioSelect.value = prevStudio;
  } else if (clients.length > 0 && !cardName.value) {
    loadClientIntoStudio(0);
  }
}

function loadClientIntoStudio(idx) {
  const c = clients[idx];
  if (!c) return;
  cardName.value = c.name;
  cardRole.value = c.role;
  cardCompany.value = c.company;
  drawCardCanvas();
  refreshMindarStatusUI();
}

studioSelect.addEventListener("change", (e) => loadClientIntoStudio(parseInt(e.target.value, 10)));
[cardName, cardRole, cardCompany, cardBg, cardPrimary, cardSecondary, cardShowQr].forEach((el) => {
  el.addEventListener("input", drawCardCanvas);
});

// Upload gambar desain custom (misal dari Canva)
cardCustomImgInput.addEventListener("change", (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (ev) => {
    const img = new Image();
    img.onload = () => {
      customUploadedImage = img;
      btnResetImg.classList.remove("hidden");
      drawCardCanvas();
    };
    img.src = ev.target.result;
  };
  reader.readAsDataURL(file);
});

btnResetImg.addEventListener("click", () => {
  customUploadedImage = null;
  cardCustomImgInput.value = "";
  btnResetImg.classList.add("hidden");
  drawCardCanvas();
});

function isColorDark(hex) {
  const c = hex.replace("#", "");
  const r = parseInt(c.substr(0, 2), 16);
  const g = parseInt(c.substr(2, 2), 16);
  const b = parseInt(c.substr(4, 2), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 < 128;
}

function drawCardCanvas() {
  const ctx = cardCanvas.getContext("2d");
  const W = cardCanvas.width;
  const H = cardCanvas.height;

  if (customUploadedImage) {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, W, H);
    ctx.drawImage(customUploadedImage, 0, 0, W, H);
    return;
  }

  const bg = cardBg.value;
  const primary = cardPrimary.value;
  const secondary = cardSecondary.value;
  const darkMode = isColorDark(bg);

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = secondary;
  ctx.beginPath();
  ctx.moveTo(W * 0.72, 0);
  ctx.lineTo(W, 0);
  ctx.lineTo(W, H * 0.65);
  ctx.lineTo(W * 0.88, H * 0.65);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = primary;
  ctx.beginPath();
  ctx.moveTo(W * 0.8, 0);
  ctx.lineTo(W, 0);
  ctx.lineTo(W, H);
  ctx.lineTo(W * 0.68, H);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = secondary;
  ctx.fillRect(56, 54, 14, 52);

  ctx.fillStyle = darkMode ? "#cbd5e1" : "#475569";
  ctx.font = "600 28px sans-serif";
  ctx.fillText(cardCompany.value || "Nama Perusahaan", 86, 90);

  ctx.fillStyle = darkMode ? "#f8fafc" : primary;
  ctx.font = "bold 74px Georgia, serif";
  ctx.fillText(cardName.value || "Nama Klien", 56, 225);

  ctx.fillStyle = darkMode ? "#94a3b8" : "#64748b";
  ctx.font = "500 32px sans-serif";
  ctx.fillText(cardRole.value || "Jabatan", 56, 276);

  if (cardShowQr.checked) {
    const client = getCurrentStudioClient();
    drawQrToCanvas(cardCanvas, getClientUrl(client.slug), 56, 325, 185, "#0f172a", "#ffffff");

    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 4;
    for (let r = 14; r <= 34; r += 10) {
      ctx.beginPath();
      ctx.arc(W - 72, H - 62, r, -0.7, 0.7);
      ctx.stroke();
    }
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 18px monospace";
    ctx.fillText("NFC • AR", W - 180, H - 55);
  }
}

document.getElementById("btn-download-card").addEventListener("click", () => {
  const link = document.createElement("a");
  const slug = slugify(cardName.value || "kartu-nama");
  link.download = `kartu-${slug}-1000x570.jpg`;
  link.href = cardCanvas.toDataURL("image/jpeg", 0.92);
  link.click();
});

async function refreshMindarStatusUI() {
  const client = getCurrentStudioClient();
  const isReady = compiledSlugs.has(client.slug);

  if (isReady) {
    mindarStatusBadge.textContent = "Terhubung ke MindAR ✓";
    mindarStatusBadge.className = "text-[11px] px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30";
    mindarConnectedActions.classList.remove("hidden");
    btnTestWebar.href = `./index.html?user=${encodeURIComponent(client.slug)}`;
    mindarFilePathHint.textContent = `Path GitHub: clients/${client.slug}/targets.mind`;
  } else {
    mindarStatusBadge.textContent = "Belum di-compile";
    mindarStatusBadge.className = "text-[11px] px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700";
    mindarConnectedActions.classList.add("hidden");
  }
}

// Proses Auto-Compile langsung dari Canvas ke targets.mind
btnCompileMindar.addEventListener("click", async () => {
  if (!window.MINDAR || !window.MINDAR.IMAGE || !window.MINDAR.IMAGE.Compiler) {
    alert("Library MindAR Compiler belum termuat. Pastikan koneksi internet aktif lalu refresh halaman.");
    return;
  }

  const client = getCurrentStudioClient();
  drawCardCanvas();

  btnCompileMindar.disabled = true;
  btnCompileMindar.textContent = "Sedang Compile...";
  compileProgressWrap.classList.remove("hidden");
  compileProgressBar.style.width = "5%";
  compileProgressPct.textContent = "5%";
  compileProgressText.textContent = "Membaca gambar desain kartu...";

  try {
    // Konversi canvas jadi HTMLImageElement agar diterima MindAR Compiler
    const img = new Image();
    img.src = cardCanvas.toDataURL("image/jpeg", 0.92);
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = reject;
    });

    const compiler = new window.MINDAR.IMAGE.Compiler();
    compileProgressText.textContent = "Mengekstrak titik fitur marker MindAR...";

    await compiler.compileImageTargets([img], (progress) => {
      const pct = Math.max(5, Math.min(100, Math.round(progress)));
      compileProgressBar.style.width = `${pct}%`;
      compileProgressPct.textContent = `${pct}%`;
    });

    const exportedBuffer = await compiler.exportData();
    const mindBytes = new Uint8Array(exportedBuffer);

    // Simpan ke IndexedDB agar langsung tersambung ke index.html?user=<slug>
    await saveMindToDB(client.slug, mindBytes);
    compiledSlugs.add(client.slug);

    compileProgressText.textContent = `Selesai! Marker "${client.name}" (${Math.round(mindBytes.byteLength / 1024)} KB) tersambung ke MindAR.`;
    renderClients();
    refreshMindarStatusUI();
  } catch (err) {
    console.error("Gagal compile MindAR:", err);
    compileProgressText.textContent = "Gagal compile: " + (err?.message || err);
    alert("Gagal meng-compile desain ke MindAR. Cek console untuk detail.");
  } finally {
    btnCompileMindar.disabled = false;
    btnCompileMindar.textContent = "Compile & Connect MindAR";
  }
});

// Download hasil targets.mind dari IndexedDB untuk upload ke GitHub
btnDownloadMind.addEventListener("click", async () => {
  const client = getCurrentStudioClient();
  const mindBytes = await getMindFromDB(client.slug);
  if (!mindBytes) {
    alert("Belum ada file .mind untuk klien ini. Klik Compile & Connect MindAR dulu.");
    return;
  }
  const blob = new Blob([mindBytes], { type: "application/octet-stream" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "targets.mind";
  a.click();
  URL.revokeObjectURL(a.href);
});

// ==================== SIMULASI CANVA CONNECT API ====================
const canvaLog = document.getElementById("canva-log");
const btnCanvaConnect = document.getElementById("btn-canva-connect");
const canvaBox = document.getElementById("canva-designs-box");
const canvaList = document.getElementById("canva-list");

function appendCanvaLog(msg) {
  canvaLog.innerText += `\n${msg}`;
  canvaLog.scrollTop = canvaLog.scrollHeight;
}

btnCanvaConnect.addEventListener("click", () => {
  if (canvaConnected) return;
  btnCanvaConnect.textContent = "Menghubungkan...";
  appendCanvaLog("[OAuth 2.0] Meminta scope design:meta:read...");

  setTimeout(() => {
    canvaConnected = true;
    btnCanvaConnect.textContent = "Terhubung ✓";
    btnCanvaConnect.classList.replace("bg-cyan-600", "bg-emerald-600");
    appendCanvaLog("[200 OK] Access Token diterima. Memuat GET /v1/designs...");
    canvaBox.classList.remove("hidden");

    canvaList.innerHTML = CANVA_MOCK_DESIGNS.map(
      (d, i) => `
      <div class="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-950 border border-slate-800">
        <div class="min-w-0">
          <p class="text-xs font-semibold text-white truncate">${d.title}</p>
          <p class="text-[10px] font-mono text-slate-400">design_id: ${d.id}</p>
        </div>
        <button onclick="importCanvaDesign(${i})"
          class="px-2.5 py-1 rounded bg-cyan-600/20 text-cyan-300 border border-cyan-500/30 hover:bg-cyan-600/30 text-[11px] font-semibold shrink-0">
          Tarik Desain
        </button>
      </div>`
    ).join("");
  }, 700);
});

window.importCanvaDesign = function (idx) {
  const d = CANVA_MOCK_DESIGNS[idx];
  appendCanvaLog(`[POST /v1/exports] Mengekspor ${d.id} (JPG 1000x570)...`);
  setTimeout(() => {
    customUploadedImage = null;
    btnResetImg.classList.add("hidden");
    cardBg.value = d.bg;
    cardPrimary.value = d.primary;
    cardSecondary.value = d.secondary;
    drawCardCanvas();
    appendCanvaLog(`[200 OK] "${d.title}" ditarik ke Canvas. Siap klik Compile & Connect MindAR!`);
  }, 500);
};

// ==================== SIMULASI AR & NFC ====================
const simSelect = document.getElementById("sim-client-select");
const simLog = document.getElementById("sim-log");
const simUrlBar = document.getElementById("sim-url-bar");
const simNfcBanner = document.getElementById("sim-nfc-banner");
const simNfcUrl = document.getElementById("sim-nfc-url");
const simStatusPill = document.getElementById("sim-status-pill");
const simArOverlay = document.getElementById("sim-ar-overlay");
const simCardFrame = document.getElementById("sim-card-frame");

function getSelectedSimClient() {
  const idx = parseInt(simSelect.value, 10) || 0;
  return clients[idx] || DEFAULT_CLIENTS[0];
}

function updateSimPreview() {
  const c = getSelectedSimClient();
  document.getElementById("sim-card-company").textContent = c.company;
  document.getElementById("sim-card-name").textContent = c.name;
  document.getElementById("sim-card-role").textContent = c.role;
  document.getElementById("sim-btn-ig").href = c.ig;
  document.getElementById("sim-btn-li").href = c.linkedin;
}

simSelect.addEventListener("change", () => {
  resetSimulation();
  updateSimPreview();
});

document.getElementById("btn-sim-nfc").addEventListener("click", () => {
  const c = getSelectedSimClient();
  const url = getClientUrl(c.slug);
  simNfcBanner.classList.remove("hidden");
  simNfcUrl.textContent = url;
  simUrlBar.textContent = url;
  simStatusPill.textContent = "Membuka browser dari chip NTAG215...";
  simLog.textContent =
    `[NFC Reader] Mendeteksi chip NTAG215 (13.56 MHz)\n` +
    `[NDEF] Membaca URI: ${url}\n` +
    `[Browser] Mengarahkan otomatis ke WebAR...`;
});

document.getElementById("btn-sim-ar").addEventListener("click", () => {
  const c = getSelectedSimClient();
  const url = getClientUrl(c.slug);
  simUrlBar.textContent = url;
  simNfcBanner.classList.add("hidden");
  simArOverlay.classList.add("hidden");
  simStatusPill.textContent = "Memindai targets.mind (MindAR)...";
  simCardFrame.classList.replace("border-slate-700", "border-amber-400");
  simLog.textContent =
    `[MindAR] Memuat ./clients/${c.slug}/targets.mind...\n` +
    `[Camera] Mencocokkan titik fitur kartu ${c.name}...`;

  setTimeout(() => {
    simStatusPill.textContent = "Kartu Terdeteksi! Ketuk tombol 2D di kartu.";
    simCardFrame.classList.replace("border-amber-400", "border-emerald-400");
    simArOverlay.classList.remove("hidden");
    simLog.textContent += `\n[targetFound] Marker terkunci! Menampilkan tombol IG & LinkedIn.`;
  }, 1000);
});

document.getElementById("btn-sim-reset").addEventListener("click", resetSimulation);

function resetSimulation() {
  simNfcBanner.classList.add("hidden");
  simArOverlay.classList.add("hidden");
  simUrlBar.textContent = "Standby — Dekatkan kartu NFC";
  simStatusPill.textContent = "Kamera belum aktif";
  simCardFrame.classList.remove("border-amber-400", "border-emerald-400");
  simCardFrame.classList.add("border-slate-700");
  simLog.textContent = "Siap menjalankan simulasi...";
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (m) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[m]));
}

// ==================== INIT ====================
(async function init() {
  compiledSlugs = await getAllCompiledSlugs();
  renderClients();
  populateSelectors();
  drawCardCanvas();
  updateSimPreview();
  refreshMindarStatusUI();
})();