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

  function findHeaderRow(rows) {
    for (let i = 0; i < rows.length; i += 1) {
      const cells = rows[i].map((cell) => String(cell || "").trim().toLowerCase());
      if (cells.includes("tanggal") && cells.includes("status")) {
        return i;
      }
    }
    return -1;
  }

  function columnIndex(header, name) {
    const target = String(name).trim().toLowerCase();
    return header.findIndex((cell) => String(cell || "").trim().toLowerCase() === target);
  }

  function resolveColumn(header, names) {
    for (let i = 0; i < names.length; i += 1) {
      const index = columnIndex(header, names[i]);
      if (index !== -1) {
        return index;
      }
    }
    return -1;
  }

  function buildDataset(rows, options) {
    const opts = options || {};
    const targetDana = Number(opts.targetDana) || 0;
    const headerRowIndex = findHeaderRow(rows);

    if (headerRowIndex === -1) {
      throw new Error("Header transaksi tidak ditemukan pada data spreadsheet.");
    }

    const header = rows[headerRowIndex];
    const dateIndex = resolveColumn(header, ["Tanggal"]);
    const categoryIndex = resolveColumn(header, ["Kategori"]);
    const nameIndex = resolveColumn(header, ["Nama Wakif", "Nama / Deskripsi"]);
    const totalIndex = resolveColumn(header, ["Nominal Wakaf (Rp)", "Total Harga"]);
    const statusIndex = resolveColumn(header, ["Status"]);
    const addressIndex = resolveColumn(header, ["Alamat"]);

    if ([dateIndex, nameIndex, totalIndex, statusIndex].some((index) => index === -1)) {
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
      const isIncome = categoryIndex === -1 ? true : category === "pemasukan";
      const isExpense = categoryIndex === -1 ? false : category === "pengeluaran";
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
        address: String(row[addressIndex] || "").trim(),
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

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    global.WakafData = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
