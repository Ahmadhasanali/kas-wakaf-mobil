(function () {
  "use strict";

  const config = window.WAKAF_CONFIG;
  const dataApi = window.WakafData;

  const LEADERBOARD_PREVIEW = 10;
  const HISTORY_PREVIEW = 10;
  const TOP_RANK_COUNT = 3;
  const TOAST_DURATION = 3200;

  const el = (id) => document.getElementById(id);

  const toast = el("toast");
  let toastTimer;

  function showToast(message) {
    if (!toast) return;
    toast.textContent = message;
    toast.hidden = false;
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      toast.hidden = true;
    }, TOAST_DURATION);
  }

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
    target.textContent = `Data terakhir dimuat: ${dataApi.formatDateId(date)}, ${time}`;
  }

  function renderSummary(dataset) {
    el("total-collected").textContent = dataApi.formatRupiah(dataset.totalTerkumpul);
    el("total-income").textContent = dataApi.formatRupiah(dataset.totalMasuk);
    el("total-expense").textContent = dataApi.formatRupiah(dataset.totalKeluar);
    el("donor-count").textContent = `${dataset.pewakafCount} orang`;
    el("target-remaining").textContent = dataApi.formatRupiah(dataset.sisaTarget);

    const pill = el("donor-count-pill");
    if (pill) pill.textContent = `${dataset.pewakafCount} pewakaf`;

    const percent = dataset.progressPercent;
    const visualPercent = Math.min(Math.max(percent, 0), 100);
    const bar = el("progress-bar");
    bar.style.width = `${visualPercent}%`;
    bar.parentElement.setAttribute("aria-valuenow", String(Math.round(visualPercent)));
    el("progress-percent").textContent = `${percent.toFixed(1)}%`;
  }

  function emptyRow(colSpan, message) {
    const tr = document.createElement("tr");
    tr.className = "empty-row";
    const td = document.createElement("td");
    td.className = "empty-cell";
    td.colSpan = colSpan;
    td.textContent = message;
    tr.appendChild(td);
    return tr;
  }

  function setupToggle(buttonId) {
    const button = el(buttonId);
    if (!button) return;

    button.addEventListener("click", () => {
      const body = el(button.getAttribute("aria-controls"));
      if (!body) return;

      const expanded = button.getAttribute("aria-expanded") === "true";
      const next = !expanded;

      body.querySelectorAll(".extra-row").forEach((row) => {
        row.hidden = !next;
      });
      button.setAttribute("aria-expanded", String(next));
      button.textContent = next ? "Tampilkan lebih sedikit" : button.dataset.label;
    });
  }

  function applyPreview(buttonId, rowCount, previewCount) {
    const button = el(buttonId);
    if (!button) return;
    const hasMore = rowCount > previewCount;
    button.hidden = !hasMore;
    button.setAttribute("aria-expanded", "false");
    button.textContent = button.dataset.label;
  }

  function renderLeaderboard(leaderboard) {
    const body = el("leaderboard-body");
    body.textContent = "";

    if (leaderboard.length === 0) {
      body.appendChild(emptyRow(3, "Belum ada data pewakaf yang lunas."));
      applyPreview("leaderboard-toggle", 0, LEADERBOARD_PREVIEW);
      return;
    }

    leaderboard.forEach((entry, index) => {
      const tr = document.createElement("tr");
      if (index >= LEADERBOARD_PREVIEW) {
        tr.className = "extra-row";
        tr.hidden = true;
      }

      const rank = document.createElement("td");
      rank.dataset.label = "Peringkat";
      rank.className = index < TOP_RANK_COUNT ? "rank rank-top" : "rank";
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

    applyPreview("leaderboard-toggle", leaderboard.length, LEADERBOARD_PREVIEW);
  }

  function renderHistory(history) {
    const body = el("history-body");
    body.textContent = "";

    if (history.length === 0) {
      body.appendChild(emptyRow(5, "Belum ada transaksi yang lunas."));
      applyPreview("history-toggle", 0, HISTORY_PREVIEW);
      return;
    }

    history.forEach((entry, index) => {
      const tr = document.createElement("tr");
      if (index >= HISTORY_PREVIEW) {
        tr.className = "extra-row";
        tr.hidden = true;
      }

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

      const address = document.createElement("td");
      address.dataset.label = "Alamat";
      address.className = "address-cell";
      address.textContent = entry.address || "-";

      tr.append(date, name, category, amount, address);
      body.appendChild(tr);
    });

    applyPreview("history-toggle", history.length, HISTORY_PREVIEW);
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

  function fallbackCopy(number) {
    const field = document.createElement("textarea");
    field.value = number;
    field.setAttribute("readonly", "");
    field.style.position = "fixed";
    field.style.top = "-1000px";
    document.body.appendChild(field);
    field.select();
    let copied = false;
    try {
      copied = document.execCommand("copy");
    } catch (error) {
      copied = false;
    }
    document.body.removeChild(field);
    return copied;
  }

  async function copyAccount(button, number) {
    const original = button.textContent;
    let copied = false;

    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(number);
        copied = true;
      }
    } catch (error) {
      copied = false;
    }

    if (!copied) copied = fallbackCopy(number);

    button.textContent = copied ? "Tersalin!" : "Salin manual";
    showToast(copied ? `Nomor rekening ${number} disalin.` : `Salin manual: ${number}`);

    window.setTimeout(() => {
      button.textContent = original;
    }, 2000);
  }

  function showQrisFallback() {
    const image = el("qris-image");
    const fallback = el("qris-fallback");
    if (image) image.hidden = true;
    if (fallback) fallback.hidden = false;
  }

  function renderQris(path) {
    const image = el("qris-image");
    if (!image) return;
    image.src = path;
    image.addEventListener("error", showQrisFallback);

    if (image.complete && image.naturalWidth === 0) {
      showQrisFallback();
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
    document.title = config.title;
    el("target-amount").textContent = dataApi.formatRupiah(config.targetDana);
    const footerNote = el("footer-note");
    if (footerNote) footerNote.textContent = config.footerNote;

    renderBanks(config.bankAccounts);
    renderQris(config.qrisImagePath);

    setupToggle("leaderboard-toggle");
    setupToggle("history-toggle");
    el("reload-button").addEventListener("click", () => {
      loadData();
      showToast("Memuat data terbaru dari Google Spreadsheet.");
    });
    el("retry-button").addEventListener("click", loadData);

    loadData();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
