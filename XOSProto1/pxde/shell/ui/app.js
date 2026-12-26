const glassEngine = window.PXDELiquidGlass ? window.PXDELiquidGlass.init("glassCanvas") : null;

const stateConfig = {
  engine: "xglass",
  variant: "regular",
  blur_px: 24,
  transparency: 0.22,
  refraction_index: 1.48,
  dispersion_strength: 0.65,
  thickness_px: 18,
  specular_intensity: 0.72,
  ambient_bleed: 0.55,
  outer_radius: 30,
  elastic_morph: true,
  origin_expansion: true,
  scroll_shrink: true,
  content_aware_tinting: true,
  a11y_reduced_transparency: window.matchMedia("(prefers-reduced-transparency: reduce)").matches,
  a11y_increased_contrast: window.matchMedia("(prefers-contrast: more)").matches,
  a11y_reduced_motion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  wallpaper: "aurora"
};

function postPXDE(payload) {
  if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.pxde) {
    window.webkit.messageHandlers.pxde.postMessage(JSON.stringify(payload));
  }
}

function togglePanel(id, evt) {
  document.querySelectorAll(".pill-popover").forEach((el) => {
    if (el.id !== id) el.classList.remove("open");
  });
  const target = document.getElementById(id);
  if (!target) return;

  // Origin-based expansion from exact click/tap point
  if (stateConfig.origin_expansion && evt && target.parentElement) {
    const parentRect = target.parentElement.getBoundingClientRect();
    const ox = ((evt.clientX - parentRect.left) / Math.max(1, parentRect.width)) * 100;
    const oy = ((evt.clientY - parentRect.top) / Math.max(1, parentRect.height)) * 100;
    target.style.setProperty("--origin-x", `${ox.toFixed(1)}%`);
    target.style.setProperty("--origin-y", `${oy.toFixed(1)}%`);
  }

  target.classList.toggle("open");
  if (target.parentElement) {
    target.parentElement.classList.toggle("is-expanded", target.classList.contains("open"));
  }
}

function launchApp(cmd) {
  postPXDE({ action: "launch", cmd });
}

function launchPacman() {
  launchApp('kitty -e bash -c "pacman -Ss; exec bash"');
}

function openQuickApp(name) {
  const win = document.getElementById("appWindow");
  const title = document.getElementById("appWindowTitle");
  const body = document.getElementById("appWindowBody");
  if (!win) return;

  const map = {
    files: {
      t: "XOS Files",
      b: `<p>Quick File Manager for <code>/home</code>, <code>/etc/pxde</code>, and <code>/opt/xpp</code>.</p><div class="btn-row"><button class="glass-btn primary" onclick="launchApp('xos-files')">Launch Native XOS Files</button></div>`
    },
    store: {
      t: "XOS Pacman Store",
      b: `<p>Search &amp; install Arch Linux + XOS packages directly via <code>pacman</code>.</p><div class="btn-row"><button class="glass-btn primary" onclick="launchApp('xos-store')">Launch Native Store</button><button class="glass-btn" onclick="launchPacman()">CLI Search</button></div>`
    },
    settings: {
      t: "XOS Settings",
      b: `<p>Dual-Kernel: <strong>Xkernel 0.1 + Arch Linux</strong> · DE: <strong>PXDE</strong> · Lang: <strong>X++</strong></p><div class="btn-row"><button class="glass-btn primary" onclick="launchApp('xos-settings')">Launch Native Settings</button><button class="glass-btn" onclick="togglePanel('panelTopRight')">Glass Studio</button></div>`
    },
    installer: {
      t: "XOS Arch-Style Installer (xosinstall)",
      b: `<p>Zsh-powered interactive installer: partitions GPT/EFI, runs <code>pacstrap</code>, installs <code>Xkernel</code>, <code>PXDE</code>, <code>X++</code>, and GRUB.</p><div class="btn-row"><button class="glass-btn primary" onclick="launchApp('kitty -e sudo xosinstall')">Start xosinstall in Zsh</button></div>`
    }
  };
  const item = map[name];
  if (!item) return;
  title.textContent = item.t;
  body.innerHTML = item.b;
  win.classList.add("open");
}

