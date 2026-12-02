/* ============================================================
   CONTEXT MENU GLOBAL - OSIS TARPAN ONE
   - Desktop: klik kanan di area umum, teks ke-blok, link, gambar,
     atau elemen [data-ctx].
   - HP/Tablet: tekan-tahan (~520ms) khusus di link, gambar, atau
     [data-ctx] biar blok/copy teks biasa tetap native.
   - Input/textarea/select/contenteditable/video/audio di-skip.
   - API publik:
     KonteksMenu.buka(items, x, y)
     KonteksMenu.daftar(kunci, fn)
     KonteksMenu.tutup()
   ============================================================ */
(function () {
  "use strict";

  var MN = null;
  var ISI = null;
  var AKTIF = false;
  var registry = {};

  // state tekan-tahan & deteksi input sentuh
  var timer = null;
  var tahanX = 0;
  var tahanY = 0;
  var tahanEl = null;
  var cegahClick = false;
  var waktuSentuh = 0;

  function pasangCss() {
    if (document.getElementById("ctxCss")) return;
    var st = document.createElement("style");
    st.id = "ctxCss";
    st.textContent = [
      ".ctx{position:fixed;z-index:99999;background:var(--white,#fff);",
      "border:2.5px solid var(--bd,#1a1314);border-radius:14px;",
      "box-shadow:5px 5px 0 var(--sh,#1a1314);padding:6px;min-width:208px;",
      "max-width:min(280px,calc(100vw - 16px));max-height:calc(100vh - 16px);",
      "overflow-y:auto;overscroll-behavior:contain;margin:0;",
      "opacity:0;visibility:hidden;pointer-events:none;transform:scale(.92);",
      "transform-origin:top left;",
      "transition:opacity .1s ease-in,transform .1s ease-in,visibility 0s linear .1s}",
      ".ctx.buka{opacity:1;visibility:visible;pointer-events:auto;transform:none;",
      "transition:opacity .12s ease-out,transform .14s cubic-bezier(.34,1.3,.64,1),visibility 0s}",
      ".ctx-list{display:flex;flex-direction:column;gap:2px}",
      ".ctx-sep{height:1.5px;background:var(--line,#e8e0da);margin:4px 6px;border:0;flex-shrink:0}",
      ".ctx-head{padding:5px 10px 3px;font-family:Outfit,sans-serif;font-size:.68rem;",
      "font-weight:800;letter-spacing:.04em;text-transform:uppercase;",
      "color:var(--gray,#6f6668);user-select:none;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
      ".ctx-item{display:flex;align-items:center;gap:10px;width:100%;padding:8px 11px;",
      "border:none;background:transparent;border-radius:9px;font-family:Outfit,sans-serif;",
      "font-size:.83rem;font-weight:700;color:var(--ink,#1a1314);cursor:pointer;",
      "text-align:left;line-height:1.25;-webkit-user-select:none;user-select:none;",
      "transition:background .1s,color .1s}",
      ".ctx-item i{width:18px;text-align:center;color:var(--red,#e11d2e);font-size:.82rem;flex-shrink:0}",
      ".ctx-item.aktif i{color:var(--green,#1a7f37)}",
      ".ctx-lbl{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
      ".ctx-kbd{margin-left:auto;padding-left:10px;font-size:.69rem;font-weight:700;",
      "color:var(--gray,#6f6668);opacity:.8;flex-shrink:0}",
      ".ctx-item:hover:not(:disabled),.ctx-item:focus-visible:not(:disabled){background:var(--paper-2,#f5efea);outline:none}",
      ".ctx-item:active:not(:disabled){background:var(--line,#e8e0da)}",
      ".ctx-item:disabled{opacity:.42;cursor:not-allowed}",
      ".ctx-item.bahaya{color:var(--red,#e11d2e)}",
      ".ctx-item.bahaya:hover:not(:disabled),.ctx-item.bahaya:focus-visible:not(:disabled){background:var(--red,#e11d2e);color:#fff}",
      ".ctx-item.bahaya:hover:not(:disabled) i,.ctx-item.bahaya:focus-visible:not(:disabled) i,",
      ".ctx-item.bahaya:hover:not(:disabled) .ctx-kbd,.ctx-item.bahaya:focus-visible:not(:disabled) .ctx-kbd{color:#fff}",
      "@media (hover:none),(pointer:coarse){.ctx-kbd{display:none}}",
      "@media (prefers-reduced-motion:reduce){.ctx,.ctx.buka{transition:none;transform:none}}",
    ].join("");
    try {
      document.head.appendChild(st);
    } catch (e) {}
  }

  function bangun() {
    if (MN) return;
    pasangCss();
    MN = document.createElement("div");
    MN.className = "ctx";
    MN.setAttribute("role", "menu");
    MN.setAttribute("aria-label", "Menu konteks");
    ISI = document.createElement("div");
    ISI.className = "ctx-list";
    MN.appendChild(ISI);
    document.body.appendChild(MN);
  }

  function tutup() {
    if (!MN) return;
    MN.classList.remove("buka");
    MN.style.transform = "";
    AKTIF = false;
  }

  function toast(pesan, tipe) {
    if (typeof window.showToast === "function") window.showToast(pesan, tipe || "success");
  }

  // ---- helper clipboard & URL ----
  function salinFallback(teks) {
    try {
      var ta = document.createElement("textarea");
      ta.value = teks;
      ta.setAttribute("readonly", "");
      ta.style.cssText = "position:fixed;top:-9999px;left:-9999px;opacity:0";
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return !!ok;
    } catch (e) {
      return false;
    }
  }

  function salinTeks(teks, pesanOk) {
    var s = String(teks == null ? "" : teks);
    if (!s) return;
    var okMsg = pesanOk || "Disalin ke clipboard!";
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard
        .writeText(s)
        .then(function () {
          toast(okMsg, "success");
        })
        .catch(function () {
          if (salinFallback(s)) toast(okMsg, "success");
          else toast(s, "info");
        });
      return;
    }
    if (salinFallback(s)) toast(okMsg, "success");
    else toast(s, "info");
  }

  function salinTautan() {
    salinTeks(location.href, "Tautan disalin!");
  }

  function resolusiUrl(raw) {
    try {
      return new URL(raw, location.href).href;
    } catch (e) {
      return String(raw || "");
    }
  }

  function pasangApp() {
    var ios = /iphone|ipad|ipod/i.test(navigator.userAgent || "");
    try {
      Promise.resolve(window.PwaInstall.pasang())
        .then(function (ok) {
          if (ok) return;
          if (ios) toast("iPhone: ketuk Bagikan → Tambah ke Layar Utama", "info");
        })
        .catch(function () {});
    } catch (e) {}
  }

  function posisiScroll() {
    return window.scrollY || document.documentElement.scrollTop || document.body.scrollTop || 0;
  }

  // ---- deteksi konteks elemen ----
  function dariData(t) {
    try {
      if (!t || !t.closest) return null;
      var el = t.closest("[data-ctx]");
      if (!el) return null;
      var fn = registry[el.getAttribute("data-ctx")];
      if (typeof fn !== "function") return null;
      var items = fn(el);
      return items && items.length ? items : null;
    } catch (e) {
      return null;
    }
  }

  function teksTerpilih() {
    try {
      if (!window.getSelection) return "";
      var sel = window.getSelection();
      if (!sel || sel.isCollapsed) return "";
      // abaikan kalau seleksi berasal dari dalam menu sendiri
      if (MN && sel.anchorNode && MN.contains(sel.anchorNode)) return "";
      return String(sel.toString() || "").trim();
    } catch (e) {
      return "";
    }
  }

  function cariTautan(t) {
    try {
      if (!t || !t.closest) return null;
      var a = t.closest("a[href]");
      if (!a) return null;
      var raw = String(a.getAttribute("href") || "").trim();
      if (!raw || raw === "#" || /^javascript:/i.test(raw)) return null;
      if (/^mailto:/i.test(raw)) {
        return {
          jenis: "mailto",
          url: raw,
          nilai: raw.replace(/^mailto:/i, "").split("?")[0],
        };
      }
      if (/^tel:/i.test(raw)) {
        return {
          jenis: "tel",
          url: raw,
          nilai: raw.replace(/^tel:/i, ""),
        };
      }
      return { jenis: "url", url: resolusiUrl(raw), el: a };
    } catch (e) {
      return null;
    }
  }

  function cariGambar(t) {
    try {
      if (!t || !t.closest) return null;
      var img = t.tagName === "IMG" ? t : null;
      if (!img) {
        var wrap = t.closest(".media-muat");
        if (wrap && !wrap.querySelector("video")) img = wrap.querySelector("img");
      }
      if (!img) return null;
      if (img.style && img.style.display === "none") return null;
      var vidSrc = img.dataset && img.dataset.videoSrc;
      if (vidSrc) {
        return {
          el: img,
          url: resolusiUrl(vidSrc),
          isVideo: true,
          isData: false,
          nama: namaFileDariUrl(vidSrc, "video-osis.mp4"),
        };
      }
      var raw =
        (img.dataset && img.dataset.full) ||
        img.getAttribute("data-logo-resolved") ||
        img.currentSrc ||
        img.getAttribute("src") ||
        "";
      if (!raw || raw.indexOf("data:image/svg+xml") === 0) return null;
      var isData = raw.indexOf("data:") === 0;
      var url = isData ? raw : resolusiUrl(raw);
      return {
        el: img,
        url: url,
        isVideo: false,
        isData: isData,
        nama: namaFileDariUrl(url, img.getAttribute("alt") || "gambar-osis"),
      };
    } catch (e) {
      return null;
    }
  }

  function namaFileDariUrl(url, cadangan) {
    try {
      if (url && url.indexOf("data:") !== 0) {
        var p = new URL(url, location.href).pathname;
        var akhir = decodeURIComponent(p.split("/").pop() || "").trim();
        if (akhir && /\.[a-z0-9]{2,5}$/i.test(akhir)) return akhir;
      }
    } catch (e) {}
    var bersih = String(cadangan || "gambar-osis")
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48);
    return (bersih || "gambar-osis") + ".jpg";
  }

  function bukaMediaTab(info) {
    if (!info || !info.url) return;
    if (info.isData) {
      fetch(info.url)
        .then(function (r) {
          return r.blob();
        })
        .then(function (b) {
          var u = URL.createObjectURL(b);
          window.open(u, "_blank", "noopener");
          setTimeout(function () {
            try {
              URL.revokeObjectURL(u);
            } catch (e) {}
          }, 30000);
        })
        .catch(function () {});
      return;
    }
    window.open(info.url, "_blank", "noopener,noreferrer");
  }

  function unduhGambar(info) {
    if (!info || !info.url) return;
    fetch(info.url, { mode: "cors" })
      .then(function (r) {
        if (!r.ok) throw new Error("gagal");
        return r.blob();
      })
      .then(function (b) {
        var u = URL.createObjectURL(b);
        var a = document.createElement("a");
        a.href = u;
        a.download = info.nama || "gambar-osis.jpg";
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        toast("Mengunduh gambar…", "info");
        setTimeout(function () {
          try {
            URL.revokeObjectURL(u);
          } catch (e) {}
        }, 5000);
      })
      .catch(function () {
        bukaMediaTab(info);
        toast("Dibuka di tab baru — simpan manual", "info");
      });
  }

  // ---- susun daftar item sesuai konteks ----
  function itemHalaman() {
    var daftar = [
      {
        label: "Kembali",
        icon: "fa-solid fa-arrow-left",
        pintasan: "Alt+←",
        nonaktif: !(window.history && window.history.length > 1),
        aksi: function () {
          history.back();
        },
      },
      {
        label: "Maju",
        icon: "fa-solid fa-arrow-right",
        pintasan: "Alt+→",
        aksi: function () {
          history.forward();
        },
      },
      {
        label: "Muat ulang",
        icon: "fa-solid fa-rotate-right",
        pintasan: "Ctrl+R",
        aksi: function () {
          location.reload();
        },
      },
      {
        label: "Ke atas",
        icon: "fa-solid fa-arrow-up",
        tampil: posisiScroll() > 160,
        aksi: function () {
          try {
            window.scrollTo({ top: 0, behavior: "smooth" });
          } catch (e) {
            window.scrollTo(0, 0);
          }
        },
      },
      {
        label: "Salin tautan",
        icon: "fa-solid fa-link",
        aksi: salinTautan,
      },
      { pemisah: true },
    ];

    // Konteks posisi halaman & sesi OsisAuth
    var p = String(location.pathname || "").replace(/\\/g, "/");
    var diOsis = /(^|\/)osis(\/|$)/.test(p);
    var pakaiHtml = /\.html$/i.test(p);
    var ext = pakaiHtml ? ".html" : "";
    var base = diOsis ? "../" : "";
    var diIndexPublik =
      !diOsis &&
      (/\/(index(\.html)?)?$/i.test(p) || !!document.querySelector('.view[data-view="home"]'));
    var diDashUtama = diOsis && /\/(osis\/?|index(\.html)?)$/i.test(p);
    var diLogin = !diOsis && /\/login(\.html)?$/i.test(p);
    var diProfil = diOsis && /\/profil(\.html)?$/i.test(p);

    var user = null;
    var isOsis = false;
    var isSuper = false;
    try {
      if (window.OsisAuth && OsisAuth.getUser) user = OsisAuth.getUser();
      isOsis = !!(user && user.mode === "osis");
      isSuper = !!(window.OsisAuth && OsisAuth.isSuper && OsisAuth.isSuper());
    } catch (e) {}

    // Pindah cepat Beranda <-> Dashboard OSIS
    if (diOsis) {
      if (!diDashUtama) {
        daftar.push({
          label: "Dashboard OSIS",
          icon: "fa-solid fa-grip",
          aksi: function () {
            location.href = "index" + ext;
          },
        });
      }
      daftar.push({
        label: "Beranda",
        icon: "fa-solid fa-house",
        aksi: function () {
          location.href = "../index" + ext + "#/";
        },
      });
    } else {
      if (!diIndexPublik) {
        daftar.push({
          label: "Beranda",
          icon: "fa-solid fa-house",
          aksi: function () {
            location.href = (pakaiHtml ? "index.html" : "./") + "#/";
          },
        });
      }
      if (isOsis) {
        daftar.push({
          label: "Dashboard OSIS",
          icon: "fa-solid fa-grip",
          aksi: function () {
            location.href = "osis/index" + ext;
          },
        });
      }
    }

    // Toggle Edit Situs khusus super_admin di halaman yang punya SiteEdit
    try {
      if (
        isSuper &&
        window.SiteEdit &&
        typeof SiteEdit.toggle === "function" &&
        document.getElementById("editToggle")
      ) {
        var sedangEdit = !!SiteEdit.active;
        daftar.push({
          label: sedangEdit ? "Matikan Edit Situs" : "Mode Edit Situs",
          icon: sedangEdit ? "fa-solid fa-check" : "fa-solid fa-pen-to-square",
          aktif: sedangEdit,
          aksi: function () {
            SiteEdit.toggle(!SiteEdit.active);
          },
        });
      }
    } catch (e) {}

    // Install PWA bila tersedia
    try {
      if (window.PwaInstall && PwaInstall.tersedia()) {
        daftar.push({
          label: "Install App",
          icon: "fa-solid fa-download",
          aksi: pasangApp,
        });
      }
    } catch (e) {}

    // Pintasan akun (Masuk / Profil Saya / Keluar)
    if (!user) {
      if (!diLogin) {
        daftar.push({
          label: "Masuk",
          icon: "fa-solid fa-right-to-bracket",
          aksi: function () {
            try {
              if (diIndexPublik && window.OsisAuth && OsisAuth.simpanBack) OsisAuth.simpanBack();
            } catch (e) {}
            location.href = base + "login" + ext;
          },
        });
      }
    } else {
      if (isOsis && !diProfil) {
        daftar.push({
          label: "Profil Saya",
          icon: "fa-solid fa-id-card",
          aksi: function () {
            location.href = (diOsis ? "" : "osis/") + "profil" + ext;
          },
        });
      }
      daftar.push({
        label: "Keluar",
        icon: "fa-solid fa-arrow-right-from-bracket",
        bahaya: true,
        aksi: function () {
          try {
            if (window.OsisAuth && OsisAuth.confirmLogout) OsisAuth.confirmLogout();
            else if (window.OsisAuth && OsisAuth.logout) OsisAuth.logout();
          } catch (e) {}
        },
      });
    }

    return daftar;
  }

  function susunOtomatis(t) {
    var kustomData = dariData(t);
    if (kustomData) return kustomData;

    var teks = teksTerpilih();
    var tautan = cariTautan(t);
    var gambar = cariGambar(t);
    var hasil = [];

    if (teks) {
      hasil.push({
        label: "Salin teks",
        icon: "fa-regular fa-copy",
        pintasan: "Ctrl+C",
        aksi: function () {
          salinTeks(teks, "Teks disalin!");
        },
      });
      hasil.push({ pemisah: true });
    }

    if (tautan || gambar) {
      if (tautan) {
        if (tautan.jenis === "mailto") {
          hasil.push({
            label: "Kirim email",
            icon: "fa-regular fa-envelope",
            aksi: function () {
              location.href = tautan.url;
            },
          });
          hasil.push({
            label: "Salin alamat email",
            icon: "fa-regular fa-copy",
            aksi: function () {
              salinTeks(tautan.nilai, "Email disalin!");
            },
          });
        } else if (tautan.jenis === "tel") {
          hasil.push({
            label: "Hubungi nomor",
            icon: "fa-solid fa-phone",
            aksi: function () {
              location.href = tautan.url;
            },
          });
          hasil.push({
            label: "Salin nomor telepon",
            icon: "fa-regular fa-copy",
            aksi: function () {
              salinTeks(tautan.nilai, "Nomor disalin!");
            },
          });
        } else {
          hasil.push({
            label: "Buka di tab baru",
            icon: "fa-solid fa-up-right-from-square",
            aksi: function () {
              window.open(tautan.url, "_blank", "noopener,noreferrer");
            },
          });
          hasil.push({
            label: "Salin alamat tautan",
            icon: "fa-solid fa-link",
            aksi: function () {
              salinTeks(tautan.url, "Alamat tautan disalin!");
            },
          });
        }
      }

      if (gambar) {
        if (tautan) hasil.push({ pemisah: true });
        if (gambar.isVideo) {
          hasil.push({
            label: "Buka video di tab baru",
            icon: "fa-solid fa-film",
            aksi: function () {
              bukaMediaTab(gambar);
            },
          });
          hasil.push({
            label: "Salin URL video",
            icon: "fa-solid fa-link",
            aksi: function () {
              salinTeks(gambar.url, "URL video disalin!");
            },
          });
        } else {
          hasil.push({
            label: "Buka gambar di tab baru",
            icon: "fa-regular fa-image",
            aksi: function () {
              bukaMediaTab(gambar);
            },
          });
          hasil.push({
            label: "Unduh gambar",
            icon: "fa-solid fa-download",
            aksi: function () {
              unduhGambar(gambar);
            },
          });
          if (!gambar.isData) {
            hasil.push({
              label: "Salin URL gambar",
              icon: "fa-regular fa-copy",
              aksi: function () {
                salinTeks(gambar.url, "URL gambar disalin!");
              },
            });
          }
        }
      }
      return hasil;
    }

    return hasil.concat(itemHalaman());
  }

  function rapikanDaftar(list) {
    var bersih = [];
    (list || []).forEach(function (it) {
      if (!it || it.tampil === false) return;
      if (it.pemisah) {
        if (!bersih.length || bersih[bersih.length - 1].pemisah) return;
        bersih.push(it);
        return;
      }
      bersih.push(it);
    });
    while (bersih.length && bersih[bersih.length - 1].pemisah) {
      bersih.pop();
    }
    return bersih;
  }

  // target boleh di-hijack? (input/textarea/contenteditable/media = biarin native)
  function sasar(t) {
    if (!t || t.nodeType !== 1) t = t && t.parentElement;
    if (!t) return false;
    if (MN && MN.contains(t)) return false;
    var tag = t.tagName;
    if (
      tag === "INPUT" ||
      tag === "TEXTAREA" ||
      tag === "SELECT" ||
      tag === "OPTION" ||
      tag === "VIDEO" ||
      tag === "AUDIO" ||
      tag === "CANVAS"
    ) {
      return false;
    }
    if (t.isContentEditable) return false;
    if (t.closest && t.closest('[contenteditable="true"]')) return false;
    return true;
  }

  // Di layar sentuh, long-press cuma nyala di [data-ctx], link, atau gambar
  function targetSentuhKhusus(t) {
    if (!t) return false;
    return !!(dariData(t) || cariTautan(t) || cariGambar(t));
  }

  // ---- render + buka di posisi, auto-clamp ke viewport ----
  function buka(kustom, x, y, dariLongPress) {
    if (!MN) bangun();
    var mentah = kustom || susunOtomatis(tahanEl);
    tahanEl = null;
    var list = rapikanDaftar(mentah);
    ISI.innerHTML = "";

    list.forEach(function (it) {
      if (it.pemisah) {
        var hr = document.createElement("div");
        hr.className = "ctx-sep";
        hr.setAttribute("role", "separator");
        ISI.appendChild(hr);
        return;
      }
      if (it.judul && !it.aksi && !it.label) {
        var hd = document.createElement("div");
        hd.className = "ctx-head";
        hd.textContent = it.judul;
        ISI.appendChild(hd);
        return;
      }
      var b = document.createElement("button");
      b.type = "button";
      b.className =
        "ctx-item" +
        (it.bahaya ? " bahaya" : "") +
        (it.aktif ? " aktif" : "");
      b.setAttribute("role", "menuitem");
      if (it.nonaktif) b.disabled = true;

      var i = document.createElement("i");
      i.className = it.icon || "fa-solid fa-circle";
      var s = document.createElement("span");
      s.className = "ctx-lbl";
      s.textContent = it.label || "?";
      b.appendChild(i);
      b.appendChild(s);

      if (it.pintasan) {
        var kbd = document.createElement("span");
        kbd.className = "ctx-kbd";
        kbd.textContent = it.pintasan;
        b.appendChild(kbd);
      }

      b.addEventListener("click", function () {
        if (b.disabled) return;
        tutup();
        try {
          if (it.aksi) it.aksi();
        } catch (e) {}
      });
      ISI.appendChild(b);
    });

    if (!ISI.querySelector(".ctx-item")) return;

    // ukur tanpa transform biar clamp akurat
    MN.classList.remove("buka");
    MN.style.left = "0px";
    MN.style.top = "0px";
    MN.style.transform = "none";
    MN.scrollTop = 0;
    var r = MN.getBoundingClientRect();
    var px = x;
    var py = y;
    var asalX = "left";
    var asalY = "top";
    if (px + r.width > window.innerWidth - 8) {
      px = window.innerWidth - 8 - r.width;
      asalX = "right";
    }
    if (py + r.height > window.innerHeight - 8) {
      py = window.innerHeight - 8 - r.height;
      asalY = "bottom";
    }
    if (px < 8) px = 8;
    if (py < 8) py = 8;
    MN.style.transformOrigin = asalY + " " + asalX;
    MN.style.left = Math.round(px) + "px";
    MN.style.top = Math.round(py) + "px";
    MN.style.transform = "";
    MN.classList.add("buka");
    AKTIF = true;

    var pertama = ISI.querySelector(".ctx-item:not(:disabled)");
    if (pertama && !dariLongPress) {
      try {
        pertama.focus({ preventScroll: true });
      } catch (e) {}
    }

    // bersihin highlight tak sengaja cuma kalau kepicu long-press sentuh
    if (dariLongPress) {
      try {
        window.getSelection().removeAllRanges();
      } catch (e) {}
    }
  }

  // ---- tekan-tahan (HP/tablet) ----
  function batalkanTahan() {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
  }

  function onDown(e) {
    if (e.pointerType === "mouse") {
      waktuSentuh = 0;
      return;
    }
    waktuSentuh = Date.now();
    batalkanTahan();
    if (MN && MN.contains(e.target)) return;
    if (!sasar(e.target) || !targetSentuhKhusus(e.target)) return;
    if (e.button && e.button !== 0) return;
    tahanX = e.clientX;
    tahanY = e.clientY;
    tahanEl = e.target;
    timer = setTimeout(function () {
      timer = null;
      buka(null, tahanX, tahanY, true);
      cegahClick = true;
      setTimeout(function () {
        cegahClick = false;
      }, 700);
    }, 520);
  }

  function onMove(e) {
    if (!timer) return;
    if (Math.abs(e.clientX - tahanX) > 10 || Math.abs(e.clientY - tahanY) > 10) {
      batalkanTahan();
    }
  }

  function onScroll(e) {
    batalkanTahan();
    if (!aktifLagi()) return;
    if (MN && e && e.target && MN.contains(e.target)) return;
    tutup();
  }

  // ---- klik kanan (desktop; Android juga fire event ini pas tahan) ----
  function onContextMenu(e) {
    batalkanTahan();
    if (MN && MN.contains(e.target)) {
      e.preventDefault();
      return;
    }
    if (!sasar(e.target)) return;
    if (e.defaultPrevented) return;

    var dariSentuh =
      !!(e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents) ||
      Date.now() - waktuSentuh < 1200;
    if (dariSentuh && !targetSentuhKhusus(e.target)) {
      // biarin menu seleksi/copy native HP jalan di teks biasa
      return;
    }

    e.preventDefault();
    tahanEl = e.target;
    tutup();
    buka(null, e.clientX, e.clientY, dariSentuh);
    tahanEl = null;
  }

  // ---- klik di luar = tutup; ghost click pasca long-press diblok ----
  function onClickCapture(e) {
    if (cegahClick) {
      if (MN && MN.contains(e.target)) {
        cegahClick = false;
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      cegahClick = false;
      return;
    }
    if (!aktifLagi()) return;
    if (MN && MN.contains(e.target)) return;
    tutup();
  }

  function aktifLagi() {
    return AKTIF && MN && MN.classList.contains("buka");
  }

  // ---- keyboard: Esc tutup, panah/Home/End pindah item ----
  function onKey(e) {
    if (e.key === "Escape") {
      if (!aktifLagi()) return;
      e.preventDefault();
      e.stopPropagation();
      tutup();
      return;
    }
    if (!aktifLagi()) return;
    if (
      e.key !== "ArrowDown" &&
      e.key !== "ArrowUp" &&
      e.key !== "Home" &&
      e.key !== "End"
    ) {
      return;
    }
    var daftar = ISI.querySelectorAll(".ctx-item:not(:disabled)");
    if (!daftar.length) return;
    e.preventDefault();
    if (e.key === "Home") {
      try {
        daftar[0].focus({ preventScroll: true });
      } catch (err) {}
      return;
    }
    if (e.key === "End") {
      try {
        daftar[daftar.length - 1].focus({ preventScroll: true });
      } catch (err) {}
      return;
    }
    var i = -1;
    for (var k = 0; k < daftar.length; k++) {
      if (daftar[k] === document.activeElement) {
        i = k;
        break;
      }
    }
    var j = i < 0 ? 0 : i + (e.key === "ArrowDown" ? 1 : -1);
    if (j < 0) j = daftar.length - 1;
    if (j >= daftar.length) j = 0;
    try {
      daftar[j].focus({ preventScroll: true });
    } catch (err) {}
  }

  function init() {
    bangun();
    document.addEventListener("contextmenu", onContextMenu);
    document.addEventListener("pointerdown", onDown, true);
    document.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerup", batalkanTahan, { passive: true });
    document.addEventListener("pointercancel", batalkanTahan, { passive: true });
    document.addEventListener("scroll", onScroll, true);
    document.addEventListener("click", onClickCapture, true);
    document.addEventListener("keydown", onKey, true);
    window.addEventListener("resize", tutup);
    window.addEventListener("hashchange", tutup);
    window.addEventListener("blur", tutup);
  }

  window.KonteksMenu = {
    buka: function (items, x, y) {
      buka(items || null, x == null ? 24 : x, y == null ? 24 : y, false);
    },
    daftar: function (kunci, fn) {
      if (kunci && typeof fn === "function") registry[kunci] = fn;
    },
    tutup: tutup,
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
