import { OsisPrintHeader } from "@/components/osis/OsisPrintHeader";
import { formatRupiah } from "@/lib/utils";
import {
  raporStatusMeta,
  type RaporGlobalStats,
  type RaporMemberSummary,
} from "./rapor-helpers";

export interface RaporPrintReportProps {
  mode: "rekap" | "single" | null;
  windowLabel: string;
  angkatanNama?: string | null;
  singleMember: RaporMemberSummary | null;
  members: RaporMemberSummary[];
  stats: RaporGlobalStats;
}

export function RaporPrintReport({
  mode,
  windowLabel,
  angkatanNama,
  singleMember,
  members,
  stats,
}: RaporPrintReportProps) {
  if (!mode) return null;

  const tanggalCetak = new Date().toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <>
      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          #rapor-print-area,
          #rapor-print-area * { visibility: visible !important; }
          #rapor-print-area {
            display: block !important;
            position: absolute !important;
            inset: 0 !important;
            width: 100% !important;
            background: #ffffff !important;
            color: #111111 !important;
            padding: 20px !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
        }
      `}</style>

      <div id="rapor-print-area" className="hidden">
        <div
          style={{
            fontFamily: "Arial, Helvetica, sans-serif",
            color: "#111",
            maxWidth: "780px",
            margin: "0 auto",
            fontSize: "12px",
          }}
        >
          <OsisPrintHeader
            title={
              mode === "single"
                ? "RAPOR KEAKTIFAN PENGURUS"
                : "REKAP KEAKTIFAN PENGURUS"
            }
            lines={[windowLabel, angkatanNama || null]}
          />

          {mode === "single" && singleMember && (
            <>
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  marginBottom: "14px",
                }}
              >
                <tbody>
                  <tr>
                    <td style={{ padding: "4px 0", width: "140px" }}>
                      <strong>Nama Lengkap</strong>
                    </td>
                    <td style={{ padding: "4px 0" }}>: {singleMember.nama}</td>
                  </tr>
                  <tr>
                    <td style={{ padding: "4px 0" }}>
                      <strong>Jabatan</strong>
                    </td>
                    <td style={{ padding: "4px 0" }}>
                      : {singleMember.jabatan}
                    </td>
                  </tr>
                  <tr>
                    <td style={{ padding: "4px 0" }}>
                      <strong>Kelas / Periode</strong>
                    </td>
                    <td style={{ padding: "4px 0" }}>
                      : {singleMember.kelas}
                      {singleMember.tahun ? ` (${singleMember.tahun})` : ""}
                    </td>
                  </tr>
                  <tr>
                    <td style={{ padding: "4px 0" }}>
                      <strong>Skor / Status</strong>
                    </td>
                    <td style={{ padding: "4px 0" }}>
                      :{" "}
                      <strong>
                        {singleMember.skor !== null
                          ? `${singleMember.skor} / 100`
                          : "—"}
                      </strong>{" "}
                      ({raporStatusMeta(singleMember.status).label})
                    </td>
                  </tr>
                </tbody>
              </table>

              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  marginBottom: "16px",
                }}
              >
                <thead>
                  <tr style={{ background: "#f3f3f3" }}>
                    <th style={thStyle}>Pilar Penilaian</th>
                    <th style={thStyle}>Rincian</th>
                    <th style={{ ...thStyle, textAlign: "right" }}>Skor</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td style={tdStyle}>Kehadiran Rutin (35%)</td>
                    <td style={tdStyle}>
                      {singleMember.rutin.total > 0
                        ? `Hadir ${singleMember.rutin.hadir}, Izin ${singleMember.rutin.izin}, Sakit ${singleMember.rutin.sakit}, Alpha ${singleMember.rutin.alpha}`
                        : "Belum ada data"}
                    </td>
                    <td style={{ ...tdStyle, textAlign: "right" }}>
                      {singleMember.rutin.skor !== null
                        ? `${singleMember.rutin.skor}%`
                        : "—"}
                    </td>
                  </tr>
                  <tr>
                    <td style={tdStyle}>Kegiatan &amp; Panitia (25%)</td>
                    <td style={tdStyle}>
                      {singleMember.kegiatan.total > 0
                        ? `Hadir ${singleMember.kegiatan.hadir}, Izin ${singleMember.kegiatan.izin}, Sakit ${singleMember.kegiatan.sakit}, Alpha ${singleMember.kegiatan.alpha}`
                        : "Belum ada data"}
                    </td>
                    <td style={{ ...tdStyle, textAlign: "right" }}>
                      {singleMember.kegiatan.skor !== null
                        ? `${singleMember.kegiatan.skor}%`
                        : "—"}
                    </td>
                  </tr>
                  <tr>
                    <td style={tdStyle}>Kepatuhan Uang Kas (25%)</td>
                    <td style={tdStyle}>
                      {singleMember.kasProg &&
                      singleMember.kasProg.aktifKini > 0
                        ? `Lunas ${singleMember.kasProg.lunasKini}/${singleMember.kasProg.aktifKini} minggu · Tunggakan ${formatRupiah(singleMember.kasProg.tunggakanRp)}`
                        : "Belum ada tagihan"}
                    </td>
                    <td style={{ ...tdStyle, textAlign: "right" }}>
                      {singleMember.kasSkor !== null
                        ? `${singleMember.kasSkor}%`
                        : "—"}
                    </td>
                  </tr>
                  <tr>
                    <td style={tdStyle}>Kontribusi Dokumentasi (15%)</td>
                    <td style={tdStyle}>
                      {singleMember.agendaCount} agenda ·{" "}
                      {singleMember.notulensiCount} notulensi
                    </td>
                    <td style={{ ...tdStyle, textAlign: "right" }}>
                      {singleMember.kontribusiSkor !== null
                        ? singleMember.kontribusiSkor
                        : "—"}
                    </td>
                  </tr>
                </tbody>
              </table>

              {singleMember.catatan.length > 0 && (
                <div style={{ marginBottom: "24px" }}>
                  <strong>Catatan Pembinaan:</strong>
                  <ul style={{ margin: "6px 0 0 18px", padding: 0 }}>
                    {singleMember.catatan.map((c, idx) => (
                      <li key={idx} style={{ marginBottom: "3px" }}>
                        {c.teks}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}

          {mode === "rekap" && (
            <>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  marginBottom: "12px",
                  padding: "8px 10px",
                  border: "1px solid #bbb",
                  background: "#fafafa",
                }}
              >
                <span>
                  Total Pengurus: <strong>{stats.total}</strong>
                </span>
                <span>
                  Rata-rata Skor: <strong>{stats.avgSkor ?? "—"}</strong>
                </span>
                <span>
                  Aktif: <strong>{stats.aktif}</strong>
                </span>
                <span>
                  Cukup: <strong>{stats.cukup}</strong>
                </span>
                <span>
                  Perlu Perhatian: <strong>{stats.perhatian}</strong>
                </span>
              </div>

              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  marginBottom: "24px",
                  fontSize: "11px",
                }}
              >
                <thead>
                  <tr style={{ background: "#f3f3f3" }}>
                    <th style={thStyle}>Nama</th>
                    <th style={thStyle}>Jabatan</th>
                    <th style={thStyle}>Kelas</th>
                    <th style={{ ...thStyle, textAlign: "right" }}>Rutin</th>
                    <th style={{ ...thStyle, textAlign: "right" }}>Kegiatan</th>
                    <th style={{ ...thStyle, textAlign: "right" }}>Kas</th>
                    <th style={{ ...thStyle, textAlign: "right" }}>Kontr.</th>
                    <th style={{ ...thStyle, textAlign: "right" }}>Skor</th>
                    <th style={thStyle}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {members.map((m) => (
                    <tr key={m.key}>
                      <td style={tdStyle}>{m.nama}</td>
                      <td style={tdStyle}>{m.jabatan}</td>
                      <td style={tdStyle}>{m.kelas}</td>
                      <td style={{ ...tdStyle, textAlign: "right" }}>
                        {m.rutin.hadirPct !== null
                          ? `${m.rutin.hadirPct}%`
                          : "—"}
                      </td>
                      <td style={{ ...tdStyle, textAlign: "right" }}>
                        {m.kegiatan.hadirPct !== null
                          ? `${m.kegiatan.hadirPct}%`
                          : "—"}
                      </td>
                      <td style={{ ...tdStyle, textAlign: "right" }}>
                        {m.kasSkor !== null ? `${m.kasSkor}%` : "—"}
                      </td>
                      <td style={{ ...tdStyle, textAlign: "right" }}>
                        {m.kontribusiTotal}
                      </td>
                      <td style={{ ...tdStyle, textAlign: "right" }}>
                        <strong>{m.skor ?? "—"}</strong>
                      </td>
                      <td style={tdStyle}>
                        {raporStatusMeta(m.status).label}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}

          {/* Blok Tanda Tangan */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              marginTop: "28px",
              fontSize: "11.5px",
            }}
          >
            <div style={{ textAlign: "center", width: "220px" }}>
              <div>Mengetahui,</div>
              <div style={{ fontWeight: 700, marginBottom: "52px" }}>
                Pembina OSIS
              </div>
              <div style={{ borderTop: "1px solid #111", paddingTop: "4px" }}>
                ( ................................ )
              </div>
            </div>
            <div style={{ textAlign: "center", width: "220px" }}>
              <div>Cipatat, {tanggalCetak}</div>
              <div style={{ fontWeight: 700, marginBottom: "52px" }}>
                Ketua OSIS
              </div>
              <div style={{ borderTop: "1px solid #111", paddingTop: "4px" }}>
                ( ................................ )
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

const thStyle: React.CSSProperties = {
  border: "1px solid #222",
  padding: "6px 8px",
  textAlign: "left",
  fontWeight: 700,
};

const tdStyle: React.CSSProperties = {
  border: "1px solid #555",
  padding: "5px 8px",
};