function closeQuickApp() {
  const win = document.getElementById("appWindow");
  if (win) win.classList.remove("open");
}

function runXpp() {
  const code = document.getElementById("xppCode").value;
  document.getElementById("xppOutput").textContent = "Running on X++...";
  postPXDE({ action: "run_xpp", code });
}

window.__pxdeXppOutput = function (out) {
  document.getElementById("xppOutput").textContent = out || "(no output)";
};

function applyAllConfig() {
  const root = document.documentElement.style;
  root.setProperty("--outer-radius", stateConfig.outer_radius + "px");

  document.body.classList.toggle("elastic-morph", stateConfig.elastic_morph && !stateConfig.a11y_reduced_motion);
  document.body.classList.toggle("reduced-motion", stateConfig.a11y_reduced_motion);
  document.body.setAttribute("data-engine", stateConfig.engine);
  document.body.setAttribute("data-variant", stateConfig.variant);
  document.body.setAttribute("data-wallpaper", stateConfig.wallpaper);

  const btnX = document.getElementById("btnEngXGlass");
  const btnL = document.getElementById("btnEngLgDev");
  if (btnX && btnL) {
    btnX.classList.toggle("primary", stateConfig.engine === "xglass");
    btnL.classList.toggle("primary", stateConfig.engine === "liquidglass_dev");
  }

  if (glassEngine) {
    glassEngine.setConfig(stateConfig);
  }
  postPXDE({ action: "save_glass", config: stateConfig });
}

let lgDevLoaded = false;
function setEngine(engine) {
  stateConfig.engine = engine;
  const statusEl = document.getElementById("engineStatus");
  if (engine === "liquidglass_dev") {
    if (!lgDevLoaded) {
      const s = document.createElement("script");
      s.src = "https://cdn.liquidglass.dev/liquidglass.js";
      s.async = true;
      s.onload = () => {
        lgDevLoaded = true;
        if (statusEl) statusEl.textContent = "Active: liquidglass.dev runtime loaded";
      };
      s.onerror = () => {
        if (statusEl) statusEl.textContent = "Active: liquidglass.dev (offline CSS fallback)";
      };
      document.head.appendChild(s);
    } else if (statusEl) {
      statusEl.textContent = "Active: liquidglass.dev runtime";
    }
  } else if (statusEl) {
    statusEl.textContent = "Active: XGlass WebGL2 Optical Engine";
  }
  applyAllConfig();
}

function setVariant(v) {
  stateConfig.variant = v;
  document.getElementById("btnVarRegular").classList.toggle("primary", v === "regular");
  document.getElementById("btnVarClear").classList.toggle("primary", v === "clear");
  applyAllConfig();
}

function setWallpaper(name) {
  stateConfig.wallpaper = name;
  applyAllConfig();
}

// Bind all Studio sliders
const sliderMap = [
  ["ctrlIor", "valIor", "refraction_index", (v) => Number(v).toFixed(2)],
  ["ctrlDisp", "valDisp", "dispersion_strength", (v) => Number(v).toFixed(2)],
  ["ctrlSpec", "valSpec", "specular_intensity", (v) => Number(v).toFixed(2)],
  ["ctrlThick", "valThick", "thickness_px", (v) => Math.round(v)],
  ["ctrlBleed", "valBleed", "ambient_bleed", (v) => Number(v).toFixed(2)],
  ["ctrlTrans", "valTrans", "transparency", (v) => Number(v).toFixed(2)],
  ["ctrlBlur", "valBlur", "blur_px", (v) => Math.round(v)],
  ["ctrlRadius", "valRadius", "outer_radius", (v) => Math.round(v)]
];

