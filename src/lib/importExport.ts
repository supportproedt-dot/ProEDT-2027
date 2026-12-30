function escapeHtml(raw: string): string {
  return String(raw)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeCsvCell(val: unknown): string {
  const s = val === null || val === undefined ? '' : String(val);
  if (/[;"\n\r,]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function slugifyFilename(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'export';
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Exports a UTF-8 BOM semicolon-delimited CSV compatible with French Excel and LibreOffice.
 */
export function exportCsv(
  filename: string,
  headers: string[],
  rows: (string | number | boolean | null | undefined)[][]
): void {
  const lines = [
    headers.map(escapeCsvCell).join(';'),
    ...rows.map((r) => r.map(escapeCsvCell).join(';')),
  ];
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  downloadBlob(blob, filename.endsWith('.csv') ? filename : `${filename}.csv`);
}

export function exportJson(filename: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: 'application/json;charset=utf-8;',
  });
  downloadBlob(blob, filename.endsWith('.json') ? filename : `${filename}.json`);
}

export function exportTxtLines(filename: string, items: string[]): void {
  const blob = new Blob(['\uFEFF' + items.join('\r\n')], {
    type: 'text/plain;charset=utf-8;',
  });
  downloadBlob(blob, filename.endsWith('.txt') ? filename : `${filename}.txt`);
}

/**
 * Prints a clean XSS-safe HTML table via a hidden iframe (no window.open popup)
 * so the user can directly save as PDF in Chrome/Firefox/Edge.
 */
export function exportPdfTable(opts: {
  title: string;
  subtitle?: string;
  estName?: string;
  headers: string[];
  rows: (string | number | boolean | null | undefined)[][];
  orientation?: 'portrait' | 'landscape';
  footerLeft?: string;
}): void {
  const orientation = opts.orientation || 'portrait';
  const now = new Date();
  const dateLabel = `${now.toLocaleDateString('fr-FR')} à ${now.toLocaleTimeString('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
  })}`;

  const thead = `<tr>${opts.headers
    .map((h) => `<th>${escapeHtml(h)}</th>`)
    .join('')}</tr>`;
  const tbody =
    opts.rows.length === 0
      ? `<tr><td colspan="${opts.headers.length}" style="text-align:center;color:#64748b;padding:18px;">Aucune donnée</td></tr>`
      : opts.rows
          .map(
            (r) =>
              `<tr>${r
                .map((c) => `<td>${escapeHtml(c === null || c === undefined ? '' : String(c))}</td>`)
                .join('')}</tr>`
          )
          .join('');

  const html = `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(opts.title)}</title>
  <style>
    @page { size: A4 ${orientation}; margin: 12mm; }
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: #0f172a;
      margin: 0;
      padding: 0;
      font-size: 11px;
    }
    .header {
      border-bottom: 2px solid #152858;
      padding-bottom: 8px;
      margin-bottom: 12px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 16px;
    }
    .brand { font-size: 13px; font-weight: 800; color: #152858; }
    h1 { font-size: 16px; margin: 2px 0 0 0; }
    .sub { font-size: 10px; color: #475569; margin-top: 2px; }
    .meta { font-size: 9.5px; color: #475569; text-align: right; white-space: nowrap; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; }
    th, td {
      border: 1px solid #cbd5e1;
      padding: 5px 7px;
      text-align: left;
      vertical-align: top;
      word-break: break-word;
    }
    th {
      background: #f1f5f9;
      font-weight: 700;
      font-size: 10px;
      color: #1e293b;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    tr:nth-child(even) td {
      background: #f8fafc;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .footer {
      margin-top: 14px;
      padding-top: 6px;
      border-top: 1px solid #cbd5e1;
      display: flex;
      justify-content: space-between;
      font-size: 9px;
      color: #64748b;
    }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">ProEDT 2027${opts.estName ? ` - ${escapeHtml(opts.estName)}` : ''}</div>
      <h1>${escapeHtml(opts.title)}</h1>
      ${opts.subtitle ? `<div class="sub">${escapeHtml(opts.subtitle)}</div>` : ''}
    </div>
    <div class="meta">
      ${opts.rows.length} ligne${opts.rows.length > 1 ? 's' : ''}<br/>
      Exporté le ${escapeHtml(dateLabel)}
    </div>
  </div>
  <table>
    <thead>${thead}</thead>
    <tbody>${tbody}</tbody>
  </table>
  <div class="footer">
    <span>${escapeHtml(opts.footerLeft || '© ProEDT 2027')}</span>
    <span>Exporté le ${escapeHtml(dateLabel)}</span>
  </div>
</body>
</html>`;

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(iframe);

  const doc = iframe.contentDocument || iframe.contentWindow?.document;
  if (!doc || !iframe.contentWindow) {
    document.body.removeChild(iframe);
    return;
  }
  doc.open();
  doc.write(html);
  doc.close();

  setTimeout(() => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      setTimeout(() => {
        if (document.body.contains(iframe)) {
          document.body.removeChild(iframe);
        }
      }, 1500);
    }
  }, 150);
}

