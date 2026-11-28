const { parseCsv, buildDataset } = require("../data.js");

const url =
  "https://docs.google.com/spreadsheets/d/1UnJD5ak0cPyLh5BW7bSYuvqdsPbGVWzeDuyAwOf6ELg/export?format=csv&gid=0";

fetch(url)
  .then((response) => response.text())
  .then((text) => {
    const rows = parseCsv(text);
    const dataset = buildDataset(rows, { targetDana: 250000000 });

    const header = rows.find((row) =>
      row.some((cell) => String(cell || "").trim().toLowerCase() === "status")
    );
    const statusIndex = header.findIndex(
      (cell) => String(cell || "").trim().toLowerCase() === "status"
    );
    const categoryIndex = header.findIndex(
      (cell) => String(cell || "").trim().toLowerCase() === "kategori"
    );

    const statuses = new Set();
    const categories = new Set();

    rows.slice(rows.indexOf(header) + 1).forEach((row) => {
      const status = String(row[statusIndex] || "").trim();
      const category = String(row[categoryIndex] || "").trim();
      if (status) statuses.add(status);
      if (category) categories.add(category);
    });

    const sumOfHistory = dataset.history.reduce(
      (total, item) => total + (item.isIncome ? item.amount : -item.amount),
      0
    );

    console.log(
      JSON.stringify(
        {
          statusesInSheet: Array.from(statuses),
          categoriesInSheet: Array.from(categories),
          historyRows: dataset.history.length,
          leaderboardRows: dataset.leaderboard.length,
          sumOfHistory,
          matchesTotal: sumOfHistory === dataset.totalTerkumpul,
        },
        null,
        2
      )
    );
  })
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
