// =========================================================================
// OSIS NAVBAR — kapsul bawah halaman /osis/* (<900px, desktop tetap Sidebar)
// Shape kapsul pill ramping ala exam + gaya solid Neo-Brutalism Tarpan.
// Susunan: 2 tab kiri (Dashboard + Favorit 1) | Tombol Tengah Besar (Menu) |
//          2 tab kanan (Favorit 2 + Favorit 3).
// =========================================================================

const OsisNavbar = {
  ID: "osisNavbar",
  CENTER_ID: "osisNavCenter",
  CENTER_ICO_ID: "osisNavCenterIco",
  CENTER_LBL_ID: "osisNavCenterLbl",
  SNAP_KEY: "osis_navbar_glider_v1",

  SHORT_MAP: {
    index: "Dashboard",
    "program-bulanan": "Bulanan",
    "program-tahunan": "Tahunan",
    "hasil-wawancara": "Hasil",
    "absensi-panitia": "Panitia",
    notifikasi: "Notif",
    profil: "Profil",
    pengaturan: "Setelan",
    tes: "Tes",
    users: "Akun",
  },

  state: {
    ready: false,
    booted: false,
    scrubbing: false,
    left: 0,
    width: 0,
    key: "",
    timer: null,
  },

  esc(s) {
    if (typeof escapeHtml === "function") return escapeHtml(s);
    return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    })[c]);
  },

  diHalamanOsis() {
    try {
      if (document.body && document.body.getAttribute("data-mode") === "publik") return false;
      const p = String(location.pathname || "").replace(/\\/g, "/");
      return /(^|\/)osis\//.test(p);
    } catch (e) {
      return false;
    }
  },

  slugHref(href) {
    if (typeof OsisSidebar !== "undefined" && OsisSidebar.slugHref) {
      return OsisSidebar.slugHref(href);
    }
    const h = String(href || "").trim();
    if (!h || h.startsWith("#") || h.startsWith("http") || h.includes("://")) return "";
    const last = h.split("?")[0].split("#")[0].split("/").pop() || "";
    return last.toLowerCase().replace(/\.html?$/, "");
  },

  halamanAktif() {
    if (typeof OsisSidebar !== "undefined" && OsisSidebar.halamanAktif) {
      return OsisSidebar.halamanAktif();
    }
    const seg = (location.pathname.split("/").pop() || "index")
      .toLowerCase()
      .replace(/\.html?$/, "");
    return seg || "index";
  },

  shortLabel(label, slug) {
    const raw = String(label || "").trim();
    if (slug === "tes" && raw.toLowerCase().startsWith("tes")) return "Tes";
    if (raw.length <= 9) return raw || "Menu";
    if (slug && OsisNavbar.SHORT_MAP[slug]) return OsisNavbar.SHORT_MAP[slug];
    const kata = raw.split(/\s+/)[0] || raw;
    return kata.length >= 3 && kata.length <= 9 ? kata : raw.slice(0, 9);
  },

  ambilMenuTampil(availItems) {
    if (Array.isArray(availItems) && availItems.length) return availItems;
    if (typeof OsisSidebar !== "undefined" && OsisSidebar.menuTampil) {
      return OsisSidebar.menuTampil();
    }
    return [
      { href: "index", label: "Dashboard", icon: "fa-solid fa-grip", populer: false },
      { href: "kalender", label: "Kalender", icon: "fa-solid fa-calendar-check", populer: true },
      { href: "agenda", label: "Agenda", icon: "fa-solid fa-calendar-days", populer: true },
      { href: "program-bulanan", label: "Program Bulanan", icon: "fa-solid fa-calendar-days", populer: true },
    ];
  },

  susunEmpatTab(availItems) {
    const avail = OsisNavbar.ambilMenuTampil(availItems);
    const bySlug = new Map();
    avail.forEach((m) => {
      const s = OsisNavbar.slugHref(m.href);
      if (s && !bySlug.has(s)) bySlug.set(s, m);
    });

    const dashSrc = bySlug.get("index") || {
      href: "index",
      label: "Dashboard",
      icon: "fa-solid fa-grip",
    };

    const picked = [];
    const used = new Set(["index"]);

    const pushItem = (m) => {
      if (!m || picked.length >= 3) return;
      const sl = OsisNavbar.slugHref(m.href);
      const key = sl || String(m.href || "").trim();
      if (!key || used.has(key)) return;
      used.add(key);
      picked.push({
        key,
        href: m.href,
        label: m.label,
        short: OsisNavbar.shortLabel(m.label, sl),
        icon: m.icon || "fa-solid fa-link",
      });
    };

    if (typeof OsisSidebar !== "undefined" && OsisSidebar.getPinSlugs) {
      OsisSidebar.getPinSlugs(avail).forEach((sl) => pushItem(bySlug.get(sl)));
    }
    if (picked.length < 3) {
      avail.forEach((m) => {
        if (m.populer) pushItem(m);
      });
    }
    if (picked.length < 3) {
      avail.forEach((m) => pushItem(m));
    }

    return [
      {
        key: "index",
        href: dashSrc.href || "index",
        label: dashSrc.label || "Dashboard",
        short: OsisNavbar.shortLabel(dashSrc.label || "Dashboard", "index"),
        icon: dashSrc.icon || "fa-solid fa-grip",
      },
      ...picked,
    ];
  },

  infoHalamanLuar(availItems) {
    const cur = OsisNavbar.halamanAktif();
    if (cur === "profil") {
      return { icon: "fa-solid fa-circle-user", short: "Profil", label: "Profil Saya" };
    }
    const semua =
      typeof OsisSidebar !== "undefined" && OsisSidebar.getMenu
        ? OsisSidebar.getMenu()
        : OsisNavbar.ambilMenuTampil(availItems);
    const hit = (semua || []).find((m) => OsisNavbar.slugHref(m.href) === cur);
    if (hit) {
      return {
        icon: hit.icon || "fa-solid fa-table-cells-large",
        short: OsisNavbar.shortLabel(hit.label, cur),
        label: hit.label || "Menu",
      };
    }
    return {
      icon: "fa-solid fa-table-cells-large",
      short: "Menu",
      label: "Menu OSIS",
    };
  },

  simpanSnap(data) {
    try {
      sessionStorage.setItem(
        OsisNavbar.SNAP_KEY,
        JSON.stringify({ ...data, ts: Date.now() }),
      );
    } catch (e) {}
  },

  ambilSnap() {
    try {
      const raw = sessionStorage.getItem(OsisNavbar.SNAP_KEY);
      if (!raw) return null;
      sessionStorage.removeItem(OsisNavbar.SNAP_KEY);
      const obj = JSON.parse(raw);
      if (obj && Date.now() - Number(obj.ts || 0) < 3500) return obj;
    } catch (e) {}
    return null;
  },

  isSidebarOpen() {
    const sb = document.getElementById("osisSidebar");
    return !!(sb && sb.classList.contains("open"));
  },

  perbaruiTombolTengah(tabs, availItems, forceOpen) {
    const btn = document.getElementById(OsisNavbar.CENTER_ID);
    const ico = document.getElementById(OsisNavbar.CENTER_ICO_ID);
    const lbl = document.getElementById(OsisNavbar.CENTER_LBL_ID);
    if (!btn || !ico || !lbl) return;

    const open = typeof forceOpen === "boolean" ? forceOpen : OsisNavbar.isSidebarOpen();
    const cur = OsisNavbar.halamanAktif();
    const diEmpatTab = (tabs || []).some((t) => t.key === cur);
    const diLuar = !diEmpatTab;

    btn.classList.toggle("is-open", open);
    btn.classList.toggle("is-in-extra", diLuar && !open);
    btn.setAttribute("aria-expanded", open ? "true" : "false");

    if (open) {
      ico.className = "fa-solid fa-xmark";
      lbl.textContent = "Tutup";
      return;
    }
    if (diLuar) {
      const info = OsisNavbar.infoHalamanLuar(availItems);
      ico.className = info.icon;
      lbl.textContent = info.short;
      btn.title = info.label + " — ketuk untuk buka semua menu";
      return;
    }
    ico.className = "fa-solid fa-table-cells-large";
    lbl.textContent = "Menu";
    btn.title = "Buka semua menu OSIS";
  },

  jalankanAksi(el, dariScrub) {
    if (!el) return;
    if (el.id === OsisNavbar.CENTER_ID || el.dataset.navKey === "__menu__") {
      if (typeof OsisSidebar !== "undefined") {
        if (dariScrub) OsisSidebar.open();
        else OsisSidebar.toggle();
      }
      return;
    }
    const key = el.dataset.navKey || "";
    const cur = OsisNavbar.halamanAktif();
    if (key && key === cur) {
      if (typeof OsisSidebar !== "undefined") OsisSidebar.close();
      if (!dariScrub) {
        try {
          window.scrollTo({ top: 0, behavior: "smooth" });
        } catch (e) {
          window.scrollTo(0, 0);
        }
      }
      return;
    }
    const href = el.getAttribute("href");
    if (!href || href.startsWith("#")) return;
    if (!dariScrub) {
      const centerBtn = document.getElementById(OsisNavbar.CENTER_ID);
      if (OsisNavbar.state.ready) {
        OsisNavbar.simpanSnap({
          key: OsisNavbar.state.key,
          left: OsisNavbar.state.left,
          width: OsisNavbar.state.width,
          settled: false,
        });
      } else if (centerBtn && centerBtn.offsetWidth) {
        OsisNavbar.simpanSnap({
          key: "__menu__",
          left: centerBtn.offsetLeft,
          width: centerBtn.offsetWidth,
          settled: false,
        });
      }
    }
    if (typeof OsisSidebar !== "undefined") OsisSidebar.close();
    location.href = href;
  },

  bindScrub(navEl) {
    if (!navEl || navEl._scrubBound) return;
    navEl._scrubBound = true;
    const state = OsisNavbar.state;

    let activePointerId = null;
    let holdTimer = null;
    let relaxTimer = null;
    let rafId = 0;

    let startX = 0;
    let startY = 0;
    let lastX = 0;
    let latestX = 0;
    let latestVx = 0;
    let lastTime = 0;
    let currentCenter = 0;

    let cachedNavLeft = 0;
    let cachedNavWidth = 0;
    let baseGliderWidth = 72;
    let cachedSlots = [];
    let gliderEl = null;
    let gliderBodyEl = null;

    let startSlotEl = null;
    let focusedSlot = null;
    let suppressClickUntil = 0;

    navEl.addEventListener("contextmenu", (e) => e.preventDefault());
    navEl.addEventListener("selectstart", (e) => e.preventDefault());
    navEl.addEventListener("dragstart", (e) => e.preventDefault());
    navEl.addEventListener(
      "touchstart",
      (e) => {
        if (e.touches && e.touches.length === 1) e.preventDefault();
      },
      { passive: false },
    );

    navEl.addEventListener(
      "click",
      (e) => {
        if (performance.now() < suppressClickUntil) {
          e.preventDefault();
          e.stopPropagation();
          return;
        }
        const slot =
          e.target && e.target.closest
            ? e.target.closest("[data-nav-key]")
            : null;
        if (!slot) return;
        const key = slot.dataset.navKey || "";
        if (key === "__menu__" || key === OsisNavbar.halamanAktif()) {
          e.preventDefault();
          OsisNavbar.jalankanAksi(slot, false);
        } else {
          const centerBtn = document.getElementById(OsisNavbar.CENTER_ID);
          if (state.ready) {
            OsisNavbar.simpanSnap({
              key: state.key,
              left: state.left,
              width: state.width,
              settled: false,
            });
          } else if (centerBtn && centerBtn.offsetWidth) {
            OsisNavbar.simpanSnap({
              key: "__menu__",
              left: centerBtn.offsetLeft,
              width: centerBtn.offsetWidth,
              settled: false,
            });
          }
        }
      },
      true,
    );

    const snapshotGeometry = () => {
      gliderEl = navEl.querySelector(".osis-nav-glider");
      gliderBodyEl = navEl.querySelector(".osis-nav-glider-body");
      const rect = navEl.getBoundingClientRect();
      cachedNavLeft = rect.left;
      cachedNavWidth = navEl.clientWidth || rect.width;
      cachedSlots = [...navEl.querySelectorAll("[data-nav-key]")].map((el) => {
        const left = el.offsetLeft;
        const width = el.offsetWidth;
        const isCenter = el.dataset.navKey === "__menu__";
        return { el, left, width, center: left + width * 0.5, isCenter };
      });
      const firstTab = cachedSlots.find((s) => !s.isCenter);
      baseGliderWidth = state.width || (firstTab && firstTab.width) || 72;
      if (gliderEl && baseGliderWidth > 0) {
        gliderEl.style.width = baseGliderWidth + "px";
      }
    };

    const flushFrame = () => {
      rafId = 0;
      if (!state.scrubbing || !gliderEl || !gliderBodyEl || !cachedSlots.length) return;

      const relX = latestX - cachedNavLeft;
      let nearest = cachedSlots[0];
      let bestDist = Math.abs(relX - nearest.center);
      for (let i = 1; i < cachedSlots.length; i++) {
        const s = cachedSlots[i];
        const d = Math.abs(relX - s.center);
        if (d < bestDist) {
          bestDist = d;
          nearest = s;
        }
      }

      if (nearest !== focusedSlot) {
        if (focusedSlot) focusedSlot.el.classList.remove("scrub-focus");
        nearest.el.classList.add("scrub-focus");
        focusedSlot = nearest;
      }

      if (nearest.isCenter) {
        gliderEl.style.opacity = "0";
        currentCenter = nearest.center;
        return;
      }

      gliderEl.style.opacity = "1";
      const blendedCenter = relX * 0.65 + nearest.center * 0.35;
      const minCenter = 6 + nearest.width * 0.5;
      const maxCenter = Math.max(minCenter, cachedNavWidth - minCenter);
      const clampedCenter = Math.max(minCenter, Math.min(maxCenter, blendedCenter));

      currentCenter = clampedCenter;
      const tx = clampedCenter - baseGliderWidth * 0.5;
      const widthRatio = baseGliderWidth > 0 ? nearest.width / baseGliderWidth : 1;
      const stretch = Math.min(0.1, Math.abs(latestVx) * 0.06);
      const sx = 1.04 * widthRatio * (1 + stretch);
      const sy = 1.06 * (1 - stretch * 0.35);

      gliderEl.style.transform = `translate3d(${tx.toFixed(1)}px, 0, 0)`;
      gliderBodyEl.style.transform = `scale3d(${sx.toFixed(3)}, ${sy.toFixed(3)}, 1)`;

      clearTimeout(relaxTimer);
      relaxTimer = setTimeout(() => {
        if (!state.scrubbing || !gliderBodyEl || !focusedSlot || focusedSlot.isCenter) return;
        const steadyRatio = baseGliderWidth > 0 ? focusedSlot.width / baseGliderWidth : 1;
        gliderBodyEl.style.transform = `scale3d(${(1.04 * steadyRatio).toFixed(3)}, 1.05, 1)`;
      }, 80);
    };

    const scheduleFrame = () => {
      if (!rafId) rafId = requestAnimationFrame(flushFrame);
    };

    const enterScrub = (clientX) => {
      if (state.scrubbing) return;
      if (!cachedSlots.length) snapshotGeometry();
      if (!gliderEl || !gliderBodyEl || !cachedSlots.length) return;

      state.scrubbing = true;
      latestX = clientX;
      latestVx = 0;
      clearTimeout(state.timer);

      navEl.classList.add("is-scrub-mode", "glider-ready");
      gliderEl.classList.remove("is-gliding");
      gliderEl.classList.add("is-scrubbing");

      if (activePointerId !== null) {
        try {
          navEl.setPointerCapture(activePointerId);
        } catch (e) {}
      }
      flushFrame();
    };

    const finishInteraction = (e, cancelled) => {
      if (activePointerId === null || (e && e.pointerId !== activePointerId)) return;

      clearTimeout(holdTimer);
      clearTimeout(relaxTimer);
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }

      const pid = activePointerId;
      const tapSlot = startSlotEl;
      activePointerId = null;
      startSlotEl = null;

      if (!state.scrubbing) {
        if (
          !cancelled &&
          e &&
          e.pointerType === "touch" &&
          tapSlot &&
          Math.abs(e.clientX - startX) <= 10 &&
          Math.abs(e.clientY - startY) <= 18
        ) {
          suppressClickUntil = performance.now() + 340;
          OsisNavbar.jalankanAksi(tapSlot, false);
        }
        return;
      }

      state.scrubbing = false;
      suppressClickUntil = performance.now() + 340;

      try {
        if (navEl.hasPointerCapture(pid)) navEl.releasePointerCapture(pid);
      } catch (err) {}

      if (focusedSlot) focusedSlot.el.classList.remove("scrub-focus");
      navEl.classList.remove("is-scrub-mode");

      const chosen = !cancelled && focusedSlot ? focusedSlot : null;
      focusedSlot = null;

      if (!chosen || chosen.isCenter) {
        gliderEl.classList.remove("is-scrubbing");
        gliderBodyEl.style.transform = "";
        OsisNavbar.syncGlider(true);
        if (!cancelled && chosen && chosen.isCenter) {
          OsisNavbar.jalankanAksi(chosen.el, true);
        }
        return;
      }

      const destLeft = chosen.left;
      const destWidth = chosen.width;
      const destKey = chosen.el.dataset.navKey || "";

      cachedSlots.forEach((s) => {
        if (!s.isCenter) s.el.classList.toggle("active", s === chosen);
      });

      const startSettleLeft = currentCenter - destWidth * 0.5;
      gliderEl.style.width = destWidth + "px";
      gliderEl.style.transform = `translate3d(${startSettleLeft.toFixed(1)}px, 0, 0)`;
      gliderEl.style.opacity = "1";
      void gliderEl.offsetWidth;

      gliderEl.classList.remove("is-scrubbing");
      gliderBodyEl.style.transform = "";
      gliderEl.style.transform = `translate3d(${destLeft}px, 0, 0)`;

      state.left = destLeft;
      state.width = destWidth;
      state.key = destKey;
      state.ready = true;

      if (destKey !== OsisNavbar.halamanAktif()) {
        OsisNavbar.simpanSnap({
          key: destKey,
          left: destLeft,
          width: destWidth,
          settled: true,
        });
      }
      OsisNavbar.jalankanAksi(chosen.el, true);
    };

    navEl.addEventListener("pointerdown", (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      activePointerId = e.pointerId;
      startX = e.clientX;
      startY = e.clientY;
      lastX = e.clientX;
      latestX = e.clientX;
      latestVx = 0;
      lastTime = performance.now();
      startSlotEl =
        e.target && e.target.closest ? e.target.closest("[data-nav-key]") : null;
      focusedSlot = null;

      snapshotGeometry();

      // Jangan masuk scrub kalau cuma nahan tombol tengah di tempat
      if (startSlotEl && startSlotEl.dataset.navKey === "__menu__") return;

      clearTimeout(holdTimer);
      holdTimer = setTimeout(() => {
        if (activePointerId !== null) enterScrub(latestX);
      }, 130);
    });

    navEl.addEventListener(
      "pointermove",
      (e) => {
        if (activePointerId === null || e.pointerId !== activePointerId) return;
        const now = performance.now();
        const dt = Math.max(8, now - lastTime);
        latestVx = (e.clientX - lastX) / dt;
        lastX = e.clientX;
        latestX = e.clientX;
        lastTime = now;

        if (!state.scrubbing && Math.abs(e.clientX - startX) > 7) {
          clearTimeout(holdTimer);
          enterScrub(e.clientX);
          return;
        }
        if (state.scrubbing) scheduleFrame();
      },
      { passive: true },
    );

    navEl.addEventListener("pointerup", (e) => finishInteraction(e, false), { passive: true });
    navEl.addEventListener("pointercancel", (e) => finishInteraction(e, true), { passive: true });
  },

  buatTabEl(it, activeKey) {
    const a = document.createElement("a");
    a.href = it.href;
    a.className = "osis-nav-tab" + (it.key === activeKey ? " active" : "");
    a.dataset.navKey = it.key;
    a.title = it.label;
    a.innerHTML =
      `<i class="${OsisNavbar.esc(it.icon)}"></i>` +
      `<span>${OsisNavbar.esc(it.short)}</span>`;
    return a;
  },

  reconcile(navEl, tabs, activeKey) {
    const existing = [...navEl.querySelectorAll("a.osis-nav-tab")];
    const sameShape =
      existing.length === tabs.length &&
      existing.every((el, idx) => el.dataset.navKey === tabs[idx].key);

    if (sameShape) {
      existing.forEach((el, idx) => {
        const it = tabs[idx];
        if (el.getAttribute("href") !== it.href) el.setAttribute("href", it.href);
        if (el.getAttribute("title") !== it.label) el.setAttribute("title", it.label);
        const ico = el.querySelector("i");
        if (ico && ico.className !== it.icon) ico.className = it.icon;
        const sp = el.querySelector("span");
        if (sp && sp.textContent !== it.short) sp.textContent = it.short;
        el.classList.toggle("active", it.key === activeKey);
      });
      return;
    }

    existing.forEach((el) => el.remove());
    const centerBtn = document.getElementById(OsisNavbar.CENTER_ID);
    const batasKiri = Math.ceil(tabs.length / 2);
    const kiri = tabs.slice(0, batasKiri);
    const kanan = tabs.slice(batasKiri);

    const fragKiri = document.createDocumentFragment();
    kiri.forEach((it) => fragKiri.appendChild(OsisNavbar.buatTabEl(it, activeKey)));
    const fragKanan = document.createDocumentFragment();
    kanan.forEach((it) => fragKanan.appendChild(OsisNavbar.buatTabEl(it, activeKey)));

    if (centerBtn && centerBtn.parentNode === navEl) {
      navEl.insertBefore(fragKiri, centerBtn);
      navEl.appendChild(fragKanan);
    } else {
      navEl.appendChild(fragKiri);
      navEl.appendChild(fragKanan);
    }
  },

  syncGlider(forceSnap) {
    const navEl = document.getElementById(OsisNavbar.ID);
    const state = OsisNavbar.state;
    if (!navEl || state.scrubbing) return;

    const glider = navEl.querySelector(".osis-nav-glider");
    const activeTab = navEl.querySelector("a.osis-nav-tab.active");
    if (!glider || !activeTab || !activeTab.offsetWidth) {
      if (glider) glider.style.opacity = "0";
      navEl.classList.remove("glider-ready");
      state.ready = false;
      state.key = "";
      if (!state.booted) {
        state.booted = true;
        OsisNavbar.ambilSnap();
      }
      return;
    }

    const nextLeft = activeTab.offsetLeft;
    const nextWidth = activeTab.offsetWidth;
    const nextKey = activeTab.dataset.navKey || "";
    navEl.classList.add("glider-ready");

    if (!state.booted) {
      state.booted = true;
      const snap = OsisNavbar.ambilSnap();
      if (snap && !snap.settled && snap.key && snap.key !== nextKey) {
        const prevEl = navEl.querySelector(
          `[data-nav-key="${CSS.escape ? CSS.escape(snap.key) : snap.key}"]`,
        );
        const startLeft =
          prevEl && prevEl.offsetWidth ? prevEl.offsetLeft : Number(snap.left || 0);
        const startWidth =
          prevEl && prevEl.offsetWidth ? prevEl.offsetWidth : Number(snap.width || nextWidth);
        if (startWidth > 0) {
          glider.style.transition = "none";
          glider.style.width = startWidth + "px";
          glider.style.transform = `translate3d(${startLeft}px, 0, 0)`;
          glider.style.opacity = "1";
          state.left = startLeft;
          state.width = startWidth;
          state.key = snap.key;
          state.ready = true;
          requestAnimationFrame(() => {
            glider.style.transition = "";
            requestAnimationFrame(() => OsisNavbar.syncGlider(false));
          });
          return;
        }
      }
    }

    if (!state.ready || forceSnap) {
      glider.style.transition = "none";
      glider.style.width = nextWidth + "px";
      glider.style.transform = `translate3d(${nextLeft}px, 0, 0)`;
      glider.style.opacity = "1";
      state.left = nextLeft;
      state.width = nextWidth;
      state.key = nextKey;
      state.ready = true;
      requestAnimationFrame(() => {
        glider.style.transition = "";
      });
      return;
    }

    const samePos =
      Math.abs(state.left - nextLeft) < 0.5 && Math.abs(state.width - nextWidth) < 0.5;
    if (samePos && state.key === nextKey) return;

    glider.style.transition = "";
    glider.style.opacity = "1";
    glider.classList.remove("is-gliding");
    void glider.offsetWidth;
    glider.classList.add("is-gliding");

    glider.style.width = nextWidth + "px";
    glider.style.transform = `translate3d(${nextLeft}px, 0, 0)`;

    state.left = nextLeft;
    state.width = nextWidth;
    state.key = nextKey;

    clearTimeout(state.timer);
    state.timer = setTimeout(() => {
      glider.classList.remove("is-gliding");
    }, 440);
  },

  render(availItems) {
    const navEl = document.getElementById(OsisNavbar.ID);
    if (!navEl) return;
    const tabs = OsisNavbar.susunEmpatTab(availItems);
    const cur = OsisNavbar.halamanAktif();
    const activeKey = tabs.some((t) => t.key === cur) ? cur : "";
    OsisNavbar.reconcile(navEl, tabs, activeKey);
    OsisNavbar.perbaruiTombolTengah(tabs, availItems);
    OsisNavbar.syncGlider(false);
  },

  pasang() {
    if (!document.body || !OsisNavbar.diHalamanOsis()) return;
    let navEl = document.getElementById(OsisNavbar.ID);
    if (!navEl) {
      navEl = document.createElement("nav");
      navEl.className = "osis-navbar";
      navEl.id = OsisNavbar.ID;
      navEl.setAttribute("aria-label", "Navigasi Cepat OSIS");
      navEl.innerHTML =
        '<span class="osis-nav-glider"><span class="osis-nav-glider-body"></span></span>' +
        `<button type="button" class="osis-nav-center" id="${OsisNavbar.CENTER_ID}" data-nav-key="__menu__" aria-label="Menu OSIS" aria-expanded="false">` +
        `<i class="fa-solid fa-table-cells-large" id="${OsisNavbar.CENTER_ICO_ID}"></i>` +
        `<small id="${OsisNavbar.CENTER_LBL_ID}">Menu</small>` +
        "</button>";
      document.body.appendChild(navEl);
      OsisNavbar.bindScrub(navEl);

      window.addEventListener("resize", () => OsisNavbar.syncGlider(true), { passive: true });
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(() => OsisNavbar.syncGlider(true)).catch(() => {});
      }
      window.addEventListener("osis:sidebar-menu", (ev) => {
        OsisNavbar.render(ev && ev.detail ? ev.detail : null);
      });
      window.addEventListener("osis:sidebar-state", (ev) => {
        const open = !!(ev && ev.detail && ev.detail.open);
        const tabs = OsisNavbar.susunEmpatTab();
        OsisNavbar.perbaruiTombolTengah(tabs, null, open);
      });
      window.addEventListener("pagehide", () => {
        try {
          if (sessionStorage.getItem(OsisNavbar.SNAP_KEY)) return;
          if (OsisNavbar.state.ready) {
            OsisNavbar.simpanSnap({
              key: OsisNavbar.state.key,
              left: OsisNavbar.state.left,
              width: OsisNavbar.state.width,
              settled: false,
            });
            return;
          }
          const centerBtn = document.getElementById(OsisNavbar.CENTER_ID);
          if (centerBtn && centerBtn.offsetWidth) {
            OsisNavbar.simpanSnap({
              key: "__menu__",
              left: centerBtn.offsetLeft,
              width: centerBtn.offsetWidth,
              settled: false,
            });
          }
        } catch (e) {}
      });
    }
    OsisNavbar.render();
  },
};

window.OsisNavbar = OsisNavbar;

document.addEventListener("DOMContentLoaded", () => OsisNavbar.pasang());
if (document.readyState !== "loading") {
  OsisNavbar.pasang();
}
