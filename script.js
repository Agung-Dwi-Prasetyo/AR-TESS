const STORAGE_KEY = "kenalLebih_clients_v1";
const DB_NAME = "KenalLebihDB";
const DB_STORE = "mindTargets";

// Default jika dibuka tanpa ?user=...
const DEFAULT_PROFILE = {
  name: "Kenal Lebih",
  target: "./targets.mind",
  ig: "https://instagram.com/username_kamu",
  linkedin: "https://www.linkedin.com/in/username-kamu"
};

const debugBox = document.getElementById("debug-box");
const arContainer = document.getElementById("ar-container");

function setStatus(msg, color = "#00ff88") {
  if (!debugBox) return;
  debugBox.style.display = "block";
  debugBox.style.color = color;
  debugBox.innerText = msg;
}

function getMindFromDB(slug) {
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(DB_STORE)) {
          db.createObjectStore(DB_STORE);
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        const tx = db.transaction(DB_STORE, "readonly");
        const getReq = tx.objectStore(DB_STORE).get(slug);
        getReq.onsuccess = () => resolve(getReq.result || null);
        getReq.onerror = () => resolve(null);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function getClientFromLocalStorage(slug) {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const list = JSON.parse(raw);
    return list.find((c) => c.slug === slug) || null;
  } catch {
    return null;
  }
}

async function resolveProfile() {
  const params = new URLSearchParams(window.location.search);
  const slug = params.get("user");

  if (!slug) {
    return DEFAULT_PROFILE;
  }

  // 1. Cek hasil Auto-Compile langsung dari admin.html (IndexedDB di device yang sama)
  const localMindBytes = await getMindFromDB(slug);
  const localClient = getClientFromLocalStorage(slug);

  if (localMindBytes) {
    const blob = new Blob([localMindBytes], { type: "application/octet-stream" });
    const blobUrl = URL.createObjectURL(blob);
    return {
      name: localClient?.name || slug,
      target: blobUrl,
      ig: localClient?.ig || DEFAULT_PROFILE.ig,
      linkedin: localClient?.linkedin || DEFAULT_PROFILE.linkedin,
      source: "Admin Auto-Compile (Lokal)"
    };
  }

  // 2. Cek file data.json (untuk akses publik / HP dosen setelah upload ke GitHub)
  try {
    const res = await fetch("./data.json", { cache: "no-store" });
    if (res.ok) {
      const allData = await res.json();
      if (allData[slug]) {
        return {
          name: allData[slug].name || slug,
          target: allData[slug].target,
          ig: allData[slug].ig || DEFAULT_PROFILE.ig,
          linkedin: allData[slug].linkedin || DEFAULT_PROFILE.linkedin,
          source: "data.json (Server)"
        };
      }
    }
  } catch (e) {
    console.warn("data.json belum tersedia, memakai fallback default.");
  }

  // 3. Fallback jika user tidak ditemukan
  return {
    name: localClient?.name || DEFAULT_PROFILE.name,
    target: DEFAULT_PROFILE.target,
    ig: localClient?.ig || DEFAULT_PROFILE.ig,
    linkedin: localClient?.linkedin || DEFAULT_PROFILE.linkedin,
    source: "Default"
  };
}

async function startAR() {
  const profile = await resolveProfile();
  document.title = `Kenal Lebih — ${profile.name}`;
  setStatus(`Memuat AR: ${profile.name}...`);

  // Bangun scene MindAR secara dinamis
  arContainer.innerHTML = `
    <a-scene
      mindar-image="imageTargetSrc: ${profile.target};"
      color-space="sRGB"
      renderer="colorManagement: true"
      vr-mode-ui="enabled: false"
      device-orientation-permission-ui="enabled: false">

      <a-assets timeout="5000">
        <img id="img-ig" src="./IG1.jpg" />
        <img id="img-linkedin" src="./LinkedIn.webp" />
      </a-assets>

      <a-camera
        position="0 0 0"
        look-controls="enabled: false"
        cursor="fuse: false; rayOrigin: mouse;"
        raycaster="far: 10000; objects: .clickable">
      </a-camera>

      <a-entity id="ar-target" mindar-image-target="targetIndex: 0">
        <a-image
          id="btn-ig"
          class="clickable"
          src="#img-ig"
          position="-0.25 0 0.05"
          width="0.35"
          height="0.35"
          material="shader: flat"
          animation__click="property: scale; to: 1.15 1.15 1.15; dur: 150; dir: alternate; loop: 1; startEvents: click">
        </a-image>

        <a-image
          id="btn-Linkedin"
          class="clickable"
          src="#img-linkedin"
          position="0.25 0 0.05"
          width="0.35"
          height="0.35"
          material="shader: flat"
          animation__click="property: scale; to: 1.15 1.15 1.15; dur: 150; dir: alternate; loop: 1; startEvents: click">
        </a-image>
      </a-entity>
    </a-scene>
  `;

  const sceneEl = document.querySelector("a-scene");
  const targetEl = document.querySelector("#ar-target");
  const btnIg = document.querySelector("#btn-ig");
  const btnLinkedin = document.querySelector("#btn-Linkedin");

  sceneEl.addEventListener("arReady", () => {
    setStatus(`AR Siap (${profile.name})! Arahkan kamera ke kartu.`);
    setTimeout(() => {
      if (debugBox) debugBox.style.display = "none";
    }, 3000);
  });

  sceneEl.addEventListener("arError", () => {
    setStatus("Gagal memuat marker .mind atau kamera diblokir.", "#ff5555");
  });

  targetEl.addEventListener("targetFound", () => {
    setStatus(`Kartu ${profile.name} terdeteksi!`);
    setTimeout(() => {
      if (debugBox) debugBox.style.display = "none";
    }, 1500);
  });

  btnIg.addEventListener("click", () => {
    window.location.href = profile.ig;
  });

  btnLinkedin.addEventListener("click", () => {
    window.location.href = profile.linkedin;
  });
}

startAR();