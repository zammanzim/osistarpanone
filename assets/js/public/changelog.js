// =========================================================================
// CHANGELOG SITUS PUBLIK — OSIS TARPAN ONE
// Khusus menampilkan rilis situs publik (scope: 'publik' & 'keduanya').
// Sumber tunggal: tabel public.changelog di Supabase (+ cache offline lokal).
// Kelola inline (tambah/ubah/hapus) aktif untuk pengurus berhak "changelog".
// =========================================================================
(function () {
  "use strict";

  var REPO_COMMIT_BASE = "https://github.com/zammanzim/osistarpanone/commit/";
  var CACHE_KEY = "changelog_publik_cache_v2";
  var QUICK_TAGS = [
    "Beranda", "Galeri", "Feed", "Arsip", "Aspirasi", "Lagu",
    "Informasi", "Pengurus", "Polling", "Pengaturan", "Tema",
    "PWA", "Offline", "Auth", "Keamanan", "UI/UX", "Media", "SEO",
    "QR", "Quiz", "Wawancara"
  ];

  var semua = [];
  var maxGlobalVersion = "v14.0.0";
  var loading = false;
  var saring = "semua";
  var tagAktif = "";
  var bulanAktif = "";
  var cari = "";
  var urut = "desc"; // "desc" | "asc"
  var modeRingkas = false;
  var bisaKelola = false;
  var editingId = null;
  var tipeForm = "patch";
  var scopeForm = "publik";

  var BULAN_PENDEK = ["", "Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  var BULAN_PANJANG = ["", "Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

  function esc(s) {
    if (typeof window.escapeHtml === "function") return window.escapeHtml(s);
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function parseSemver(ver) {
    var m = String(ver || "").trim().match(/^v?(\d+)\.(\d+)\.(\d+)/);
    if (!m) return [0, 0, 0];
    return [+m[1], +m[2], +m[3]];
  }

  function compareVerDesc(a, b) {
    var pa = parseSemver(a.version);
    var pb = parseSemver(b.version);
    if (pb[0] !== pa[0]) return pb[0] - pa[0];
    if (pb[1] !== pa[1]) return pb[1] - pa[1];
    if (pb[2] !== pa[2]) return pb[2] - pa[2];
    if (b.date !== a.date) return String(b.date || "").localeCompare(String(a.date || ""));
    return (Number(b._id) || 0) - (Number(a._id) || 0);
  }

  function fmtTanggal(iso) {
    var p = String(iso || "").split("-");
    if (p.length !== 3) return esc(iso);
    return p[2].replace(/^0/, "") + " " + (BULAN_PENDEK[+p[1]] || p[1]) + " " + p[0];
  }

  function fmtBulanKey(ym) {
    var p = String(ym || "").split("-");
    if (p.length !== 2) return esc(ym);
    return (BULAN_PANJANG[+p[1]] || p[1]) + " " + p[0];
  }

  function fmtBulanSingkat(ym) {
    var p = String(ym || "").split("-");
    if (p.length !== 2) return esc(ym);
    return (BULAN_PENDEK[+p[1]] || p[1]) + " " + p[0].slice(2);
  }

  function fmtRelatif(iso) {
    if (!iso) return "";
    var dt = new Date(iso + "T12:00:00");
    if (isNaN(dt.getTime())) return "";
    var now = new Date();
    var diffHari = Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12) - dt) / 86400000);
    if (diffHari <= 0) return "Hari ini";
    if (diffHari === 1) return "Kemarin";
    if (diffHari < 7) return diffHari + " hari lalu";
    if (diffHari < 30) return Math.floor(diffHari / 7) + " minggu lalu";
    if (diffHari < 365) return Math.floor(diffHari / 30) + " bulan lalu";
    return Math.floor(diffHari / 365) + " tahun lalu";
  }

  function fmtAngka(n) {
    try { return Number(n || 0).toLocaleString("id-ID"); }
    catch (e) { return String(n || 0); }
  }

  function badgeTipe(tipe) {
    if (tipe === "major") return '<span class="cl-badge major"><i class="fa-solid fa-bolt"></i> Major</span>';
    if (tipe === "minor") return '<span class="cl-badge minor"><i class="fa-solid fa-star"></i> Minor</span>';
    return '<span class="cl-badge patch"><i class="fa-solid fa-wrench"></i> Patch</span>';
  }

  function badgeScope(scope) {
    if (scope === "keduanya") {
      return '<span class="cl-scope-pill both" title="Berdampak ke situs publik & portal internal"><i class="fa-solid fa-arrows-left-right"></i> Publik &amp; Internal</span>';
    }
    return '<span class="cl-scope-pill" title="Khusus situs publik"><i class="fa-solid fa-globe"></i> Situs Publik</span>';
  }

  function renderDiffBar(r) {
    var files = Number(r.filesChanged) || 0;
    var add = Number(r.insertions) || 0;
    var del = Number(r.deletions) || 0;
    if (!files && !add && !del) return "";
    var total = add + del;
    var pctAdd = total > 0 ? Math.max(8, Math.min(92, Math.round((add / total) * 100))) : 50;
    var pctDel = total > 0 ? 100 - pctAdd : 50;
    return (
      '<span class="cl-diff">' +
        '<span><i class="fa-solid fa-file-lines"></i> ' + fmtAngka(files) + " file</span>" +
        '<span class="cl-diff-plus">+' + fmtAngka(add) + "</span>" +
        '<span class="cl-diff-minus">-' + fmtAngka(del) + "</span>" +
        '<span class="cl-diff-bar" aria-hidden="true">' +
          '<span class="cl-diff-bar-add" style="width:' + pctAdd + '%"></span>' +
          '<span class="cl-diff-bar-del" style="width:' + pctDel + '%"></span>' +
        "</span>" +
      "</span>"
    );
  }

  function commitHtml(r) {
    var raw = String(r.commit || "").trim();
    var shortSha = raw.slice(0, 7);
    if (!shortSha) return "";
    var validSha = /^[0-9a-f]{7,40}$/i.test(raw);
    if (validSha) {
      return (
        '<a class="cl-commit-link" href="' + REPO_COMMIT_BASE + encodeURIComponent(raw) +
        '" target="_blank" rel="noopener noreferrer" title="Lihat commit ' + esc(raw) + ' di GitHub">' +
        '<i class="fa-solid fa-code-commit"></i> ' + esc(shortSha) +
        ' <i class="fa-solid fa-arrow-up-right-from-square" style="font-size:0.6rem;opacity:0.7"></i></a>'
      );
    }
    return '<span class="cl-commit-link"><i class="fa-solid fa-code-commit"></i> ' + esc(shortSha) + "</span>";
  }

  function cocok(r) {
    if (saring !== "semua" && r.type !== saring) return false;
    if (tagAktif && (!Array.isArray(r.tags) || r.tags.indexOf(tagAktif) === -1)) return false;
    if (bulanAktif && String(r.date || "").slice(0, 7) !== bulanAktif) return false;
    if (!cari) return true;
    var hay = [
      r.version, r.title, r.description, r.message, r.commit,
      Array.isArray(r.tags) ? r.tags.join(" ") : "",
      Array.isArray(r.sorotan) ? r.sorotan.join(" ") : ""
    ].join(" ").toLowerCase();
    return hay.indexOf(cari) !== -1;
  }

  function renderSpotlight() {
    var box = document.getElementById("clSpotlight");
    if (!box) return;
    if (!semua.length) {
      box.innerHTML =
        '<div class="cl-spot-head"><span class="cl-spot-label"><i class="fa-solid fa-sparkles"></i> Apa yang Baru</span></div>' +
        '<div class="cl-spot-title">Belum ada catatan rilis publik.</div>';
      return;
    }
    var r = semua[0];
    var poin = Array.isArray(r.sorotan) && r.sorotan.length ? r.sorotan.slice(0, 3) : [];
    var bodyHtml = poin.length
      ? '<ul class="cl-spot-list">' + poin.map(function (p) { return "<li>" + esc(p) + "</li>"; }).join("") + "</ul>"
      : '<p class="cl-spot-desc">' + esc(r.description) + "</p>";
    box.innerHTML =
      '<div class="cl-spot-head">' +
        '<span class="cl-spot-label"><i class="fa-solid fa-sparkles"></i> Apa yang Baru · ' + esc(r.version) + "</span>" +
        '<span class="cl-spot-date">' + fmtTanggal(r.date) + " · " + esc(fmtRelatif(r.date)) + "</span>" +
      "</div>" +
      '<div><div class="cl-spot-title">' + esc(r.title) + "</div>" + bodyHtml + "</div>" +
      '<div class="cl-spot-foot">' +
        badgeTipe(r.type) +
        '<div style="display:flex;gap:6px">' +
          '<button type="button" class="btn btn-white btn-sm" onclick="Changelog.salinLink(\'' + esc(r.version) + '\')"><i class="fa-solid fa-link"></i></button>' +
          '<button type="button" class="btn btn-red btn-sm" onclick="Changelog.bukaDetail(\'' + esc(r.version) + '\')"><i class="fa-solid fa-eye"></i> Detail</button>' +
        "</div>" +
      "</div>";
  }

  function renderInsights() {
    // KPI Strip
    var nTotal = semua.length;
    var nMajor = 0, nMinor = 0, nPatch = 0;
    var perBulan = {};
    var perTag = {};
    var majors = [];

    semua.forEach(function (r) {
      if (r.type === "major") { nMajor++; majors.push(r); }
      else if (r.type === "minor") nMinor++;
      else nPatch++;

      var ym = String(r.date || "").slice(0, 7);
      if (ym) perBulan[ym] = (perBulan[ym] || 0) + 1;
      if (Array.isArray(r.tags)) {
        r.tags.forEach(function (t) {
          var k = String(t || "").trim();
          if (k) perTag[k] = (perTag[k] || 0) + 1;
        });
      }
    });

    var setTxt = function (id, v) { var el = document.getElementById(id); if (el) el.textContent = v; };
    setTxt("clVersi", semua.length ? semua[0].version : "–");
    setTxt("clKpiTotal", fmtAngka(nTotal));
    setTxt("clKpiMajor", fmtAngka(nMajor));
    setTxt("clKpiMinor", fmtAngka(nMinor));
    setTxt("clKpiPatch", fmtAngka(nPatch));
    if (semua.length) {
      var oldest = semua[semua.length - 1];
      var newest = semua[0];
      setTxt("clKpiRange", fmtBulanSingkat(String(oldest.date || "").slice(0, 7)) + " – " + fmtBulanSingkat(String(newest.date || "").slice(0, 7)));
    } else {
      setTxt("clKpiRange", "Belum ada data");
    }

    // Active highlight pada KPI cards
    document.querySelectorAll(".cl-kpi[data-kpi]").forEach(function (btn) {
      btn.classList.toggle("active", btn.dataset.kpi === saring);
    });

    // Select Bulan
    var bulanKeysAsc = Object.keys(perBulan).sort();
    var bulanKeysDesc = bulanKeysAsc.slice().reverse();
    var sel = document.getElementById("clBulanSelect");
    if (sel) {
      var curVal = bulanAktif;
      sel.innerHTML =
        '<option value="">Semua Bulan (' + bulanKeysDesc.length + ")</option>" +
        bulanKeysDesc.map(function (ym) {
          return '<option value="' + esc(ym) + '"' + (ym === curVal ? " selected" : "") + ">" +
            fmtBulanKey(ym) + " (" + perBulan[ym] + ")</option>";
        }).join("");
    }

    // Grafik Aktivitas Bulanan (ambil max 6 bulan terakhir secara kronologis)
    var chartBox = document.getElementById("clMonthChart");
    if (chartBox) {
      var chartMonths = bulanKeysAsc.slice(-6);
      if (!chartMonths.length) {
        chartBox.innerHTML = '<div style="margin:auto;font-size:0.74rem;color:var(--gray);font-weight:700">Belum ada data</div>';
      } else {
        var maxCount = Math.max.apply(null, chartMonths.map(function (k) { return perBulan[k]; })) || 1;
        chartBox.innerHTML = chartMonths.map(function (ym) {
          var cnt = perBulan[ym];
          var pct = Math.max(16, Math.round((cnt / maxCount) * 100));
          var on = ym === bulanAktif ? " active" : "";
          return (
            '<button type="button" class="cl-bar-btn' + on + '" onclick="Changelog.toggleBulan(\'' + esc(ym) + '\')" title="' + fmtBulanKey(ym) + ": " + cnt + ' rilis">' +
              '<span class="cl-bar-count">' + cnt + "</span>" +
              '<span class="cl-bar-track"><span class="cl-bar-fill" style="height:' + pct + '%"></span></span>' +
              '<span class="cl-bar-lbl">' + esc(BULAN_PENDEK[+ym.split("-")[1]] || ym) + "</span>" +
            "</button>"
          );
        }).join("");
      }
    }

    // Milestone Major Jump List
    var mjBox = document.getElementById("clMajorList");
    var mjHint = document.getElementById("clMajorHint");
    if (mjHint) mjHint.textContent = majors.length + " rilis";
    if (mjBox) {
      if (!majors.length) {
        mjBox.innerHTML = '<div style="font-size:0.74rem;color:var(--gray);font-weight:700">Belum ada rilis major.</div>';
      } else {
        mjBox.innerHTML = majors.map(function (r) {
          return (
            '<button type="button" class="cl-major-jump" onclick="Changelog.lompatKe(\'' + esc(r.version) + '\')">' +
              '<span class="cl-mj-ver">' + esc(r.version) + "</span>" +
              '<span class="cl-mj-text">' +
                '<div class="cl-mj-title">' + esc(r.title) + "</div>" +
                '<div class="cl-mj-date">' + fmtTanggal(r.date) + "</div>" +
              "</span>" +
            "</button>"
          );
        }).join("");
      }
    }

    // Tag Cloud (top 14 tag)
    var tagBox = document.getElementById("clTagCloud");
    if (tagBox) {
      var sortedTags = Object.keys(perTag).sort(function (a, b) { return perTag[b] - perTag[a]; }).slice(0, 14);
      if (!sortedTags.length) {
        tagBox.innerHTML = '<div style="font-size:0.74rem;color:var(--gray);font-weight:700">Belum ada tag.</div>';
      } else {
        tagBox.innerHTML = sortedTags.map(function (t) {
          var on = t === tagAktif ? " active" : "";
          return (
            '<button type="button" class="cl-tag-chip' + on + '" onclick="Changelog.toggleTag(\'' + esc(t) + '\')">' +
              "#" + esc(t) + " <small>" + perTag[t] + "</small>" +
            "</button>"
          );
        }).join("");
      }
    }
  }

  function kartu(r) {
    var poin = Array.isArray(r.sorotan) && r.sorotan.length ? r.sorotan : [];
    var sorotanHtml = poin.length
      ? '<ul class="cl-highlights">' +
          poin.map(function (p) { return '<li><i class="fa-solid fa-circle-check"></i>' + esc(p) + "</li>"; }).join("") +
        "</ul>"
      : "";
    var tagsHtml = Array.isArray(r.tags) && r.tags.length
      ? '<div class="cl-tags">' +
          r.tags.map(function (t) {
            return '<button type="button" class="cl-tag-mini" onclick="Changelog.toggleTag(\'' + esc(t) + '\')">#' + esc(t) + "</button>";
          }).join("") +
        "</div>"
      : "";
    var diffHtml = renderDiffBar(r);
    var komit = commitHtml(r);
    var rel = fmtRelatif(r.date);
    var opsHtml = bisaKelola && r._id
      ? '<button type="button" class="btn btn-white btn-sm" onclick="Changelog.bukaForm(' + Number(r._id) + ')"><i class="fa-solid fa-pen"></i> Ubah</button>' +
        '<button type="button" class="btn btn-white btn-sm" onclick="Changelog.hapus(' + Number(r._id) + ')"><i class="fa-solid fa-trash-can"></i></button>'
      : "";

    return (
      '<article class="cl-card cl-' + esc(r.type) + '" id="ver-' + esc(r.version) + '" data-ver="' + esc(r.version) + '">' +
        '<div class="cl-top">' +
          '<span class="cl-ver">' + esc(r.version) + "</span>" +
          badgeTipe(r.type) +
          badgeScope(r.scope) +
          '<span class="cl-date-wrap">' +
            '<span><i class="fa-regular fa-calendar"></i> ' + fmtTanggal(r.date) + "</span>" +
            (rel ? '<span class="cl-rel-date">' + esc(rel) + "</span>" : "") +
            '<button type="button" class="cl-copy-link" title="Salin tautan versi" onclick="Changelog.salinLink(\'' + esc(r.version) + '\')"><i class="fa-solid fa-link"></i></button>' +
          "</span>" +
        "</div>" +
        '<h2 class="cl-title" onclick="Changelog.bukaDetail(\'' + esc(r.version) + '\')">' + esc(r.title) + "</h2>" +
        '<p class="cl-desc">' + esc(r.description) + "</p>" +
        sorotanHtml +
        tagsHtml +
        '<div class="cl-meta">' +
          '<div class="cl-meta-left">' + diffHtml + komit + "</div>" +
          '<div class="cl-card-acts">' +
            '<button type="button" class="btn btn-white btn-sm" onclick="Changelog.bukaDetail(\'' + esc(r.version) + '\')"><i class="fa-solid fa-eye"></i> Detail</button>' +
            opsHtml +
          "</div>" +
        "</div>" +
      "</article>"
    );
  }

  function render() {
    var daftar = semua.filter(cocok);
    if (urut === "asc") daftar = daftar.slice().reverse();

    renderSpotlight();
    renderInsights();

    // Info & active filter chips
    var info = document.getElementById("clInfo");
    if (info) {
      info.textContent = "Menampilkan " + fmtAngka(daftar.length) + " dari " + fmtAngka(semua.length) + " rilis situs publik";
    }
    var chips = document.getElementById("clActiveChips");
    if (chips) {
      var list = [];
      if (saring !== "semua") list.push('<button type="button" class="cl-active-pill" onclick="Changelog.filter(\'semua\')">Tipe: ' + esc(saring) + ' <i class="fa-solid fa-xmark"></i></button>');
      if (tagAktif) list.push('<button type="button" class="cl-active-pill" onclick="Changelog.toggleTag(\'\')">#' + esc(tagAktif) + ' <i class="fa-solid fa-xmark"></i></button>');
      if (bulanAktif) list.push('<button type="button" class="cl-active-pill" onclick="Changelog.pilihBulan(\'\')">' + fmtBulanKey(bulanAktif) + ' <i class="fa-solid fa-xmark"></i></button>');
      if (cari) list.push('<button type="button" class="cl-active-pill" onclick="Changelog.bersihCari()">Cari: "' + esc(cari) + '" <i class="fa-solid fa-xmark"></i></button>');
      if (list.length > 1) {
        list.push('<button type="button" class="btn btn-white btn-sm" onclick="Changelog.resetFilter()"><i class="fa-solid fa-rotate-left"></i> Reset</button>');
      }
      chips.innerHTML = list.join("");
    }

    var box = document.getElementById("clList");
    if (!box) return;
    box.classList.toggle("is-compact", modeRingkas);

    if (!daftar.length) {
      box.innerHTML =
        '<div class="cl-card">' +
          '<div class="pesan-empty">' +
            '<i class="fa-solid fa-magnifying-glass"></i> Tidak ada rilis yang cocok dengan filter saat ini.' +
          "</div>" +
          '<div style="text-align:center;margin-top:10px">' +
            '<button type="button" class="btn btn-red btn-sm" onclick="Changelog.resetFilter()"><i class="fa-solid fa-rotate-left"></i> Reset Semua Filter</button>' +
          "</div>" +
        "</div>";
      return;
    }

    // Kelompokkan per bulan (YYYY-MM)
    var groups = [];
    var groupMap = {};
    daftar.forEach(function (r) {
      var ym = String(r.date || "").slice(0, 7) || "lainnya";
      if (!groupMap[ym]) {
        groupMap[ym] = { ym: ym, items: [] };
        groups.push(groupMap[ym]);
      }
      groupMap[ym].items.push(r);
    });

    box.innerHTML = groups.map(function (g) {
      return (
        '<section class="cl-month-group">' +
          '<div class="cl-month-head">' +
            '<span class="cl-month-badge"><i class="fa-regular fa-calendar"></i> ' + fmtBulanKey(g.ym) + "</span>" +
            '<span class="cl-month-count">' + g.items.length + " rilis</span>" +
            '<span class="cl-month-line" aria-hidden="true"></span>' +
          "</div>" +
          '<div class="cl-month-items">' + g.items.map(kartu).join("") + "</div>" +
        "</section>"
      );
    }).join("");
  }

  function segarkanKontrol() {
    document.querySelectorAll("#clFilterSeg button").forEach(function (b) {
      b.classList.toggle("on", b.dataset.f === saring);
    });
    var btnUrut = document.getElementById("clBtnUrut");
    if (btnUrut) {
      btnUrut.innerHTML = urut === "desc"
        ? '<i class="fa-solid fa-arrow-down-wide-short"></i> <span>Terbaru</span>'
        : '<i class="fa-solid fa-arrow-up-short-wide"></i> <span>Terlama</span>';
    }
    var btnRingkas = document.getElementById("clBtnRingkas");
    if (btnRingkas) {
      btnRingkas.innerHTML = modeRingkas
        ? '<i class="fa-solid fa-list"></i> <span>Lengkap</span>'
        : '<i class="fa-solid fa-bars"></i> <span>Ringkas</span>';
    }
  }

  function toast(msg, tipe) {
    if (typeof window.showToast === "function") window.showToast(msg, tipe || "success");
    else if (typeof showPopup === "function") showPopup(msg, tipe === "error" ? "error" : "success");
  }

  function salinTeks(teks, notif) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(teks).then(function () { toast(notif || "Disalin!"); });
        return;
      }
    } catch (e) {}
    var ta = document.createElement("textarea");
    ta.value = teks;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); toast(notif || "Disalin!"); } catch (e) {}
    ta.remove();
  }

  function salinLink(ver) {
    var url = window.location.origin + window.location.pathname + "#" + encodeURIComponent(ver);
    salinTeks(url, "Tautan " + ver + " disalin!");
  }

  function lompatKe(ver) {
    // Jika versi sedang tersembunyi oleh filter, reset filter dulu
    var found = semua.find(function (r) { return r.version === ver; });
    if (!found) return;
    if (!cocok(found)) {
      saring = "semua";
      tagAktif = "";
      bulanAktif = "";
      cari = "";
      var inp = document.getElementById("clCari");
      if (inp) inp.value = "";
      updateCariClear();
      segarkanKontrol();
      render();
    }
    requestAnimationFrame(function () {
      var el = document.getElementById("ver-" + ver);
      if (!el) return;
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      el.classList.remove("cl-flash");
      void el.offsetWidth;
      el.classList.add("cl-flash");
    });
  }

  // ============ MODAL DETAIL VERSI ============
  function bukaDetail(ver) {
    var r = semua.find(function (x) { return x.version === ver; });
    if (!r) return;
    document.getElementById("clDetailOverlay")?.remove();
    var overlay = document.createElement("div");
    overlay.id = "clDetailOverlay";
    overlay.className = "prestasi-form-overlay";
    var poin = Array.isArray(r.sorotan) && r.sorotan.length ? r.sorotan : [];
    var sorotanHtml = poin.length
      ? '<ul class="cl-highlights" style="margin-top:10px">' +
          poin.map(function (p) { return '<li><i class="fa-solid fa-circle-check"></i>' + esc(p) + "</li>"; }).join("") +
        "</ul>"
      : "";
    var tagsHtml = Array.isArray(r.tags) && r.tags.length
      ? '<div class="cl-tags" style="margin-top:10px">' +
          r.tags.map(function (t) { return '<span class="cl-tag-mini">#' + esc(t) + "</span>"; }).join("") +
        "</div>"
      : "";
    var komit = commitHtml(r);
    var mdText = [
      "## " + r.version + " — " + r.title + " (" + r.date + ")",
      r.description,
      poin.length ? "\n" + poin.map(function (p) { return "- " + p; }).join("\n") : ""
    ].filter(Boolean).join("\n");

    overlay.innerHTML =
      '<div class="prestasi-form-box" style="max-width:600px;max-height:92vh;overflow-y:auto">' +
        '<div class="form-head" style="display:flex;align-items:center;justify-content:space-between">' +
          '<span><i class="fa-solid fa-clock-rotate-left"></i> Detail Rilis ' + esc(r.version) + "</span>" +
          '<button type="button" class="icon-btn" onclick="Changelog.tutupDetail()" title="Tutup"><i class="fa-solid fa-xmark"></i></button>' +
        "</div>" +
        '<div class="cl-top" style="margin-bottom:8px">' +
          '<span class="cl-ver">' + esc(r.version) + "</span>" +
          badgeTipe(r.type) +
          badgeScope(r.scope) +
        "</div>" +
        '<h3 style="font-size:1.15rem;font-weight:900;margin:6px 0 6px">' + esc(r.title) + "</h3>" +
        '<p class="cl-desc" style="margin-bottom:6px">' + esc(r.description) + "</p>" +
        sorotanHtml +
        tagsHtml +
        '<div class="cl-detail-meta-grid">' +
          '<div class="cl-detail-stat"><small>Tanggal Rilis</small><b>' + fmtTanggal(r.date) + "</b></div>" +
          '<div class="cl-detail-stat"><small>Perubahan File</small><b>' + fmtAngka(r.filesChanged) + " file</b></div>" +
          '<div class="cl-detail-stat"><small>Baris Kode</small><b><span class="cl-diff-plus">+' + fmtAngka(r.insertions) + '</span> / <span class="cl-diff-minus">-' + fmtAngka(r.deletions) + "</span></b></div>" +
        "</div>" +
        (komit || r.message
          ? '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:0.76rem;color:var(--gray);font-weight:700;margin-bottom:10px">' +
              komit + (r.message ? "<span>" + esc(r.message) + "</span>" : "") +
            "</div>"
          : "") +
        '<div class="form-actions-row" style="margin-top:12px;flex-wrap:wrap">' +
          '<button type="button" class="btn btn-white btn-sm" onclick="Changelog.salinLink(\'' + esc(r.version) + '\')"><i class="fa-solid fa-link"></i> Salin Link</button>' +
          '<button type="button" class="btn btn-white btn-sm" id="btnSalinMdCl"><i class="fa-regular fa-copy"></i> Salin Catatan</button>' +
          (bisaKelola && r._id
            ? '<button type="button" class="btn btn-red btn-sm" onclick="Changelog.tutupDetail();Changelog.bukaForm(' + Number(r._id) + ')"><i class="fa-solid fa-pen"></i> Ubah</button>'
            : '<button type="button" class="btn btn-red btn-sm" onclick="Changelog.tutupDetail()">Tutup</button>') +
        "</div>" +
      "</div>";
    document.body.appendChild(overlay);
    var mdBtn = document.getElementById("btnSalinMdCl");
    if (mdBtn) mdBtn.addEventListener("click", function () { salinTeks(mdText, "Catatan rilis disalin!"); });
    requestAnimationFrame(function () { requestAnimationFrame(function () { overlay.classList.add("active"); }); });
    document.body.style.overflow = "hidden";
    overlay.addEventListener("click", function (e) { if (e.target === overlay) tutupDetail(); });
  }

  function tutupDetail() {
    document.getElementById("clDetailOverlay")?.classList.remove("active");
    setTimeout(function () { document.getElementById("clDetailOverlay")?.remove(); }, 200);
    document.body.style.overflow = "";
  }

  // ============ KELOLA INLINE (hak "changelog") ============
  function bolehKelola() {
    try { return !!(typeof OsisAuth !== "undefined" && OsisAuth.bisa && OsisAuth.bisa("changelog")); }
    catch (e) { return false; }
  }

  function cekKelola() {
    bisaKelola = bolehKelola();
    var btn = document.getElementById("btnTambahCl");
    if (btn) btn.style.display = bisaKelola ? "" : "none";
    render();
  }

  function naikkan(versi, tipe) {
    var m = String(versi || "v1.0.0").match(/^v?(\d+)\.(\d+)\.(\d+)$/);
    if (!m) return null;
    var x = +m[1], y = +m[2], z = +m[3];
    if (tipe === "major") return "v" + (x + 1) + ".0.0";
    if (tipe === "minor") return "v" + x + "." + (y + 1) + ".0";
    return "v" + x + "." + y + "." + (z + 1);
  }

  function versiBerikut(tipe) {
    var base = maxGlobalVersion || (semua.length ? semua[0].version : "v1.0.0");
    return naikkan(base, tipe);
  }

  async function sinkronVersiGlobal() {
    try {
      if (typeof supa !== "undefined" && supa && supa.from) {
        var res = await supa.from("changelog").select("versi, tanggal, id").order("tanggal", { ascending: false }).limit(25);
        if (!res.error && Array.isArray(res.data) && res.data.length) {
          var mapped = res.data.map(function (r) { return { version: r.versi, date: r.tanggal, _id: r.id }; });
          mapped.sort(compareVerDesc);
          maxGlobalVersion = mapped[0].version;
        }
      }
    } catch (e) {}
  }

  function butuhKelola() {
    var u = (typeof OsisAuth !== "undefined" && OsisAuth.getUser) ? OsisAuth.getUser() : null;
    if (!u || u.mode !== "osis") {
      if (typeof showPopup === "function") showPopup("Login sebagai pengurus OSIS dulu", "error");
      return null;
    }
    if (!bolehKelola()) {
      if (typeof OsisAuth !== "undefined" && OsisAuth.butuh) OsisAuth.butuh("changelog");
      return null;
    }
    return u;
  }

  async function bukaForm(id) {
    if (!butuhKelola()) return;
    if (!id) await sinkronVersiGlobal();
    var item = id ? semua.find(function (x) { return String(x._id) === String(id); }) : null;
    if (id && !item) return;
    editingId = item ? item._id : null;
    tipeForm = item ? item.type : "patch";
    scopeForm = item ? (item.scope || "publik") : "publik";
    var hariIni = new Date().toISOString().slice(0, 10);
    var sorotanText = item && Array.isArray(item.sorotan) ? item.sorotan.join("\n") : "";
    var tagsText = item && Array.isArray(item.tags) ? item.tags.join(", ") : "";

    document.getElementById("clFormOverlay")?.remove();
    var overlay = document.createElement("div");
    overlay.id = "clFormOverlay";
    overlay.className = "prestasi-form-overlay";
    overlay.innerHTML =
      '<div class="prestasi-form-box" style="max-width:580px;max-height:92vh;overflow-y:auto">' +
        '<div class="form-head" style="display:flex;align-items:center;justify-content:space-between">' +
          '<span><i class="fa-solid fa-clock-rotate-left"></i> ' + (item ? "Ubah " + esc(item.version) : "Catat Rilis Baru") + "</span>" +
          '<button type="button" class="icon-btn" onclick="Changelog.tutupForm()" title="Tutup"><i class="fa-solid fa-xmark"></i></button>' +
        "</div>" +
        '<div class="field"><label>Cakupan Rilis</label>' +
          '<span class="cl-seg" id="clScopeSeg">' +
            '<button type="button" data-s="publik" class="' + (scopeForm === "publik" ? "on" : "") + '" onclick="Changelog.pilihScope(\'publik\')">Situs Publik</button>' +
            '<button type="button" data-s="keduanya" class="' + (scopeForm === "keduanya" ? "on" : "") + '" onclick="Changelog.pilihScope(\'keduanya\')">Publik &amp; Internal</button>' +
            '<button type="button" data-s="internal" class="' + (scopeForm === "internal" ? "on" : "") + '" onclick="Changelog.pilihScope(\'internal\')">Khusus Internal</button>' +
          "</span>" +
        "</div>" +
        '<div class="field" style="margin-top:8px"><label>Jenis Perubahan</label>' +
          '<span class="cl-seg" id="clTipeSeg">' +
            '<button type="button" data-t="patch" class="' + (tipeForm === "patch" ? "on" : "") + '" onclick="Changelog.pilihTipe(\'patch\')">Patch <small>(fix)</small></button>' +
            '<button type="button" data-t="minor" class="' + (tipeForm === "minor" ? "on" : "") + '" onclick="Changelog.pilihTipe(\'minor\')">Minor <small>(fitur)</small></button>' +
            '<button type="button" data-t="major" class="' + (tipeForm === "major" ? "on" : "") + '" onclick="Changelog.pilihTipe(\'major\')">Major <small>(gede)</small></button>' +
          "</span>" +
        "</div>" +
        (item ? "" : '<div class="cl-ver-preview">Versi baru: <b id="clVerPrev">…</b> <span>(otomatis naik dari ' + esc(maxGlobalVersion) + ")</span></div>") +
        '<div class="field" style="margin-top:8px"><label>Judul *</label>' +
          '<input type="text" id="clJudul" class="admin-input" placeholder="cth: Rebuild Halaman Changelog Publik" maxlength="120" value="' + esc(item ? item.title : "") + '">' +
        "</div>" +
        '<div class="field"><label>Deskripsi Ringkas *</label>' +
          '<textarea id="clDeskripsi" class="admin-input admin-textarea" rows="3" maxlength="1000" placeholder="Jelaskan dampak pembaruan untuk pengguna...">' + esc(item ? item.description : "") + "</textarea>" +
        "</div>" +
        '<div class="field"><label>Poin Sorotan (opsional, 1 baris = 1 poin)</label>' +
          '<textarea id="clSorotan" class="admin-input admin-textarea" rows="3" placeholder="cth:&#10;Grafik aktivitas rilis per bulan&#10;Filter tag modul dan lompat cepat Major">' + esc(sorotanText) + "</textarea>" +
        "</div>" +
        '<div class="field"><label>Tag Modul (pisahkan koma)</label>' +
          '<input type="text" id="clTags" class="admin-input" placeholder="cth: UI/UX, PWA, Beranda" value="' + esc(tagsText) + '">' +
          '<div class="cl-quick-tags">' +
            QUICK_TAGS.slice(0, 12).map(function (t) {
              return '<button type="button" onclick="Changelog.tambahTagForm(\'' + esc(t) + '\')">+' + esc(t) + "</button>";
            }).join("") +
          "</div>" +
        "</div>" +
        '<div class="field"><label>Tanggal Rilis</label>' +
          '<input type="date" id="clTanggal" class="admin-input" value="' + esc(item ? (item.date || "") : hariIni) + '">' +
        "</div>" +
        '<details class="cl-details-adv">' +
          "<summary>Metadata Commit Git (opsional)</summary>" +
          '<div class="field" style="margin-top:8px"><label>Hash Commit</label>' +
            '<input type="text" id="clKomit" class="admin-input" maxlength="64" placeholder="cth: df8b4ca" value="' + esc(item ? item.commit : "") + '">' +
          "</div>" +
          '<div class="field"><label>Pesan Commit</label>' +
            '<input type="text" id="clPesan" class="admin-input" maxlength="200" placeholder="cth: feat(changelog): rebuild" value="' + esc(item ? item.message : "") + '">' +
          "</div>" +
          '<div class="cl-grid-3">' +
            '<div class="field"><label>File</label><input type="number" min="0" id="clFiles" class="admin-input" value="' + esc(item ? (item.filesChanged || 0) : 0) + '"></div>' +
            '<div class="field"><label>+Tambah</label><input type="number" min="0" id="clTambah" class="admin-input" value="' + esc(item ? (item.insertions || 0) : 0) + '"></div>' +
            '<div class="field"><label>-Kurang</label><input type="number" min="0" id="clKurang" class="admin-input" value="' + esc(item ? (item.deletions || 0) : 0) + '"></div>' +
          "</div>" +
        "</details>" +
        '<div class="form-actions-row" style="margin-top:14px">' +
          '<button type="button" class="btn btn-white" onclick="Changelog.tutupForm()">Batal</button>' +
          '<button type="button" class="btn btn-red" id="btnSimpanCl" onclick="Changelog.simpanForm()"><i class="fa-solid fa-check"></i> Simpan</button>' +
        "</div>" +
      "</div>";
    document.body.appendChild(overlay);
    requestAnimationFrame(function () { requestAnimationFrame(function () { overlay.classList.add("active"); }); });
    document.body.style.overflow = "hidden";
    overlay.addEventListener("click", function (e) { if (e.target === overlay) tutupForm(); });
    if (!item) refreshPrev();
  }

  function tutupForm() {
    document.getElementById("clFormOverlay")?.classList.remove("active");
    setTimeout(function () { document.getElementById("clFormOverlay")?.remove(); }, 200);
    document.body.style.overflow = "";
    editingId = null;
  }

  function pilihTipe(t) {
    tipeForm = t;
    document.querySelectorAll("#clTipeSeg button").forEach(function (b) { b.classList.toggle("on", b.dataset.t === t); });
    refreshPrev();
  }

  function pilihScope(s) {
    scopeForm = s;
    document.querySelectorAll("#clScopeSeg button").forEach(function (b) { b.classList.toggle("on", b.dataset.s === s); });
  }

  function tambahTagForm(tag) {
    var el = document.getElementById("clTags");
    if (!el) return;
    var cur = el.value.split(",").map(function (s) { return s.trim(); }).filter(Boolean);
    if (cur.indexOf(tag) === -1) cur.push(tag);
    el.value = cur.join(", ");
  }

  function refreshPrev() {
    var el = document.getElementById("clVerPrev");
    if (el) el.textContent = versiBerikut(tipeForm) || "?";
  }

  async function simpanForm() {
    var u = butuhKelola();
    if (!u) return;
    var g = function (id) { var el = document.getElementById(id); return el ? el.value.trim() : ""; };
    var judul = g("clJudul"), deskripsi = g("clDeskripsi"), tanggal = g("clTanggal");
    if (!judul) { toast("Judul diisi dulu", "error"); return; }
    if (!deskripsi) { toast("Deskripsi diisi dulu", "error"); return; }

    var sorotan = g("clSorotan").split(/\r?\n/).map(function (s) { return s.replace(/^[-•*]\s*/, "").trim(); }).filter(Boolean);
    var tags = g("clTags").split(",").map(function (s) { return s.replace(/^#/, "").trim(); }).filter(Boolean);
    var komit = g("clKomit");
    var pesan = g("clPesan");
    var filesChanged = Math.max(0, parseInt(g("clFiles"), 10) || 0);
    var insertions = Math.max(0, parseInt(g("clTambah"), 10) || 0);
    var deletions = Math.max(0, parseInt(g("clKurang"), 10) || 0);

    var versi = editingId ? null : versiBerikut(tipeForm);
    if (!editingId && !versi) { toast("Gagal hitung versi baru", "error"); return; }

    var btn = document.getElementById("btnSimpanCl");
    if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Menyimpan...'; }

    try {
      if (editingId) {
        await updateChangelog(u.id, editingId, {
          type: tipeForm,
          title: judul,
          description: deskripsi,
          date: tanggal || null,
          scope: scopeForm,
          tags: tags,
          sorotan: sorotan,
          commit: komit,
          message: pesan,
          filesChanged: filesChanged,
          insertions: insertions,
          deletions: deletions
        });
        toast("Rilis diperbarui!");
      } else {
        await buatChangelog(u.id, {
          versi: versi,
          tipe: tipeForm,
          judul: judul,
          deskripsi: deskripsi,
          date: tanggal || null,
          scope: scopeForm,
          tags: tags,
          sorotan: sorotan,
          komit: komit,
          pesan: pesan,
          filesChanged: filesChanged,
          insertions: insertions,
          deletions: deletions
        });
        toast("Tayang sebagai " + versi + "!");
      }
      tutupForm();
      try { localStorage.removeItem(CACHE_KEY); } catch (e) {}
      await muat(true);
    } catch (err) {
      console.error(err);
      var msg = String((err && err.message) || err);
      toast(msg.indexOf("-3") !== -1 ? "Versi sudah dipakai — segarkan dulu" : msg, "error");
      if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-check"></i> Simpan'; }
    }
  }

  async function hapus(id) {
    if (!butuhKelola()) return;
    var yakin = (typeof showPopup === "function") ? await showPopup("Hapus entri ini dari changelog?", "confirm") : true;
    if (!yakin) return;
    try {
      var u = OsisAuth.getUser();
      await hapusChangelog(u.id, id);
      toast("Entri dihapus");
      try { localStorage.removeItem(CACHE_KEY); } catch (e) {}
      await muat(true);
    } catch (err) {
      console.error(err);
      toast(String((err && err.message) || err), "error");
    }
  }

  // ============ MUAT DATA (KHUSUS SCOPE PUBLIK + KEDUANYA) ============
  async function muat(force) {
    if (loading) return;
    loading = true;
    var box = document.getElementById("clList");

    // Render instan dari cache lokal saat kunjungan awal
    if (!force && !semua.length) {
      try {
        var cached = JSON.parse(localStorage.getItem(CACHE_KEY) || "null");
        if (Array.isArray(cached) && cached.length) {
          semua = cached.slice().sort(compareVerDesc);
          render();
        }
      } catch (e) {}
    }

    try {
      if (typeof getChangelogList !== "function") throw new Error("Layer DB belum siap");
      var rows = await getChangelogList(500, 0, "publik");
      semua = (rows || []).slice().sort(compareVerDesc);
      if (semua.length) maxGlobalVersion = semua[0].version;
      try { localStorage.setItem(CACHE_KEY, JSON.stringify(semua)); } catch (e) {}
      render();
      cekDeepLink();
    } catch (err) {
      var pulih = false;
      try {
        var c2 = JSON.parse(localStorage.getItem(CACHE_KEY) || "null");
        if (Array.isArray(c2) && c2.length) {
          semua = c2.slice().sort(compareVerDesc);
          render();
          pulih = true;
        }
      } catch (e) {}
      if (!pulih && box) {
        box.innerHTML =
          '<div class="cl-card">' +
            '<div class="pesan-empty"><i class="fa-solid fa-triangle-exclamation"></i> Gagal memuat changelog. Cek koneksi lalu coba lagi.</div>' +
            '<div style="text-align:center;margin-top:10px"><button type="button" class="btn btn-red btn-sm" onclick="Changelog.muat(true)"><i class="fa-solid fa-rotate"></i> Coba lagi</button></div>' +
          "</div>";
      }
    } finally {
      loading = false;
    }
  }

  var deepLinkSudah = false;
  function cekDeepLink() {
    if (deepLinkSudah || !semua.length) return;
    var target = "";
    try {
      var qv = new URLSearchParams(window.location.search).get("v");
      if (qv) target = qv.trim();
      else if (window.location.hash && window.location.hash.length > 2) {
        target = decodeURIComponent(window.location.hash.slice(1)).replace(/^ver-/, "").trim();
      }
    } catch (e) {}
    if (!target) return;
    var hit = semua.find(function (r) { return r.version.toLowerCase() === target.toLowerCase(); });
    if (hit) {
      deepLinkSudah = true;
      lompatKe(hit.version);
    }
  }

  function updateCariClear() {
    var clr = document.getElementById("clCariClear");
    var kbd = document.getElementById("clSearchKbd");
    if (clr) clr.hidden = !cari;
    if (kbd) kbd.hidden = !!cari;
  }

  window.Changelog = {
    muat: function (force) { muat(!!force); },
    filter: function (f) { saring = f || "semua"; segarkanKontrol(); render(); },
    toggleTipe: function (f) { saring = (saring === f) ? "semua" : f; segarkanKontrol(); render(); },
    toggleTag: function (t) { tagAktif = (tagAktif === t) ? "" : t; render(); },
    pilihBulan: function (ym) { bulanAktif = ym || ""; render(); },
    toggleBulan: function (ym) { bulanAktif = (bulanAktif === ym) ? "" : ym; render(); },
    toggleUrut: function () { urut = urut === "desc" ? "asc" : "desc"; segarkanKontrol(); render(); },
    toggleRingkas: function () { modeRingkas = !modeRingkas; segarkanKontrol(); render(); },
    bersihCari: function () {
      cari = "";
      var inp = document.getElementById("clCari");
      if (inp) inp.value = "";
      updateCariClear();
      render();
    },
    resetFilter: function () {
      saring = "semua";
      tagAktif = "";
      bulanAktif = "";
      cari = "";
      var inp = document.getElementById("clCari");
      if (inp) inp.value = "";
      updateCariClear();
      segarkanKontrol();
      render();
    },
    lompatKe: lompatKe,
    salinLink: salinLink,
    bukaDetail: bukaDetail,
    tutupDetail: tutupDetail,
    bukaForm: bukaForm,
    tutupForm: tutupForm,
    pilihTipe: pilihTipe,
    pilihScope: pilihScope,
    tambahTagForm: tambahTagForm,
    simpanForm: simpanForm,
    hapus: hapus,
    init: function () {
      segarkanKontrol();
      var q = document.getElementById("clCari");
      if (q) {
        q.addEventListener("input", function () {
          cari = q.value.trim().toLowerCase();
          updateCariClear();
          render();
        });
      }
      var clr = document.getElementById("clCariClear");
      if (clr) clr.addEventListener("click", function () { window.Changelog.bersihCari(); if (q) q.focus(); });

      // Pintasan keyboard "/" untuk fokus pencarian & Escape tutup modal
      document.addEventListener("keydown", function (e) {
        if (e.key === "Escape") {
          if (document.getElementById("clDetailOverlay")) tutupDetail();
          if (document.getElementById("clFormOverlay")) tutupForm();
          return;
        }
        if (e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey) {
          var tag = (e.target && e.target.tagName || "").toLowerCase();
          if (tag === "input" || tag === "textarea" || tag === "select") return;
          if (q) { e.preventDefault(); q.focus(); }
        }
      });

      // Back-to-top button visibility
      var fab = document.getElementById("clFabTop");
      if (fab) {
        window.addEventListener("scroll", function () {
          fab.classList.toggle("show", window.scrollY > 360);
        }, { passive: true });
      }

      muat(false);
      cekKelola();
      try {
        if (typeof OsisAuth !== "undefined" && OsisAuth.refreshAkses) {
          OsisAuth.refreshAkses().then(cekKelola).catch(function () {});
        }
      } catch (e) {}
    }
  };

  document.addEventListener("DOMContentLoaded", function () { window.Changelog.init(); });
})();
