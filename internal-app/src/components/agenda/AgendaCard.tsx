import {
  Calendar,
  Copy,
  Eye,
  Images,
  MapPin,
  MoreVertical,
  Pencil,
  Trash2,
  User,
} from "lucide-react";
import { normalizeAgendaFotos, type AgendaRow } from "@/api/agenda";
import { getFoto, getThumb } from "@/lib/r2";
import { cn } from "@/lib/utils";
import { bindContextMenu, copyToClipboard } from "@/components/osis/OsisContextMenu";
import { fmtTanggalPendek, getSekbidIcon, getSekbidTone } from "./agenda-helpers";

export interface AgendaCardProps {
  item: AgendaRow;
  sekbidNama: string;
  kendali: boolean;
  kebabOpen: boolean;
  onToggleKebab: (id: number) => void;
  onCloseKebab: () => void;
  onOpenDetail: (item: AgendaRow, fotoIdx: number) => void;
  onEdit: (item: AgendaRow) => void;
  onRequestDelete: (item: AgendaRow) => void;
}

export function AgendaCard({
  item: a,
  sekbidNama: sbNama,
  kendali,
  kebabOpen,
  onToggleKebab,
  onCloseKebab,
  onOpenDetail,
  onEdit,
  onRequestDelete,
}: AgendaCardProps) {
  const fotos = normalizeAgendaFotos(a.fotos);
  const thumbs = fotos.slice(0, 3);
  const sisaFoto = fotos.length - 3;
  const stripCls =
    thumbs.length === 1 ? "n1" : thumbs.length === 2 ? "n2" : "n3";
  const SbIcon = getSekbidIcon(sbNama);
  const tone = getSekbidTone(a.sekbid_id);
  const pel = String(a.pengunggah || "").trim();
  const lok = String(a.lokasi || "").trim();

  return (
    <article
      onClick={() => onOpenDetail(a, 0)}
      {...bindContextMenu(() => ({
        title: a.judul || "Agenda OSIS",
        subtitle: `${sbNama}${lok ? ` · ${lok}` : ""}`,
        badge: "Agenda",
        items: [
          {
            label: "Lihat Detail",
            icon: Eye,
            tone: "blue",
            onSelect: () => onOpenDetail(a, 0),
          },
          {
            label: "Salin Judul",
            icon: Copy,
            onSelect: () =>
              copyToClipboard(a.judul || "", "Judul agenda disalin!"),
          },
          { type: "separator" },
          {
            label: "Edit Agenda",
            icon: Pencil,
            tone: "yellow",
            hidden: !kendali,
            onSelect: () => onEdit(a),
          },
          {
            label: "Hapus Agenda",
            icon: Trash2,
            danger: true,
            hidden: !kendali,
            onSelect: () => onRequestDelete(a),
          },
        ],
      }))}
      title="Klik untuk lihat detail"
      className={cn(
        "agenda-card",
        fotos.length > 0 && "punya-foto",
        kendali && "punya-kendali",
        kebabOpen && "kebab-open",
      )}
    >
      <div className="agenda-card-top">
        <span className={cn("agenda-sekbid-tag", tone)}>
          <SbIcon className="h-3 w-3 shrink-0" strokeWidth={2.5} />
          <span className="truncate">{sbNama}</span>
        </span>
      </div>

      <h4>{a.judul}</h4>

      {a.deskripsi && <p className="agenda-desk">{a.deskripsi}</p>}

      {thumbs.length > 0 && (
        <div className={cn("agenda-media-strip", stripCls)}>
          {thumbs.map((f, fi) => (
            <span
              key={`${a.id}-f-${fi}`}
              className="agenda-media-thumb"
              title="Klik untuk lihat foto"
              onClick={(e) => {
                e.stopPropagation();
                onOpenDetail(a, fi);
              }}
            >
              <img
                src={getThumb(f.path)}
                onError={(e) => {
                  const img = e.currentTarget;
                  if (!img.dataset.fb) {
                    img.dataset.fb = "1";
                    img.src = getFoto(f.path);
                  }
                }}
                alt={a.judul || "Foto agenda"}
                loading="lazy"
              />
              {fi === 2 && sisaFoto > 0 && (
                <span className="agenda-media-more">+{sisaFoto}</span>
              )}
            </span>
          ))}
        </div>
      )}

      <div className="agenda-card-foot">
        <div
          className="agenda-oleh"
          title={`Diunggah oleh ${pel || "Tanpa pengunggah"}`}
        >
          <User
            className="h-3.5 w-3.5 shrink-0 text-[var(--red)]"
            strokeWidth={2.6}
          />
          <span>{pel || "Tanpa pengunggah"}</span>
        </div>

        <div className="agenda-meta">
          {lok ? (
            <span className="a-chip lok" title={lok}>
              <MapPin
                className="h-3 w-3 shrink-0 text-[var(--green)]"
                strokeWidth={2.5}
              />
              <span>{lok}</span>
            </span>
          ) : (
            <span className="a-chip">
              <Calendar
                className="h-3 w-3 shrink-0 text-[var(--red)]"
                strokeWidth={2.5}
              />
              <span>{fmtTanggalPendek(a.tanggal)}</span>
            </span>
          )}
          {fotos.length > 0 && (
            <span className="a-chip foto-badge">
              <Images className="h-3 w-3 shrink-0" strokeWidth={2.5} />
              <span>{fotos.length}</span>
            </span>
          )}
        </div>
      </div>

      {/* Kebab Menu Animasi 90deg + Cascade Stagger */}
      {kendali && (
        <div
          className={cn("agenda-kebab", kebabOpen && "buka")}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            className="kb-btn"
            title="Aksi"
            aria-label="Aksi"
            aria-expanded={kebabOpen}
            onClick={() => onToggleKebab(a.id)}
          >
            <MoreVertical className="h-3.5 w-3.5" strokeWidth={2.6} />
          </button>
          <div className="kb-menu" role="menu">
            <button
              type="button"
              className="kb-item"
              role="menuitem"
              onClick={() => onEdit(a)}
            >
              <Pencil className="h-3.5 w-3.5" strokeWidth={2.5} />
              <span>Edit</span>
            </button>
            <button
              type="button"
              className="kb-item hapus"
              role="menuitem"
              onClick={() => {
                onCloseKebab();
                onRequestDelete(a);
              }}
            >
              <Trash2 className="h-3.5 w-3.5" strokeWidth={2.5} />
              <span>Hapus</span>
            </button>
          </div>
        </div>
      )}
    </article>
  );
}
