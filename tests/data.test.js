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

const newSheetRows = [
  ["PENCATATAN WAKAF MOBIL SERBAGUNA PCM", "", "", "", "", "", "", ""],
  ["Daftar wakif beserta nominal wakaf dan status penerimaannya", "", "", "", "", "", "", ""],
  ["", "", "", "", "", "", "", ""],
  ["No", "Tanggal", "Nama Wakif", "Alamat", "Nominal Wakaf (Rp)", "Status", "Penanggung Jawab"],
  ["1", "15/11/2026", "Warni", "", "1,000,000", "Belum Lunas", ""],
  ["2", "15/11/2026", "Sukadi", "", "200,000", "Lunas", ""],
];

test("buildDataset aligns with the new spreadsheet column layout", () => {
  const dataset = buildDataset(newSheetRows, { targetDana: 250000000 });

  assert.equal(dataset.totalMasuk, 200000);
  assert.equal(dataset.totalKeluar, 0);
  assert.equal(dataset.totalTerkumpul, 200000);
  assert.equal(dataset.pewakafCount, 1);
  assert.equal(dataset.history.length, 1);
  assert.equal(dataset.history[0].name, "Sukadi");
  assert.equal(dataset.history[0].categoryLabel, "Masuk");
  assert.equal(dataset.history[0].isIncome, true);
});
