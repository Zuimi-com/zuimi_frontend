// All workspace users see the same reporting days. Lagos is UTC+1 year-round.
const dayMs = 86_400_000;
const lagosDay = (time: number) => Math.floor((time + 3_600_000) / dayMs);

export function dailyActivity(timestamps: string[], days: number, now = Date.now()) {
  const today = lagosDay(now);
  const counts = Array<number>(days * 2).fill(0);
  for (const timestamp of timestamps) {
    const value = Date.parse(timestamp);
    const age = today - lagosDay(value);
    if (value <= now && age >= 0 && age < counts.length) counts[counts.length - age - 1]++;
  }
  const labels = counts.map((_, index) =>
    new Date((today - counts.length + index + 1) * dayMs).toISOString().slice(0, 10),
  );
  return { current: counts.slice(days), previous: counts.slice(0, days), labels: labels.slice(days) };
}

export function csv(rows: (string | number)[][]) {
  return rows
    .map((row) =>
      row
        .map((cell) => {
          // Quote delimiters and prevent spreadsheet formula evaluation on opening.
          const text = String(cell).replace(/^([\s\uFEFF]*[=+@-])/, "'$1");
          return '"' + text.replaceAll('"', '""') + '"';
        })
        .join(","),
    )
    .join("\r\n");
}

export function exportCsv(name: string, rows: (string | number)[][]) {
  const link = document.createElement("a");
  const href = URL.createObjectURL(new Blob(["\uFEFF", csv(rows)], { type: "text/csv;charset=utf-8" }));
  link.href = href;
  link.download = name + ".csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}
