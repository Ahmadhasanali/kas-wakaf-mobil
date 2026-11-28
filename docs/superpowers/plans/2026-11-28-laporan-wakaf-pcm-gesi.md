# Laporan Wakaf PCM Gesi Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a static, mobile-first report website for the PCM Gesi multipurpose vehicle waqf that reads public Google Sheet data at runtime and runs in Docker.

**Architecture:** Vanilla HTML/CSS/JS single page. `data.js` holds pure parsing/computation functions tested with Node's built-in test runner; `app.js` fetches the public Sheet CSV and renders the UI; Nginx serves the static files from a Docker container.

**Tech Stack:** HTML, CSS, vanilla JavaScript (ES2020), Node.js built-in test runner (`node --test`), Docker + Nginx.

## Global Constraints

- Only rows with `Status = Lunas` are counted and displayed.
- `Total Terkumpul = Total Pemasukan Lunas - Total Pengeluaran Lunas`.
- Target dana is `Rp 250.000.000` (`250000000`).
- No backend, no admin panel, no database, no build step.
- Data is fetched in the browser from the public Google Sheet CSV at runtime.
- Currency format: `Rp 1.250.000`; date format: `25 Nov 2026`.
- Mobile-first, high-contrast, readable for elderly users.
- Docker serves the site on host port `8080`.
- No npm runtime dependencies; tests use only Node built-ins.

---

### Task 1: Scaffold project, docs, config, and QRIS asset

**Files:**
- Create: `.gitignore`
- Create: `config.js`
- Move: `Qris-KL GESI.jpeg` → `assets/qris-kl-gesi.jpeg`
- Commit: `docs/superpowers/specs/2026-11-28-laporan-wakaf-pcm-gesi-design.md`
- Commit: `docs/superpowers/plans/2026-11-28-laporan-wakaf-pcm-gesi.md`

**Interfaces:**
- Consumes: none.
- Produces: `window.WAKAF_CONFIG` with `sheetCsvUrl`, `targetDana`, `bankAccounts`, `qrisImagePath`, `title`, `footerNote`.

- [x] **Step 1: Initialize git and move the QRIS asset**

```bash
cd /home/ali/Documents/Work/PCM/kas-wakaf-mobil
git init
mkdir -p assets
mv "Qris-KL GESI.jpeg" "assets/qris-kl-gesi.jpeg"
```

- [x] **Step 2: Create `.gitignore`**

```gitignore
.DS_Store
node_modules/
*.log
```

- [x] **Step 3: Create `config.js`**

```js
window.WAKAF_CONFIG = {
  sheetCsvUrl:
    "https://docs.google.com/spreadsheets/d/1sGMoepOFVt7FFW2C3ZF4OiSQi6ny3C-yk3Dve5Q_69Y/export?format=csv&gid=0",
  targetDana: 250000000,
  bankAccounts: [
    { bank: "BSI", number: "6156412220", holder: "Lazismu KL Gesi" },
    { bank: "Bank Jateng Syariah", number: "6042048951", holder: "KL Gesi Lazismu Sragen" },
    { bank: "BRI", number: "032501121822501", holder: "Mujiyono" },
  ],
  qrisImagePath: "assets/qris-kl-gesi.jpeg",
  title: "Laporan Wakaf Mobil Serbaguna PCM Gesi",
  footerNote:
    "Data diambil dari Google Spreadsheet, hanya menampilkan transaksi berstatus Lunas.",
};
```

- [x] **Step 4: Verify the asset and config syntax**

```bash
test -f "assets/qris-kl-gesi.jpeg" && echo "QRIS OK"
node --check config.js && echo "config OK"
```

Expected output:

```text
QRIS OK
config OK
```

- [x] **Step 5: Commit**

```bash
git add .gitignore config.js assets/qris-kl-gesi.jpeg docs/superpowers/specs docs/superpowers/plans
git commit -m "chore: scaffold project config, docs, and QRIS asset"
```

---

### Task 2: Data module (parsing, computation, tests)

**Files:**
- Create: `data.js`
- Create: `tests/data.test.js`

**Interfaces:**
- Consumes: none.
- Produces: `data.js` exposes `parseCsv`, `parseAmount`, `normalizeName`, `parseDate`, `formatDateId`, `formatRupiah`, `findHeaderRow`, `buildDataset` via `module.exports` in Node and `window.WakafData` in the browser.
- Produces `Dataset` shape:
  ```ts
  {
    totalMasuk: number;
    totalKeluar: number;
    totalTerkumpul: number;
    targetDana: number;
    progressPercent: number;
    sisaTarget: number;
    pewakafCount: number;
    leaderboard: Array<{ name: string; total: number }>;
    history: Array<{
      dateLabel: string;
      name: string;
      categoryLabel: "Masuk" | "Keluar";
      amount: number;
      isIncome: boolean;
      sortKey: number;
      originalIndex: number;
    }>;
  }
  ```

- [x] **Step 1: Create the failing utility tests**

Create `tests/data.test.js` with:

