const { parseCsv, buildDataset, normalizeName } = require("../data.js");

const url =
  "https://docs.google.com/spreadsheets/d/1UnJD5ak0cPyLh5BW7bSYuvqdsPbGVWzeDuyAwOf6ELg/export?format=csv&gid=0";

fetch(url)
  .then((response) => response.text())
  .then((text) => {
    const rows = parseCsv(text);
    const dataset = buildDataset(rows, { targetDana: 250000000 });

    const headerIndex = rows.findIndex((row) =>
      row.some((cell) => String(cell || "").trim().toLowerCase() === "status")
    );
    const header = rows[headerIndex];
    const indexOf = (name) =>
      header.findIndex((cell) => String(cell || "").trim().toLowerCase() === name);
    const statusIndex = indexOf("status");
    const nameIndex = indexOf("nama wakif");
    const totalIndex = indexOf("nominal wakaf (rp)");

    const belumLunas = rows.slice(headerIndex + 1).filter((row) => {
      const status = String(row[statusIndex] || "").trim().toLowerCase();
      const name = normalizeName(row[nameIndex]);
      return status === "belum lunas" && name;
    });

    const historyNames = new Set(dataset.history.map((item) => item.name));
    const leaked = belumLunas
      .map((row) => normalizeName(row[nameIndex]))
      .filter((name) => historyNames.has(name));

    const withheld = belumLunas.reduce(
      (sum, row) => sum + Number(String(row[totalIndex] || "").replace(/[^\d]/g, "") || 0),
      0
    );

    console.log(
      JSON.stringify(
        {
          belumLunasRows: belumLunas.length,
          belumLunasNames: belumLunas.map((row) => normalizeName(row[nameIndex])),
          belumLunasTotalValue: withheld,
          namesLeakedIntoHistory: leaked,
          lunasRowsInHistory: dataset.history.length,
          excludedCorrectly: leaked.length === 0,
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
