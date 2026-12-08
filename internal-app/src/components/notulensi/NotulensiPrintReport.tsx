import type { NotulensiRow } from "@/api/notulensi";
import { getFoto } from "@/lib/r2";
import {
  fmtTanggalPanjang,
  fmtTanggalPendek,
  fmtWaktu,
} from "./notulensi-helpers";

export const NOTULENSI_PRINT_CSS = `
  @media print {
    body * { visibility: hidden !important; }
    #notulensi-print-area,
    #notulensi-print-area * { visibility: visible !important; }
    #notulensi-print-area {
      display: block !important;
      position: absolute !important;
      inset: 0 !important;
      width: 100% !important;
      background: #ffffff !important;
      color: #111111 !important;
      padding: 20px !important;
    }
  }
`;

export interface NotulensiPrintReportProps {
  item: NotulensiRow;
  pesertaList: string[];
  statusLabel: string;
}

export function NotulensiPrintReport({
  item,
  pesertaList,
  statusLabel,
}: NotulensiPrintReportProps) {
  return (
    <div id="notulensi-print-area" className="hidden">
      <div
        style={{
          fontFamily: "Arial, Helvetica, sans-serif",
          color: "#111111",
          maxWidth: "740px",
          margin: "0 auto",
        }}
      >
        <div
          style={{
            textAlign: "center",
            borderBottom: "3px solid #111111",
            paddingBottom: "10px",
            marginBottom: "16px",
          }}
        >
          <div style={{ fontSize: "18px", fontWeight: 900 }}>
            OSIS TARPAN ONE
          </div>
          <div style={{ fontSize: "12px", marginTop: "2px" }}>
            SMK Taruna Harapan 1 Cipatat — Notulensi Rapat Resmi
          </div>
        </div>

        <h2 style={{ fontSize: "20px", fontWeight: 900, margin: "0 0 6px" }}>
          {item.judul || "Tanpa Judul"}
        </h2>
        <p
          style={{
            fontSize: "12px",
            color: "#333333",
            margin: "0 0 12px",
          }}
        >
          {fmtTanggalPanjang(item.tanggal)} ·{" "}
          {fmtWaktu(item.waktu_mulai, item.waktu_selesai)} ·{" "}
          {item.lokasi || "-"} · {item.divisi || "Umum"} · Status: {statusLabel}
        </p>
        <p style={{ fontSize: "12px", margin: "0 0 10px" }}>
          <strong>Pimpinan Rapat:</strong> {item.pimpinan || "-"}
          &nbsp;&nbsp;|&nbsp;&nbsp;
          <strong>Notulis:</strong> {item.notulis || "-"}
          &nbsp;&nbsp;|&nbsp;&nbsp;
          <strong>Peserta:</strong> {pesertaList.length} orang
        </p>

        {item.agenda_topik && (
          <div style={{ marginBottom: "12px" }}>
            <h4
              style={{ fontSize: "13px", fontWeight: 800, margin: "0 0 4px" }}
            >
              Agenda Pembahasan
            </h4>
            <p
              style={{ fontSize: "12.5px", whiteSpace: "pre-wrap", margin: 0 }}
            >
              {item.agenda_topik}
            </p>
          </div>
        )}

        {item.isi_pembahasan && (
          <div style={{ marginBottom: "12px" }}>
            <h4
              style={{ fontSize: "13px", fontWeight: 800, margin: "0 0 4px" }}
            >
              Hasil Pembahasan
            </h4>
            <p
              style={{ fontSize: "12.5px", whiteSpace: "pre-wrap", margin: 0 }}
            >
              {item.isi_pembahasan}
            </p>
          </div>
        )}

        {item.keputusan && (
          <div style={{ marginBottom: "12px" }}>
            <h4
              style={{ fontSize: "13px", fontWeight: 800, margin: "0 0 4px" }}
            >
              Keputusan Rapat
            </h4>
            <p
              style={{ fontSize: "12.5px", whiteSpace: "pre-wrap", margin: 0 }}
            >
              {item.keputusan}
            </p>
          </div>
        )}

        <div style={{ marginBottom: "12px" }}>
          <h4 style={{ fontSize: "13px", fontWeight: 800, margin: "0 0 6px" }}>
            Tindak Lanjut
          </h4>
          {item.tindak_lanjut.length > 0 ? (
            <table
              style={{
                width: "100%",
                borderCollapse: "collapse",
                fontSize: "12px",
              }}
            >
              <thead>
                <tr>
                  <th
                    style={{
                      border: "1px solid #222",
                      padding: "6px",
                      textAlign: "left",
                    }}
                  >
                    Tugas
                  </th>
                  <th
                    style={{
                      border: "1px solid #222",
                      padding: "6px",
                      textAlign: "left",
                    }}
                  >
                    PIC
                  </th>
                  <th
                    style={{
                      border: "1px solid #222",
                      padding: "6px",
                      textAlign: "left",
                    }}
                  >
                    Deadline
                  </th>
                  <th
                    style={{
                      border: "1px solid #222",
                      padding: "6px",
                      textAlign: "left",
                    }}
                  >
                    Status
                  </th>
                </tr>
              </thead>
              <tbody>
                {item.tindak_lanjut.map((t, i) => (
                  <tr key={i}>
                    <td style={{ border: "1px solid #222", padding: "6px" }}>
                      {t.tugas || "-"}
                    </td>
                    <td style={{ border: "1px solid #222", padding: "6px" }}>
                      {t.pic || "-"}
                    </td>
                    <td style={{ border: "1px solid #222", padding: "6px" }}>
                      {t.deadline ? fmtTanggalPendek(t.deadline) : "-"}
                    </td>
                    <td style={{ border: "1px solid #222", padding: "6px" }}>
                      {t.status === "selesai" ? "Selesai" : "Belum"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p style={{ fontSize: "12px", margin: 0 }}>
              Tidak ada tindak lanjut.
            </p>
          )}
        </div>

        {pesertaList.length > 0 && (
          <div style={{ marginBottom: "12px" }}>
            <h4
              style={{ fontSize: "13px", fontWeight: 800, margin: "0 0 4px" }}
            >
              Daftar Peserta ({pesertaList.length})
            </h4>
            <p style={{ fontSize: "12px", margin: 0 }}>
              {pesertaList.join(", ")}
            </p>
          </div>
        )}

        {item.lampiran.length > 0 && (
          <div style={{ marginBottom: "12px" }}>
            <h4
              style={{ fontSize: "13px", fontWeight: 800, margin: "0 0 6px" }}
            >
              Lampiran Foto
            </h4>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
              {item.lampiran.map((l, idx) => (
                <img
                  key={idx}
                  src={getFoto(l.path)}
                  alt={`Lampiran ${idx + 1}`}
                  style={{
                    width: "210px",
                    height: "150px",
                    objectFit: "cover",
                    border: "1px solid #222",
                  }}
                />
              ))}
            </div>
          </div>
        )}

        <p style={{ fontSize: "11px", color: "#555555", marginTop: "18px" }}>
          Dicetak {new Date().toLocaleString("id-ID")} dari Portal Internal OSIS
          TARPAN ONE.
        </p>
      </div>
    </div>
  );
}
