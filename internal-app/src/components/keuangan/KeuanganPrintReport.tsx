import type { KasDisplayItem } from "@/api/keuangan";
import { formatRupiah } from "@/lib/utils";
import { fmtTanggal, type KeuanganKpi } from "./keuangan-helpers";

export interface KeuanganPrintReportProps {
  periodeFilter: string;
  angkatanNama?: string | null;
  kpi: KeuanganKpi;
  items: KasDisplayItem[];
}

export function KeuanganPrintReport({
  periodeFilter,
  angkatanNama,
  kpi,
  items,
}: KeuanganPrintReportProps) {
  return (
    <>
      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          #keuangan-print-area,
          #keuangan-print-area * { visibility: visible !important; }
          #keuangan-print-area {
            display: block !important;
            position: absolute !important;
            inset: 0 !important;
            width: 100% !important;
            background: #ffffff !important;
            color: #111111 !important;
            padding: 18px !important;
          }
        }
      `}</style>

      <div id="keuangan-print-area" className="hidden">
        <div
          style={{
            fontFamily: "Arial, Helvetica, sans-serif",
            color: "#111",
            maxWidth: "740px",
            margin: "0 auto",
          }}
        >
          <div
            style={{
              textAlign: "center",
              borderBottom: "3px solid #111",
              paddingBottom: "10px",
              marginBottom: "14px",
            }}
          >
            <div style={{ fontSize: "18px", fontWeight: 900 }}>
              LAPORAN KEUANGAN OSIS
            </div>
            <div style={{ fontSize: "12px" }}>
              SMK Taruna Harapan 1 Cipatat —{" "}
              {periodeFilter ? `Periode ${periodeFilter}` : "Semua Periode"}
              {angkatanNama ? ` (${angkatanNama})` : ""}
            </div>
          </div>

          <table
            style={{ fontSize: "13px", marginBottom: "14px", width: "100%" }}
          >
            <tbody>
              <tr>
                <td>
                  Total Pemasukan (
                  {items.filter((t) => t.jenis === "masuk").length})
                </td>
                <td style={{ textAlign: "right", fontWeight: 700 }}>
                  {formatRupiah(kpi.masuk)}
                </td>
              </tr>
              <tr>
                <td>
                  Total Pengeluaran (
                  {items.filter((t) => t.jenis === "keluar").length})
                </td>
                <td style={{ textAlign: "right", fontWeight: 700 }}>
                  {formatRupiah(kpi.keluar)}
                </td>
              </tr>
              <tr>
                <td style={{ fontWeight: 900 }}>Saldo Akhir</td>
                <td style={{ textAlign: "right", fontWeight: 900 }}>
                  {formatRupiah(kpi.saldo)}
                </td>
              </tr>
            </tbody>
          </table>

          <table
            style={{
              width: "100%",
              fontSize: "12px",
              borderCollapse: "collapse",
            }}
          >
            <thead>
              <tr>
                <th
                  style={{
                    border: "1px solid #333",
                    padding: "6px",
                    textAlign: "left",
                  }}
                >
                  Tanggal
                </th>
                <th
                  style={{
                    border: "1px solid #333",
                    padding: "6px",
                    textAlign: "left",
                  }}
                >
                  Keterangan
                </th>
                <th
                  style={{
                    border: "1px solid #333",
                    padding: "6px",
                    textAlign: "left",
                  }}
                >
                  Jenis
                </th>
                <th
                  style={{
                    border: "1px solid #333",
                    padding: "6px",
                    textAlign: "left",
                  }}
                >
                  Kategori
                </th>
                <th
                  style={{
                    border: "1px solid #333",
                    padding: "6px",
                    textAlign: "right",
                  }}
                >
                  Nominal
                </th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    style={{
                      border: "1px solid #333",
                      padding: "8px",
                      textAlign: "center",
                    }}
                  >
                    Tidak ada transaksi.
                  </td>
                </tr>
              ) : (
                items.map((t) => (
                  <tr key={String(t.id)}>
                    <td style={{ border: "1px solid #333", padding: "6px" }}>
                      {fmtTanggal(t.tanggal)}
                    </td>
                    <td style={{ border: "1px solid #333", padding: "6px" }}>
                      {t.keterangan || "-"}
                    </td>
                    <td style={{ border: "1px solid #333", padding: "6px" }}>
                      {t.jenis === "masuk" ? "Masuk" : "Keluar"}
                    </td>
                    <td style={{ border: "1px solid #333", padding: "6px" }}>
                      {t.kategori || "-"}
                    </td>
                    <td
                      style={{
                        border: "1px solid #333",
                        padding: "6px",
                        textAlign: "right",
                      }}
                    >
                      {t.jenis === "masuk" ? "+" : "-"}
                      {formatRupiah(t.nominal)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>

          <p style={{ fontSize: "11px", color: "#555", marginTop: "12px" }}>
            Dicetak {new Date().toLocaleString("id-ID")} dari Portal Internal
            OSIS Tarpan One.
          </p>
        </div>
      </div>
    </>
  );
}
