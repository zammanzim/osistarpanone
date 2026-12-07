/* ============================================================
   DATE / TIME PICKER CUSTOM - OSIS TARPAN ONE
   Pengganti <input type="date|datetime-local|time"> bawaan browser.
   - Auto-enhance semua input date/datetime-local/time (statis + dinamis).
   - Input asli tetap di DOM (id/class/value/min/max/event utuh),
     cuma disembunyiin visual; custom jadi cerminnya.
   - Intercept setter .value di instance input -> perubahan via JS
     (FormPersist, preset, edit modal) otomatis sinkron tanpa panggil manual.
   - Popup dirender sebagai portal fixed di <body> biar tidak kepotong
     overflow modal / drawer / grid sempit + auto-flip viewport.
   - Opt-out: <input data-dp="off"> atau di dalam [data-dp="off"].
   ============================================================ */
(function () {
  "use strict";

  var CLS = "dp";
  var TIPE_DUKUNG = { date: 1, "datetime-local": 1, time: 1 };
  var HARI_SINGKAT = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
  var HARI_HEADER = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
  var BULAN_NAMA = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember"
  ];
  var BULAN_SINGKAT = [
    "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
    "Jul", "Agu", "Sep", "Okt", "Nov", "Des"
  ];
  var PRESET_JAM = ["07:00", "08:00", "10:00", "13:00", "15:00", "19:00"];

  var NATIVE_VAL_DESC = (function () {
    try {
      return Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
    } catch (e) {
      return null;
    }
  })();

  var AKTIF = null; // state popup yang sedang terbuka
  var PORTAL = null; // elemen .dp-pop di body
  var BACKDROP = null; // elemen .dp-backdrop di body (mobile)
  var TUTUP_TIMER = 0;

  function $(s, r) {
    return (r || document).querySelector(s);
  }
  function $all(s, r) {
    return Array.prototype.slice.call((r || document).querySelectorAll(s));
  }
  function pad2(n) {
    return n < 10 ? "0" + n : String(n);
  }
  function pad4(n) {
    var s = String(n);
    while (s.length < 4) s = "0" + s;
    return s;
  }

  function jenisInput(inp) {
    if (!inp || inp.tagName !== "INPUT") return "";
    var t = (inp.getAttribute("type") || inp.type || "").toLowerCase();
    return TIPE_DUKUNG[t] ? t : "";
  }

  function layak(inp) {
    if (!jenisInput(inp)) return false;
    if (inp.dataset.dp === "1") return false;
    if (inp.dataset.dp === "off") return false;
    if (inp.closest && inp.closest('[data-dp="off"]')) return false;
    return true;
  }

  function hariIniObj() {
    var d = new Date();
    return {
      y: d.getFullYear(),
      m: d.getMonth(),
      d: d.getDate(),
      h: d.getHours(),
      min: d.getMinutes(),
    };
  }

  function parseTanggal(str) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(str || "").trim());
    if (!m) return null;
    var y = parseInt(m[1], 10);
    var mo = parseInt(m[2], 10) - 1;
    var d = parseInt(m[3], 10);
    if (mo < 0 || mo > 11 || d < 1 || d > 31) return null;
    var dt = new Date(y, mo, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== mo || dt.getDate() !== d) return null;
    return { y: y, m: mo, d: d };
  }

  function parseWaktu(str) {
    var m = /(\d{2}):(\d{2})/.exec(String(str || "").trim());
    if (!m) return null;
    var h = parseInt(m[1], 10);
    var min = parseInt(m[2], 10);
    if (h < 0 || h > 23 || min < 0 || min > 59) return null;
    return { h: h, min: min };
  }

  function parseNilai(jenis, val) {
    if (!val) return null;
    if (jenis === "date") {
      return parseTanggal(val);
    }
    if (jenis === "time") {
      return parseWaktu(val);
    }
    // datetime-local: YYYY-MM-DDTHH:mm
    var parts = String(val).split("T");
    var tgl = parseTanggal(parts[0]);
    if (!tgl) return null;
    var wkt = parseWaktu(parts[1] || "") || { h: 0, min: 0 };
    return { y: tgl.y, m: tgl.m, d: tgl.d, h: wkt.h, min: wkt.min };
  }

  function formatIsoTanggal(y, m, d) {
    return pad4(y) + "-" + pad2(m + 1) + "-" + pad2(d);
  }
  function formatIsoWaktu(h, min) {
    return pad2(h) + ":" + pad2(min);
  }
  function formatIsoNilai(jenis, obj) {
    if (!obj) return "";
    if (jenis === "date") return formatIsoTanggal(obj.y, obj.m, obj.d);
    if (jenis === "time") return formatIsoWaktu(obj.h, obj.min);
    return formatIsoTanggal(obj.y, obj.m, obj.d) + "T" + formatIsoWaktu(obj.h, obj.min);
  }

  function formatLabel(jenis, val, inp) {
    var p = parseNilai(jenis, val);
    if (!p) {
      var ph = (inp && (inp.getAttribute("data-dp-ph") || inp.getAttribute("placeholder"))) || "";
      if (ph) return ph;
      if (jenis === "time") return "Pilih jam…";
      if (jenis === "datetime-local") return "Pilih tanggal & jam…";
      return "Pilih tanggal…";
    }
    if (jenis === "time") {
      return pad2(p.h) + ":" + pad2(p.min);
    }
    if (jenis === "datetime-local") {
      return p.d + " " + BULAN_SINGKAT[p.m] + " " + p.y + " · " + pad2(p.h) + ":" + pad2(p.min);
    }
    var dow = new Date(p.y, p.m, p.d).getDay();
    return HARI_SINGKAT[dow] + ", " + p.d + " " + BULAN_SINGKAT[p.m] + " " + p.y;
  }

  function bandingTanggal(a, b) {
    if (a.y !== b.y) return a.y - b.y;
    if (a.m !== b.m) return a.m - b.m;
    return a.d - b.d;
  }

  function tanggalDalamBatas(inp, y, m, d) {
    var cur = { y: y, m: m, d: d };
    var minAttr = inp.getAttribute("min");
    var maxAttr = inp.getAttribute("max");
    if (minAttr) {
      var mn = parseTanggal(minAttr);
      if (mn && bandingTanggal(cur, mn) < 0) return false;
    }
    if (maxAttr) {
      var mx = parseTanggal(maxAttr);
      if (mx && bandingTanggal(cur, mx) > 0) return false;
    }
    return true;
  }

  function setNilaiAsli(inp, val, fireEvents) {
    var prev = inp.value;
    if (NATIVE_VAL_DESC && NATIVE_VAL_DESC.set) {
      NATIVE_VAL_DESC.set.call(inp, val);
    } else {
      inp.value = val;
    }
    if (fireEvents && prev !== val) {
      try {
        inp.dispatchEvent(new Event("input", { bubbles: true }));
        inp.dispatchEvent(new Event("change", { bubbles: true }));
      } catch (e) {
        try {
          var ev = document.createEvent("HTMLEvents");
          ev.initEvent("change", true, true);
          inp.dispatchEvent(ev);
        } catch (_) {}
      }
    }
  }

  function segarkan(w) {
    if (!w) return;
    var inp = $(".dp-src", w);
    if (!inp) return;
    var jenis = w.dataset.dpType || jenisInput(inp);
    var teks = $(".dp-teks", w);
    var btn = $(".dp-btn", w);
    var val = inp.value || "";
    var adaNilai = !!parseNilai(jenis, val);
    if (teks) {
      teks.textContent = formatLabel(jenis, val, inp);
      teks.classList.toggle("kosong", !adaNilai);
    }
    if (btn) {
      var mati = !!(inp.disabled || inp.readOnly);
      btn.disabled = !!inp.disabled;
      btn.setAttribute("aria-readonly", inp.readOnly ? "true" : "false");
      w.classList.toggle("mati", mati);
    }
    if (AKTIF && AKTIF.wrap === w) {
      renderPortal();
    }
  }

  // ---- Portal tunggal di <body> ----
  function pastikanPortal() {
    if (!BACKDROP) {
      BACKDROP = document.createElement("div");
      BACKDROP.className = "dp-backdrop";
      BACKDROP.addEventListener("click", function (e) {
        e.stopPropagation();
        tutup();
      });
      document.body.appendChild(BACKDROP);
    }
    if (!PORTAL) {
      PORTAL = document.createElement("div");
      PORTAL.className = "dp-pop";
      PORTAL.setAttribute("role", "dialog");
      PORTAL.setAttribute("aria-modal", "false");
      PORTAL.addEventListener("click", function (e) {
        e.stopPropagation();
      });
      PORTAL.addEventListener("mousedown", function (e) {
        e.stopPropagation();
      });
      document.body.appendChild(PORTAL);
    }
  }

  function isMobileLayout() {
    return window.innerWidth <= 480;
  }

  function posisikan(syncBackdrop) {
    if (!AKTIF || !PORTAL) return;
    var btn = AKTIF.btn;
    if (!btn || !document.body.contains(btn)) {
      tutup();
      return;
    }
    var aktifBuka = syncBackdrop !== false && PORTAL.classList.contains("buka");
    if (isMobileLayout()) {
      PORTAL.classList.add("dp-mob");
      PORTAL.classList.remove("dp-flip");
      PORTAL.style.top = "";
      PORTAL.style.left = "";
      if (BACKDROP && aktifBuka) BACKDROP.classList.add("buka");
      return;
    }
    PORTAL.classList.remove("dp-mob");
    if (BACKDROP) BACKDROP.classList.remove("buka");

    var rect = btn.getBoundingClientRect();
    var vw = window.innerWidth;
    var vh = window.innerHeight;
    var popW = PORTAL.offsetWidth || (AKTIF.jenis === "time" ? 256 : 292);
    var popH = PORTAL.offsetHeight || 320;
    var margin = 10;
    var gap = 6;

    var ruangBawah = vh - rect.bottom - margin;
    var ruangAtas = rect.top - margin;
    var flip = ruangBawah < popH + gap && ruangAtas > ruangBawah;

    var top = flip ? rect.top - popH - gap : rect.bottom + gap;
    if (top < margin) top = margin;
    if (top + popH > vh - margin) top = Math.max(margin, vh - margin - popH);

    var left = rect.left;
    if (left + popW > vw - margin) left = vw - margin - popW;
    if (left < margin) left = margin;

    PORTAL.classList.toggle("dp-flip", flip);
    PORTAL.style.top = Math.round(top) + "px";
    PORTAL.style.left = Math.round(left) + "px";
  }

  function tutup(kembalikanFokus) {
    if (!AKTIF) return;
    var prev = AKTIF;
    AKTIF = null;
    prev.wrap.classList.remove("buka");
    prev.btn.setAttribute("aria-expanded", "false");
    if (TUTUP_TIMER) {
      clearTimeout(TUTUP_TIMER);
      TUTUP_TIMER = 0;
    }
    if (PORTAL) {
      // Pertahankan dp-mob / dp-flip selama transisi fade-out agar tidak meloncat
      PORTAL.classList.remove("buka");
      PORTAL.setAttribute("aria-hidden", "true");
      TUTUP_TIMER = setTimeout(function () {
        TUTUP_TIMER = 0;
        if (!AKTIF && PORTAL) {
          PORTAL.classList.remove("dp-mob", "dp-flip", "dp-jenis-time", "dp-jenis-dt");
        }
      }, 210);
    }
    if (BACKDROP) BACKDROP.classList.remove("buka");
    if (kembalikanFokus && prev.btn && document.body.contains(prev.btn)) {
      try {
        prev.btn.focus({ preventScroll: true });
      } catch (e) {}
    }
  }

  function buka(w) {
    var inp = $(".dp-src", w);
    var btn = $(".dp-btn", w);
    if (!inp || !btn || inp.disabled || inp.readOnly) return;

    if (AKTIF && AKTIF.wrap === w) {
      tutup(true);
      return;
    }
    if (window.Dropdown && typeof window.Dropdown.tutup === "function") {
      try { window.Dropdown.tutup(); } catch (e) {}
    }
    tutup(false);
    if (TUTUP_TIMER) {
      clearTimeout(TUTUP_TIMER);
      TUTUP_TIMER = 0;
    }
    pastikanPortal();

    var jenis = w.dataset.dpType || jenisInput(inp);
    var cur = parseNilai(jenis, inp.value);
    var now = hariIniObj();
    var viewY = cur && cur.y != null ? cur.y : now.y;
    var viewM = cur && cur.m != null ? cur.m : now.m;
    var viewH = cur && cur.h != null ? cur.h : now.h;
    var viewMin = cur && cur.min != null ? cur.min : now.min;

    AKTIF = {
      wrap: w,
      inp: inp,
      btn: btn,
      jenis: jenis,
      mode: jenis === "time" ? "jam" : "hari", // hari | bulan | tahun | jam
      viewY: viewY,
      viewM: viewM,
      yearBase: Math.floor(viewY / 12) * 12,
      h: viewH,
      min: viewMin,
      fokus: cur && cur.y != null ? { y: cur.y, m: cur.m, d: cur.d } : { y: now.y, m: now.m, d: now.d },
    };

    w.classList.add("buka");
    btn.setAttribute("aria-expanded", "true");
    PORTAL.setAttribute("aria-hidden", "false");
    PORTAL.classList.toggle("dp-jenis-time", jenis === "time");
    PORTAL.classList.toggle("dp-jenis-dt", jenis === "datetime-local");

    renderPortal();
    // Posisikan + paksa reflow sebelum tambah .buka supaya animasi fade-in selalu jalan (termasuk mobile)
    posisikan(false);
    void PORTAL.offsetWidth;
    PORTAL.classList.add("buka");
    if (isMobileLayout() && BACKDROP) {
      void BACKDROP.offsetWidth;
      BACKDROP.classList.add("buka");
    }
  }

  function pilihTanggal(y, m, d) {
    if (!AKTIF) return;
    var inp = AKTIF.inp;
    if (!tanggalDalamBatas(inp, y, m, d)) return;
    AKTIF.viewY = y;
    AKTIF.viewM = m;
    AKTIF.fokus = { y: y, m: m, d: d };

    if (AKTIF.jenis === "date") {
      setNilaiAsli(inp, formatIsoTanggal(y, m, d), true);
      segarkan(AKTIF.wrap);
      tutup(true);
      return;
    }
    // datetime-local: simpan langsung, tetap buka agar user bisa atur jam
    setNilaiAsli(inp, formatIsoNilai("datetime-local", { y: y, m: m, d: d, h: AKTIF.h, min: AKTIF.min }), true);
    segarkan(AKTIF.wrap);
  }

  function ubahJamMenit(h, min) {
    if (!AKTIF) return;
    h = ((parseInt(h, 10) || 0) % 24 + 24) % 24;
    min = ((parseInt(min, 10) || 0) % 60 + 60) % 60;
    AKTIF.h = h;
    AKTIF.min = min;

    var inp = AKTIF.inp;
    if (AKTIF.jenis === "time") {
      setNilaiAsli(inp, formatIsoWaktu(h, min), true);
      segarkan(AKTIF.wrap);
      return;
    }
    // datetime-local: pastikan ada tanggal (kalau belum ada, pakai tanggal fokus/hari ini)
    var cur = parseNilai("datetime-local", inp.value);
    var tgl = cur || AKTIF.fokus || hariIniObj();
    if (!tanggalDalamBatas(inp, tgl.y, tgl.m, tgl.d)) return;
    setNilaiAsli(inp, formatIsoNilai("datetime-local", { y: tgl.y, m: tgl.m, d: tgl.d, h: h, min: min }), true);
    segarkan(AKTIF.wrap);
  }

  function pilihSekarang() {
    if (!AKTIF) return;
    var now = hariIniObj();
    var inp = AKTIF.inp;
    if (AKTIF.jenis === "time") {
      AKTIF.h = now.h;
      AKTIF.min = now.min;
      setNilaiAsli(inp, formatIsoWaktu(now.h, now.min), true);
      segarkan(AKTIF.wrap);
      tutup(true);
      return;
    }
    if (!tanggalDalamBatas(inp, now.y, now.m, now.d)) return;
    AKTIF.viewY = now.y;
    AKTIF.viewM = now.m;
    AKTIF.h = now.h;
    AKTIF.min = now.min;
    AKTIF.fokus = { y: now.y, m: now.m, d: now.d };
    setNilaiAsli(inp, formatIsoNilai(AKTIF.jenis, now), true);
    segarkan(AKTIF.wrap);
    tutup(true);
  }

  function hapusNilai() {
    if (!AKTIF) return;
    setNilaiAsli(AKTIF.inp, "", true);
    segarkan(AKTIF.wrap);
    tutup(true);
  }

  function buatEl(tag, cls, text) {
    var el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text != null) el.textContent = text;
    return el;
  }

  function buatNavBtn(ikonCls, label, onClick) {
    var b = buatEl("button", "dp-nav");
    b.type = "button";
    b.setAttribute("aria-label", label);
    var i = buatEl("i", ikonCls);
    b.appendChild(i);
    b.addEventListener("click", onClick);
    return b;
  }

  function renderHeaderKalender(st) {
    var head = buatEl("div", "dp-head");
    var judul = "";
    var onPrev, onNext, onTitle;

    if (st.mode === "hari") {
      judul = BULAN_NAMA[st.viewM] + " " + st.viewY;
      onPrev = function () {
        st.viewM--;
        if (st.viewM < 0) { st.viewM = 11; st.viewY--; }
        renderPortal();
      };
      onNext = function () {
        st.viewM++;
        if (st.viewM > 11) { st.viewM = 0; st.viewY++; }
        renderPortal();
      };
      onTitle = function () {
        st.mode = "bulan";
        renderPortal();
      };
    } else if (st.mode === "bulan") {
      judul = String(st.viewY);
      onPrev = function () {
        st.viewY--;
        renderPortal();
      };
      onNext = function () {
        st.viewY++;
        renderPortal();
      };
      onTitle = function () {
        st.yearBase = Math.floor(st.viewY / 12) * 12;
        st.mode = "tahun";
        renderPortal();
      };
    } else {
      judul = st.yearBase + " – " + (st.yearBase + 11);
      onPrev = function () {
        st.yearBase -= 12;
        renderPortal();
      };
      onNext = function () {
        st.yearBase += 12;
        renderPortal();
      };
      onTitle = function () {
        st.mode = "hari";
        renderPortal();
      };
    }

    head.appendChild(buatNavBtn("fa-solid fa-chevron-left", "Sebelumnya", onPrev));

    var titleBtn = buatEl("button", "dp-title");
    titleBtn.type = "button";
    titleBtn.appendChild(buatEl("span", "", judul));
    var caret = buatEl("i", "fa-solid fa-caret-down");
    titleBtn.appendChild(caret);
    titleBtn.addEventListener("click", onTitle);
    head.appendChild(titleBtn);

    head.appendChild(buatNavBtn("fa-solid fa-chevron-right", "Berikutnya", onNext));
    return head;
  }

  function renderGridHari(st) {
    var frag = document.createDocumentFragment();
    var wk = buatEl("div", "dp-wk");
    HARI_HEADER.forEach(function (nama, idx) {
      wk.appendChild(buatEl("span", idx === 6 ? "dp-wk-sun" : "", nama));
    });
    frag.appendChild(wk);

    var grid = buatEl("div", "dp-days");
    var y = st.viewY;
    var m = st.viewM;
    var firstDow = (new Date(y, m, 1).getDay() + 6) % 7; // Senin = 0 .. Minggu = 6
    var daysInMonth = new Date(y, m + 1, 0).getDate();
    var prevDays = new Date(y, m, 0).getDate();
    var totalCells = firstDow + daysInMonth > 35 ? 42 : 35;

    var sel = parseNilai(st.jenis, st.inp.value);
    var now = hariIniObj();

    for (var i = 0; i < totalCells; i++) {
      var cy = y, cm = m, cd = 1, luar = false;
      if (i < firstDow) {
        luar = true;
        cd = prevDays - firstDow + i + 1;
        cm = m - 1;
        if (cm < 0) { cm = 11; cy--; }
      } else if (i >= firstDow + daysInMonth) {
        luar = true;
        cd = i - firstDow - daysInMonth + 1;
        cm = m + 1;
        if (cm > 11) { cm = 0; cy++; }
      } else {
        cd = i - firstDow + 1;
      }

      var b = buatEl("button", "dp-day", String(cd));
      b.type = "button";
      if (luar) b.classList.add("luar");
      if (i % 7 === 6) b.classList.add("minggu");
      if (cy === now.y && cm === now.m && cd === now.d) b.classList.add("hari-ini");
      if (sel && sel.y === cy && sel.m === cm && sel.d === cd) {
        b.classList.add("pilih");
        b.setAttribute("aria-selected", "true");
      }
      if (st.fokus && st.fokus.y === cy && st.fokus.m === cm && st.fokus.d === cd) {
        b.classList.add("fokus");
      }

      var valid = tanggalDalamBatas(st.inp, cy, cm, cd);
      if (!valid) {
        b.disabled = true;
      } else {
        (function (yy, mm, dd) {
          b.addEventListener("click", function () {
            pilihTanggal(yy, mm, dd);
          });
        })(cy, cm, cd);
      }
      grid.appendChild(b);
    }

    frag.appendChild(grid);
    return frag;
  }

  function renderGridBulan(st) {
    var grid = buatEl("div", "dp-grid3");
    var sel = parseNilai(st.jenis, st.inp.value);
    var now = hariIniObj();
    for (var m = 0; m < 12; m++) {
      var b = buatEl("button", "dp-cell", BULAN_SINGKAT[m]);
      b.type = "button";
      if (st.viewY === now.y && m === now.m) b.classList.add("hari-ini");
      if (sel && sel.y === st.viewY && sel.m === m) b.classList.add("pilih");
      else if (m === st.viewM) b.classList.add("sorot");
      (function (mm) {
        b.addEventListener("click", function () {
          st.viewM = mm;
          st.mode = "hari";
          renderPortal();
        });
      })(m);
      grid.appendChild(b);
    }
    return grid;
  }

  function renderGridTahun(st) {
    var grid = buatEl("div", "dp-grid3");
    var sel = parseNilai(st.jenis, st.inp.value);
    var now = hariIniObj();
    for (var i = 0; i < 12; i++) {
      var yy = st.yearBase + i;
      var b = buatEl("button", "dp-cell", String(yy));
      b.type = "button";
      if (yy === now.y) b.classList.add("hari-ini");
      if (sel && sel.y === yy) b.classList.add("pilih");
      else if (yy === st.viewY) b.classList.add("sorot");
      (function (yVal) {
        b.addEventListener("click", function () {
          st.viewY = yVal;
          st.mode = "bulan";
          renderPortal();
        });
      })(yy);
      grid.appendChild(b);
    }
    return grid;
  }

  function buatSpinAngka(nilai, maks, label, kunci, inline, onSet) {
    var col = buatEl("div", "dp-spin");
    var up = buatEl("button", "dp-spin-btn");
    up.type = "button";
    up.setAttribute("aria-label", "Tambah " + label);
    up.innerHTML = inline ? '<i class="fa-solid fa-plus"></i>' : '<i class="fa-solid fa-chevron-up"></i>';
    up.addEventListener("click", function () {
      onSet((nilai + 1) % (maks + 1));
    });

    var inp = buatEl("input", "dp-spin-inp");
    inp.type = "text";
    inp.inputMode = "numeric";
    inp.maxLength = 2;
    inp.dataset.spin = kunci;
    inp.value = pad2(nilai);
    inp.setAttribute("aria-label", label);
    inp.addEventListener("focus", function () {
      try { inp.select(); } catch (e) {}
    });
    inp.addEventListener("keydown", function (e) {
      if (e.key === "ArrowUp") {
        e.preventDefault();
        onSet((nilai + 1) % (maks + 1));
        var next = PORTAL && PORTAL.querySelector('.dp-spin-inp[data-spin="' + kunci + '"]');
        if (next) try { next.focus(); } catch (_) {}
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        onSet((nilai - 1 + maks + 1) % (maks + 1));
        var prev = PORTAL && PORTAL.querySelector('.dp-spin-inp[data-spin="' + kunci + '"]');
        if (prev) try { prev.focus(); } catch (_) {}
      } else if (e.key === "Enter") {
        e.preventDefault();
        var n = parseInt(inp.value, 10);
        if (!isNaN(n)) onSet(Math.max(0, Math.min(maks, n)));
        tutup(true);
      }
    });
    inp.addEventListener("change", function () {
      var n = parseInt(inp.value, 10);
      if (isNaN(n)) {
        inp.value = pad2(nilai);
        return;
      }
      onSet(Math.max(0, Math.min(maks, n)));
    });

    var dn = buatEl("button", "dp-spin-btn");
    dn.type = "button";
    dn.setAttribute("aria-label", "Kurangi " + label);
    dn.innerHTML = inline ? '<i class="fa-solid fa-minus"></i>' : '<i class="fa-solid fa-chevron-down"></i>';
    dn.addEventListener("click", function () {
      onSet((nilai - 1 + maks + 1) % (maks + 1));
    });

    if (inline) {
      col.appendChild(dn);
      col.appendChild(inp);
      col.appendChild(up);
    } else {
      col.appendChild(up);
      col.appendChild(inp);
      col.appendChild(dn);
    }
    return col;
  }

  function renderPanelJam(st, standalone) {
    var box = buatEl("div", standalone ? "dp-time-only" : "dp-time-bar");

    if (standalone) {
      var hd = buatEl("div", "dp-time-head");
      hd.innerHTML = '<i class="fa-solid fa-clock"></i><span>Pilih Jam</span>';
      box.appendChild(hd);
    } else {
      var lbl = buatEl("span", "dp-time-lbl");
      lbl.innerHTML = '<i class="fa-solid fa-clock"></i> Jam';
      box.appendChild(lbl);
    }

    var ctrls = buatEl("div", "dp-time-ctrls");
    ctrls.appendChild(
      buatSpinAngka(st.h, 23, "Jam", "h", !standalone, function (nh) {
        ubahJamMenit(nh, st.min);
      })
    );
    ctrls.appendChild(buatEl("span", "dp-time-sep", ":"));
    ctrls.appendChild(
      buatSpinAngka(st.min, 59, "Menit", "m", !standalone, function (nm) {
        ubahJamMenit(st.h, nm);
      })
    );
    box.appendChild(ctrls);

    if (standalone) {
      var presets = buatEl("div", "dp-presets");
      var curStr = pad2(st.h) + ":" + pad2(st.min);
      PRESET_JAM.forEach(function (jamStr) {
        var pb = buatEl("button", "dp-preset", jamStr);
        pb.type = "button";
        if (st.inp.value && curStr === jamStr) pb.classList.add("pilih");
        pb.addEventListener("click", function () {
          var p = parseWaktu(jamStr);
          if (p) {
            ubahJamMenit(p.h, p.min);
            tutup(true);
          }
        });
        presets.appendChild(pb);
      });
      box.appendChild(presets);
    }

    return box;
  }

  function renderFooter(st) {
    var foot = buatEl("div", "dp-foot");
    var left = buatEl("div", "dp-foot-l");

    var btnNow = buatEl(
      "button",
      "dp-act dp-act-now",
      st.jenis === "date" ? "Hari ini" : "Sekarang"
    );
    btnNow.type = "button";
    var now = hariIniObj();
    if (st.jenis !== "time" && !tanggalDalamBatas(st.inp, now.y, now.m, now.d)) {
      btnNow.disabled = true;
    }
    btnNow.addEventListener("click", pilihSekarang);
    left.appendChild(btnNow);

    var btnClr = buatEl("button", "dp-act dp-act-clr", "Hapus");
    btnClr.type = "button";
    if (!st.inp.value) btnClr.disabled = true;
    btnClr.addEventListener("click", hapusNilai);
    left.appendChild(btnClr);

    foot.appendChild(left);

    if (st.jenis !== "date") {
      var btnOk = buatEl("button", "dp-act dp-act-ok", "Selesai");
      btnOk.type = "button";
      btnOk.addEventListener("click", function () {
        // kalau user langsung tekan Selesai saat input masih kosong, simpan state saat ini
        if (!st.inp.value) {
          ubahJamMenit(st.h, st.min);
        }
        tutup(true);
      });
      foot.appendChild(btnOk);
    }

    return foot;
  }

  function renderPortal() {
    if (!AKTIF || !PORTAL) return;
    var st = AKTIF;
    PORTAL.innerHTML = "";

    if (st.jenis === "time") {
      PORTAL.appendChild(renderPanelJam(st, true));
      PORTAL.appendChild(renderFooter(st));
    } else {
      PORTAL.appendChild(renderHeaderKalender(st));
      if (st.mode === "hari") {
        PORTAL.appendChild(renderGridHari(st));
      } else if (st.mode === "bulan") {
        PORTAL.appendChild(renderGridBulan(st));
      } else {
        PORTAL.appendChild(renderGridTahun(st));
      }
      if (st.jenis === "datetime-local") {
        PORTAL.appendChild(renderPanelJam(st, false));
      }
      PORTAL.appendChild(renderFooter(st));
    }

    if (PORTAL.classList.contains("buka")) {
      posisikan();
    }
  }

  function gerakFokusHari(deltaHari) {
    if (!AKTIF || AKTIF.mode !== "hari") return;
    var base = AKTIF.fokus || hariIniObj();
    var dt = new Date(base.y, base.m, base.d + deltaHari);
    AKTIF.fokus = { y: dt.getFullYear(), m: dt.getMonth(), d: dt.getDate() };
    AKTIF.viewY = AKTIF.fokus.y;
    AKTIF.viewM = AKTIF.fokus.m;
    renderPortal();
  }

  function pasangInterceptorValue(inp, w) {
    if (!NATIVE_VAL_DESC || !NATIVE_VAL_DESC.get || !NATIVE_VAL_DESC.set) return;
    try {
      Object.defineProperty(inp, "value", {
        configurable: true,
        enumerable: true,
        get: function () {
          return NATIVE_VAL_DESC.get.call(this);
        },
        set: function (v) {
          NATIVE_VAL_DESC.set.call(this, v);
          // sinkronkan label tombol + state portal bila terbuka
          if (AKTIF && AKTIF.inp === this) {
            var p = parseNilai(AKTIF.jenis, NATIVE_VAL_DESC.get.call(this));
            if (p) {
              if (p.y != null) {
                AKTIF.viewY = p.y;
                AKTIF.viewM = p.m;
                AKTIF.fokus = { y: p.y, m: p.m, d: p.d };
              }
              if (p.h != null) {
                AKTIF.h = p.h;
                AKTIF.min = p.min;
              }
            }
          }
          segarkan(w);
        },
      });
    } catch (e) {}
  }

  function bangun(inp) {
    if (!layak(inp)) return;
    var jenis = jenisInput(inp);
    inp.dataset.dp = "1";

    var w = document.createElement("div");
    w.className = CLS + " dp-" + (jenis === "datetime-local" ? "dt" : jenis);
    w.dataset.dpType = jenis;

    // --- sizing: tiru perilaku layout input asli ---
    var cs = null;
    try {
      cs = window.getComputedStyle(inp);
    } catch (e) {}
    var full = false;
    if (
      inp.classList.contains("admin-input") ||
      inp.classList.contains("uni-input") ||
      inp.classList.contains("stg-inp") ||
      inp.style.width === "100%" ||
      (inp.closest && inp.closest(".field, .tl-row, .osis-sb-field, .tes-dt-row"))
    ) {
      full = true;
    } else if (inp.offsetWidth > 0 && inp.parentElement) {
      var pw = inp.parentElement.clientWidth;
      if (pw > 0 && inp.offsetWidth >= pw - 4) full = true;
    }

    if (full) {
      w.style.width = "100%";
    } else {
      w.style.width = "auto";
      w.style.minWidth = jenis === "time" ? "118px" : "160px";
      w.style.maxWidth = "100%";
    }
    if ((cs && parseFloat(cs.flexGrow) > 0) || (inp.closest && inp.closest(".tes-dt-row"))) {
      w.style.flex = "1 1 auto";
      w.style.minWidth = "0";
    }
    if (inp.style.maxWidth) w.style.maxWidth = inp.style.maxWidth;
    if (inp.style.width && inp.style.width !== "100%") w.style.width = inp.style.width;
    if (inp.style.minWidth) w.style.minWidth = inp.style.minWidth;

    // pindah input ke dalam wrapper, sembunyi visual
    inp.classList.add("dp-src");
    inp.tabIndex = -1;
    inp.setAttribute("aria-hidden", "true");
    inp.parentNode.insertBefore(w, inp);
    w.appendChild(inp);

    // tombol pemicu (serasi .dd-btn)
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "dp-btn";
    btn.setAttribute("aria-haspopup", "dialog");
    btn.setAttribute("aria-expanded", "false");

    var teks = document.createElement("span");
    teks.className = "dp-teks";
    btn.appendChild(teks);

    var ikon = document.createElement("i");
    ikon.className =
      (jenis === "time" ? "fa-solid fa-clock" : "fa-solid fa-calendar-days") +
      " dp-ico";
    btn.appendChild(ikon);
    w.appendChild(btn);

    btn.addEventListener("click", function (e) {
      e.stopPropagation();
      buka(w);
    });
    btn.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        buka(w);
      }
    });

    // kalau <label for="..."> nge-focus input asli, arahkan ke tombol custom
    inp.addEventListener("focus", function () {
      try {
        btn.focus({ preventScroll: true });
      } catch (e) {}
    });

    inp.addEventListener("change", function () {
      segarkan(w);
    });
    inp.addEventListener("input", function () {
      segarkan(w);
    });
    if (inp.form) {
      inp.form.addEventListener("reset", function () {
        setTimeout(function () {
          segarkan(w);
        }, 0);
      });
    }

    pasangInterceptorValue(inp, w);

    try {
      new MutationObserver(function () {
        segarkan(w);
      }).observe(inp, {
        attributes: true,
        attributeFilter: ["disabled", "readonly", "min", "max", "placeholder", "data-dp-ph"],
      });
    } catch (e) {}

    segarkan(w);
  }

  function sapu(root) {
    var sel = 'input[type="date"], input[type="datetime-local"], input[type="time"]';
    var scope = root === document ? document : root;
    if (!scope) return;
    if (scope.nodeType === 1 && layak(scope)) bangun(scope);
    if (scope.querySelectorAll) {
      $all(sel, scope).forEach(function (inp) {
        if (layak(inp)) bangun(inp);
      });
    }
  }

  function init() {
    sapu(document);

    document.addEventListener(
      "click",
      function (e) {
        if (!AKTIF) return;
        if (PORTAL && PORTAL.contains(e.target)) return;
        if (AKTIF.wrap && AKTIF.wrap.contains(e.target)) return;
        tutup(false);
      },
      true
    );

    document.addEventListener("keydown", function (e) {
      if (!AKTIF) return;
      // jangan bajak ketik angka di input jam/menit
      var inSpin = e.target && e.target.classList && e.target.classList.contains("dp-spin-inp");
      if (e.key === "Escape") {
        e.stopPropagation();
        tutup(true);
        return;
      }
      if (inSpin || AKTIF.jenis === "time") return;
      if (AKTIF.mode !== "hari") return;

      if (e.key === "ArrowLeft") {
        e.preventDefault();
        gerakFokusHari(-1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        gerakFokusHari(1);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        gerakFokusHari(-7);
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        gerakFokusHari(7);
      } else if (e.key === "PageUp") {
        e.preventDefault();
        AKTIF.viewM--;
        if (AKTIF.viewM < 0) { AKTIF.viewM = 11; AKTIF.viewY--; }
        renderPortal();
      } else if (e.key === "PageDown") {
        e.preventDefault();
        AKTIF.viewM++;
        if (AKTIF.viewM > 11) { AKTIF.viewM = 0; AKTIF.viewY++; }
        renderPortal();
      } else if (e.key === "Enter" && AKTIF.fokus) {
        e.preventDefault();
        pilihTanggal(AKTIF.fokus.y, AKTIF.fokus.m, AKTIF.fokus.d);
      }
    });

    window.addEventListener("resize", function () {
      if (AKTIF) posisikan();
    });
    window.addEventListener(
      "scroll",
      function (e) {
        if (!AKTIF) return;
        if (PORTAL && PORTAL.contains(e.target)) return;
        if (!isMobileLayout()) posisikan();
      },
      true
    );

    try {
      new MutationObserver(function (muts) {
        muts.forEach(function (m) {
          if (!m.addedNodes || !m.addedNodes.length) return;
          Array.prototype.forEach.call(m.addedNodes, function (n) {
            if (!n || n.nodeType !== 1) return;
            if (n === PORTAL || n === BACKDROP) return;
            sapu(n);
          });
        });
      }).observe(document.documentElement, {
        childList: true,
        subtree: true,
      });
    } catch (e) {}
  }

  window.DatePicker = {
    enhance: sapu,
    segarkanSemua: function () {
      $all("." + CLS).forEach(segarkan);
    },
    tutup: function () {
      tutup(false);
    },
    isOpen: function () {
      return !!AKTIF;
    },
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
