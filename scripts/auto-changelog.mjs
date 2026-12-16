#!/usr/bin/env node
// scripts/auto-changelog.mjs — Rilis otomatis entri ke tabel public.changelog Supabase.
// Zero-dependency (Node 20+ native fetch). Dipakai oleh .github/workflows/auto-changelog.yml
// atau lokal lewat `node scripts/auto-changelog.mjs --dry-run`.
//
// Aturan otomatis saat event `push` ke main:
//   - feat!: / BREAKING CHANGE  -> major
//   - feat:                     -> minor
//   - fix: / perf: / revert:    -> patch
//   - [changelog] / [release]   -> paksa masuk (default patch)
//   - [skip changelog] / chore: / docs: / style: / ci: / commit bebas -> skip aman (exit 0)
//
// Event `tag` (v*.*.*) & `workflow_dispatch` (manual di GitHub Actions) selalu jalan
// dengan range dari commit rilis terakhir di DB sampai HEAD.

import { execFileSync } from "node:child_process";
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");

const DEFAULT_SUPABASE_URL = "https://eefdfaqcccgpfthdidzp.supabase.co";
const ZERO_SHA = /^0+$/;
const CONVENTIONAL_RE =
  /^(?<kind>feat|fix|perf|refactor|chore|docs|style|test|ci|build|revert)(?:\((?<scope>[^)]+)\))?(?<bang>!)?:\s*(?<subject>.+)$/i;
const RELEASE_KINDS = new Set(["feat", "fix", "perf", "revert"]);
const SKIP_MARKER_RE = /\[(?:skip changelog|changelog skip)\]/i;
const FORCE_MARKER_RE = /\[(?:changelog|release)\]/i;
const BREAKING_RE = /^BREAKING[ -]CHANGE:/im;

const TAG_RULES = [
  { tag: "Beranda", re: /public-app\/src\/(?:pages\/HomePage|components\/home\/)/i },
  { tag: "Pengurus", re: /Pengurus/i },
  { tag: "Galeri", re: /Galeri/i },
  { tag: "Feed", re: /FeedPage|\/api\/feed|styles\/feed/i },
  { tag: "Arsip", re: /Arsip/i },
  { tag: "Aspirasi", re: /Aspirasi/i },
  { tag: "Lagu", re: /Musik|lagu|suara-musik/i },
  { tag: "Informasi", re: /Informasi/i },
  { tag: "Polling", re: /Polling/i },
  { tag: "Pengaturan", re: /Pengaturan/i },
  { tag: "Changelog", re: /Changelog|auto-changelog/i },
  { tag: "Absensi", re: /Absen/i },
  { tag: "QR", re: /(?:^|[\/_-])qr(?:[\/._-]|$)|Absen(?:si)?Qr/i },
  { tag: "Quiz", re: /Quiz|Tes/i },
  { tag: "Wawancara", re: /Wawancara/i },
  { tag: "Keuangan", re: /Keuangan|UangKas/i },
  { tag: "Tabungan", re: /Tabungan/i },
  { tag: "Kalender", re: /Kalender/i },
  { tag: "Agenda", re: /Agenda/i },
  { tag: "Program Kerja", re: /Program|Proker/i },
  { tag: "Notulensi", re: /Notulensi/i },
  { tag: "Dokumen", re: /Dokumen/i },
  { tag: "Poster", re: /Poster/i },
  { tag: "Anggota", re: /Anggota/i },
  { tag: "Profil", re: /Profil/i },
  { tag: "Dashboard", re: /Dashboard/i },
  { tag: "Super Admin", re: /SuperAdmin|AkunAkses|LogAktivitas|NotifikasiPage/i },
  { tag: "Auth", re: /AuthContext|LoginPage|auth/i },
  { tag: "PWA", re: /src\/sw\.ts|PwaUpdate|manifest|icons\/|vite-plugin-pwa/i },
  { tag: "Push", re: /worker\/|push|notif|fcm/i },
  { tag: "Media", re: /presign|MediaThumb|Lightbox|r2/i },
  { tag: "Database", re: /database\/migrations\//i },
  { tag: "Tema", re: /TemaPage|dark\.css|tokens\.css/i },
  { tag: "Navigasi", re: /BottomNav|Sidebar|TopNav|PublicShell|menu\.ts/i },
  { tag: "SEO", re: /sitemap\.xml|robots\.txt/i },
  { tag: "APK", re: /assetlinks\.json|apk|twa/i },
  { tag: "UI/UX", re: /styles\/|components\/osis\//i },
  { tag: "Infrastruktur", re: /\.github\/|scripts\/|vite\.config|package\.json/i },
];

function git(args, { allowFail = false } = {}) {
  try {
    return execFileSync("git", args, {
      cwd: REPO_ROOT,
      encoding: "utf8",
      maxBuffer: 10 * 1024 * 1024,
      stdio: ["ignore", "pipe", "pipe"],
    }).trimEnd();
  } catch (err) {
    if (allowFail) return "";
    const stderr = err?.stderr?.toString?.() || err?.message || String(err);
    throw new Error(`git ${args.join(" ")} gagal: ${stderr.trim()}`);
  }
}

function parseCliArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith("--")) continue;
    const eqIdx = token.indexOf("=");
    if (eqIdx !== -1) {
      out[token.slice(2, eqIdx)] = token.slice(eqIdx + 1);
    } else if (i + 1 < argv.length && !argv[i + 1].startsWith("--")) {
      out[token.slice(2)] = argv[i + 1];
      i += 1;
    } else {
      out[token.slice(2)] = "true";
    }
  }
  return out;
}

