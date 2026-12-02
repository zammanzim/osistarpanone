// =========================================================================
// KALENDER INTERNAL OSIS — Live DB (Supabase + SWR Cache + Offline Outbox)
// Menggabungkan 3 sumber di satu kalender:
//   1. Jadwal & Pengingat Internal (osis_kalender)
//   2. Program Kerja Bulanan & Tahunan (program)
//   3. Agenda Dokumentasi Sekbid (sekbid_agenda)
// =========================================================================

const Kalender = {
  sekbidList: [],

  KATEGORI_META: {
    rapat: { label: "Rapat", icon: "fa-users-rectangle", tone: "red", chip: "s-rapat" },
    kegiatan: { label: "Kegiatan", icon: "fa-flag", tone: "yellow", chip: "s-kegiatan" },
    deadline: { label: "Deadline", icon: "fa-hourglass-end", tone: "red", chip: "s-deadline" },
    pengingat: { label: "Pengingat", icon: "fa-bell", tone: "yellow", chip: "s-pengingat" },
    lainnya: { label: "Lainnya", icon: "fa-tag", tone: "yellow", chip: "s-lainnya" },
  },

  PENGINGAT_LABEL: {
    hari_h: "Hari-H Pagi (06:30 WIB)",
    keduanya: "H-1 Malam & Hari-H Pagi",
    h_min_1: "H-1 Malam (19:00 WIB)",
    "1_jam": "1 Jam Sebelum Mulai",
    mati: "Tanpa Push HP",
  },

  viewMode: "month", // "month" | "list"
  modeLingkup: "global", // "global" | "sekbid"
  sekbidModeId: null,
  _modeManual: false,
  tahunAktif: 2026,
  bulanAktif: 0, // 0..11
  tglPilih: "", // YYYY-MM-DD
  editingId: null,
  detailUid: null,
  _autoOpenId: null,

  filter: {
    q: "",
    sumber: "", // "" | "kalender" | "bulanan" | "tahunan" | "agenda"
    kategori: "",
  },

  jadwalList: [],
  programList: [],
  agendaList: [],

  // ============ HELPER UMUM & TANGGAL ============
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

  keYmd(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  },

  dariYmd(ymd) {
    const [y, m, d] = String(ymd || "").slice(0, 10).split("-").map(Number);
    if (!y || !m || !d) return new Date();
    return new Date(y, m - 1, d, 12, 0, 0);
  },

  hariIni() {
    return Kalender.keYmd(new Date());
  },

  selisihHari(ymdTarget, ymdAsal) {
    const a = Kalender.dariYmd(ymdAsal || Kalender.hariIni());
    const b = Kalender.dariYmd(ymdTarget);
    return Math.round((b.getTime() - a.getTime()) / 86400000);
  },

  fmtTanggalPanjang(ymd) {
    if (!ymd) return "-";
    try {
      return Kalender.dariYmd(ymd).toLocaleDateString("id-ID", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      });
    } catch {
      return ymd;
    }
  },

  fmtTanggalPendek(ymd) {
    if (!ymd) return "-";
    try {
      return Kalender.dariYmd(ymd).toLocaleDateString("id-ID", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
    } catch {
      return ymd;
    }
  },

  fmtRentang(mulai, selesai) {
    if (!mulai) return "-";
    if (!selesai || selesai <= mulai) return Kalender.fmtTanggalPanjang(mulai);
    return `${Kalender.fmtTanggalPendek(mulai)} – ${Kalender.fmtTanggalPendek(selesai)}`;
  },

  fmtJam(mulai, selesai) {
    if (!mulai) return "Seharian";
    if (selesai) return `${mulai} – ${selesai} WIB`;
    return `${mulai} WIB`;
  },

  labelRelatifHari(ymd) {
    const diff = Kalender.selisihHari(ymd, Kalender.hariIni());
    if (diff === 0) return { teks: "HARI INI", cls: "" };
    if (diff === 1) return { teks: "BESOK (H-1)", cls: "future" };
    if (diff === -1) return { teks: "KEMARIN", cls: "past" };
    if (diff > 1) return { teks: `${diff} HARI LAGI (H-${diff})`, cls: "future" };
    return { teks: `${Math.abs(diff)} HARI LALU`, cls: "past" };
  },

  // ============ HAK AKSES (RBAC) ============
  bisaGlobal() {
    const a = typeof OsisAuth !== "undefined" && OsisAuth.getAkses ? OsisAuth.getAkses() : null;
    if (!a) return false;
    if (a.super) return true;
    const list = Array.isArray(a.halaman) ? a.halaman : [];
    return list.includes("kalender") || list.includes("*");
  },

  sekbidSaya() {
    const a = typeof OsisAuth !== "undefined" && OsisAuth.getAkses ? OsisAuth.getAkses() : null;
    if (!a || !a.sekbid_id) return null;
    return parseInt(a.sekbid_id, 10) || null;
  },

  isBphAtauSuper() {
    if (typeof OsisAuth !== "undefined") {
      if (OsisAuth.isSuper && OsisAuth.isSuper()) return true;
      if (OsisAuth.isLintasAngkatan && OsisAuth.isLintasAngkatan()) return true;
    }
    if (Kalender.bisaGlobal()) return true;
    const saya = Kalender.sekbidSaya();
    if (saya && Array.isArray(Kalender.sekbidList) && Kalender.sekbidList.length) {
      const sb = Kalender.sekbidList.find((s) => String(s.id) === String(saya));
      if (sb && String(sb.kategori || "").toUpperCase() === "BPH") return true;
    }
    const u = typeof OsisAuth !== "undefined" && OsisAuth.getUser ? OsisAuth.getUser() : null;
    const a = typeof OsisAuth !== "undefined" && OsisAuth.getAkses ? OsisAuth.getAkses() : null;
    const labelJabatan = String((u && u.jabatan) || (a && a.sekbid_nama) || "").trim();
    if (/^(ketua|wakil|sekretaris|bendahara|humas|pembina)\b/i.test(labelJabatan)) return true;
    return false;
  },

  sekbidTargetAktif() {
    if (Kalender.isBphAtauSuper()) {
      return Kalender.sekbidModeId || Kalender.sekbidSaya() || (Kalender.sekbidList[0]?.id ?? null);
    }
    return Kalender.sekbidSaya();
  },

  aturModeAwal() {
    if (Kalender._modeManual) return;
    const bph = Kalender.isBphAtauSuper();
    const saya = Kalender.sekbidSaya();
    if (bph || !saya) {
      Kalender.modeLingkup = "global";
      if (!Kalender.sekbidModeId) {
        Kalender.sekbidModeId = saya || (Kalender.sekbidList[0]?.id ?? null);
      }
    } else {
      Kalender.modeLingkup = "sekbid";
      Kalender.sekbidModeId = saya;
    }
  },

  sinkronModeUi() {
    const bph = Kalender.isBphAtauSuper();
    const saya = Kalender.sekbidSaya();
    const btnGlobal = document.getElementById("btnModeGlobal");
    const btnSekbid = document.getElementById("btnModeSekbid");
    const lblSekbid = document.getElementById("lblModeSekbid");
    const pickerWrap = document.getElementById("kalSekbidPickerWrap");
    const pickerSel = document.getElementById("kalModeSekbid");

    // Jika akun tidak punya sekbid dan bukan BPH, kunci di Global
    if (!bph && !saya) {
      Kalender.modeLingkup = "global";
      if (btnSekbid) btnSekbid.hidden = true;
    } else if (btnSekbid) {
      btnSekbid.hidden = false;
    }

    if (lblSekbid) {
      lblSekbid.textContent = bph
        ? "Per Sekbid"
        : saya
          ? Kalender.namaSekbid(saya)
          : "Sekbid Saya";
    }

    if (btnGlobal) btnGlobal.classList.toggle("active", Kalender.modeLingkup === "global");
    if (btnSekbid) btnSekbid.classList.toggle("active", Kalender.modeLingkup === "sekbid");

    if (pickerWrap) {
      const tampilPicker = bph && Kalender.modeLingkup === "sekbid" && (Kalender.sekbidList || []).length > 0;
      pickerWrap.hidden = !tampilPicker;
      if (tampilPicker && pickerSel) {
        const target = Kalender.sekbidTargetAktif();
        if (target) pickerSel.value = String(target);
        try { window.Dropdown?.segarkanSemua?.(); } catch {}
      }
    }
  },

  setModeLingkup(mode) {
    const bph = Kalender.isBphAtauSuper();
    const saya = Kalender.sekbidSaya();
    Kalender._modeManual = true;
    if (mode === "sekbid" && (bph || saya)) {
      Kalender.modeLingkup = "sekbid";
      if (bph) {
        if (!Kalender.sekbidModeId) {
          Kalender.sekbidModeId = saya || (Kalender.sekbidList[0]?.id ?? null);
        }
      } else {
        Kalender.sekbidModeId = saya;
      }
    } else {
      Kalender.modeLingkup = "global";
    }
    Kalender.sinkronModeUi();
    Kalender.renderSemua();
  },

  bisaKendali(sekbidId) {
    if (Kalender.bisaGlobal()) return true;
    const saya = Kalender.sekbidSaya();
    if (!saya || !sekbidId) return false;
    return String(saya) === String(sekbidId);
  },

  bolehTambah() {
    return Kalender.bisaGlobal() || !!Kalender.sekbidSaya();
  },

  terapkanAkses() {
    const boleh = Kalender.bolehTambah();
    const b1 = document.getElementById("btnTambahKalender");
    const b2 = document.getElementById("btnTambahDiHariIni");
    if (b1) b1.style.display = boleh ? "" : "none";
    if (b2) b2.style.display = boleh ? "" : "none";
  },

  // ============ INIT & MUAT DATA ============
  async init() {
    const u = typeof OsisAuth !== "undefined" && OsisAuth.getUser ? OsisAuth.getUser() : null;
    if (!u || u.mode !== "osis") {
      location.replace("../login");
      return;
    }

    const skrg = new Date();
    Kalender.tahunAktif = skrg.getFullYear();
    Kalender.bulanAktif = skrg.getMonth();
    Kalender.tglPilih = Kalender.hariIni();

    try {
      const qs = new URLSearchParams(location.search);
      const pTgl = qs.get("tgl");
      const pId = qs.get("id");
      if (pTgl && /^\d{4}-\d{2}-\d{2}$/.test(pTgl)) {
        const dt = Kalender.dariYmd(pTgl);
        Kalender.tahunAktif = dt.getFullYear();
        Kalender.bulanAktif = dt.getMonth();
        Kalender.tglPilih = pTgl;
      }
      if (pId && /^\d+$/.test(pId)) {
        Kalender._autoOpenId = Number(pId);
      }
      const pMode = qs.get("mode");
      if (pMode === "global" || pMode === "sekbid") {
        Kalender.modeLingkup = pMode;
        Kalender._modeManual = true;
      }
    } catch {}

    try { sessionStorage.removeItem("osis_kalender_dummy_v1"); } catch {}

    Kalender.terapkanAkses();
    Kalender.pasangEvent();

    // 1) Render instan dari SWR Cache lokal
    try {
      const sbC = typeof Cache !== "undefined" && Cache.get ? Cache.get("sekbid") : null;
      const kalC = typeof Cache !== "undefined" && Cache.get ? Cache.get("kalender") : null;
      const progC = typeof Cache !== "undefined" && Cache.get ? Cache.get("program") : null;
      const agdC = typeof Cache !== "undefined" && Cache.get ? Cache.get("agenda_all") : null;
      if (Array.isArray(sbC) && sbC.length) Kalender.sekbidList = sbC;
      if (Array.isArray(kalC)) Kalender.jadwalList = kalC;
      if (Array.isArray(progC)) Kalender.programList = progC;
      if (Array.isArray(agdC)) Kalender.agendaList = agdC;
    } catch {}

    Kalender.aturModeAwal();
    Kalender.isiDropdownSekbid();
    Kalender.sinkronModeUi();
    Kalender.isiDropdownProgram();
    Kalender.renderSemua();
    Kalender.cobaBukaDariUrl();

    if (typeof navigator !== "undefined" && navigator.onLine === false) return;

    // 2) Segarkan paralel dari server
    await Kalender.muatServer();
  },

  async muatServer() {
    try {
      const [_, freshSb, freshKal, freshProg, freshAgd] = await Promise.all([
        (typeof OsisAuth.refreshAkses === "function" ? OsisAuth.refreshAkses() : Promise.resolve(null)).catch(() => null),
        (typeof getSekbid === "function" ? getSekbid() : Promise.resolve(null)).catch(() => null),
        (typeof getKalender === "function" ? getKalender() : Promise.resolve(null)).catch(() => null),
        (typeof getProgram === "function" ? getProgram() : Promise.resolve(null)).catch(() => null),
        (typeof getAllAgenda === "function" ? getAllAgenda(120, 0) : Promise.resolve(null)).catch(() => null),
      ]);

      if (Array.isArray(freshSb) && freshSb.length) {
        Kalender.sekbidList = freshSb;
      }
      if (Array.isArray(freshKal)) Kalender.jadwalList = freshKal;
      if (Array.isArray(freshProg)) {
        Kalender.programList = freshProg;
        Kalender.isiDropdownProgram();
      }
      if (Array.isArray(freshAgd)) Kalender.agendaList = freshAgd;

      Kalender.aturModeAwal();
      Kalender.isiDropdownSekbid();
      Kalender.sinkronModeUi();
      Kalender.terapkanAkses();
      Kalender.renderSemua();
      Kalender.cobaBukaDariUrl();
    } catch (err) {
      console.error("Gagal muat kalender:", err);
    }
  },

  cobaBukaDariUrl() {
    if (!Kalender._autoOpenId) return;
    const hit = (Kalender.jadwalList || []).find((x) => Number(x.id) === Number(Kalender._autoOpenId));
    if (!hit) return;
    Kalender._autoOpenId = null;
    if (Kalender.modeLingkup === "sekbid") {
      const targetSid = Kalender.sekbidTargetAktif();
      if (!hit.sekbid_id || String(hit.sekbid_id) !== String(targetSid || "")) {
        Kalender.modeLingkup = "global";
        Kalender._modeManual = true;
        Kalender.sinkronModeUi();
      }
    }
    if (hit.tanggal) {
      const dt = Kalender.dariYmd(hit.tanggal);
      Kalender.tahunAktif = dt.getFullYear();
      Kalender.bulanAktif = dt.getMonth();
      Kalender.tglPilih = String(hit.tanggal).slice(0, 10);
      Kalender.renderSemua();
    }
    Kalender.bukaDetail("kal-" + hit.id);
  },

  namaSekbid(sekbidId) {
    if (!sekbidId) return "Umum (Seluruh OSIS)";
    const hit = (Kalender.sekbidList || []).find((s) => String(s.id) === String(sekbidId));
    return hit ? hit.nama : "Sekbid #" + sekbidId;
  },

  namaProgram(progId) {
    if (!progId) return "";
    const p = (Kalender.programList || []).find((x) => String(x.id) === String(progId));
    return p ? p.nama : "";
  },

  isiDropdownSekbid() {
    const modeSel = document.getElementById("kalModeSekbid");
    if (modeSel) {
      const target = Kalender.sekbidTargetAktif();
      const list = Kalender.sekbidList || [];
      const grupSekbid = list.filter((s) => String(s.kategori || "").toUpperCase() !== "BPH");
      const grupBph = list.filter((s) => String(s.kategori || "").toUpperCase() === "BPH");
      let html = "";
      if (grupSekbid.length && grupBph.length) {
        html +=
          `<optgroup label="Sekbid">` +
          grupSekbid.map((s) => `<option value="${s.id}">${Kalender.esc(s.nama)}</option>`).join("") +
          `</optgroup>` +
          `<optgroup label="BPH">` +
          grupBph.map((s) => `<option value="${s.id}">${Kalender.esc(s.nama)}</option>`).join("") +
          `</optgroup>`;
      } else {
        html = list.map((s) => `<option value="${s.id}">${Kalender.esc(s.nama)}</option>`).join("");
      }
      modeSel.innerHTML = html;
      if (target) {
        modeSel.value = String(target);
        Kalender.sekbidModeId = parseInt(modeSel.value, 10) || target;
      } else if (modeSel.options.length) {
        Kalender.sekbidModeId = parseInt(modeSel.options[0].value, 10) || null;
      }
    }
    Kalender.isiOpsiSekbidForm(null);
    try {
      window.Dropdown?.segarkanSemua?.();
    } catch {}
  },

  isiOpsiSekbidForm(terpilih) {
    const formSel = document.getElementById("kalSekbid");
    if (!formSel) return;
    const global = Kalender.bisaGlobal();
    const saya = Kalender.sekbidSaya();
    const field = formSel.closest ? formSel.closest(".field") : null;

    if (!global && saya) {
      formSel.innerHTML = `<option value="${saya}">${Kalender.esc(Kalender.namaSekbid(saya))}</option>`;
      formSel.value = String(saya);
      formSel.disabled = true;
      if (field) field.style.opacity = "0.9";
      return;
    }

    formSel.disabled = false;
    if (field) field.style.opacity = "";
    const opsiSekbid = (Kalender.sekbidList || [])
      .map((s) => `<option value="${s.id}">${Kalender.esc(s.nama)}${s.kategori ? ` (${Kalender.esc(s.kategori)})` : ""}</option>`)
      .join("");
    formSel.innerHTML = `<option value="">Umum — Seluruh Pengurus OSIS</option>` + opsiSekbid;
    formSel.value = terpilih ? String(terpilih) : "";
  },

  isiDropdownProgram(terpilih) {
    const sel = document.getElementById("kalProgramId");
    if (!sel) return;
    const bul = (Kalender.programList || []).filter((p) => (p.tipe || "tahunan") === "bulanan");
    const tah = (Kalender.programList || []).filter((p) => (p.tipe || "tahunan") === "tahunan");
    let html = `<option value="">— Tidak dikaitkan ke program —</option>`;
    if (bul.length) {
      html +=
        `<optgroup label="Program Bulanan">` +
        bul.map((p) => `<option value="${p.id}">${Kalender.esc(p.nama)}</option>`).join("") +
        `</optgroup>`;
    }
    if (tah.length) {
      html +=
        `<optgroup label="Program Tahunan">` +
        tah.map((p) => `<option value="${p.id}">${Kalender.esc(p.nama)}</option>`).join("") +
        `</optgroup>`;
    }
    sel.innerHTML = html;
    sel.value = terpilih ? String(terpilih) : "";
    try {
      window.Dropdown?.segarkanSemua?.();
    } catch {}
  },

  // ============ NORMALISASI GABUNGAN 3 SUMBER ============
  semuaEntri() {
    const out = [];

    (Kalender.jadwalList || []).forEach((j) => {
      const kat = Kalender.KATEGORI_META[j.kategori] ? j.kategori : "lainnya";
      const meta = Kalender.KATEGORI_META[kat];
      const m = String(j.tanggal || "").slice(0, 10);
      const sRaw = j.tgl_selesai ? String(j.tgl_selesai).slice(0, 10) : "";
      out.push({
        uid: "kal-" + j.id,
        rawId: j.id,
        sumber: "kalender",
        kategori: kat,
        kategoriLabel: meta.label,
        icon: meta.icon,
        tone: meta.tone,
        chipCls: meta.chip,
        dotCls: meta.tone === "red" ? "d-kal" : "d-warn",
        judul: j.judul || "Tanpa judul",
        deskripsi: j.deskripsi || "",
        mulai: m,
        selesaiTgl: sRaw && sRaw >= m ? sRaw : m,
        jamMulai: j.jam_mulai || "",
        jamSelesai: j.jam_selesai || "",
        lokasi: j.lokasi || "",
        sekbid_id: j.sekbid_id || null,
        program_id: j.program_id || null,
        agenda_id: j.agenda_id || null,
        pengingat: j.pengingat || "mati",
        selesai: !!j.selesai,
        pengunggah: j.pengunggah || "Pengurus OSIS",
      });
    });

    (Kalender.programList || []).forEach((p) => {
      const isBul = (p.tipe || "tahunan") === "bulanan";
      const m = String(p.tgl_mulai || p.tgl_selesai || "").slice(0, 10);
      if (!m) return;
      const sRaw = p.tgl_selesai ? String(p.tgl_selesai).slice(0, 10) : "";
      const s = sRaw && sRaw >= m ? sRaw : m;
      out.push({
        uid: "prog-" + p.id,
        rawId: p.id,
        sumber: isBul ? "bulanan" : "tahunan",
        kategori: "program",
        kategoriLabel: isBul ? "Prog. Bulanan" : "Prog. Tahunan",
        icon: isBul ? "fa-calendar-days" : "fa-calendar",
        tone: isBul ? "blue" : "purple",
        chipCls: isBul ? "s-bulanan" : "s-tahunan",
        dotCls: isBul ? "d-bul" : "d-tah",
        judul: p.nama || "Program Kerja",
        deskripsi: p.deskripsi || "",
        mulai: m,
        selesaiTgl: s,
        jamMulai: "",
        jamSelesai: "",
        lokasi: p.lokasi || "",
        sekbid_id: p.sekbid_id || null,
        pj: p.pj || "",
        statusProg: p.status || "rencana",
        progress: p.progress ?? 0,
        pengingat: "mati",
        selesai: p.status === "selesai",
      });
    });

    (Kalender.agendaList || []).forEach((a) => {
      const tgl = String(a.tanggal || "").slice(0, 10);
      if (!tgl) return;
      const fotosCount = Array.isArray(a.fotos) ? a.fotos.length : (a.fotosCount || 0);
      out.push({
        uid: "agd-" + a.id,
        rawId: a.id,
        sumber: "agenda",
        kategori: "agenda",
        kategoriLabel: "Agenda Sekbid",
        icon: "fa-images",
        tone: "green",
        chipCls: "s-agenda",
        dotCls: "d-agd",
        judul: a.judul || "Agenda",
        deskripsi: a.deskripsi || "",
        mulai: tgl,
        selesaiTgl: tgl,
        jamMulai: "",
        jamSelesai: "",
        lokasi: a.lokasi || "",
        sekbid_id: a.sekbid_id || null,
        fotosCount,
        pengunggah: a.pengunggah || "",
        pengingat: "mati",
        selesai: true,
      });
    });

    return out;
  },

  entriTersaring() {
    const f = Kalender.filter;
    const q = f.q.trim().toLowerCase();
    const modeSekbid = Kalender.modeLingkup === "sekbid";
    const targetSid = modeSekbid ? Kalender.sekbidTargetAktif() : null;

    return Kalender.semuaEntri().filter((it) => {
      if (modeSekbid) {
        if (!targetSid || String(it.sekbid_id || "") !== String(targetSid)) return false;
      }
      if (f.sumber && it.sumber !== f.sumber) return false;
      if (f.kategori) {
        if (it.sumber !== "kalender" || it.kategori !== f.kategori) return false;
      }
      if (q) {
        const hay = [
          it.judul,
          it.deskripsi,
          it.lokasi,
          it.pj || "",
          Kalender.namaSekbid(it.sekbid_id),
          Kalender.namaProgram(it.program_id),
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  },

  jatuhPadaTanggal(it, ymd) {
    if (!it.mulai) return false;
    const akhir = it.selesaiTgl || it.mulai;
    return ymd >= it.mulai && ymd <= akhir;
  },

  urutkanHarian(arr) {
    const prioSumber = { kalender: 1, bulanan: 2, tahunan: 3, agenda: 4 };
    return [...arr].sort((a, b) => {
      if (a.sumber === "kalender" && b.sumber === "kalender" && a.selesai !== b.selesai) {
        return a.selesai ? 1 : -1;
      }
      if (a.jamMulai && b.jamMulai && a.jamMulai !== b.jamMulai) {
        return a.jamMulai.localeCompare(b.jamMulai);
      }
      if (a.jamMulai && !b.jamMulai) return -1;
      if (!a.jamMulai && b.jamMulai) return 1;
      return (prioSumber[a.sumber] || 9) - (prioSumber[b.sumber] || 9);
    });
  },

  // ============ EVENTS ============
  pasangEvent() {
    document.getElementById("btnBulanLalu")?.addEventListener("click", () => Kalender.geserBulan(-1));
    document.getElementById("btnBulanDepan")?.addEventListener("click", () => Kalender.geserBulan(1));
    document.getElementById("btnKeHariIni")?.addEventListener("click", () => {
      const s = new Date();
      Kalender.tahunAktif = s.getFullYear();
      Kalender.bulanAktif = s.getMonth();
      Kalender.tglPilih = Kalender.hariIni();
      Kalender.renderSemua();
    });

    document.getElementById("btnViewMonth")?.addEventListener("click", () => Kalender.setView("month"));
    document.getElementById("btnViewList")?.addEventListener("click", () => Kalender.setView("list"));

    document.getElementById("kalModeSwitch")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-mode]");
      if (!btn) return;
      Kalender.setModeLingkup(btn.dataset.mode);
    });

    document.getElementById("kalModeSekbid")?.addEventListener("change", (e) => {
      const val = parseInt(e.target.value, 10) || null;
      if (val) Kalender.sekbidModeId = val;
      Kalender.renderSemua();
    });

    ["kalFilterQ", "kalFilterSumber", "kalFilterKategori"].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      const handler = () => {
        Kalender.filter.q = document.getElementById("kalFilterQ")?.value || "";
        Kalender.filter.sumber = document.getElementById("kalFilterSumber")?.value || "";
        Kalender.filter.kategori = document.getElementById("kalFilterKategori")?.value || "";
        Kalender.renderSemua();
      };
      el.addEventListener("input", handler);
      el.addEventListener("change", handler);
    });

    document.getElementById("btnResetKalFilter")?.addEventListener("click", () => {
      ["kalFilterQ", "kalFilterSumber", "kalFilterKategori"].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.value = "";
      });
      Kalender.filter = { q: "", sumber: "", kategori: "" };
      try { window.Dropdown?.segarkanSemua?.(); } catch {}
      try { window.OsisSearch?.sync?.("kalTopSearch"); } catch {}
      Kalender.renderSemua();
    });

    document.getElementById("btnTambahKalender")?.addEventListener("click", () => {
      Kalender.bukaForm({ tanggal: Kalender.tglPilih || Kalender.hariIni() });
    });
    document.getElementById("btnTambahDiHariIni")?.addEventListener("click", () => {
      Kalender.bukaForm({ tanggal: Kalender.tglPilih || Kalender.hariIni() });
    });

    document.getElementById("kalKatGroup")?.addEventListener("change", () => Kalender.syncKatRadio());

    document.getElementById("btnTutupKalForm")?.addEventListener("click", () => Kalender.tutupForm());
    document.getElementById("btnBatalKalForm")?.addEventListener("click", () => Kalender.tutupForm());
    document.getElementById("btnSimpanKalForm")?.addEventListener("click", () => Kalender.simpanForm());
    document.getElementById("btnTutupKalDetail")?.addEventListener("click", () => Kalender.tutupDetail());

    ["kalFormModal", "kalDetailModal"].forEach((id) => {
      const el = document.getElementById(id);
      el?.addEventListener("click", (e) => {
        if (e.target === el) {
          if (id === "kalFormModal") Kalender.tutupForm();
          else Kalender.tutupDetail();
        }
      });
    });

    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      if (document.getElementById("kalFormModal")?.classList.contains("open")) Kalender.tutupForm();
      else if (document.getElementById("kalDetailModal")?.classList.contains("open")) Kalender.tutupDetail();
    });
  },

  geserBulan(arah) {
    const d = new Date(Kalender.tahunAktif, Kalender.bulanAktif + arah, 1);
    Kalender.tahunAktif = d.getFullYear();
    Kalender.bulanAktif = d.getMonth();
    const prefix = `${Kalender.tahunAktif}-${String(Kalender.bulanAktif + 1).padStart(2, "0")}`;
    const today = Kalender.hariIni();
    if (!Kalender.tglPilih.startsWith(prefix)) {
      Kalender.tglPilih = today.startsWith(prefix) ? today : `${prefix}-01`;
    }
    Kalender.renderSemua();
  },

  setView(mode) {
    Kalender.viewMode = mode === "list" ? "list" : "month";
    document.getElementById("btnViewMonth")?.classList.toggle("active", Kalender.viewMode === "month");
    document.getElementById("btnViewList")?.classList.toggle("active", Kalender.viewMode === "list");
    const gEl = document.getElementById("kalGridView");
    const lEl = document.getElementById("kalTimelineView");
    if (gEl) gEl.hidden = Kalender.viewMode !== "month";
    if (lEl) lEl.hidden = Kalender.viewMode !== "list";
    Kalender.renderPapan();
  },

  pilihTanggal(ymd) {
    if (!ymd) return;
    const dt = Kalender.dariYmd(ymd);
    const pindahBulan =
      dt.getFullYear() !== Kalender.tahunAktif || dt.getMonth() !== Kalender.bulanAktif;
    Kalender.tahunAktif = dt.getFullYear();
    Kalender.bulanAktif = dt.getMonth();
    Kalender.tglPilih = ymd;
    if (pindahBulan) {
      Kalender.renderSemua();
    } else {
      document.querySelectorAll("#kalGrid .kal-cell").forEach((el) => {
        el.classList.toggle("is-selected", el.dataset.ymd === ymd);
      });
      Kalender.renderPanelHari();
    }
    if (window.innerWidth < 1020) {
      document.getElementById("kalDayPanel")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  },

  // ============ RENDER UTAMA ============
  renderSemua() {
    Kalender.renderPapan();
    Kalender.renderPanelHari();
  },

  renderPapan() {
    const dBulan = new Date(Kalender.tahunAktif, Kalender.bulanAktif, 1);
    const namaBulan = dBulan.toLocaleDateString("id-ID", { month: "long", year: "numeric" });
    const judulBesar = namaBulan.charAt(0).toUpperCase() + namaBulan.slice(1);
    const titleEl = document.getElementById("kalMonthTitle");
    if (titleEl) titleEl.textContent = judulBesar;

    const data = Kalender.entriTersaring();
    const awalBln = `${Kalender.tahunAktif}-${String(Kalender.bulanAktif + 1).padStart(2, "0")}-01`;
    const jmlHari = new Date(Kalender.tahunAktif, Kalender.bulanAktif + 1, 0).getDate();
    const akhirBln = `${Kalender.tahunAktif}-${String(Kalender.bulanAktif + 1).padStart(2, "0")}-${String(jmlHari).padStart(2, "0")}`;
    const entriBulanIni = data.filter((it) => it.mulai && (it.selesaiTgl || it.mulai) >= awalBln && it.mulai <= akhirBln);

    const subEl = document.getElementById("kalMonthSub");
    if (subEl) {
      const scopeTxt =
        Kalender.modeLingkup === "sekbid" && Kalender.sekbidTargetAktif()
          ? ` · ${Kalender.namaSekbid(Kalender.sekbidTargetAktif())}`
          : " · Semua OSIS";
      subEl.textContent = entriBulanIni.length
        ? `${entriBulanIni.length} item terjadwal${scopeTxt}`
        : `Belum ada jadwal di bulan ini${scopeTxt}`;
    }

    if (Kalender.viewMode === "list") {
      Kalender.renderTimelineBulan(awalBln, jmlHari, data);
      return;
    }
    Kalender.renderGridBulan(jmlHari, data);
  },

  renderGridBulan(jmlHari, data) {
    const gridEl = document.getElementById("kalGrid");
    if (!gridEl) return;

    const firstDate = new Date(Kalender.tahunAktif, Kalender.bulanAktif, 1);
    const offsetSenin = (firstDate.getDay() + 6) % 7;
    const totalSel = Math.ceil((offsetSenin + jmlHari) / 7) * 7;
    const startCursor = new Date(Kalender.tahunAktif, Kalender.bulanAktif, 1 - offsetSenin, 12, 0, 0);
    const today = Kalender.hariIni();

    const selHtml = [];
    for (let i = 0; i < totalSel; i++) {
      const cur = new Date(startCursor);
      cur.setDate(startCursor.getDate() + i);
      const ymd = Kalender.keYmd(cur);
      const luar = cur.getMonth() !== Kalender.bulanAktif;
      const isMinggu = cur.getDay() === 0;
      const isToday = ymd === today;
      const isSelected = ymd === Kalender.tglPilih;

      const items = Kalender.urutkanHarian(data.filter((it) => Kalender.jatuhPadaTanggal(it, ymd)));
      const adaAlarm = items.some((it) => it.sumber === "kalender" && !it.selesai && it.pengingat && it.pengingat !== "mati");

      const chips = items
        .slice(0, 3)
        .map((it) => {
          const jamTxt = it.jamMulai ? `${it.jamMulai} ` : "";
          return `<span class="kal-chip-ev ${it.chipCls}${it.selesai && it.sumber === "kalender" ? " done" : ""}"><span>${Kalender.esc(jamTxt + it.judul)}</span></span>`;
        })
        .join("");
      const sisa = items.length > 3 ? `<span class="kal-cell-more">+${items.length - 3} lagi</span>` : "";

      const dots = items
        .slice(0, 5)
        .map((it) => `<span class="kal-dot ${it.dotCls}"></span>`)
        .join("");

      const cls = [
        "kal-cell",
        luar ? "luar" : "",
        isMinggu ? "minggu" : "",
        isToday ? "is-today" : "",
        isSelected ? "is-selected" : "",
      ]
        .filter(Boolean)
        .join(" ");

      selHtml.push(`
        <button type="button" class="${cls}" data-ymd="${ymd}" onclick="Kalender.pilihTanggal('${ymd}')">
          <div class="kal-cell-top">
            <span class="kal-date-num">${cur.getDate()}</span>
            ${adaAlarm ? `<i class="fa-solid fa-bell kal-cell-bell" title="Ada alarm pengingat aktif"></i>` : ""}
          </div>
          <div class="kal-cell-chips">${chips}${sisa}</div>
          <div class="kal-cell-dots">${dots}</div>
        </button>`);
    }

    gridEl.innerHTML = selHtml.join("");
  },

  renderTimelineBulan(awalBln, jmlHari, data) {
    const wrap = document.getElementById("kalTimelineView");
    if (!wrap) return;
    const today = Kalender.hariIni();
    const blokHari = [];

    for (let d = 1; d <= jmlHari; d++) {
      const ymd = `${awalBln.slice(0, 8)}${String(d).padStart(2, "0")}`;
      const items = Kalender.urutkanHarian(data.filter((it) => Kalender.jatuhPadaTanggal(it, ymd)));
      if (!items.length) continue;
      const isToday = ymd === today;
      blokHari.push(`
        <div class="kal-tl-day${isToday ? " is-today" : ""}">
          <div class="kal-tl-head">
            <span><i class="fa-solid fa-calendar-day"></i> ${Kalender.esc(Kalender.fmtTanggalPanjang(ymd))}${isToday ? " · HARI INI" : ""}</span>
            <span>${items.length} item</span>
          </div>
          <div class="kal-tl-items">
            ${items.map((it) => Kalender.kartuItemHtml(it)).join("")}
          </div>
        </div>`);
    }

    if (!blokHari.length) {
      wrap.innerHTML = `
        <div class="kal-empty-day">
          <i class="fa-regular fa-calendar-xmark"></i>
          <b>Tidak ada jadwal di bulan ini</b>
          <p>Ubah filter pencarian atau tambahkan jadwal baru di bulan ini.</p>
          ${
            Kalender.bolehTambah()
              ? `<button type="button" class="btn btn-red btn-sm" onclick="Kalender.bukaForm({tanggal:'${Kalender.tglPilih}'})"><i class="fa-solid fa-plus"></i> Buat Jadwal Baru</button>`
              : ""
          }
        </div>`;
      return;
    }

    wrap.innerHTML = `<div class="kal-tl-wrap">${blokHari.join("")}</div>`;
  },

  kartuItemHtml(it) {
    const sekbidLbl = Kalender.namaSekbid(it.sekbid_id);
    const namaProg = Kalender.namaProgram(it.program_id);
    const bolehEdit = it.sumber === "kalender" && Kalender.bisaKendali(it.sekbid_id);

    const kiriHtml =
      it.sumber === "kalender"
        ? bolehEdit
          ? `<button type="button" class="kal-ev-check${it.selesai ? " on" : ""}" title="${it.selesai ? "Tandai belum selesai" : "Tandai selesai"}" onclick="event.stopPropagation(); Kalender.toggleSelesai('${it.rawId}')"><i class="fa-solid fa-check"></i></button>`
          : `<span class="kal-ev-ico"><i class="fa-solid ${it.selesai ? "fa-circle-check" : it.icon}"></i></span>`
        : `<span class="kal-ev-ico ${it.tone}"><i class="fa-solid ${it.icon}"></i></span>`;

    const subParts = [];
    if (it.sumber === "kalender") {
      subParts.push(`<span><i class="fa-regular fa-clock"></i> ${Kalender.esc(Kalender.fmtJam(it.jamMulai, it.jamSelesai))}</span>`);
    } else if (it.mulai !== it.selesaiTgl) {
      subParts.push(`<span><i class="fa-regular fa-calendar"></i> ${Kalender.esc(Kalender.fmtRentang(it.mulai, it.selesaiTgl))}</span>`);
    }
    if (it.lokasi) {
      subParts.push(`<span><i class="fa-solid fa-location-dot"></i> ${Kalender.esc(it.lokasi)}</span>`);
    }
    if (it.pj) {
      subParts.push(`<span><i class="fa-solid fa-user-tie"></i> PIC: ${Kalender.esc(it.pj)}</span>`);
    }
    if (it.fotosCount) {
      subParts.push(`<span><i class="fa-solid fa-camera"></i> ${it.fotosCount} foto</span>`);
    }

    const alarmPill =
      it.sumber === "kalender" && !it.selesai && it.pengingat && it.pengingat !== "mati"
        ? `<span class="kal-ev-tag yellow" title="Pengingat Push Aktif"><i class="fa-solid fa-bell"></i> Push</span>`
        : "";

    return `
      <div class="kal-ev-card tone-${it.tone}${it.selesai && it.sumber === "kalender" ? " is-done" : ""}" onclick="Kalender.bukaDetail('${it.uid}')">
        ${kiriHtml}
        <div class="kal-ev-main">
          <div class="kal-ev-tags">
            <span class="kal-ev-tag ${it.tone}">${Kalender.esc(it.kategoriLabel)}</span>
            <span class="kal-ev-tag">${Kalender.esc(sekbidLbl)}</span>
            ${alarmPill}
          </div>
          <div class="kal-ev-title">${Kalender.esc(it.judul)}</div>
          <div class="kal-ev-sub">${subParts.join("")}</div>
          ${
            namaProg
              ? `<div class="kal-ev-link-pill"><i class="fa-solid fa-link" style="color:var(--red)"></i> Terkait: ${Kalender.esc(namaProg)}</div>`
              : ""
          }
          ${
            it.sumber === "bulanan" || it.sumber === "tahunan"
              ? `<div class="kal-mini-prog"><span style="width:${Math.max(0, Math.min(100, Number(it.progress) || 0))}%"></span></div>`
              : ""
          }
        </div>
      </div>`;
  },

  renderPanelHari() {
    const ymd = Kalender.tglPilih || Kalender.hariIni();
    const rel = Kalender.labelRelatifHari(ymd);
    const relEl = document.getElementById("kalDayRel");
    if (relEl) {
      relEl.textContent = rel.teks;
      relEl.className = "kal-day-rel" + (rel.cls ? " " + rel.cls : "");
    }
    const titleEl = document.getElementById("kalDayTitle");
    if (titleEl) titleEl.textContent = Kalender.fmtTanggalPanjang(ymd);

    const items = Kalender.urutkanHarian(
      Kalender.entriTersaring().filter((it) => Kalender.jatuhPadaTanggal(it, ymd))
    );

    const cntEl = document.getElementById("kalDayCount");
    if (cntEl) {
      cntEl.textContent = items.length
        ? `${items.length} kegiatan / pengingat di tanggal ini`
        : "Tanggal kosong — bebas dijadwalkan";
    }

    const bodyEl = document.getElementById("kalDayBody");
    if (!bodyEl) return;

    if (!items.length) {
      bodyEl.innerHTML = `
        <div class="kal-empty-day">
          <i class="fa-regular fa-calendar-plus"></i>
          <b>Belum ada jadwal di tanggal ini</b>
          <p>Atur kegiatan atau pengingat internal pengurus untuk hari ini.</p>
          ${
            Kalender.bolehTambah()
              ? `<button type="button" class="btn btn-red btn-sm" onclick="Kalender.bukaForm({tanggal:'${ymd}'})"><i class="fa-solid fa-plus"></i> Jadwalkan di Tanggal Ini</button>`
              : ""
          }
        </div>`;
      return;
    }

    bodyEl.innerHTML = items.map((it) => Kalender.kartuItemHtml(it)).join("");
  },

  // ============ CRUD LIVE SUPABASE + OUTBOX OFFLINE ============
  async toggleSelesai(id) {
    const u = OsisAuth.getUser && OsisAuth.getUser();
    if (!u || u.mode !== "osis") return;
    const row = (Kalender.jadwalList || []).find((x) => String(x.id) === String(id));
    if (!row) return;
    if (!Kalender.bisaKendali(row.sekbid_id)) {
      showToast("Kamu tidak punya kendali atas jadwal sekbid ini.", "error");
      return;
    }
    const prev = !!row.selesai;
    const next = !prev;
    row.selesai = next;
    Kalender.renderSemua();
    if (Kalender.detailUid === "kal-" + id) Kalender.bukaDetail("kal-" + id);

    if (String(id).startsWith("tmp-")) return;

    const antreToggle = {
      modul: "kalender",
      op: "toggle_selesai",
      label: "Status jadwal: " + String(row.judul || "").slice(0, 38),
      payload: { id, selesai: next },
      cacheKeys: ["kalender"],
    };

    if (typeof OutboxOffline === "function" && OutboxOffline()) {
      try {
        await Outbox.enqueue(antreToggle);
      } catch (e) {
        row.selesai = prev;
        Kalender.renderSemua();
        showToast("Gagal antre: " + (e.message || e), "error");
      }
      return;
    }

    try {
      await setKalenderSelesai(u.id, id, next);
      try { Cache.set("kalender", Kalender.jadwalList); } catch {}
      showToast(next ? "Jadwal ditandai selesai!" : "Dikembalikan ke jadwal aktif.", "success");
    } catch (err) {
      if (typeof Outbox !== "undefined" && Outbox.enqueueOnNetErr && (await Outbox.enqueueOnNetErr(err, antreToggle))) {
        return;
      }
      row.selesai = prev;
      Kalender.renderSemua();
      showToast("Gagal ubah status: " + (err.message || err), "error");
    }
  },

  syncKatRadio() {
    document.querySelectorAll("#kalKatGroup .kal-kat-opt").forEach((lbl) => {
      const inp = lbl.querySelector("input");
      lbl.classList.toggle("active", !!(inp && inp.checked));
    });
  },

  bukaForm(opsi = {}) {
    if (!Kalender.bolehTambah()) {
      showToast("Kamu tidak memiliki hak tambah jadwal kalender.", "error");
      return;
    }

    const editItem = opsi.id
      ? (Kalender.jadwalList || []).find((x) => String(x.id) === String(opsi.id))
      : null;

    if (editItem && !Kalender.bisaKendali(editItem.sekbid_id)) {
      showToast("Hanya bisa mengedit jadwal dari sekbidmu sendiri.", "error");
      return;
    }

    Kalender.editingId = editItem ? editItem.id : null;
    document.getElementById("kalId").value = editItem ? String(editItem.id) : "";
    document.getElementById("kalFormTitle").textContent = editItem
      ? "Edit Jadwal / Pengingat"
      : "Buat Jadwal / Pengingat";

    document.getElementById("kalJudul").value = editItem ? editItem.judul || "" : opsi.judul || "";
    const katVal = editItem ? editItem.kategori || "rapat" : opsi.kategori || "rapat";
    document.querySelectorAll('input[name="kalKat"]').forEach((r) => {
      r.checked = r.value === katVal;
    });
    Kalender.syncKatRadio();

    const tglDefault = editItem
      ? String(editItem.tanggal || "").slice(0, 10)
      : opsi.tanggal || Kalender.tglPilih || Kalender.hariIni();
    document.getElementById("kalTanggal").value = tglDefault;
    document.getElementById("kalTglSelesai").value = editItem && editItem.tgl_selesai
      ? String(editItem.tgl_selesai).slice(0, 10)
      : "";
    document.getElementById("kalJamMulai").value = editItem ? editItem.jam_mulai || "" : "";
    document.getElementById("kalJamSelesai").value = editItem ? editItem.jam_selesai || "" : "";

    const defaultSekbidForm = editItem
      ? editItem.sekbid_id
      : opsi.sekbid_id !== undefined
        ? opsi.sekbid_id
        : Kalender.modeLingkup === "sekbid" && Kalender.sekbidTargetAktif()
          ? Kalender.sekbidTargetAktif()
          : "";
    Kalender.isiOpsiSekbidForm(defaultSekbidForm);
    document.getElementById("kalLokasi").value = editItem ? editItem.lokasi || "" : opsi.lokasi || "";
    Kalender.isiDropdownProgram(editItem ? editItem.program_id : opsi.program_id || "");
    document.getElementById("kalPengingat").value = editItem ? editItem.pengingat || "hari_h" : "hari_h";
    document.getElementById("kalDeskripsi").value = editItem ? editItem.deskripsi || "" : "";

    try {
      window.Dropdown?.segarkanSemua?.();
    } catch {}

    const modal = document.getElementById("kalFormModal");
    if (modal) {
      modal.classList.add("open");
      modal.setAttribute("aria-hidden", "false");
    }
    document.body.style.overflow = "hidden";
    setTimeout(() => document.getElementById("kalJudul")?.focus(), 80);
  },

  tutupForm() {
    const modal = document.getElementById("kalFormModal");
    if (modal) {
      modal.classList.remove("open");
      modal.setAttribute("aria-hidden", "true");
    }
    if (!document.getElementById("kalDetailModal")?.classList.contains("open")) {
      document.body.style.overflow = "";
    }
    Kalender.editingId = null;
  },

  async simpanForm() {
    const u = OsisAuth.getUser && OsisAuth.getUser();
    if (!u || u.mode !== "osis") {
      showPopup("Wajib login pengurus OSIS.", "error");
      return;
    }
    if (!Kalender.bolehTambah()) {
      showToast("Tidak ada hak akses.", "error");
      return;
    }

    const judul = (document.getElementById("kalJudul")?.value || "").trim();
    const kategori = document.querySelector('input[name="kalKat"]:checked')?.value || "rapat";
    const tanggal = document.getElementById("kalTanggal")?.value || "";
    const tgl_selesai = document.getElementById("kalTglSelesai")?.value || null;
    const jam_mulai = document.getElementById("kalJamMulai")?.value || "";
    const jam_selesai = document.getElementById("kalJamSelesai")?.value || "";
    const progRaw = document.getElementById("kalProgramId")?.value || "";
    const lokasi = (document.getElementById("kalLokasi")?.value || "").trim();
    const pengingat = document.getElementById("kalPengingat")?.value || "hari_h";
    const deskripsi = (document.getElementById("kalDeskripsi")?.value || "").trim();

    let sekbid_id = null;
    if (Kalender.bisaGlobal()) {
      const v = document.getElementById("kalSekbid")?.value || "";
      sekbid_id = v ? parseInt(v, 10) : null;
    } else {
      sekbid_id = Kalender.sekbidSaya();
    }

    if (!judul) {
      showToast("Judul acara/pengingat wajib diisi.", "error");
      document.getElementById("kalJudul")?.focus();
      return;
    }
    if (!tanggal) {
      showToast("Tanggal mulai wajib diisi.", "error");
      return;
    }
    if (tgl_selesai && tgl_selesai < tanggal) {
      showToast("Tanggal selesai tidak boleh sebelum tanggal mulai.", "error");
      return;
    }
    if (!Kalender.bisaKendali(sekbid_id)) {
      showToast("Kamu tidak punya hak kelola untuk sekbid ini.", "error");
      return;
    }

    const eid = Kalender.editingId;
    const angId = typeof DbScope !== "undefined" && DbScope.angkatanId ? DbScope.angkatanId() : null;
    const f = {
      sekbid_id,
      program_id: progRaw ? parseInt(progRaw, 10) : null,
      judul,
      kategori,
      deskripsi,
      tanggal,
      tgl_selesai: tgl_selesai || null,
      jam_mulai,
      jam_selesai,
      lokasi,
      pengingat,
    };

    const antreKal = {
      modul: "kalender",
      op: eid ? "update" : "create",
      label: "Kalender: " + judul.slice(0, 42),
      payload: { id: eid || null, f, angkatan_id: angId },
      cacheKeys: ["kalender"],
    };

    const sesuaikanModeSetelahSimpan = () => {
      if (Kalender.modeLingkup !== "sekbid") return;
      const targetSid = Kalender.sekbidTargetAktif();
      if (!sekbid_id) {
        Kalender.modeLingkup = "global";
        Kalender._modeManual = true;
        Kalender.sinkronModeUi();
      } else if (Kalender.isBphAtauSuper() && String(sekbid_id) !== String(targetSid || "")) {
        Kalender.sekbidModeId = sekbid_id;
        Kalender.sinkronModeUi();
      }
    };

    const optimis = () => {
      if (eid) {
        const hit = (Kalender.jadwalList || []).find((x) => String(x.id) === String(eid));
        if (hit) Object.assign(hit, f);
      } else {
        Kalender.jadwalList = [
          {
            id: "tmp-" + Date.now(),
            ...f,
            selesai: false,
            pengunggah: u.nama || u.username || "OSIS",
            created_at: new Date().toISOString(),
            angkatan_id: angId,
          },
          ...(Kalender.jadwalList || []),
        ];
      }
      sesuaikanModeSetelahSimpan();
      const dt = Kalender.dariYmd(tanggal);
      Kalender.tahunAktif = dt.getFullYear();
      Kalender.bulanAktif = dt.getMonth();
      Kalender.tglPilih = tanggal;
      Kalender.renderSemua();
    };

    const btn = document.getElementById("btnSimpanKalForm");
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Menyimpan...';
    }

    if (typeof OutboxOffline === "function" && OutboxOffline()) {
      try {
        await Outbox.enqueue(antreKal);
        optimis();
        Kalender.tutupForm();
      } catch (e) {
        showToast("Gagal antre: " + (e.message || e), "error");
      } finally {
        if (btn) {
          btn.disabled = false;
          btn.innerHTML = '<i class="fa-solid fa-floppy-disk"></i> Simpan Jadwal';
        }
      }
      return;
    }

    try {
      if (eid) {
        await updateKalender(u.id, eid, f);
        showToast("Jadwal kalender diperbarui!", "success");
      } else {
        const newId = await buatKalender(u.id, f);
        if (!newId || newId <= 0) throw new Error("Gagal simpan (" + newId + ")");
        showToast("Jadwal & pengingat ditambahkan!", "success");
      }
      sesuaikanModeSetelahSimpan();
      const dt = Kalender.dariYmd(tanggal);
      Kalender.tahunAktif = dt.getFullYear();
      Kalender.bulanAktif = dt.getMonth();
      Kalender.tglPilih = tanggal;
      Kalender.tutupForm();
      const fresh = await getKalender();
      if (Array.isArray(fresh)) Kalender.jadwalList = fresh;
      Kalender.renderSemua();
    } catch (err) {
      if (typeof Outbox !== "undefined" && Outbox.enqueueOnNetErr && (await Outbox.enqueueOnNetErr(err, antreKal))) {
        optimis();
        Kalender.tutupForm();
        return;
      }
      console.error(err);
      showToast("Gagal simpan: " + (err.message || err), "error");
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = '<i class="fa-solid fa-floppy-disk"></i> Simpan Jadwal';
      }
    }
  },

  async hapusJadwal(id) {
    const u = OsisAuth.getUser && OsisAuth.getUser();
    if (!u || u.mode !== "osis") return;
    const item = (Kalender.jadwalList || []).find((x) => String(x.id) === String(id));
    if (!item) return;
    if (!Kalender.bisaKendali(item.sekbid_id)) {
      showToast("Hanya bisa menghapus jadwal dari sekbidmu sendiri.", "error");
      return;
    }
    const yakin = await showPopup(`Hapus jadwal "${item.judul}" dari kalender?`, "confirm");
    if (!yakin) return;
    try {
      await hapusKalender(u.id, id);
      Kalender.tutupDetail();
      const fresh = await getKalender();
      if (Array.isArray(fresh)) Kalender.jadwalList = fresh;
      Kalender.renderSemua();
      showToast("Jadwal dihapus.", "success");
    } catch (err) {
      console.error(err);
      showPopup("Gagal hapus: " + (err.message || err), "error");
    }
  },

  // ============ MODAL DETAIL & AKSI LINTAS MODUL ============
  bukaDetail(uid) {
    const it = Kalender.semuaEntri().find((x) => x.uid === uid);
    if (!it) return;
    Kalender.detailUid = uid;

    const headEl = document.getElementById("kalDetailHead");
    const icoEl = document.getElementById("kalDetailIco");
    const bodyEl = document.getElementById("kalDetailBody");
    if (!bodyEl) return;

    const kv = (k, v, ico, tone, wide) => `
      <div class="osis-det-kv${wide ? " wide" : ""}">
        <div class="osis-det-kv-top">
          <span class="osis-det-kv-ico ${tone || ""}"><i class="fa-solid ${ico}"></i></span>
          <span class="k">${k}</span>
        </div>
        <div class="v">${v || "-"}</div>
      </div>`;

    if (it.sumber === "kalender") {
      const boleh = Kalender.bisaKendali(it.sekbid_id);
      if (headEl) headEl.textContent = "Detail Jadwal & Pengingat";
      if (icoEl) {
        icoEl.className = "osis-det-mico " + (it.tone === "red" ? "red" : "amber");
        icoEl.innerHTML = `<i class="fa-solid ${it.icon}"></i>`;
      }
      const progNama = Kalender.namaProgram(it.program_id);
      const progLinkHtml = progNama
        ? `<button type="button" class="btn btn-white btn-sm" onclick="Kalender.bukaDetail('prog-${it.program_id}')"><i class="fa-solid fa-diagram-project"></i> ${Kalender.esc(progNama)}</button>`
        : "Tidak dikaitkan";

      const targetInfo = it.sekbid_id
        ? `Anggota ${Kalender.namaSekbid(it.sekbid_id)} + BPH`
        : "Seluruh Pengurus OSIS";

      bodyEl.innerHTML = `
        <div class="osis-det-hero ${it.selesai ? "tone-masuk" : ""}">
          <div class="osis-det-chips">
            <span class="osis-det-chip ${it.tone === "red" ? "red" : "yellow"}"><i class="fa-solid ${it.icon}"></i> ${Kalender.esc(it.kategoriLabel)}</span>
            <span class="osis-det-chip"><i class="fa-solid fa-sitemap"></i> ${Kalender.esc(Kalender.namaSekbid(it.sekbid_id))}</span>
            <span class="osis-det-chip ${it.selesai ? "green" : "ink"}">
              <i class="fa-solid ${it.selesai ? "fa-circle-check" : "fa-clock"}"></i> ${it.selesai ? "Selesai" : "Terjadwal"}
            </span>
          </div>
          <h4 class="osis-det-title">${Kalender.esc(it.judul)}</h4>
        </div>

        <div class="osis-det-grid">
          ${kv("Tanggal", Kalender.esc(Kalender.fmtRentang(it.mulai, it.selesaiTgl)), "fa-calendar-days", "t-blue", true)}
          ${kv("Waktu", Kalender.esc(Kalender.fmtJam(it.jamMulai, it.jamSelesai)), "fa-clock", "t-amber")}
          ${kv("Lokasi / Tempat", Kalender.esc(it.lokasi || "-"), "fa-location-dot", "t-green")}
          ${kv("Alarm Push Otomatis", Kalender.esc(Kalender.PENGINGAT_LABEL[it.pengingat] || "-"), "fa-bell", "t-red")}
          ${kv("Target Pengingat", Kalender.esc(targetInfo), "fa-mobile-screen-button", "t-purple")}
          ${kv("Dibuat Oleh", Kalender.esc(it.pengunggah || "-"), "fa-user-check", "t-ink")}
          ${kv("Terkait Program Kerja", progLinkHtml, "fa-link", "t-blue", true)}
        </div>

        ${
          it.deskripsi
            ? `<div class="osis-det-sec">
                <div class="osis-det-sec-head"><span><i class="fa-solid fa-align-left"></i> Catatan &amp; Pengingat</span></div>
                <div class="osis-det-box">${Kalender.esc(it.deskripsi)}</div>
               </div>`
            : ""
        }

        ${
          boleh
            ? `<div class="kal-bridge-box">
                <div class="kal-bridge-head"><i class="fa-solid fa-wand-magic-sparkles" style="color:var(--red)"></i> Pintasan Pengingat &amp; Dokumentasi</div>
                <div class="kal-bridge-acts">
                  <button type="button" class="btn btn-yellow btn-sm" id="btnKalPushNow" onclick="Kalender.kirimPushManual('${it.rawId}')">
                    <i class="fa-solid fa-paper-plane"></i> Ingatkan Pengurus Sekarang
                  </button>
                  ${
                    it.agenda_id
                      ? `<a href="agenda" class="btn btn-white btn-sm"><i class="fa-solid fa-images"></i> Lihat Dokumentasi Agenda</a>`
                      : `<button type="button" class="btn btn-white btn-sm" onclick="Kalender.keDokumentasiAgenda('${it.rawId}')"><i class="fa-solid fa-camera"></i> Jadikan Dokumentasi Agenda</button>`
                  }
                </div>
               </div>`
            : ""
        }

        <div class="osis-det-foot">
          <div class="osis-det-foot-left">
            ${
              boleh
                ? `<button type="button" class="btn btn-white btn-sm" onclick="Kalender.toggleSelesai('${it.rawId}')">
                    <i class="fa-solid ${it.selesai ? "fa-rotate-left" : "fa-check"}"></i> ${it.selesai ? "Batal Selesai" : "Tandai Selesai"}
                   </button>`
                : ""
            }
          </div>
          <div class="osis-det-foot-right">
            ${
              boleh
                ? `<button type="button" class="btn btn-white btn-sm" onclick="Kalender.tutupDetail(); Kalender.bukaForm({id:'${it.rawId}'})">
                    <i class="fa-solid fa-pen"></i> Edit
                   </button>
                   <button type="button" class="btn btn-red btn-sm" onclick="Kalender.hapusJadwal('${it.rawId}')">
                    <i class="fa-solid fa-trash-can"></i> Hapus
                   </button>`
                : `<button type="button" class="btn btn-white btn-sm" onclick="Kalender.tutupDetail()">Tutup</button>`
            }
          </div>
        </div>`;
    } else if (it.sumber === "bulanan" || it.sumber === "tahunan") {
      const isBul = it.sumber === "bulanan";
      if (headEl) headEl.textContent = isBul ? "Program Bulanan di Kalender" : "Program Tahunan di Kalender";
      if (icoEl) {
        icoEl.className = "osis-det-mico blue";
        icoEl.innerHTML = `<i class="fa-solid ${it.icon}"></i>`;
      }
      const terkait = (Kalender.jadwalList || []).filter((j) => Number(j.program_id) === Number(it.rawId));
      const hrefProg = isBul ? "program-bulanan" : "program-tahunan";
      const bolehTurunan = Kalender.bisaKendali(it.sekbid_id);

      bodyEl.innerHTML = `
        <div class="osis-det-hero tone-blue">
          <div class="osis-det-chips">
            <span class="osis-det-chip blue"><i class="fa-solid ${it.icon}"></i> ${Kalender.esc(it.kategoriLabel)}</span>
            <span class="osis-det-chip"><i class="fa-solid fa-sitemap"></i> ${Kalender.esc(Kalender.namaSekbid(it.sekbid_id))}</span>
            <span class="osis-det-chip yellow">${Kalender.esc(String(it.statusProg || "rencana").toUpperCase())}</span>
          </div>
          <h4 class="osis-det-title">${Kalender.esc(it.judul)}</h4>
          <div class="osis-det-prog">
            <div class="osis-det-prog-top">
              <span>Progress Program</span>
              <b>${it.progress}% selesai</b>
            </div>
            <div class="osis-det-prog-bar${it.progress >= 100 ? " done" : ""}">
              <span style="width:${it.progress}%"></span>
            </div>
          </div>
        </div>

        <div class="osis-det-grid">
          ${kv("Rentang Pelaksanaan", Kalender.esc(Kalender.fmtRentang(it.mulai, it.selesaiTgl)), "fa-calendar-days", "t-blue", true)}
          ${kv("PIC / Penanggung Jawab", Kalender.esc(it.pj || "-"), "fa-user-tie", "t-amber")}
          ${kv("Lokasi", Kalender.esc(it.lokasi || "-"), "fa-location-dot", "t-green")}
        </div>

        ${
          it.deskripsi
            ? `<div class="osis-det-sec">
                <div class="osis-det-sec-head"><span><i class="fa-solid fa-align-left"></i> Deskripsi Program</span></div>
                <div class="osis-det-box">${Kalender.esc(it.deskripsi)}</div>
               </div>`
            : ""
        }

        <div class="osis-det-sec">
          <div class="osis-det-sec-head">
            <span><i class="fa-solid fa-bell"></i> Jadwal / Pengingat Turunan (${terkait.length})</span>
          </div>
          ${
            terkait.length
              ? `<div style="display:flex;flex-direction:column;gap:6px">${terkait
                  .map(
                    (j) => `
                  <button type="button" class="kal-rem-item" onclick="Kalender.bukaDetail('kal-${j.id}')">
                    <span class="kal-rem-time">${Kalender.esc(Kalender.fmtTanggalPendek(String(j.tanggal || "").slice(0, 10)))}</span>
                    <span class="kal-rem-info">
                      <span class="kal-rem-name">${Kalender.esc(j.judul)}</span>
                      <span class="kal-rem-meta">${Kalender.esc(Kalender.fmtJam(j.jam_mulai, j.jam_selesai))}</span>
                    </span>
                    <i class="fa-solid fa-chevron-right" style="font-size:0.7rem"></i>
                  </button>`
                  )
                  .join("")}</div>`
              : `<div class="osis-det-box" style="font-size:0.78rem;color:var(--gray)">Belum ada jadwal rapat/pengingat turunan untuk program ini.</div>`
          }
        </div>

        <div class="osis-det-foot">
          <div class="osis-det-foot-left">
            <a href="${hrefProg}" class="btn btn-white btn-sm">
              <i class="fa-solid fa-arrow-up-right-from-square"></i> Buka Halaman Program
            </a>
          </div>
          <div class="osis-det-foot-right">
            ${
              bolehTurunan
                ? `<button type="button" class="btn btn-red btn-sm" onclick="Kalender.buatTurunanProgram('${it.rawId}')"><i class="fa-solid fa-plus"></i> Buat Pengingat Program Ini</button>`
                : ""
            }
          </div>
        </div>`;
    } else {
      if (headEl) headEl.textContent = "Dokumentasi Agenda Sekbid";
      if (icoEl) {
        icoEl.className = "osis-det-mico green";
        icoEl.innerHTML = `<i class="fa-solid fa-images"></i>`;
      }
      bodyEl.innerHTML = `
        <div class="osis-det-hero tone-masuk">
          <div class="osis-det-chips">
            <span class="osis-det-chip green"><i class="fa-solid fa-images"></i> Agenda Dokumentasi</span>
            <span class="osis-det-chip"><i class="fa-solid fa-sitemap"></i> ${Kalender.esc(Kalender.namaSekbid(it.sekbid_id))}</span>
            ${it.fotosCount ? `<span class="osis-det-chip blue"><i class="fa-solid fa-camera"></i> ${it.fotosCount} foto</span>` : ""}
          </div>
          <h4 class="osis-det-title">${Kalender.esc(it.judul)}</h4>
        </div>
        <div class="osis-det-grid">
          ${kv("Tanggal Kegiatan", Kalender.esc(Kalender.fmtTanggalPanjang(it.mulai)), "fa-calendar-check", "t-green", true)}
          ${kv("Tempat", Kalender.esc(it.lokasi || "-"), "fa-location-dot", "t-blue")}
          ${kv("Diunggah Oleh", Kalender.esc(it.pengunggah || "-"), "fa-user", "t-amber")}
        </div>
        ${
          it.deskripsi
            ? `<div class="osis-det-sec">
                <div class="osis-det-sec-head"><span><i class="fa-solid fa-align-left"></i> Ringkasan Dokumentasi</span></div>
                <div class="osis-det-box">${Kalender.esc(it.deskripsi)}</div>
               </div>`
            : ""
        }
        <div class="osis-det-foot">
          <div class="osis-det-foot-right">
            <a href="agenda" class="btn btn-red btn-sm">
              <i class="fa-solid fa-arrow-up-right-from-square"></i> Buka di Halaman Agenda
            </a>
          </div>
        </div>`;
    }

    const modal = document.getElementById("kalDetailModal");
    if (modal) {
      modal.classList.add("open");
      modal.setAttribute("aria-hidden", "false");
    }
    document.body.style.overflow = "hidden";
  },

  tutupDetail() {
    const modal = document.getElementById("kalDetailModal");
    if (modal) {
      modal.classList.remove("open");
      modal.setAttribute("aria-hidden", "true");
    }
    if (!document.getElementById("kalFormModal")?.classList.contains("open")) {
      document.body.style.overflow = "";
    }
    Kalender.detailUid = null;
  },

  buatTurunanProgram(progId) {
    const p = (Kalender.programList || []).find((x) => String(x.id) === String(progId));
    if (!p) return;
    Kalender.tutupDetail();
    Kalender.bukaForm({
      tanggal: String(p.tgl_mulai || Kalender.tglPilih || Kalender.hariIni()).slice(0, 10),
      sekbid_id: p.sekbid_id || "",
      program_id: p.id,
      lokasi: p.lokasi || "",
      kategori: "rapat",
      judul: "Persiapan: " + p.nama,
    });
  },

  tungguPush() {
    return new Promise((resolve, reject) => {
      if (window.PushNotif && window.PushNotif.kirimManual) return resolve(window.PushNotif);
      let n = 0;
      const t = setInterval(() => {
        n++;
        if (window.PushNotif && window.PushNotif.kirimManual) {
          clearInterval(t);
          resolve(window.PushNotif);
        } else if (n > 40) {
          clearInterval(t);
          reject(new Error("Modul push belum siap, coba muat ulang halaman."));
        }
      }, 200);
    });
  },

  async kirimPushManual(id) {
    const item = (Kalender.jadwalList || []).find((x) => String(x.id) === String(id));
    if (!item) return;
    if (String(item.id).startsWith("tmp-")) {
      showToast("Simpan jadwal secara online terlebih dulu sebelum kirim push.", "info");
      return;
    }
    const targetTxt = item.sekbid_id
      ? `anggota ${Kalender.namaSekbid(item.sekbid_id)} + BPH`
      : "seluruh pengurus OSIS";
    const jam = Kalender.fmtJam(item.jam_mulai, item.jam_selesai);
    const tglStr = Kalender.fmtTanggalPendek(String(item.tanggal || "").slice(0, 10));
    const judulPush = `⏰ ${item.judul}`.slice(0, 80);
    const isiPush = `${tglStr} · ${jam}${item.lokasi ? " · 📍 " + item.lokasi : ""}`.slice(0, 180);

    const ok = await showPopup(
      `Kirim pengingat Web Push sekarang ke HP ${targetTxt}?\n\n${judulPush}\n${isiPush}`,
      "confirm"
    );
    if (!ok) return;

    const btn = document.getElementById("btnKalPushNow");
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Mengirim...';
    }
    try {
      const push = await Kalender.tungguPush();
      const r = await push.kirimManual({
        judul: judulPush,
        isi: isiPush,
        url: "osis/kalender?id=" + item.id,
        audience: "osis",
        modul: "kalender",
        kalender_id: Number(item.id),
      });
      const tot = Number(r.total || 0);
      showToast(
        tot
          ? `Pengingat terkirim ke ${r.terkirim || 0} dari ${tot} perangkat!`
          : "Belum ada perangkat target yang mengaktifkan notifikasi.",
        tot ? "success" : "info"
      );
      try {
        if (typeof catatAksi === "function") catatAksi("push_kalender", item.judul.slice(0, 60));
      } catch {}
    } catch (err) {
      console.error(err);
      showToast("Gagal kirim push: " + (err.message || err), "error");
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Ingatkan Pengurus Sekarang';
      }
    }
  },

  keDokumentasiAgenda(id) {
    const item = (Kalender.jadwalList || []).find((x) => String(x.id) === String(id));
    if (!item) return;
    if (!item.sekbid_id && !Kalender.bisaGlobal() && !Kalender.sekbidSaya()) {
      showToast("Pilih sekbid dulu untuk membuat dokumentasi agenda.", "error");
      return;
    }
    try {
      sessionStorage.setItem(
        "osis_agenda_from_kalender",
        JSON.stringify({
          kalender_id: item.id,
          sekbid_id: item.sekbid_id || Kalender.sekbidSaya() || null,
          judul: item.judul || "",
          tanggal: String(item.tanggal || "").slice(0, 10),
          lokasi: item.lokasi || "",
          deskripsi: item.deskripsi || "",
        })
      );
    } catch {}
    location.href = "agenda?from_kalender=" + encodeURIComponent(item.id);
  },
};

document.addEventListener("DOMContentLoaded", () => Kalender.init());