sliderMap.forEach(([inputId, labelId, key, fmt]) => {
  const el = document.getElementById(inputId);
  if (!el) return;
  el.addEventListener("input", () => {
    stateConfig[key] = Number(el.value);
    document.getElementById(labelId).textContent = fmt(el.value);
    applyAllConfig();
  });
});

// Bind Motion & Accessibility toggles
const checkMap = [
  ["chkElastic", "elastic_morph"],
  ["chkOrigin", "origin_expansion"],
  ["chkScroll", "scroll_shrink"],
  ["chkTint", "content_aware_tinting"],
  ["chkA11yTrans", "a11y_reduced_transparency"],
  ["chkA11yContrast", "a11y_increased_contrast"],
  ["chkA11yMotion", "a11y_reduced_motion"]
];

checkMap.forEach(([id, key]) => {
  const el = document.getElementById(id);
  if (!el) return;
  el.checked = Boolean(stateConfig[key]);
  el.addEventListener("change", () => {
    stateConfig[key] = el.checked;
    applyAllConfig();
  });
});

// Scroll-aware shrinking for Top Pill & Bottom Dock
let lastScrollY = 0;
const ws = document.getElementById("scrollWorkspace");
if (ws) {
  ws.addEventListener("scroll", () => {
    const cur = ws.scrollTop;
    if (glassEngine) glassEngine.setScrollY(cur);
    if (stateConfig.scroll_shrink && !stateConfig.a11y_reduced_motion) {
      const goingDown = cur > lastScrollY && cur > 40;
      document.getElementById("pillTop").classList.toggle("scroll-shrunk", goingDown);
      document.getElementById("pillBottom").classList.toggle("scroll-shrunk", goingDown);
    } else {
      document.getElementById("pillTop").classList.remove("scroll-shrunk");
      document.getElementById("pillBottom").classList.remove("scroll-shrunk");
    }
    lastScrollY = cur;
  });
}

// Draggable elastic corner pills
document.querySelectorAll("[data-draggable]").forEach((pill) => {
  let dragging = false, startX = 0, startY = 0, origX = 0, origY = 0;
  pill.addEventListener("pointerdown", (e) => {
    if (e.target.closest(".pill-popover") || e.button !== 0) return;
    dragging = true;
    startX = e.clientX;
    startY = e.clientY;
    const m = pill.style.transform.match(/translate\(([-0-9.]+)px,\s*([-0-9.]+)px\)/);
    origX = m ? parseFloat(m[1]) : 0;
    origY = m ? parseFloat(m[2]) : 0;
  });
  window.addEventListener("pointermove", (e) => {
    if (!dragging || stateConfig.a11y_reduced_motion) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    pill.style.transform = `translate(${origX + dx}px, ${origY + dy}px) scale(${stateConfig.elastic_morph ? 1.03 : 1})`;
  });
  window.addEventListener("pointerup", () => {
    if (!dragging) return;
    dragging = false;
    pill.style.transform = "";
  });
});

// Clock & Telemetry
function updateClock() {
  const now = new Date();
  const hhmm = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const full = now.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" }) + " · " + hhmm;
  document.getElementById("clockCompact").textContent = hhmm;
  document.getElementById("clockExpanded").textContent = full;
  const hero = document.getElementById("heroClock");
  if (hero) hero.textContent = hhmm;
}
setInterval(updateClock, 1000);
updateClock();

window.__pxdeUpdate = function (payload) {
  if (payload && payload.state) {
    const s = payload.state;
    if (s.cpu_percent !== undefined) {
      document.getElementById("cpuMetric").textContent = Math.round(s.cpu_percent) + "%";
      document.getElementById("cpuDetail").textContent = s.cpu_percent.toFixed(1) + "%";
    }
    if (s.ram_used_mb !== undefined && s.ram_total_mb !== undefined) {
      document.getElementById("ramDetail").textContent = `${s.ram_used_mb} / ${s.ram_total_mb} MB`;
    }
  }
};

applyAllConfig();