function parseBool(v) {
  return /^(1|true|yes|y)$/i.test(String(v || "").trim());
}

function parseSemver(ver) {
  const m = String(ver || "")
    .trim()
    .match(/^v?(\d+)\.(\d+)\.(\d+)/);
  if (!m) return [0, 0, 0];
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

function compareSemver(a, b) {
  const pa = parseSemver(a);
  const pb = parseSemver(b);
  if (pa[0] !== pb[0]) return pa[0] - pb[0];
  if (pa[1] !== pb[1]) return pa[1] - pb[1];
  return pa[2] - pb[2];
}

function compareRowDesc(a, b) {
  const cmp = compareSemver(b.versi, a.versi);
  if (cmp !== 0) return cmp;
  if (b.tanggal !== a.tanggal) return String(b.tanggal || "").localeCompare(String(a.tanggal || ""));
  return (Number(b.id) || 0) - (Number(a.id) || 0);
}

function bumpSemver(latestVersi, tipe) {
  const [x, y, z] = parseSemver(latestVersi || "v1.0.0");
  if (x === 0 && y === 0 && z === 0) {
    return tipe === "major" ? "v1.0.0" : tipe === "minor" ? "v1.1.0" : "v1.0.1";
  }
  if (tipe === "major") return `v${x + 1}.0.0`;
  if (tipe === "minor") return `v${x}.${y + 1}.0`;
  return `v${x}.${y}.${z + 1}`;
}

function normalizeVersi(v) {
  const clean = String(v || "").trim();
  if (!clean) return "";
  return clean.startsWith("v") ? clean : `v${clean}`;
}

function todayWib() {
  // Format YYYY-MM-DD sesuai zona waktu WIB (Asia/Jakarta, UTC+7)
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === "year")?.value;
  const m = parts.find((p) => p.type === "month")?.value;
  const d = parts.find((p) => p.type === "day")?.value;
  return `${y}-${m}-${d}`;
}

function capitalize(str) {
  const s = String(str || "").trim();
  if (!s) return "";
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function truncate(str, max) {
  const s = String(str || "").trim();
  if (s.length <= max) return s;
  return `${s.slice(0, Math.max(0, max - 1)).trimEnd()}…`;
}

function stripMarkers(str) {
  return String(str || "")
    .replace(SKIP_MARKER_RE, "")
    .replace(FORCE_MARKER_RE, "")
    .replace(/\s+/g, " ")
    .trim();
}

function readPublicAnonKeyFallback() {
  try {
    const cfgPath = path.join(REPO_ROOT, "public-app", "src", "lib", "config.ts");
    if (!existsSync(cfgPath)) return "";
    const raw = readFileSync(cfgPath, "utf8");
    const m = raw.match(/SUPABASE_ANON_KEY[\s\S]*?"(eyJ[^"]+)"/);
    return m ? m[1] : "";
  } catch {
    return "";
  }
}