```js
const test = require("node:test");
const assert = require("node:assert/strict");

const {
  parseCsv,
  parseAmount,
  normalizeName,
  parseDate,
  formatDateId,
  formatRupiah,
} = require("../data.js");

test("parseCsv handles quoted commas, escaped quotes, CRLF, and a leading BOM", () => {
  const csv = '\uFEFFa,b,c\r\n"1,000","He said ""hi""",3\r\n';
  assert.deepEqual(parseCsv(csv), [
    ["a", "b", "c"],
    ["1,000", 'He said "hi"', "3"],
  ]);
});

test("parseAmount extracts digits from rupiah-formatted values", () => {
  assert.equal(parseAmount("Rp1,250,000"), 1250000);
  assert.equal(parseAmount("Rp 200.000"), 200000);
  assert.equal(parseAmount(""), 0);
  assert.equal(parseAmount("bukan angka"), 0);
});

test("normalizeName trims and collapses whitespace", () => {
  assert.equal(normalizeName("  Prof   Dr  Bambang  "), "Prof Dr Bambang");
  assert.equal(normalizeName(null), "");
});

test("parseDate reads MM/DD/YYYY and ISO dates, rejecting invalid dates", () => {
  const usDate = parseDate("11/25/2026");
  assert.ok(usDate instanceof Date);
  assert.equal(usDate.getFullYear(), 2026);
  assert.equal(usDate.getMonth(), 10);
  assert.equal(usDate.getDate(), 25);

  const isoDate = parseDate("2026-11-25");
  assert.equal(isoDate.getDate(), 25);

  assert.equal(parseDate("13/45/2026"), null);
  assert.equal(parseDate(""), null);
});

test("formatDateId renders Indonesian short month names", () => {
  assert.equal(formatDateId(new Date(2026, 10, 25)), "25 Nov 2026");
});

test("formatRupiah renders dot-separated rupiah amounts", () => {
  assert.equal(formatRupiah(1250000), "Rp 1.250.000");
  assert.equal(formatRupiah(0), "Rp 0");
  assert.equal(formatRupiah(-50000), "-Rp 50.000");
});
```

- [x] **Step 2: Run the tests to confirm they fail**

```bash
node --test tests/data.test.js
```

Expected: FAIL with `Cannot find module '../data.js'`.

- [x] **Step 3: Create `data.js` with the utility functions**

```js
(function (global) {
  "use strict";

  const MONTHS_ID = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

  function parseCsv(text) {
    const source = String(text == null ? "" : text).replace(/^\uFEFF/, "");
    const rows = [];
    let row = [];
    let field = "";
    let inQuotes = false;

    for (let i = 0; i < source.length; i += 1) {
      const ch = source[i];
      if (inQuotes) {
        if (ch === '"') {
          if (source[i + 1] === '"') {
            field += '"';
            i += 1;
          } else {
            inQuotes = false;
          }
        } else {
          field += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        row.push(field);
        field = "";
      } else if (ch === "\n") {
        row.push(field);
        rows.push(row);
        row = [];
        field = "";
      } else if (ch !== "\r") {
        field += ch;
      }
    }

    if (field !== "" || row.length > 0) {
      row.push(field);
      rows.push(row);
    }

    return rows;
  }

  function parseAmount(value) {
    const digits = String(value == null ? "" : value).replace(/[^\d]/g, "");
    if (digits === "") return 0;
    const amount = Number.parseInt(digits, 10);
    return Number.isFinite(amount) ? amount : 0;
  }

  function normalizeName(value) {
    return String(value == null ? "" : value).trim().replace(/\s+/g, " ");
  }

  function parseDate(value) {
    const raw = String(value == null ? "" : value).trim();

    let match = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (match) {
      const month = Number.parseInt(match[1], 10);
      const day = Number.parseInt(match[2], 10);
      const year = Number.parseInt(match[3], 10);
      const date = new Date(year, month - 1, day);
      if (date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day) {
        return date;
      }
      return null;
    }

    match = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (match) {
      const year = Number.parseInt(match[1], 10);
      const month = Number.parseInt(match[2], 10);
      const day = Number.parseInt(match[3], 10);
      const date = new Date(year, month - 1, day);
      if (date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day) {
        return date;
      }
    }

    return null;
  }

  function formatDateId(date) {
    if (!(date instanceof Date) || Number.isNaN(date.getTime())) return "";
    return `${date.getDate()} ${MONTHS_ID[date.getMonth()]} ${date.getFullYear()}`;
  }

  function formatRupiah(value) {
    const amount = Math.round(Number(value) || 0);
    const sign = amount < 0 ? "-" : "";
    const digits = String(Math.abs(amount)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return `${sign}Rp ${digits}`;
  }

  const api = {
    parseCsv,
    parseAmount,
    normalizeName,
    parseDate,
    formatDateId,
    formatRupiah,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    global.WakafData = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
```

- [x] **Step 4: Run the utility tests**

```bash
node --test tests/data.test.js
```

Expected: PASS for all 6 tests.

- [x] **Step 5: Add the failing dataset tests**

Append to `tests/data.test.js`:

