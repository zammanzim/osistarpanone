import {
  isTabunganKeluar,
  type TabunganPersonGroup,
} from "@/api/tabungan";
import { formatRupiah } from "@/lib/utils";
import { fmtTanggalPendek } from "./tabungan-helpers";

export interface TabunganPrintReportProps {
  printGroup: TabunganPersonGroup | null;
}

export function TabunganPrintReport({ printGroup }: TabunganPrintReportProps) {
  return (
    <>
      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          #tabungan-print-area,
          #tabungan-print-area * { visibility: visible !important; }
          #tabungan-print-area {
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

      {/* Hidden Printable Per-Person Statement */}
      <div id="tabungan-print-area" className="hidden">
        {printGroup &&
          (() => {
            const masukRows = printGroup.rows.filter(
              (r) => !isTabunganKeluar(r),
            );
            const keluarRows = printGroup.rows.filter((r) =>
              isTabunganKeluar(r),
            );
            const masukSum = masukRows.reduce(
              (a, r) => a + (Number(r.nominal) || 0),
              0,
            );
            const keluarSum = keluarRows.reduce(
              (a, r) => a + (Number(r.nominal) || 0),
              0,
            );
            return (
              <div
                style={{
                  fontFamily: "Arial, Helvetica, sans-serif",
                  color: "#111",
                  maxWidth: "700px",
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
                    TABUNGAN PENGURUS OSIS
                  </div>
                  <div style={{ fontSize: "12px" }}>
                    SMK Taruna Harapan 1 Cipatat — {printGroup.nama}
                  </div>
                </div>
                <table
                  style={{
                    fontSize: "13px",
                    marginBottom: "12px",
                    width: "100%",
                  }}
                >
                  <tbody>
                    <tr>
                      <td>Total Setoran ({masukRows.length})</td>
                      <td style={{ textAlign: "right", fontWeight: 700 }}>
                        {formatRupiah(masukSum)}
                      </td>
                    </tr>
                    <tr>
                      <td>Total Penarikan ({keluarRows.length})</td>
                      <td style={{ textAlign: "right", fontWeight: 700 }}>
                        {formatRupiah(keluarSum)}
                      </td>
                    </tr>
                    <tr>
                      <td style={{ fontWeight: 900 }}>Saldo Akhir</td>
                      <td style={{ textAlign: "right", fontWeight: 900 }}>
                        {formatRupiah(printGroup.total)}
                      </td>
                    </tr>
                    <tr>
                      <td>Verifikasi Ceklis</td>
                      <td style={{ textAlign: "right" }}>
                        {printGroup.sudah}/{printGroup.rows.length} sudah
                        diceklis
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
                      <th style={{ border: "1px solid #333", padding: "6px" }}>
                        No
                      </th>
                      <th style={{ border: "1px solid #333", padding: "6px" }}>
                        Ceklis
                      </th>
                      <th style={{ border: "1px solid #333", padding: "6px" }}>
                        Tanggal
                      </th>
                      <th
                        style={{
                          border: "1px solid #333",
                          padding: "6px",
                          textAlign: "right",
                        }}
                      >
                        Setoran
                      </th>
                      <th
                        style={{
                          border: "1px solid #333",
                          padding: "6px",
                          textAlign: "right",
                        }}
                      >
                        Penarikan
                      </th>
                      <th
                        style={{
                          border: "1px solid #333",
                          padding: "6px",
                          textAlign: "right",
                        }}
                      >
                        Saldo Jalan
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {printGroup.rows.map((r, i) => (
                      <tr key={r.id}>
                        <td style={{ border: "1px solid #333", padding: "6px" }}>
                          {i + 1}
                        </td>
                        <td style={{ border: "1px solid #333", padding: "6px" }}>
                          {r.cek ? "Sudah" : "Belum"}
                        </td>
                        <td style={{ border: "1px solid #333", padding: "6px" }}>
                          {fmtTanggalPendek(r.tanggal)}
                        </td>
                        <td
                          style={{
                            border: "1px solid #333",
                            padding: "6px",
                            textAlign: "right",
                          }}
                        >
                          {isTabunganKeluar(r) ? "-" : formatRupiah(r.nominal)}
                        </td>
                        <td
                          style={{
                            border: "1px solid #333",
                            padding: "6px",
                            textAlign: "right",
                          }}
                        >
                          {isTabunganKeluar(r) ? formatRupiah(r.nominal) : "-"}
                        </td>
                        <td
                          style={{
                            border: "1px solid #333",
                            padding: "6px",
                            textAlign: "right",
                          }}
                        >
                          {formatRupiah(r._total)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p
                  style={{ fontSize: "11px", color: "#555", marginTop: "12px" }}
                >
                  Dicetak {new Date().toLocaleString("id-ID")} dari Portal
                  Internal OSIS Tarpan One.
                </p>
              </div>
            );
          })()}
      </div>
    </>
  );
}
