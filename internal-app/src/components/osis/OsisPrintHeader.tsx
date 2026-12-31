import logoOsisRaw from "@/assets/logo-osis.svg?raw";
import logoSekolahRaw from "@/assets/logo-sekolah.svg?raw";

function svgToDataUri(raw: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(raw)}`;
}

export const LOGO_OSIS_DATA_URI = svgToDataUri(logoOsisRaw);
export const LOGO_SEKOLAH_DATA_URI = svgToDataUri(logoSekolahRaw);

export const OSIS_PRINT_HEADER_CSS = `
  @media print {
    * {
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
  }
  .osis-kop {
    margin-bottom: 14px;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .osis-kop-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
  }
  .osis-kop-logo-osis {
    width: 70px;
    height: 70px;
    object-fit: contain;
    flex-shrink: 0;
  }
  .osis-kop-logo-sekolah {
    width: 74px;
    height: 74px;
    object-fit: contain;
    flex-shrink: 0;
  }
  .osis-kop-center {
    flex: 1;
    min-width: 0;
    text-align: center;
    color: #111111;
    line-height: 1.3;
  }
  .osis-kop-title {
    font-size: 17px;
    font-weight: 900;
    text-transform: uppercase;
    letter-spacing: 0.02em;
  }
  .osis-kop-org {
    font-size: 12.5px;
    font-weight: 800;
    letter-spacing: 0.02em;
    margin-top: 2px;
  }
  .osis-kop-school {
    font-size: 13px;
    font-weight: 900;
    letter-spacing: 0.02em;
  }
  .osis-kop-line {
    font-size: 11.5px;
    font-weight: 700;
    text-transform: uppercase;
    color: #222222;
    margin-top: 1px;
  }
  .osis-kop-rule {
    margin-top: 8px;
    border-top: 2.5px solid #111111;
    border-bottom: 1px solid #111111;
    height: 3px;
  }
`;

export interface OsisPrintHeaderProps {
  title: string;
  lines?: Array<string | null | undefined>;
}

export function OsisPrintHeader({ title, lines }: OsisPrintHeaderProps) {
  const cleanLines = (lines || [])
    .map((l) => (l || "").trim())
    .filter(Boolean);

  return (
    <div
      style={{
        marginBottom: "14px",
        WebkitPrintColorAdjust: "exact",
        printColorAdjust: "exact",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "14px",
        }}
      >
        <img
          src={LOGO_OSIS_DATA_URI}
          alt="Logo OSIS SMK Taruna Harapan 1 Cipatat"
          width={70}
          height={70}
          style={{
            width: "70px",
            height: "70px",
            objectFit: "contain",
            flexShrink: 0,
          }}
        />
        <div
          style={{
            flex: 1,
            minWidth: 0,
            textAlign: "center",
            color: "#111111",
            lineHeight: 1.3,
          }}
        >
          <div
            style={{
              fontSize: "17px",
              fontWeight: 900,
              textTransform: "uppercase",
              letterSpacing: "0.02em",
            }}
          >
            {title}
          </div>
          <div
            style={{
              fontSize: "12.5px",
              fontWeight: 800,
              letterSpacing: "0.02em",
              marginTop: "2px",
            }}
          >
            ORGANISASI SISWA INTRA SEKOLAH
          </div>
          <div
            style={{
              fontSize: "13px",
              fontWeight: 900,
              letterSpacing: "0.02em",
            }}
          >
            SMK TARUNA HARAPAN 1 CIPATAT
          </div>
          {cleanLines.map((line, i) => (
            <div
              key={i}
              style={{
                fontSize: "11.5px",
                fontWeight: 700,
                textTransform: "uppercase",
                color: "#222222",
                marginTop: "1px",
              }}
            >
              {line}
            </div>
          ))}
        </div>
        <img
          src={LOGO_SEKOLAH_DATA_URI}
          alt="Logo SMK Taruna Harapan 1 Cipatat"
          width={74}
          height={74}
          style={{
            width: "74px",
            height: "74px",
            objectFit: "contain",
            flexShrink: 0,
          }}
        />
      </div>
      <div
        style={{
          marginTop: "8px",
          borderTop: "2.5px solid #111111",
          borderBottom: "1px solid #111111",
          height: "3px",
        }}
      />
    </div>
  );
}

function escapeKopHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function renderOsisPrintHeaderHtml({
  title,
  lines,
}: OsisPrintHeaderProps): string {
  const cleanLines = (lines || [])
    .map((l) => (l || "").trim())
    .filter(Boolean);
  const linesHtml = cleanLines
    .map((line) => `<div class="osis-kop-line">${escapeKopHtml(line)}</div>`)
    .join("");

  return `<div class="osis-kop">
    <div class="osis-kop-row">
      <img class="osis-kop-logo-osis" src="${LOGO_OSIS_DATA_URI}" alt="Logo OSIS SMK Taruna Harapan 1 Cipatat" width="70" height="70">
      <div class="osis-kop-center">
        <div class="osis-kop-title">${escapeKopHtml(title)}</div>
        <div class="osis-kop-org">ORGANISASI SISWA INTRA SEKOLAH</div>
        <div class="osis-kop-school">SMK TARUNA HARAPAN 1 CIPATAT</div>
        ${linesHtml}
      </div>
      <img class="osis-kop-logo-sekolah" src="${LOGO_SEKOLAH_DATA_URI}" alt="Logo SMK Taruna Harapan 1 Cipatat" width="74" height="74">
    </div>
    <div class="osis-kop-rule"></div>
  </div>`;
}