```js
const { findHeaderRow, buildDataset } = require("../data.js");

const fixtureRows = [
  ["", "PELACAK KEUANGAN & ANGGARAN", "", "", "", "", "", "", "", ""],
  ["", "", "", "", "", "", "", "", "", ""],
  ["", "Tanggal", "Kategori", "Nama / Deskripsi", "Jumlah", "Harga Satuan", "Total Harga", "Status", "Penanggung Jawab", "Alamat"],
  ["", "11/15/2026", "Pemasukan", "Ahmad", "1", "Rp100,000", "Rp100,000", "Lunas", "", ""],
  ["", "11/16/2026", "Pemasukan", "Ahmad", "1", "Rp200,000", "Rp200,000", "Lunas", "", ""],
  ["", "11/17/2026", "Pemasukan", "Budi", "1", "Rp500,000", "Rp500,000", "Belum Lunas", "", ""],
  ["", "11/18/2026", "Pengeluaran", "Administrasi", "1", "Rp50,000", "Rp50,000", "Lunas", "", ""],
  ["", "11/19/2026", "Pemasukan", "", "1", "Rp100,000", "Rp100,000", "Lunas", "", ""],
  ["", "", "", "", "", "", "", "", "", ""],
  ["", "Total Lunas", "", "", "", "", "Rp300,000", "", "", ""],
];

test("findHeaderRow finds the transaction header row", () => {
  assert.equal(findHeaderRow(fixtureRows), 2);
  assert.equal(findHeaderRow([["no", "header"]]), -1);
});

test("buildDataset counts only Lunas rows and builds leaderboard/history", () => {
  const dataset = buildDataset(fixtureRows, { targetDana: 1000000 });

  assert.equal(dataset.totalMasuk, 400000);
  assert.equal(dataset.totalKeluar, 50000);
  assert.equal(dataset.totalTerkumpul, 350000);
  assert.equal(dataset.targetDana, 1000000);
  assert.equal(dataset.progressPercent, 35);
  assert.equal(dataset.sisaTarget, 650000);
  assert.equal(dataset.pewakafCount, 2);

  assert.deepEqual(dataset.leaderboard, [
    { name: "Ahmad", total: 300000 },
    { name: "Tanpa Nama", total: 100000 },
  ]);

  assert.equal(dataset.history.length, 4);
  assert.equal(dataset.history[0].name, "Tanpa Nama");
  assert.equal(dataset.history[0].dateLabel, "19 Nov 2026");
  assert.equal(dataset.history[0].categoryLabel, "Masuk");
  assert.equal(dataset.history[0].isIncome, true);
  assert.ok(dataset.history.every((row) => row.name !== "Budi"));
  assert.ok(dataset.history.some((row) => row.categoryLabel === "Keluar" && row.amount === 50000));
});

test("buildDataset throws when required headers are missing", () => {
  assert.throws(
    () => buildDataset([["Tanggal", "Kategori"]], { targetDana: 1000000 }),
    /Header transaksi tidak ditemukan/
  );
});
```

- [x] **Step 6: Run the tests to confirm the dataset tests fail**

```bash
node --test tests/data.test.js
```

Expected: FAIL because `findHeaderRow` and `buildDataset` are not exported yet.

- [x] **Step 7: Add `findHeaderRow` and `buildDataset` to `data.js`**

Insert these functions **before** the `const api = {` line in `data.js`:

```js
  function findHeaderRow(rows) {
    for (let i = 0; i < rows.length; i += 1) {
      const cells = rows[i].map((cell) => String(cell || "").trim().toLowerCase());
      if (
        cells.includes("tanggal") &&
        cells.includes("kategori") &&
        cells.includes("total harga") &&
        cells.includes("status")
      ) {
        return i;
      }
    }
    return -1;
  }

  function columnIndex(header, name) {
    const target = name.toLowerCase();
    return header.findIndex((cell) => String(cell || "").trim().toLowerCase() === target);
  }

  function buildDataset(rows, options) {
    const opts = options || {};
    const targetDana = Number(opts.targetDana) || 0;
    const headerRowIndex = findHeaderRow(rows);

    if (headerRowIndex === -1) {
      throw new Error("Header transaksi tidak ditemukan pada data spreadsheet.");
    }

    const header = rows[headerRowIndex];
    const dateIndex = columnIndex(header, "Tanggal");
    const categoryIndex = columnIndex(header, "Kategori");
    const nameIndex = columnIndex(header, "Nama / Deskripsi");
    const totalIndex = columnIndex(header, "Total Harga");
    const statusIndex = columnIndex(header, "Status");

    if ([dateIndex, categoryIndex, nameIndex, totalIndex, statusIndex].some((index) => index === -1)) {
      throw new Error("Kolom wajib pada spreadsheet tidak lengkap.");
    }

    let totalMasuk = 0;
    let totalKeluar = 0;
    const leaderboardMap = new Map();
    const history = [];

    for (let i = headerRowIndex + 1; i < rows.length; i += 1) {
      const row = rows[i];
      const status = String(row[statusIndex] || "").trim().toLowerCase();
      if (status !== "lunas") continue;

      const category = String(row[categoryIndex] || "").trim().toLowerCase();
      const isIncome = category === "pemasukan";
      const isExpense = category === "pengeluaran";
      if (!isIncome && !isExpense) continue;

      const amount = parseAmount(row[totalIndex]);
      if (amount <= 0) continue;

      const name = normalizeName(row[nameIndex]) || "Tanpa Nama";
      const date = parseDate(row[dateIndex]);
      const dateLabel = date ? formatDateId(date) : String(row[dateIndex] || "").trim();

      if (isIncome) {
        totalMasuk += amount;
        leaderboardMap.set(name, (leaderboardMap.get(name) || 0) + amount);
      } else {
        totalKeluar += amount;
      }

      history.push({
        dateLabel,
        name,
        categoryLabel: isIncome ? "Masuk" : "Keluar",
        amount,
        isIncome,
        sortKey: date ? date.getTime() : 0,
        originalIndex: i,
      });
    }

    const leaderboard = Array.from(leaderboardMap, ([name, total]) => ({ name, total })).sort(
      (a, b) => b.total - a.total || a.name.localeCompare(b.name, "id")
    );

    history.sort((a, b) => b.sortKey - a.sortKey || b.originalIndex - a.originalIndex);

    const totalTerkumpul = totalMasuk - totalKeluar;
    const progressPercent = targetDana > 0 ? (totalTerkumpul / targetDana) * 100 : 0;

    return {
      totalMasuk,
      totalKeluar,
      totalTerkumpul,
      targetDana,
      progressPercent,
      sisaTarget: Math.max(targetDana - totalTerkumpul, 0),
      pewakafCount: leaderboard.length,
      leaderboard,
      history,
    };
  }
```

Then update the `api` object in `data.js` to include the new functions:

```js
  const api = {
    parseCsv,
    parseAmount,
    normalizeName,
    parseDate,
    formatDateId,
    formatRupiah,
    findHeaderRow,
    buildDataset,
  };
```

- [x] **Step 8: Run the full data test suite**

```bash
node --test tests/data.test.js
```

Expected: PASS for all 9 tests.

- [x] **Step 9: Commit**