function buildSupabaseHeaders(apiKey, extra = {}) {
  const headers = { apikey: apiKey, ...extra };
  // Kunci baru sb_secret_/sb_publishable_ bukan JWT, jangan taruh di Authorization Bearer.
  if (apiKey && !apiKey.startsWith("sb_")) {
    headers.Authorization = `Bearer ${apiKey}`;
  }
  return headers;
}

async function fetchChangelogRows(supabaseUrl, apiKey) {
  const url = `${supabaseUrl.replace(/\/+$/, "")}/rest/v1/changelog?select=id,versi,tanggal,komit&order=tanggal.desc,id.desc&limit=500`;
  const res = await fetch(url, {
    headers: buildSupabaseHeaders(apiKey, { Accept: "application/json" }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Gagal baca public.changelog (${res.status}): ${body.slice(0, 300)}`);
  }
  const rows = await res.json();
  if (!Array.isArray(rows)) return [];
  return rows.sort(compareRowDesc);
}

async function insertChangelogRow(supabaseUrl, serviceKey, payload) {
  const url = `${supabaseUrl.replace(/\/+$/, "")}/rest/v1/changelog`;
  const res = await fetch(url, {
    method: "POST",
    headers: buildSupabaseHeaders(serviceKey, {
      "Content-Type": "application/json",
      Accept: "application/json",
      Prefer: "return=representation",
    }),
    body: JSON.stringify(payload),
  });
  const text = await res.text().catch(() => "");
  if (!res.ok) {
    throw new Error(`Gagal insert public.changelog (${res.status}): ${text.slice(0, 400)}`);
  }
  try {
    const data = JSON.parse(text);
    return Array.isArray(data) ? data[0] : data;
  } catch {
    return payload;
  }
}

function commitExists(ref) {
  if (!ref || ZERO_SHA.test(ref)) return false;
  return Boolean(git(["rev-parse", "--verify", "--quiet", `${ref}^{commit}`], { allowFail: true }));
}

function isAncestor(maybeAncestor, descendant) {
  if (!commitExists(maybeAncestor) || !commitExists(descendant)) return false;
  try {
    execFileSync("git", ["merge-base", "--is-ancestor", maybeAncestor, descendant], {
      cwd: REPO_ROOT,
      stdio: "ignore",
    });
    return true;
  } catch {
    return false;
  }
}

function resolveFullSha(ref) {
  return git(["rev-parse", `${ref}^{commit}`], { allowFail: true });
}

function getCommits(fromSha, toSha) {
  const range = fromSha && commitExists(fromSha) && fromSha !== toSha ? `${fromSha}..${toSha}` : `${toSha}~1..${toSha}`;
  let raw = "";
  if (fromSha && commitExists(fromSha) && fromSha !== toSha) {
    raw = git(["log", "--no-merges", "--reverse", "--format=%H%x1f%h%x1f%s%x1f%b%x1e", range], {
      allowFail: true,
    });
  }
  if (!raw) {
    raw = git(["log", "-1", "--format=%H%x1f%h%x1f%s%x1f%b%x1e", toSha], { allowFail: true });
  }
  return raw
    .split("\x1e")
    .map((chunk) => chunk.trim())
    .filter(Boolean)
    .map((chunk) => {
      const [hash = "", shortHash = "", subject = "", body = ""] = chunk.split("\x1f");
      return analyzeCommit({
        hash: hash.trim(),
        shortHash: shortHash.trim(),
        subject: subject.trim(),
        body: body.trim(),
      });
    });
}

function analyzeCommit(commit) {
  const fullText = `${commit.subject}\n${commit.body}`;
  const skipped = SKIP_MARKER_RE.test(fullText);
  const forced = FORCE_MARKER_RE.test(fullText);
  const m = commit.subject.match(CONVENTIONAL_RE);

  const kind = m ? m.groups.kind.toLowerCase() : "";
  const commitScope = m && m.groups.scope ? m.groups.scope.trim().toLowerCase() : "";
  const isBreaking = Boolean((m && m.groups.bang) || BREAKING_RE.test(commit.body));
  const cleanSubject = stripMarkers(m ? m.groups.subject : commit.subject);
  const releaseWorthy =
    !skipped && (forced || isBreaking || (kind && RELEASE_KINDS.has(kind)));

  let bump = null;
  if (releaseWorthy) {
    if (isBreaking) bump = "major";
    else if (kind === "feat") bump = "minor";
    else bump = "patch";
  }

  return {
    ...commit,
    kind,
    commitScope,
    isBreaking,
    skipped,
    forced,
    releaseWorthy,
    bump,
    cleanSubject,
  };
}

function parseDiffStats(fromSha, toSha) {
  let shortstat = "";
  let namesRaw = "";
  if (fromSha && commitExists(fromSha) && fromSha !== toSha) {
    shortstat = git(["diff", "--shortstat", fromSha, toSha], { allowFail: true });
    namesRaw = git(["diff", "--name-only", fromSha, toSha], { allowFail: true });
  } else if (commitExists(`${toSha}~1`)) {
    shortstat = git(["diff", "--shortstat", `${toSha}~1`, toSha], { allowFail: true });
    namesRaw = git(["diff", "--name-only", `${toSha}~1`, toSha], { allowFail: true });
  } else {
    shortstat = git(["show", "--shortstat", "--format=", toSha], { allowFail: true });
    namesRaw = git(["show", "--name-only", "--format=", toSha], { allowFail: true });
  }

  const files = Number(shortstat.match(/(\d+)\s+files?\s+changed/i)?.[1] || 0);
  const tambah = Number(shortstat.match(/(\d+)\s+insertions?\(\+\)/i)?.[1] || 0);
  const kurang = Number(shortstat.match(/(\d+)\s+deletions?\(-\)/i)?.[1] || 0);
  const changedFiles = namesRaw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  return { files, tambah, kurang, changedFiles };
}

function inferScope(changedFiles, commits) {
  let hasPublik = false;
  let hasInternal = false;
  let hasSharedBackend = false;

  for (const file of changedFiles) {
    const f = file.replace(/\\/g, "/");
    if (f.startsWith("public-app/")) hasPublik = true;
    else if (f.startsWith("internal-app/")) hasInternal = true;
    else if (f.startsWith("worker/") || f.startsWith("database/")) hasSharedBackend = true;
  }

  if (hasPublik && hasInternal) return "keduanya";
  if (hasPublik && !hasInternal) return "publik";
  if (hasInternal && !hasPublik) return "internal";

  // Jika hanya menyentuh worker/database/scripts, cek hint dari scope commit dulu
  let scopePublik = false;
  let scopeInternal = false;
  for (const c of commits) {
    if (!c.commitScope) continue;
    if (/public|publik/.test(c.commitScope)) scopePublik = true;
    if (/internal|osis|apk|twa/.test(c.commitScope)) scopeInternal = true;
  }
  if (scopePublik && scopeInternal) return "keduanya";
  if (scopePublik) return "publik";
  if (scopeInternal) return "internal";

  return hasSharedBackend ? "keduanya" : "keduanya";
}

function inferTags(changedFiles, commits, tipe) {
  const counts = new Map();
  const bumpTag = (tag, weight = 1) => counts.set(tag, (counts.get(tag) || 0) + weight);

  for (const file of changedFiles) {
    for (const rule of TAG_RULES) {
      if (rule.re.test(file)) bumpTag(rule.tag, 1);
    }
  }
  if (commits.some((c) => c.kind === "perf")) bumpTag("Performa", 5);
  if (commits.some((c) => /keamanan|security|rls|rbac|xss|csrf/i.test(`${c.subject} ${c.body}`))) {
    bumpTag("Keamanan", 5);
  }
  if (counts.size === 0) {
    bumpTag(tipe === "patch" ? "UI/UX" : "Infrastruktur", 1);
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([tag]) => tag)
    .slice(0, 6);
}

function extractBodyBullets(commits) {
  const bullets = [];
  for (const c of commits) {
    if (!c.body) continue;
    for (const rawLine of c.body.split(/\r?\n/)) {
      const line = rawLine.trim();
      const m = line.match(/^[-*•]\s+(.+)$/);
      if (m) {
        const clean = stripMarkers(m[1]);
        if (clean && !/^co-authored-by:/i.test(clean)) bullets.push(capitalize(clean));
      }
    }
  }
  return bullets;
}

function buildMetadata({ commits, tagMessage, scope, tipe, overrides }) {
  const meaningful = commits.filter((c) => c.releaseWorthy);
  const pool = meaningful.length > 0 ? meaningful : commits;

  // Prioritaskan commit breaking > feat > lainnya (tie-break: commit terbaru lebih dulu)
  const rank = (c) => (c.isBreaking ? 3 : c.kind === "feat" ? 2 : c.kind === "perf" || c.kind === "fix" ? 1 : 0);
  const topCommit = [...pool].reverse().sort((a, b) => rank(b) - rank(a))[0] || pool[pool.length - 1];

  // Parse annotated tag message bila ada
  let tagTitle = "";
  let tagDesc = "";
  const tagBullets = [];
  if (tagMessage) {
    const lines = tagMessage.split(/\r?\n/).map((l) => l.trim());
    const nonEmpty = lines.filter(Boolean);
    if (nonEmpty.length > 0) {
      tagTitle = stripMarkers(nonEmpty[0]);
      const rest = nonEmpty.slice(1);
      const descLines = [];
      for (const l of rest) {
        const bm = l.match(/^[-*•]\s+(.+)$/);
        if (bm) tagBullets.push(capitalize(stripMarkers(bm[1])));
        else descLines.push(l);
      }
      tagDesc = descLines.join(" ").trim();
    }
  }

  let judul = overrides.judul || tagTitle;
  if (!judul) {
    if (pool.length === 1) {
      judul = capitalize(pool[0].cleanSubject || pool[0].subject);
    } else if (pool.length === 2) {
      const a = capitalize(pool[0].cleanSubject || pool[0].subject);
      const b = (pool[1].cleanSubject || pool[1].subject).trim();
      const combined = `${a} & ${b}`;
      judul = combined.length <= 105 ? combined : capitalize(topCommit.cleanSubject || topCommit.subject);
    } else {
      judul = capitalize(topCommit.cleanSubject || topCommit.subject);
    }
  }
  judul = truncate(judul || "Pembaruan aplikasi OSIS TARPAN ONE", 120);

  let sorotan = [];
  if (overrides.sorotan) {
    sorotan = overrides.sorotan
      .split(/\r?\n|\|/)
      .map((s) => s.trim().replace(/^[-*•]\s*/, ""))
      .filter(Boolean)
      .slice(0, 8);
  } else if (tagBullets.length > 0) {
    sorotan = tagBullets.slice(0, 8);
  } else {
    const bodyBullets = extractBodyBullets(pool);
    if (bodyBullets.length > 0) {
      sorotan = bodyBullets.slice(0, 8);
    } else {
      const seen = new Set();
      for (const c of pool) {
        const item = capitalize(c.cleanSubject || c.subject);
        if (item && !seen.has(item.toLowerCase())) {
          seen.add(item.toLowerCase());
          sorotan.push(item);
        }
      }
      sorotan = sorotan.slice(0, 8);
    }
  }

  let deskripsi = overrides.deskripsi || tagDesc;
  if (!deskripsi) {
    // Pakai paragraf body non-bullet dari commit utama kalau ada
    const bodyParagraphs = pool
      .map((c) =>
        c.body
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter((l) => l && !/^[-*•]\s+/.test(l) && !/^co-authored-by:/i.test(l) && !BREAKING_RE.test(l))
          .join(" ")
          .trim(),
      )
      .filter(Boolean);

    if (bodyParagraphs.length > 0) {
      deskripsi = bodyParagraphs.join(" ");
    } else {
      const targetLabel =
        scope === "publik"
          ? "situs publik osistarpanone.my.id"
          : scope === "internal"
            ? "Portal Internal OSIS (app.osistarpanone.my.id)"
            : "situs publik & Portal Internal OSIS";
      const jenisLabel =
        tipe === "major" ? "Rilis besar" : tipe === "minor" ? "Pembaruan fitur" : "Perbaikan";
      if (sorotan.length === 1) {
        deskripsi = `${jenisLabel} pada ${targetLabel}: ${sorotan[0]}.`;
      } else if (sorotan.length > 1) {
        const ringkas = sorotan.slice(0, 4).join("; ");
        deskripsi = `${jenisLabel} pada ${targetLabel} meliputi: ${ringkas}.`;
      } else {
        deskripsi = `${jenisLabel} pada ${targetLabel}.`;
      }
    }
  }
  deskripsi = truncate(deskripsi, 1000);

  return { judul, deskripsi, sorotan };
}

function writeStepSummary(markdown) {
  const summaryPath = process.env.GITHUB_STEP_SUMMARY;
  if (!summaryPath) return;
  try {
    appendFileSync(summaryPath, `${markdown}\n`, "utf8");
  } catch {
    // Abaikan kalau gagal tulis step summary
  }
}

async function main() {
  const cli = parseCliArgs(process.argv.slice(2));
  const dryRun = parseBool(cli["dry-run"] ?? process.env.DRY_RUN);
  const eventName = String(cli.mode || process.env.GITHUB_EVENT_NAME || "push").toLowerCase();
  const refType = String(process.env.GITHUB_REF_TYPE || "").toLowerCase();
  const refName = String(cli.tag || process.env.GITHUB_REF_NAME || "").trim();

  const isTagMode = eventName === "tag" || (eventName === "push" && refType === "tag") || Boolean(cli.tag);
  const isManualMode = eventName === "workflow_dispatch" || eventName === "manual";
  const mode = isTagMode ? "tag" : isManualMode ? "manual" : "push";

  const headSha = resolveFullSha(cli.to || process.env.AFTER_SHA || "HEAD");
  if (!headSha) {
    throw new Error("Tidak bisa membaca commit HEAD.");
  }
  const headShort = headSha.slice(0, 7);

  // 1. Untuk mode `push`, cek dulu apakah ada commit rilis SEBELUM menyentuh Supabase / secret.
  //    Dengan begitu push `chore:` / `docs:` / commit biasa langsung skip mulus (exit 0).
  const rawBefore = cli.from || process.env.BEFORE_SHA || "";
  const pushFromSha =
    rawBefore && !ZERO_SHA.test(rawBefore) && commitExists(rawBefore) && resolveFullSha(rawBefore) !== headSha
      ? resolveFullSha(rawBefore)
      : commitExists(`${headSha}~1`)
        ? resolveFullSha(`${headSha}~1`)
        : "";

  let commits = [];
  if (mode === "push") {
    commits = getCommits(pushFromSha, headSha);
    if (commits.length > 0 && commits.every((c) => c.skipped)) {
      const msg = `Skip auto-changelog: semua commit ditandai [skip changelog] (${headShort}).`;
      console.log(msg);
      writeStepSummary(`### Auto Changelog — Dilewati\n${msg}`);
      return;
    }
    const releaseCommits = commits.filter((c) => c.releaseWorthy);
    if (releaseCommits.length === 0) {
      const msg =
        `Skip auto-changelog: tidak ada commit rilis di push ini (${headShort}). ` +
        `Gunakan awalan \`feat:\`, \`fix:\`, \`perf:\`, \`feat!:\`, atau tag \`[changelog]\` untuk auto-rilis.`;
      console.log(msg);
      writeStepSummary(`### Auto Changelog — Dilewati\n${msg}`);
      return;
    }
  }

  // 2. Validasi koneksi Supabase
  const supabaseUrl = (process.env.SUPABASE_URL || DEFAULT_SUPABASE_URL).trim();
  const serviceKey = (
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SERVICE_KEY ||
    ""
  ).trim();

  if (!dryRun && !serviceKey) {
    throw new Error(
      "Secret Supabase belum diatur! Tambahkan `SUPABASE_SERVICE_ROLE_KEY` (atau `SUPABASE_SECRET_KEY`) " +
        "di GitHub Repo -> Settings -> Secrets and variables -> Actions.",
    );
  }

  const readKey = serviceKey || readPublicAnonKeyFallback();
  let existingRows = [];
  if (readKey) {
    existingRows = await fetchChangelogRows(supabaseUrl, readKey);
  }
  const latestRow = existingRows[0] || null;
  const latestVersi = cli.latest || latestRow?.versi || "v15.0.0";

  // 3. Tentukan range commit final:
  //    - mode tag & manual: dari commit rilis terakhir di DB -> HEAD
  //    - mode push: kalau ada commit di tengah batch yang sudah tercatat di DB, majukan fromSha agar tidak dihitung dobel
  let fromSha = pushFromSha;
  if (mode === "push" && latestRow?.komit && fromSha && isAncestor(fromSha, latestRow.komit) && isAncestor(latestRow.komit, headSha)) {
    const lastFull = resolveFullSha(latestRow.komit);
    if (lastFull && lastFull !== fromSha && lastFull !== headSha) {
      fromSha = lastFull;
      commits = getCommits(fromSha, headSha);
    }
  } else if (mode === "tag" || mode === "manual") {
    if (cli.from && commitExists(cli.from)) {
      fromSha = resolveFullSha(cli.from);
    } else if (mode === "tag" && refName) {
      const prevTag = git(["describe", "--tags", "--abbrev=0", "--match", "v*.*.*", `${refName}^`], {
        allowFail: true,
      });
      if (prevTag && commitExists(prevTag)) {
        fromSha = resolveFullSha(prevTag);
      } else if (latestRow?.komit && isAncestor(latestRow.komit, headSha)) {
        fromSha = resolveFullSha(latestRow.komit);
      }
    } else if (latestRow?.komit && isAncestor(latestRow.komit, headSha)) {
      const lastFull = resolveFullSha(latestRow.komit);
      if (lastFull && lastFull !== headSha) {
        fromSha = lastFull;
      }
    }
    commits = getCommits(fromSha, headSha);
  }

  // 4. Cek idempotensi di mode `push`: jangan duplikat kalau commit HEAD sudah tercatat
  if (mode === "push" && existingRows.some((r) => String(r.komit || "").trim().toLowerCase() === headShort.toLowerCase())) {
    const msg = `Skip auto-changelog: commit \`${headShort}\` sudah tercatat di public.changelog.`;
    console.log(msg);
    writeStepSummary(`### Auto Changelog — Sudah Tercatat\n${msg}`);
    return;
  }

  // 5. Tentukan tipe & versi
  const inputTipe = String(cli.tipe || process.env.INPUT_TIPE || "auto").trim().toLowerCase();
  const inputVersi = normalizeVersi(cli.versi || process.env.INPUT_VERSI || (mode === "tag" ? refName : ""));

  let tipe = "patch";
  if (inputTipe === "major" || inputTipe === "minor" || inputTipe === "patch") {
    tipe = inputTipe;
  } else if (mode === "tag" && inputVersi) {
    const [nx, ny] = parseSemver(inputVersi);
    const [lx, ly] = parseSemver(latestVersi);
    if (nx > lx) tipe = "major";
    else if (ny > ly) tipe = "minor";
    else tipe = "patch";
  } else {
    const bumps = commits.map((c) => c.bump).filter(Boolean);
    if (bumps.includes("major")) tipe = "major";
    else if (bumps.includes("minor")) tipe = "minor";
    else tipe = "patch";
  }

  const versi = inputVersi || bumpSemver(latestVersi, tipe);
  if (!/^v\d+\.\d+\.\d+/.test(versi)) {
    throw new Error(`Format versi tidak valid: "${versi}". Contoh yang benar: v15.1.0`);
  }

  // Guard khusus tag: lewati tag versi lebih kecil (misal tag rilis APK v2.x.x vs web v15.x.x)
  if (mode === "tag" && inputVersi && compareSemver(inputVersi, latestVersi) < 0) {
    const msg =
      `Skip auto-changelog: tag \`${inputVersi}\` lebih kecil dari versi terbaru di DB (\`${latestVersi}\`) — ` +
      `kemungkinan tag APK/non-web.`;
    console.log(msg);
    writeStepSummary(`### Auto Changelog — Tag Dilewati\n${msg}`);
    return;
  }

  // Cek idempotensi versi (kolom versi punya UNIQUE constraint)
  if (existingRows.some((r) => String(r.versi || "").trim() === versi)) {
    const msg = `Skip auto-changelog: versi \`${versi}\` sudah ada di public.changelog.`;
    console.log(msg);
    writeStepSummary(`### Auto Changelog — Versi Sudah Ada\n${msg}`);
    return;
  }

  // 6. Hitung diff stats, scope, tags, judul, deskripsi, sorotan
  const { files, tambah, kurang, changedFiles } = parseDiffStats(fromSha, headSha);

  const inputScope = String(cli.scope || process.env.INPUT_SCOPE || "auto").trim().toLowerCase();
  const scope =
    inputScope === "publik" || inputScope === "internal" || inputScope === "keduanya"
      ? inputScope
      : inferScope(changedFiles, commits);

  const inputTags = String(cli.tags || process.env.INPUT_TAGS || "").trim();
  const tags = inputTags
    ? inputTags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 8)
    : inferTags(changedFiles, commits, tipe);

  const tagMessage =
    mode === "tag" && refName ? git(["tag", "-l", "--format=%(contents)", refName], { allowFail: true }) : "";

  const { judul, deskripsi, sorotan } = buildMetadata({
    commits,
    tagMessage,
    scope,
    tipe,
    overrides: {
      judul: String(cli.judul || process.env.INPUT_JUDUL || "").trim(),
      deskripsi: String(cli.deskripsi || process.env.INPUT_DESKRIPSI || "").trim(),
      sorotan: String(cli.sorotan || process.env.INPUT_SOROTAN || "").trim(),
    },
  });

  const headSubject = git(["log", "-1", "--format=%s", headSha], { allowFail: true });
  const payload = {
    versi,
    tanggal: todayWib(),
    tipe,
    judul,
    deskripsi,
    komit: truncate(headShort, 64),
    pesan: truncate(headSubject, 200),
    files: Math.max(0, files),
    tambah: Math.max(0, tambah),
    kurang: Math.max(0, kurang),
    scope,
    tags,
    sorotan,
  };

  console.log("=== Auto Changelog Payload ===");
  console.log(JSON.stringify({ mode, latestVersi, from: fromSha?.slice(0, 7) || null, to: headShort, payload }, null, 2));

  if (dryRun) {
    console.log("[DRY RUN] Tidak menulis ke Supabase.");
    writeStepSummary(
      `### Auto Changelog — Dry Run (\`${payload.versi}\`)\n` +
        `- **Tipe:** \`${payload.tipe}\` | **Scope:** \`${payload.scope}\` | **Tanggal:** ${payload.tanggal}\n` +
        `- **Judul:** ${payload.judul}\n` +
        `- **Diff:** ${payload.files} file (+${payload.tambah} / -${payload.kurang})\n` +
        `- **Tags:** ${payload.tags.join(", ")}\n` +
        `- **Status:** Preview saja (tidak ditulis ke DB).`,
    );
    return;
  }

  const inserted = await insertChangelogRow(supabaseUrl, serviceKey, payload);
  console.log(`OK: Rilis ${payload.versi} berhasil dicatat (id: ${inserted?.id ?? "?"}).`);

  writeStepSummary(
    `### Auto Changelog — Rilis \`${payload.versi}\` Berhasil\n` +
      `| Field | Nilai |\n|---|---|\n` +
      `| ID | \`${inserted?.id ?? "-"}\` |\n` +
      `| Versi | \`${payload.versi}\` (${payload.tipe}) |\n` +
      `| Scope | \`${payload.scope}\` |\n` +
      `| Tanggal | ${payload.tanggal} |\n` +
      `| Judul | ${payload.judul} |\n` +
      `| Commit | \`${payload.komit}\` (${payload.files} file, +${payload.tambah} / -${payload.kurang}) |\n` +
      `| Tags | ${payload.tags.join(", ")} |\n\n` +
      `Cek live di [Changelog Publik](https://osistarpanone.my.id/changelog) atau [Changelog Internal](https://app.osistarpanone.my.id/changelog).`,
  );
}

main().catch((err) => {
  console.error("ERROR auto-changelog:", err?.message || err);
  process.exit(1);
});
