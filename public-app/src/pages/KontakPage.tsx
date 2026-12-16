import * as React from "react";
import { toast } from "sonner";
import { useSiteEdit } from "@/contexts/SiteEditContext";

interface SocialItemDef {
  id: string;
  name: string;
  icoClass: string;
  icon: string;
  urlKey: string;
  defaultUrl: string;
  handleKey: string;
  defaultHandle: string;
}

const SOCIAL_ITEMS: SocialItemDef[] = [
  {
    id: "ig",
    name: "Instagram",
    icoClass: "sc-ig",
    icon: "fa-brands fa-instagram",
    urlKey: "kontak_ig_url",
    defaultUrl: "https://instagram.com/osis_smktarpanone",
    handleKey: "kontak_ig_handle",
    defaultHandle: "@osis_smktarpanone",
  },
  {
    id: "tt",
    name: "TikTok",
    icoClass: "sc-tt",
    icon: "fa-brands fa-tiktok",
    urlKey: "kontak_tt_url",
    defaultUrl: "https://tiktok.com/@osis_tarpan",
    handleKey: "kontak_tt_handle",
    defaultHandle: "@osis_tarpan",
  },
  {
    id: "yt",
    name: "YouTube",
    icoClass: "sc-yt",
    icon: "fa-brands fa-youtube",
    urlKey: "kontak_yt_url",
    defaultUrl: "https://youtube.com/@osisrinyuhtarpanone",
    handleKey: "kontak_yt_handle",
    defaultHandle: "OSIS Rinyuh Tarpan One",
  },
  {
    id: "wa",
    name: "WhatsApp",
    icoClass: "sc-wa",
    icon: "fa-brands fa-whatsapp",
    urlKey: "kontak_wa_url",
    defaultUrl: "https://whatsapp.com/channel/0029VavIK3L5a23uXQChYz02",
    handleKey: "kontak_wa_handle",
    defaultHandle: "Saluran Resmi",
  },
  {
    id: "email",
    name: "E-Mail",
    icoClass: "sc-mail",
    icon: "fa-solid fa-envelope",
    urlKey: "kontak_email_url",
    defaultUrl: "mailto:osisrinyuh10@gmail.com",
    handleKey: "kontak_email_handle",
    defaultHandle: "osisrinyuh10@gmail.com",
  },
];

export default function KontakPage() {
  const { editMode, getText, saveText } = useSiteEdit();
  const [editing, setEditing] = React.useState<SocialItemDef | null>(null);
  const [urlVal, setUrlVal] = React.useState("");
  const [handleVal, setHandleVal] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  const openEdit = (item: SocialItemDef) => {
    setEditing(item);
    setUrlVal(getText(item.urlKey, item.defaultUrl));
    setHandleVal(getText(item.handleKey, item.defaultHandle));
  };

  const handleSave = async () => {
    if (!editing) return;
    const u = urlVal.trim();
    const h = handleVal.trim();
    if (!u || !h) {
      toast.error("URL & handle wajib diisi");
      return;
    }
    setSaving(true);
    try {
      await saveText(editing.urlKey, u);
      await saveText(editing.handleKey, h);
      setEditing(null);
    } catch {
      // toast handled in saveText
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="view active" data-view="kontak">
      <div className="wrap">
        <div className="sec-head">
          <div>
            <div className="sec-tag">Social Hub</div>
            <h2 className="sec-title">
              Mari <span className="red">Terhubung</span>
            </h2>
            <p className="sec-sub">
              Ikuti keseruan kegiatan OSIS lewat sosial media resmi kami!
            </p>
          </div>
        </div>

        <h3 className="social-title">
          <i className="fa-solid fa-share-nodes" /> Sosial Media Kami
        </h3>

        <div className="social-grid">
          {SOCIAL_ITEMS.map((item) => {
            const href = getText(item.urlKey, item.defaultUrl);
            const handle = getText(item.handleKey, item.defaultHandle);
            return (
              <a
                key={item.id}
                className="social-card"
                href={href}
                data-edit-href={item.urlKey}
                target="_blank"
                rel="noopener noreferrer"
                style={{ position: "relative" }}
                onClick={(e) => {
                  if (editMode) {
                    e.preventDefault();
                    e.stopPropagation();
                    openEdit(item);
                  }
                }}
              >
                <span className={`social-ico ${item.icoClass}`}>
                  <i className={item.icon} />
                </span>
                <span className="social-name">{item.name}</span>
                <span className="social-handle" data-edit-key={item.handleKey}>
                  {handle}
                </span>

                {editMode && (
                  <button
                    type="button"
                    className="photo-edit-btn social-edit-btn"
                    title="Edit kontak"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      openEdit(item);
                    }}
                  >
                    <i className="fa-solid fa-pen" />
                  </button>
                )}
              </a>
            );
          })}
        </div>
      </div>

      {editing && (
        <div
          className="prestasi-form-overlay active"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditing(null);
          }}
        >
          <div className="prestasi-form-box" style={{ maxWidth: 420 }}>
            <div
              className="form-head"
              style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}
            >
              <span>
                <i className="fa-solid fa-pen" /> Edit {editing.name}
              </span>
              <button type="button" className="icon-btn" onClick={() => setEditing(null)}>
                <i className="fa-solid fa-xmark" />
              </button>
            </div>

            <div className="field">
              <label>URL</label>
              <input
                type="text"
                className="admin-input"
                placeholder="https://..."
                value={urlVal}
                onChange={(e) => setUrlVal(e.target.value)}
              />
            </div>

            <div className="field">
              <label>Teks handle</label>
              <input
                type="text"
                className="admin-input"
                placeholder="@..."
                value={handleVal}
                onChange={(e) => setHandleVal(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") void handleSave();
                }}
              />
            </div>

            <div className="form-actions-row" style={{ marginTop: 14 }}>
              <button type="button" className="btn btn-white" onClick={() => setEditing(null)}>
                Batal
              </button>
              <button
                type="button"
                className="btn btn-red"
                disabled={saving}
                onClick={() => void handleSave()}
              >
                {saving ? (
                  <>
                    <i className="fa-solid fa-spinner fa-spin" /> Menyimpan...
                  </>
                ) : (
                  <>
                    <i className="fa-solid fa-check" /> Simpan
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