```bash
git add data.js tests/data.test.js
git commit -m "feat: add tested spreadsheet parsing and waqf calculations"
```

---

### Task 3: Page structure and styling

**Files:**
- Create: `index.html`
- Create: `styles.css`

**Interfaces:**
- Consumes: `assets/qris-kl-gesi.jpeg` from Task 1.
- Produces these DOM IDs used by Task 4: `status`, `retry-button`, `content`, `total-collected`, `progress-bar`, `progress-percent`, `target-amount`, `target-remaining`, `total-income`, `total-expense`, `donor-count`, `leaderboard-body`, `history-body`, `bank-list`, `qris-image`, `qris-fallback`, `last-updated`, `reload-button`, `footer-note`.

- [x] **Step 1: Create `index.html`**

```html
<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Laporan Wakaf Mobil Serbaguna PCM Gesi</title>
  <link rel="stylesheet" href="styles.css">
</head>
<body>
  <header class="hero">
    <div class="container">
      <p class="eyebrow">PCM Gesi</p>
      <h1>Laporan Wakaf Mobil Serbaguna</h1>
      <p class="hero-subtitle">Transparansi dana wakaf yang sudah terkumpul untuk pengadaan mobil serbaguna PCM Gesi.</p>
      <p id="last-updated" class="last-updated" aria-live="polite"></p>
      <button id="reload-button" type="button" class="secondary-button">Muat Ulang Data</button>
    </div>
  </header>

  <main class="container">
    <p id="status" class="status" role="status" aria-live="polite" hidden></p>
    <button id="retry-button" type="button" class="primary-button" hidden>Coba Lagi</button>

    <div id="content" hidden>
      <section class="card summary" aria-labelledby="summary-title">
        <h2 id="summary-title">Total Dana Terkumpul</h2>
        <p id="total-collected" class="big-number">Rp 0</p>
        <div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" aria-label="Progres dana wakaf">
          <div id="progress-bar" class="progress-bar"></div>
        </div>
        <p class="progress-text"><strong id="progress-percent">0%</strong> dari target <strong id="target-amount">Rp 250.000.000</strong></p>
        <p class="remaining">Sisa target: <strong id="target-remaining">Rp 250.000.000</strong></p>
        <dl class="mini-stats">
          <div><dt>Pemasukan Lunas</dt><dd id="total-income">Rp 0</dd></div>
          <div><dt>Pengeluaran Lunas</dt><dd id="total-expense">Rp 0</dd></div>
          <div><dt>Jumlah Pewakaf</dt><dd id="donor-count">0</dd></div>
        </dl>
      </section>

      <section class="card" aria-labelledby="leaderboard-title">
        <h2 id="leaderboard-title">Leaderboard Pewakaf</h2>
        <p class="section-note">Diurutkan berdasarkan total wakaf tunai yang sudah lunas.</p>
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>Peringkat</th><th>Nama</th><th class="amount">Total Wakaf</th></tr>
            </thead>
            <tbody id="leaderboard-body"></tbody>
          </table>
        </div>
      </section>

      <section class="card" aria-labelledby="history-title">
        <h2 id="history-title">Riwayat Transaksi</h2>
        <p class="section-note">Hanya menampilkan transaksi berstatus lunas, terbaru di atas.</p>
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>Tanggal</th><th>Nama / Deskripsi</th><th>Kategori</th><th class="amount">Nominal</th></tr>
            </thead>
            <tbody id="history-body"></tbody>
          </table>
        </div>
      </section>

      <section class="card" aria-labelledby="transfer-title">
        <h2 id="transfer-title">Informasi Transfer</h2>
        <p class="section-note">Silakan salurkan wakaf melalui rekening berikut.</p>
        <div id="bank-list" class="bank-list"></div>
        <div class="qris">
          <h3>QRIS</h3>
          <a href="assets/qris-kl-gesi.jpeg" target="_blank" rel="noopener">
            <img id="qris-image" src="assets/qris-kl-gesi.jpeg" alt="QRIS Wakaf Mobil Serbaguna PCM Gesi" loading="lazy">
          </a>
          <p id="qris-fallback" hidden>Gambar QRIS tidak dapat dimuat. <a href="assets/qris-kl-gesi.jpeg">Buka gambar QRIS</a>.</p>
        </div>
      </section>
    </div>
  </main>

  <footer class="footer">
    <div class="container">
      <p id="footer-note">Data diambil dari Google Spreadsheet, hanya menampilkan transaksi berstatus Lunas.</p>
    </div>
  </footer>

  <script src="config.js"></script>
  <script src="data.js"></script>
  <script src="app.js"></script>
</body>
</html>
```

- [x] **Step 2: Create `styles.css`**

