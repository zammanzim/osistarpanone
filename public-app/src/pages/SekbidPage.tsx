import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { getSekbid, type SekbidRow } from "@/api/home";
import { getFoto } from "@/lib/r2";

function SekbidCard({
  item,
  peran,
  nomor,
}: {
  item: SekbidRow;
  peran: "BPH" | "SEKBID";
  nomor: number;
}) {
  const no = String(nomor || item.urutan || 1).padStart(2, "0");
  const bg = item.foto ? getFoto(item.foto) : "";
  const [loaded, setLoaded] = React.useState(!bg);
  const [failed, setFailed] = React.useState(!bg);

  return (
    <article className={`sekbid-card${failed ? " tanpa-foto" : ""}`}>
      <div className="sekbid-title">
        <span className="sekbid-no">{no}</span>
        <span className="sekbid-label">{peran}</span>
        <h4 className="sekbid-nama">{item.nama}</h4>
      </div>
      <div className={`sekbid-foto${loaded ? " sudah-muat" : ""}`}>
        {!failed && bg ? (
          <>
            <img
              className="sekbid-img"
              src={encodeURI(bg)}
              alt={`Foto ${item.nama}`}
              loading="lazy"
              onLoad={() => setLoaded(true)}
              onError={() => {
                setFailed(true);
                setLoaded(true);
              }}
            />
            <span className="sekbid-foto-loading" aria-hidden="true">
              <span className="spinner" />
            </span>
          </>
        ) : (
          <span className="sekbid-foto-fallback">{no}</span>
        )}
      </div>
      <p className="sekbid-desc">{item.deskripsi || ""}</p>
    </article>
  );
}

export default function SekbidPage() {
  const query = useQuery<SekbidRow[]>({
    queryKey: ["sekbid"],
    queryFn: getSekbid,
    staleTime: 10 * 60_000,
  });

  const rows = query.data || [];
  const listBPH = rows.filter((s) => s.kategori === "BPH");
  const listSekbid = rows.filter((s) => s.kategori !== "BPH");

  return (
    <section className="view active" data-view="sekbid">
      <div className="wrap sekbid-wrap">
        <div className="sec-head">
          <div>
            <div className="sec-tag">Struktur Organisasi</div>
            <h2 className="sec-title">
              <span id="jumSekbid">{rows.length > 0 ? rows.length : "…"}</span>{" "}
              <span className="red">Seksi</span> Bidang
            </h2>
            <p className="sec-sub">
              Penggerak roda organisasi OSIS Tarpan One dalam mewujudkan visi dan aksi nyata sekolah.
            </p>
          </div>
        </div>

        <div id="sekbidList">
          {query.isLoading && rows.length === 0 ? (
            <div className="loading-block">
              <div className="spinner" />
              Memuat seksi bidang...
            </div>
          ) : query.isError && rows.length === 0 ? (
            <div className="loading-block">Gagal memuat data. Cek koneksi.</div>
          ) : (
            <>
              {listBPH.length > 0 && (
                <>
                  <div className="grup-label">
                    Badan Pengurus Harian <span className="chip-num">{listBPH.length}</span>
                  </div>
                  <div className="sekbid-list">
                    {listBPH.map((item, idx) => (
                      <SekbidCard key={item.id} item={item} peran="BPH" nomor={idx + 1} />
                    ))}
                  </div>
                </>
              )}

              {listSekbid.length > 0 && (
                <>
                  <div className="grup-label">
                    Seksi Bidang <span className="chip-num">{listSekbid.length}</span>
                  </div>
                  <div className="sekbid-list">
                    {listSekbid.map((item, idx) => (
                      <SekbidCard key={item.id} item={item} peran="SEKBID" nomor={idx + 1} />
                    ))}
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