export function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Impossible de lire le fichier.'));
    reader.readAsText(file, 'utf-8');
  });
}

function splitCsvLines(text: string, delimiter: string): string[][] {
  const cleaned = text.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    const next = cleaned[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field.trim());
      field = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(field.trim());
      rows.push(row);
      row = [];
      field = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      row.push(field.trim());
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    rows.push(row);
  }
  return rows.filter((r) => r.some((cell) => cell.length > 0));
}

export function detectDelimiter(text: string): string {
  const firstLine = text.replace(/^\uFEFF/, '').split(/\r?\n/)[0] || '';
  const semi = (firstLine.match(/;/g) || []).length;
  const comma = (firstLine.match(/,/g) || []).length;
  const tab = (firstLine.match(/\t/g) || []).length;
  if (tab > semi && tab > comma) return '\t';
  if (semi >= comma) return ';';
  return ',';
}

export function parseCsvRecords(text: string): {
  headers: string[];
  records: Record<string, string>[];
  rawRows: string[][];
} {
  const delimiter = detectDelimiter(text);
  const rawRows = splitCsvLines(text, delimiter);
  if (rawRows.length === 0) return { headers: [], records: [], rawRows: [] };
  const headers = rawRows[0].map((h) => h.trim());
  const records = rawRows.slice(1).map((row) => {
    const rec: Record<string, string> = {};
    headers.forEach((h, idx) => {
      rec[h] = (row[idx] || '').trim();
    });
    return rec;
  });
  return { headers, records, rawRows };
}

/**
 * Normalizes a header key for tolerant French/English CSV import matching.
 */
export function pickField(record: Record<string, string>, candidates: string[]): string {
  const norm = (s: string) =>
    s
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '');
  const map = new Map<string, string>();
  Object.entries(record).forEach(([k, v]) => map.set(norm(k), v));
  for (const c of candidates) {
    const val = map.get(norm(c));
    if (val !== undefined && val !== '') return val;
  }
  return '';
}

/**
 * Parses a plain TXT/CSV list into deduplicated non-empty entries.
 */
export function parseListFile(text: string): string[] {
  const cleaned = text.replace(/^\uFEFF/, '').trim();
  if (!cleaned) return [];
  const rawTokens = cleaned.split(/[\r\n;,]+/);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const tok of rawTokens) {
    const s = tok.replace(/^"|"$/g, '').trim();
    if (!s) continue;
    const norm = s.toLowerCase();
    // Skip obvious single header line when importing exported list CSV
    if (out.length === 0 && (norm === 'valeur' || norm === 'nom' || norm === 'element' || norm === 'élément')) {
      continue;
    }
    if (!seen.has(norm)) {
      seen.add(norm);
      out.push(s);
    }
  }
  return out;
}