```css
:root {
  --bg: #f4f6f3;
  --card: #ffffff;
  --text: #1b2a23;
  --muted: #5b6b62;
  --green: #0f6b3d;
  --green-dark: #0a4d2b;
  --green-soft: #e6f4ec;
  --red: #a12a2a;
  --red-soft: #fbeaea;
  --border: #d9e1db;
  --shadow: 0 8px 24px rgba(20, 50, 35, 0.08);
  --radius: 16px;
}

* {
  box-sizing: border-box;
}

html {
  font-size: 18px;
}

body {
  margin: 0;
  background: var(--bg);
  color: var(--text);
  font-family: system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif;
  line-height: 1.6;
}

.container {
  width: min(100% - 32px, 960px);
  margin-inline: auto;
}

.hero {
  background: linear-gradient(135deg, var(--green-dark), var(--green));
  color: #fff;
  padding: 40px 0 32px;
}

.eyebrow {
  margin: 0 0 8px;
  text-transform: uppercase;
  letter-spacing: 0.12em;
  font-size: 0.78rem;
  font-weight: 700;
  opacity: 0.85;
}

h1 {
  margin: 0 0 12px;
  font-size: clamp(1.7rem, 5vw, 2.5rem);
  line-height: 1.2;
}

.hero-subtitle {
  margin: 0 0 16px;
  max-width: 60ch;
  font-size: 1rem;
  opacity: 0.95;
}

.last-updated {
  margin: 0 0 16px;
  font-size: 0.85rem;
  opacity: 0.85;
}

button {
  font: inherit;
  cursor: pointer;
  border-radius: 999px;
  border: 0;
  padding: 12px 22px;
  font-weight: 700;
  min-height: 48px;
}

.secondary-button {
  background: rgba(255, 255, 255, 0.16);
  color: #fff;
  border: 1px solid rgba(255, 255, 255, 0.5);
}

.secondary-button:hover {
  background: rgba(255, 255, 255, 0.26);
}

.primary-button {
  background: var(--green);
  color: #fff;
  margin: 0 0 20px;
}

main {
  padding: 28px 0 48px;
}

.status {
  padding: 14px 18px;
  border-radius: 12px;
  margin: 0 0 20px;
  font-weight: 600;
}

.status-loading {
  background: var(--green-soft);
  color: var(--green-dark);
}

.status-error {
  background: var(--red-soft);
  color: var(--red);
}

.card {
  background: var(--card);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 24px;
  margin-bottom: 20px;
  box-shadow: var(--shadow);
}

.card h2 {
  margin: 0 0 8px;
  font-size: 1.25rem;
}

.section-note {
  margin: 0 0 16px;
  color: var(--muted);
  font-size: 0.92rem;
}

.summary h2 {
  font-size: 1rem;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--muted);
}

.big-number {
  margin: 4px 0 20px;
  font-size: clamp(2rem, 7vw, 3.2rem);
  font-weight: 800;
  color: var(--green-dark);
  line-height: 1.1;
}

.progress {
  height: 18px;
  background: #e8ede9;
  border-radius: 999px;
  overflow: hidden;
}

.progress-bar {
  height: 100%;
  width: 0;
  background: linear-gradient(90deg, var(--green), #2e9e63);
  border-radius: 999px;
  transition: width 0.5s ease;
}

.progress-text,
.remaining {
  margin: 10px 0 0;
  color: var(--muted);
}

.progress-text strong,
.remaining strong {
  color: var(--text);
}

.mini-stats {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
  margin: 20px 0 0;
}

.mini-stats div {
  background: var(--bg);
  border-radius: 12px;
  padding: 12px;
}

.mini-stats dt {
  font-size: 0.78rem;
  color: var(--muted);
}

.mini-stats dd {
  margin: 4px 0 0;
  font-weight: 800;
  font-size: 1rem;
}

.table-wrap {
  overflow-x: auto;
}

table {
  width: 100%;
  border-collapse: collapse;
}

th,
td {
  padding: 12px 10px;
  text-align: left;
  border-bottom: 1px solid var(--border);
}

th {
  font-size: 0.8rem;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--muted);
}

.amount {
  text-align: right;
  white-space: nowrap;
}

.amount-income {
  color: var(--green-dark);
  font-weight: 700;
}

.amount-expense {
  color: var(--red);
  font-weight: 700;
}

.badge {
  display: inline-block;
  padding: 2px 10px;
  border-radius: 999px;
  font-size: 0.8rem;
  font-weight: 700;
}

.badge-income {
  background: var(--green-soft);
  color: var(--green-dark);
}

.badge-expense {
  background: var(--red-soft);
  color: var(--red);
}

.bank-list {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 14px;
  margin-bottom: 24px;
}

.bank-card {
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 16px;
  background: var(--bg);
}

.bank-card h3 {
  margin: 0 0 6px;
  font-size: 1rem;
}

.bank-number {
  margin: 0;
  font-size: 1.2rem;
  font-weight: 800;
  letter-spacing: 0.03em;
  word-break: break-all;
}

.bank-holder {
  margin: 4px 0 12px;
  color: var(--muted);
  font-size: 0.88rem;
}

.copy-button {
  background: var(--green);
  color: #fff;
  padding: 10px 16px;
  min-height: 44px;
  font-size: 0.9rem;
}

.qris h3 {
  margin: 0 0 10px;
}

.qris img {
  display: block;
  width: min(100%, 320px);
  height: auto;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: #fff;
}

.footer {
  border-top: 1px solid var(--border);
  padding: 20px 0 32px;
  color: var(--muted);
  font-size: 0.85rem;
}

@media (max-width: 640px) {
  html {
    font-size: 17px;
  }

  .card {
    padding: 18px;
  }

  .mini-stats {
    grid-template-columns: 1fr;
  }

  .table-wrap table,
  .table-wrap thead,
  .table-wrap tbody,
  .table-wrap tr,
  .table-wrap th,
  .table-wrap td {
    display: block;
  }

  .table-wrap thead {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
    border: 0;
  }

  .table-wrap tr {
    border: 1px solid var(--border);
    border-radius: 12px;
    margin-bottom: 12px;
    padding: 10px 12px;
  }

  .table-wrap td {
    display: flex;
    justify-content: space-between;
    gap: 16px;
    padding: 5px 0;
    border: 0;
    text-align: right;
  }

  .table-wrap td::before {
    content: attr(data-label);
    font-weight: 700;
    color: var(--muted);
    text-align: left;
  }

  .table-wrap td.amount {
    white-space: normal;
  }
}
```

- [x] **Step 3: Verify the page structure**

```bash
python3 -m http.server 8000
```

Open `http://localhost:8000` in a browser. Expected: the hero and footer are visible, and the content container exists in the DOM but is hidden until Task 4 adds `app.js`. Stop the server with `Ctrl+C` after checking.

- [x] **Step 4: Commit**

```bash
git add index.html styles.css
git commit -m "feat: add report page structure and responsive styling"
```

---

### Task 4: Fetch and render the report

**Files:**
- Create: `app.js`

**Interfaces:**
- Consumes: `window.WAKAF_CONFIG` from Task 1, `window.WakafData` from Task 2, and the DOM IDs from Task 3.
- Produces: a rendered report, reload/retry handlers, bank copy buttons, and QRIS fallback behavior.

- [x] **Step 1: Create `app.js`**

```js
(function () {
  "use strict";

  const config = window.WAKAF_CONFIG;
  const dataApi = window.WakafData;

  const el = (id) => document.getElementById(id);

  function setStatus(message, type) {
    const status = el("status");
    if (!status) return;
    status.textContent = message || "";
    status.className = message ? `status status-${type || "info"}` : "status";
    status.hidden = !message;
  }

  function showContent() {
    el("content").hidden = false;
  }

  function hideContent() {
    el("content").hidden = true;
  }

  function showLoading() {
    hideContent();
    setStatus("Memuat data…", "loading");
    el("retry-button").hidden = true;
  }

  function showError() {
    hideContent();
    setStatus("Data belum dapat dimuat. Silakan coba lagi.", "error");
    el("retry-button").hidden = false;
  }

  function setLastUpdated(date) {
    const target = el("last-updated");
    if (!target) return;
    const time = date.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
    target.textContent = `Data terakhir dimuat: ${dataApi.formatDateId(date)} ${time}`;
  }

  function renderSummary(dataset) {
    el("total-collected").textContent = dataApi.formatRupiah(dataset.totalTerkumpul);
    el("total-income").textContent = dataApi.formatRupiah(dataset.totalMasuk);
    el("total-expense").textContent = dataApi.formatRupiah(dataset.totalKeluar);
    el("donor-count").textContent = String(dataset.pewakafCount);
    el("target-remaining").textContent = dataApi.formatRupiah(dataset.sisaTarget);

    const percent = dataset.progressPercent;
    const visualPercent = Math.min(Math.max(percent, 0), 100);
    el("progress-bar").style.width = `${visualPercent}%`;
    el("progress-bar").parentElement.setAttribute("aria-valuenow", String(Math.round(visualPercent)));
    el("progress-percent").textContent = `${percent.toFixed(1)}%`;
  }

  function renderLeaderboard(leaderboard) {
    const body = el("leaderboard-body");
    body.textContent = "";

    if (leaderboard.length === 0) {
      const tr = document.createElement("tr");
      const td = document.createElement("td");
      td.colSpan = 3;
      td.textContent = "Belum ada data pewakaf.";
      tr.appendChild(td);
      body.appendChild(tr);
      return;
    }

    leaderboard.forEach((entry, index) => {
      const tr = document.createElement("tr");

      const rank = document.createElement("td");
      rank.dataset.label = "Peringkat";
      rank.textContent = String(index + 1);

      const name = document.createElement("td");
      name.dataset.label = "Nama";
      name.textContent = entry.name;

      const total = document.createElement("td");
      total.dataset.label = "Total Wakaf";
      total.className = "amount";
      total.textContent = dataApi.formatRupiah(entry.total);

      tr.append(rank, name, total);
      body.appendChild(tr);
    });
  }

  function renderHistory(history) {
    const body = el("history-body");
    body.textContent = "";

    if (history.length === 0) {
      const tr = document.createElement("tr");
      const td = document.createElement("td");
      td.colSpan = 4;
      td.textContent = "Belum ada transaksi lunas.";
      tr.appendChild(td);
      body.appendChild(tr);
      return;
    }

    history.forEach((entry) => {
      const tr = document.createElement("tr");

      const date = document.createElement("td");
      date.dataset.label = "Tanggal";
      date.textContent = entry.dateLabel;

      const name = document.createElement("td");
      name.dataset.label = "Nama / Deskripsi";
      name.textContent = entry.name;

      const category = document.createElement("td");
      category.dataset.label = "Kategori";
      const badge = document.createElement("span");
      badge.className = `badge ${entry.isIncome ? "badge-income" : "badge-expense"}`;
      badge.textContent = entry.categoryLabel;
      category.appendChild(badge);

      const amount = document.createElement("td");
      amount.dataset.label = "Nominal";
      amount.className = `amount ${entry.isIncome ? "amount-income" : "amount-expense"}`;
      amount.textContent = `${entry.isIncome ? "+" : "-"} ${dataApi.formatRupiah(entry.amount)}`;

      tr.append(date, name, category, amount);
      body.appendChild(tr);
    });
  }

  function renderBanks(accounts) {
    const container = el("bank-list");
    container.textContent = "";

    accounts.forEach((account) => {
      const card = document.createElement("article");
      card.className = "bank-card";

      const bank = document.createElement("h3");
      bank.textContent = account.bank;

      const number = document.createElement("p");
      number.className = "bank-number";
      number.textContent = account.number;

      const holder = document.createElement("p");
      holder.className = "bank-holder";
      holder.textContent = `a.n. ${account.holder}`;

      const button = document.createElement("button");
      button.type = "button";
      button.className = "copy-button";
      button.textContent = "Salin No. Rekening";
      button.addEventListener("click", () => copyAccount(button, account.number));

      card.append(bank, number, holder, button);
      container.appendChild(card);
    });
  }

  async function copyAccount(button, number) {
    const original = button.textContent;
    try {
      if (!navigator.clipboard || !navigator.clipboard.writeText) {
        throw new Error("Clipboard API tidak tersedia");
      }
      await navigator.clipboard.writeText(number);
      button.textContent = "Tersalin!";
    } catch (error) {
      console.error(error);
      button.textContent = "Salin manual";
    }
    window.setTimeout(() => {
      button.textContent = original;
    }, 2000);
  }

  function renderQris(path) {
    const image = el("qris-image");
    if (!image) return;
    image.src = path;
    image.alt = "QRIS Wakaf Mobil Serbaguna PCM Gesi";
    image.addEventListener("error", () => {
      image.hidden = true;
      const fallback = el("qris-fallback");
      if (fallback) fallback.hidden = false;
    });

    if (image.complete && image.naturalWidth === 0) {
      image.hidden = true;
      const fallback = el("qris-fallback");
      if (fallback) fallback.hidden = false;
    }
  }

  function render(dataset) {
    renderSummary(dataset);
    renderLeaderboard(dataset.leaderboard);
    renderHistory(dataset.history);
    showContent();
    setStatus("", "info");
  }

  async function loadData() {
    showLoading();
    try {
      const url = new URL(config.sheetCsvUrl);
      url.searchParams.set("_", String(Date.now()));
      const response = await fetch(url.toString(), { cache: "no-store" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);

      const text = await response.text();
      const rows = dataApi.parseCsv(text);
      const dataset = dataApi.buildDataset(rows, { targetDana: config.targetDana });
      render(dataset);
      setLastUpdated(new Date());
    } catch (error) {
      console.error(error);
      showError();
    }
  }

  function init() {
    el("target-amount").textContent = dataApi.formatRupiah(config.targetDana);
    const footerNote = el("footer-note");
    if (footerNote) footerNote.textContent = config.footerNote;

    renderBanks(config.bankAccounts);
    renderQris(config.qrisImagePath);

    el("reload-button").addEventListener("click", loadData);
    el("retry-button").addEventListener("click", loadData);

    loadData();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
```

- [x] **Step 2: Serve the site locally**

```bash
python3 -m http.server 8000
```

Open `http://localhost:8000`.

- [x] **Step 3: Verify the rendered values against the current Sheet**

Expected values for the current spreadsheet (all rows with `Status = Lunas`):

```text
Total Dana Terkumpul : Rp 6.650.000
Pemasukan Lunas      : Rp 6.650.000
Pengeluaran Lunas    : Rp 0
Jumlah Pewakaf       : 24
Sisa target          : Rp 243.350.000
Progress             : 2.7%
Leaderboard #1       : Prof Dr Bambang Suryadi — Rp 1.250.000
Leaderboard #2       : H Suwanto,M.Pd — Rp 1.000.000
Riwayat teratas      : 27 Nov 2026 — H Suwanto,M.Pd — Masuk — + Rp 1.000.000
```

Also verify:

- Only `Lunas` rows appear in the history; `Belum Lunas` rows are absent.
- The three bank cards appear with the correct numbers and holders.
- The QRIS image is visible and opens in a new tab.
- “Salin No. Rekening” copies the number and briefly shows “Tersalin!”.
- “Muat Ulang Data” reloads the data and updates the “Data terakhir dimuat” timestamp.
- The layout is readable at a 375px-wide viewport, with tables turning into stacked cards.

Stop the local server with `Ctrl+C` after checking.

- [x] **Step 4: Commit**

```bash
git add app.js
git commit -m "feat: fetch spreadsheet data and render waqf report"
```

---

### Task 5: Docker packaging and README

**Files:**
- Create: `Dockerfile`
- Create: `docker-compose.yml`
- Create: `.dockerignore`
- Create: `README.md`

**Interfaces:**
- Consumes: `index.html`, `styles.css`, `config.js`, `data.js`, `app.js`, `assets/qris-kl-gesi.jpeg`.
- Produces: a Docker image served by Nginx on host port `8080`.

- [x] **Step 1: Create `Dockerfile`**

```dockerfile
FROM nginx:1.27-alpine

COPY index.html styles.css config.js data.js app.js /usr/share/nginx/html/
COPY assets /usr/share/nginx/html/assets

EXPOSE 80
```

- [x] **Step 2: Create `docker-compose.yml`**

```yaml
services:
  web:
    build: .
    ports:
      - "8080:80"
    restart: unless-stopped
```

- [x] **Step 3: Create `.dockerignore`**

```text
.git
.gitignore
docs
tests
README.md
*.log
.DS_Store
```

- [x] **Step 4: Create `README.md`**

````markdown
# Laporan Wakaf Mobil Serbaguna PCM Gesi

Website laporan statis untuk menampilkan total dana wakaf yang sudah lunas, progres target, leaderboard pewakaf, riwayat transaksi, dan informasi transfer bank + QRIS.

## Menjalankan dengan Docker

```bash
docker compose up --build -d
```

Buka `http://localhost:8080`.

Hentikan container:

```bash
docker compose down
```

## Menjalankan tanpa Docker

```bash
python3 -m http.server 8000
```

Buka `http://localhost:8000`.

## Sumber data

Data transaksi diambil saat halaman dibuka dari Google Spreadsheet publik:

`https://docs.google.com/spreadsheets/d/1sGMoepOFVt7FFW2C3ZF4OiSQi6ny3C-yk3Dve5Q_69Y/export?format=csv&gid=0`

Prasyarat: spreadsheet harus dapat diakses publik (“Siapa saja yang memiliki link dapat melihat” atau dipublikasikan ke web).

Aturan perhitungan:

- Hanya baris dengan `Status = Lunas` yang dihitung dan ditampilkan.
- `Total Terkumpul = Pemasukan Lunas - Pengeluaran Lunas`.
- Kolom yang dipakai: `Tanggal`, `Kategori`, `Nama / Deskripsi`, `Total Harga`, `Status`.
- Kolom `Jumlah` dan `Harga Satuan` diabaikan.

Karena data diambil di browser saat halaman dimuat, perubahan spreadsheet akan terlihat setelah halaman di-refresh tanpa perlu rebuild container, selama spreadsheet tetap publik.

## Mengubah target, rekening, atau QRIS

Edit `config.js`:

- `targetDana` — target dana dalam angka, default `250000000`.
- `bankAccounts` — daftar rekening yang ditampilkan.
- `qrisImagePath` — path gambar QRIS, default `assets/qris-kl-gesi.jpeg`.

Setelah mengubah `config.js`, jalankan ulang container:

```bash
docker compose up --build -d
```

## Menjalankan test data

```bash
node --test tests/data.test.js
```
````

- [x] **Step 5: Build and start the container**

```bash
docker compose up --build -d
```

- [x] **Step 6: Verify the container serves the page**

```bash
curl -s http://localhost:8080 | grep -q "Laporan Wakaf Mobil Serbaguna" && echo "PAGE OK"
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:8080/assets/qris-kl-gesi.jpeg
```

Expected:

```text
PAGE OK
200
```

- [x] **Step 7: Commit**

```bash
git add Dockerfile docker-compose.yml .dockerignore README.md
git commit -m "chore: package static report with Docker and document usage"
```

---

### Task 6: End-to-end verification and data reconciliation

**Files:**
- No new files. Verification only.

**Interfaces:**
- Consumes: everything from Tasks 1–5.
- Produces: verified evidence that the live Sheet data, calculations, UI, and Docker deployment agree.

- [x] **Step 1: Run the automated data tests**

```bash
node --test tests/data.test.js
```

Expected: all tests pass.

- [x] **Step 2: Run the data module against the live Sheet**

```bash
node -e '
const { parseCsv, buildDataset } = require("./data.js");
const url = "https://docs.google.com/spreadsheets/d/1sGMoepOFVt7FFW2C3ZF4OiSQi6ny3C-yk3Dve5Q_69Y/export?format=csv&gid=0";
fetch(url)
  .then((response) => response.text())
  .then((text) => {
    const data = buildDataset(parseCsv(text), { targetDana: 250000000 });
    console.log(JSON.stringify({
      totalMasuk: data.totalMasuk,
      totalKeluar: data.totalKeluar,
      totalTerkumpul: data.totalTerkumpul,
      pewakafCount: data.pewakafCount,
      topDonor: data.leaderboard[0],
      latestHistory: data.history[0]
        ? {
            dateLabel: data.history[0].dateLabel,
            name: data.history[0].name,
            categoryLabel: data.history[0].categoryLabel,
            amount: data.history[0].amount,
            isIncome: data.history[0].isIncome
          }
        : null
    }, null, 2));
  })
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
'
```

Expected output:

```json
{
  "totalMasuk": 6650000,
  "totalKeluar": 0,
  "totalTerkumpul": 6650000,
  "pewakafCount": 24,
  "topDonor": {
    "name": "Prof Dr Bambang Suryadi",
    "total": 1250000
  },
  "latestHistory": {
    "dateLabel": "27 Nov 2026",
    "name": "H Suwanto,M.Pd",
    "categoryLabel": "Masuk",
    "amount": 1000000,
    "isIncome": true
  }
}
```

The important values to check are `totalMasuk`, `totalKeluar`, `totalTerkumpul`, `pewakafCount`, `topDonor`, and `latestHistory`.

- [x] **Step 3: Reconcile the Sheet summary**

The spreadsheet’s own “Total Lunas” cell currently shows `Rp4.400.000`, while the sum of all `Lunas` transaction rows is `Rp6.650.000`. The website intentionally computes from transaction rows, so it shows `Rp6.650.000`.

Action: tell the user about this discrepancy and ask them to update the spreadsheet summary formula so the Sheet and the website agree. Do not change the website to read the summary cell.

- [x] **Step 4: Verify the Docker deployment**

```bash
docker compose up --build -d
curl -s http://localhost:8080 | grep -q "Laporan Wakaf Mobil Serbaguna" && echo "PAGE OK"
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:8080/config.js
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:8080/data.js
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:8080/app.js
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:8080/assets/qris-kl-gesi.jpeg
```

Expected:

```text
PAGE OK
200
200
200
200
```

- [x] **Step 5: Verify in the browser**

Open `http://localhost:8080` and confirm:

- Total shows `Rp 6.650.000`.
- Progress shows `2.7%` and remaining `Rp 243.350.000`.
- Leaderboard top three are `Prof Dr Bambang Suryadi`, `H Suwanto,M.Pd`, and a `Rp 500.000` donor.
- History starts with `27 Nov 2026 — H Suwanto,M.Pd — Masuk — + Rp 1.000.000`.
- Only `Lunas` rows are present.
- Bank cards and QRIS render.
- Mobile layout at 375px is readable.

- [x] **Step 6: Stop the container**

```bash
docker compose down
```

---

## Self-Review

- **Spec coverage:** The plan covers the public Sheet source, `Lunas`-only rule, total/progress, leaderboard, history, bank accounts, QRIS, error/loading states, mobile-first UI, and Docker deployment. The spec’s “Data terakhir dimuat”, reload, and retry behaviors are implemented in Task 4.
- **Placeholder scan:** No `TBD`, `TODO`, “implement later”, or vague steps. Every code step includes the actual code.
- **Type consistency:** `buildDataset` returns `totalMasuk`, `totalKeluar`, `totalTerkumpul`, `targetDana`, `progressPercent`, `sisaTarget`, `pewakafCount`, `leaderboard`, and `history`. `app.js` consumes exactly those names. `history` entries use `dateLabel`, `name`, `categoryLabel`, `amount`, and `isIncome`, matching the renderer.
- **Known data issue:** The Sheet’s summary cell is stale (`Rp4.400.000` vs. `Rp6.650.000`). Task 6 explicitly surfaces this to the user instead of silently trusting the summary.




