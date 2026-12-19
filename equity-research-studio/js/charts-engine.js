/* ============================================================================
   EQUITYCRAFT STUDIO — Pure SVG/Canvas Chart & Financial Table Engine
   Supports: Bar, Horizontal Bar, Grouped Bar, Stacked Bar, Combo (Bar + Forecast Line),
   Line / Multi-Line, Area, Pie, Donut, and Grouped Institutional Data Tables.
   Includes Smart Paste Auto-Parser (CSV / TSV / Excel / Key-Value / Pipe Tables)
   and High-DPI SVG->PNG converter for Docs & .DOCX export!
   ============================================================================ */

window.EquityApp = window.EquityApp || {};

(function (App) {
  App.CHART_TYPES = [
    { id: 'bar', label: 'Bar Chart' },
    { id: 'combo', label: 'Bar + Forecast Line' },
    { id: 'line', label: 'Line Chart' },
    { id: 'area', label: 'Area Chart' },
    { id: 'grouped_bar', label: 'Grouped Bar' },
    { id: 'stacked_bar', label: 'Stacked Bar' },
    { id: 'hbar', label: 'Horizontal Bar' },
    { id: 'pie', label: 'Pie Chart' },
    { id: 'donut', label: 'Donut Chart' },
    { id: 'table', label: 'Financial Table' }
  ];

  App.CHART_PALETTES = {
    jayabaya: {
      name: 'Jayabaya Navy & Crimson',
      colors: ['#25326c', '#c0392b', '#b0852a', '#2e7d6f', '#6b4c9a', '#3b82b6', '#d97706', '#475569']
    },
    institutional: {
      name: 'Institutional Multi-Series',
      colors: ['#3b6699', '#b84a48', '#8ba654', '#745b91', '#4898ad', '#d6823a', '#4f7a9c', '#a9485a', '#6d8c4d', '#5d5c8c']
    },
    emerald: {
      name: 'Equity Research Emerald',
      colors: ['#166534', '#1e3a5f', '#b45309', '#9f1239', '#0f766e', '#6366f1', '#ca8a04', '#475569']
    },
    terminal: {
      name: 'Terminal Amber & Cyan',
      colors: ['#f59e0b', '#38bdf8', '#f43f5e', '#22c55e', '#a78bfa', '#fb923c', '#2dd4bf', '#e2e8f0']
    }
  };

  function getPalette(name) {
    return (App.CHART_PALETTES[name] || App.CHART_PALETTES.jayabaya).colors;
  }

  function isClockTime(s) {
    return /^\d{1,2}:\d{2}(:\d{2})?(\s*(am|pm|est|edt|cst|pst|utc|gmt|wib|cet|bst))?$/i.test(String(s || '').trim());
  }

  function isDateLike(s) {
    const str = String(s || '').trim();
    if (!str) return false;
    return (
      /^\d{1,4}[-/]\d{1,2}([-/]\d{1,4})?$/.test(str) ||
      /^\d{1,2}-[A-Za-z]{3}(\b|-\d{2,4})/.test(str) ||
      /^[A-Za-z]{3,9}\s+\d{1,2},?\s+\d{4}/.test(str)
    );
  }

  function isMetadataHeader(h) {
    return /^(time|release\s*time|timestamp|date|release\s*date|currency|ccy|impact|importance|notes?|source|unit)$/i.test(
      String(h || '').trim()
    );
  }

  function parseNum(val) {
    if (val === null || val === undefined) return NaN;
    const s = String(val).trim();
    if (!s || s === '-' || s === '—' || /^n\/a$/i.test(s)) return NaN;
    // Never treat clock times (20:30, 19:30, 08:30 AM) or dates as chart numbers!
    if (isClockTime(s) || isDateLike(s)) return NaN;
    // Strip currency symbols, commas, percent, spaces, and optional K/M/B unit suffix
    let cleaned = s.replace(/[$€£¥,\s%]/g, '');
    if (/[kKmMbB]$/.test(cleaned)) {
      cleaned = cleaned.slice(0, -1);
    }
    // Strict full-string numeric match (prevents parseFloat("20:30") === 20!)
    if (!/^[+-]?(\d+(\.\d+)?|\.\d+)$/.test(cleaned)) return NaN;
    const n = Number(cleaned);
    return isFinite(n) ? n : NaN;
  }

  function tryParseCalendarDateMs(s) {
    const clean = String(s || '')
      .replace(/\([^)]*\)/g, '')
      .trim();
    if (!clean) return NaN;
    const ms = Date.parse(clean);
    return isFinite(ms) ? ms : NaN;
  }

  function formatChartXLabel(rawLabel) {
    const s = String(rawLabel || '').trim();
    // Investing.com style: "Dec 15, 2026 (Nov)" -> "Nov '26"
    const inv = s.match(/^[A-Za-z]{3,9}\s+\d{1,2},?\s+(\d{4})\s*\(([A-Za-z]{3,9})\)/);
    if (inv) {
      return `${inv[2]} '${inv[1].slice(2)}`;
    }
    return s.length > 14 ? s.slice(0, 13) + '…' : s;
  }

  // Return only genuine numeric data columns (skipping Time, Date, Notes, etc.)
  App.getPlottableSeries = function (headers, dataRows, chartType) {
    const cols = [];
    for (let c = 1; c < headers.length; c++) {
      const hdr = headers[c] || 'Series ' + c;
      if (isMetadataHeader(hdr)) continue;
      const rawVals = dataRows.map((r) => (r.cells ? r.cells[c] : '')).filter((v) => String(v || '').trim() !== '');
      if (!rawVals.length) continue;
      const clockCount = rawVals.filter((v) => isClockTime(v)).length;
      if (clockCount / rawVals.length >= 0.4) continue;
      const numCount = rawVals.filter((v) => !isNaN(parseNum(v))).length;
      if (numCount / rawVals.length >= 0.45) {
        cols.push({
          colIndex: c,
          name: hdr,
          values: dataRows.map((r) => parseNum(r.cells ? r.cells[c] : ''))
        });
      }
    }

    // In Combo (Bar + Forecast Line) mode, if Actual + Forecast exist alongside Previous/Prior,
    // plot Actual (bars) + Forecast (line) cleanly without duplicating Previous!
    if (chartType === 'combo' && cols.length >= 3) {
      const hasActualOrFirst = cols.some((col) => /actual|cpi|ppi|pce|gdp|pmi|payroll|unemp|jolts|adp/i.test(col.name));
      const hasForecast = cols.some((col) => /forecast|consensus|estimate|expected/i.test(col.name));
      if (hasActualOrFirst && hasForecast) {
        const filtered = cols.filter((col) => !/^(previous|prev|prior|revised)$/i.test(col.name.trim()));
        if (filtered.length >= 2) return filtered;
      }
    }

    return cols;
  };

  function fmtVal(n, suffix) {
    if (isNaN(n)) return '';
    const abs = Math.abs(n);
    const fixed = abs >= 100 ? n.toFixed(0) : abs >= 10 ? n.toFixed(1) : n.toFixed(2);
    const clean = fixed.replace(/\.00$/, '').replace(/(\.\d)0$/, '$1');
    return suffix ? clean + suffix : clean;
  }

  function niceTicks(minVal, maxVal, targetCount) {
    let min = minVal;
    let max = maxVal;
    if (!isFinite(min) || !isFinite(max)) return { min: 0, max: 10, ticks: [0, 2, 4, 6, 8, 10] };
    if (min === max) {
      min = min > 0 ? 0 : min - 1;
      max = max + 1;
    }
    const range = max - min;
    const roughStep = range / Math.max(2, targetCount || 5);
    const mag = Math.pow(10, Math.floor(Math.log10(roughStep)));
    const norm = roughStep / mag;
    let step = mag;
    if (norm <= 1) step = 1 * mag;
    else if (norm <= 2) step = 2 * mag;
    else if (norm <= 2.5) step = 2.5 * mag;
    else if (norm <= 5) step = 5 * mag;
    else step = 10 * mag;

    const niceMin = Math.floor(min / step) * step;
    const niceMax = Math.ceil(max / step) * step;
    const ticks = [];
    for (let v = niceMin; v <= niceMax + step * 0.001; v += step) {
      ticks.push(Math.round(v * 1e6) / 1e6);
    }
    return { min: niceMin, max: niceMax, ticks };
  }

  function svgEsc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* --------------------------------------------------------------------------
     SMART RAW DATA PARSER (CSV / TSV / Excel / Pipe Table / Key-Value Lines)
     -------------------------------------------------------------------------- */
  function splitCsvLine(line, sep) {
    const out = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === sep && !inQuotes) {
        out.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  }

  App.parseRawDataToDataset = function (rawText) {
    const lines = String(rawText || '')
      .replace(/\r\n/g, '\n')
      .replace(/\r/g, '\n')
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l && !/^[-|:\s=+]+$/.test(l));

    if (!lines.length) {
      return { headers: ['Label', 'Value'], rows: [], ySuffix: '', suggestedType: 'bar' };
    }

    // Detect delimiter
    const sample = lines.slice(0, 8).join('\n');
    let mode = 'csv';
    if ((sample.match(/\t/g) || []).length >= lines.length - 1 && sample.includes('\t')) mode = 'tsv';
    else if ((sample.match(/\|/g) || []).length >= lines.length) mode = 'pipe';
    else if ((sample.match(/,/g) || []).length >= Math.max(1, lines.length - 1)) mode = 'csv';
    else if (lines.every((l) => l.includes(':'))) mode = 'kv';
    else mode = 'ws';

    const parsedRows = lines.map((line) => {
      if (mode === 'tsv') return line.split('\t').map((c) => c.trim());
      if (mode === 'pipe') {
        return line
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((c) => c.trim());
      }
      if (mode === 'csv') return splitCsvLine(line, ',');
      if (mode === 'kv') {
        const idx = line.indexOf(':');
        return [line.slice(0, idx).trim(), line.slice(idx + 1).trim()];
      }
      // whitespace separated (2+ spaces or last numeric tokens)
      if (/\s{2,}/.test(line)) return line.split(/\s{2,}/).map((c) => c.trim());
      const parts = line.split(/\s+/);
      if (parts.length >= 2 && !isNaN(parseNum(parts[parts.length - 1]))) {
        return [parts.slice(0, -1).join(' '), parts[parts.length - 1]];
      }
      return parts;
    });

    const maxCols = Math.max(2, ...parsedRows.map((r) => r.length));
    const normRows = parsedRows.map((r) => {
      const copy = r.slice(0, maxCols);
      while (copy.length < maxCols) copy.push('');
      return copy;
    });

    // Determine whether first row is a header row (never treat a === Section === marker as column headers)
    const firstRow = normRows[0];
    const firstIsSectionMarker = /^===\s*(.+?)\s*===$/.test(firstRow[0] || '');
    const firstHasNumbers = firstRow.slice(1).some((c) => !isNaN(parseNum(c)));
    let headers;
    let bodyRows;
    if (!firstIsSectionMarker && !firstHasNumbers && normRows.length > 1) {
      headers = firstRow.map((h, i) => h || (i === 0 ? 'Label' : 'Series ' + i));
      bodyRows = normRows.slice(1);
    } else {
      headers = Array.from({ length: maxCols }, (_, i) => {
        if (firstIsSectionMarker && maxCols === 4) return ['Indicator', 'Actual', 'Forecast', 'Date'][i];
        return i === 0 ? 'Category' : 'Series ' + i;
      });
      bodyRows = normRows;
    }

    // Detect suffix (%, $, etc.)
    let pctHits = 0;
    let numHits = 0;
    bodyRows.forEach((r) => {
      r.slice(1).forEach((c) => {
        if (!isNaN(parseNum(c))) {
          numHits++;
          if (String(c).includes('%')) pctHits++;
        }
      });
    });
    const ySuffix = numHits > 0 && pctHits / numHits >= 0.5 ? '%' : '';

    // Mark potential group rows (like "Inflation | Actual | Forecast | Date")
    const rows = bodyRows.map((cells) => {
      const nonEmptyRest = cells.slice(1).filter(Boolean);
      const restAreTextHeaders =
        nonEmptyRest.length > 0 &&
        nonEmptyRest.every((c) => isNaN(parseNum(c)) && /^(actual|forecast|consensus|date|prior|prev|estimate|change)$/i.test(c));
      const isSectionMarker = /^===\s*(.+?)\s*===$/.test(cells[0]);
      if (isSectionMarker) {
        return {
          isGroup: true,
          cells: [cells[0].replace(/^===\s*|\s*===$/g, ''), ...headers.slice(1)]
        };
      }
      return { isGroup: restAreTextHeaders, cells };
    });

    // Auto-sort reverse-chronological economic calendar pastes (e.g. Investing.com Dec -> Jun)
    // into natural chronological left-to-right order (Jun -> Dec) when no group headers exist
    if (!rows.some((r) => r.isGroup) && rows.length >= 3) {
      const firstMs = tryParseCalendarDateMs(rows[0].cells[0]);
      const lastMs = tryParseCalendarDateMs(rows[rows.length - 1].cells[0]);
      if (!isNaN(firstMs) && !isNaN(lastMs) && firstMs > lastMs) {
        rows.reverse();
      }
    }

    const suggestedType = App.autoDetectChartType(headers, rows, ySuffix);
    return { headers, rows, ySuffix, suggestedType };
  };

  App.autoDetectChartType = function (headers, rows, ySuffix) {
    const dataRows = rows.filter((r) => !r.isGroup);
    const hasGroups = rows.some((r) => r.isGroup);
    if (hasGroups) return 'table';

    const plottable = App.getPlottableSeries(headers, dataRows, 'all');
    const numericCols = plottable.length;
    const plotHdrJoined = plottable.map((p) => p.name).join(' ').toLowerCase();

    // If no plottable numeric columns exist -> Financial Table
    if (numericCols === 0) return 'table';

    // Combo Bar + Line if Forecast/Consensus/Estimate is present with 2+ numeric series (e.g. Actual, Forecast, Previous)
    if (numericCols >= 2 && /(forecast|consensus|estimate|target|expected)/i.test(plotHdrJoined)) {
      // Distinguish a snapshot multi-indicator macro table (rows are different indicators) vs time-series releases
      const timeRows = dataRows.filter(
        (r) => !isNaN(tryParseCalendarDateMs(r.cells[0])) || /(\d{4}|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|q[1-4]|'\d{2})/i.test(r.cells[0] || '')
      ).length;
      if (timeRows >= Math.ceil(dataRows.length * 0.5) || headers.length <= 3) {
        return 'combo';
      }
      return 'table';
    }

    // If many non-numeric text columns (aside from a single Time column) -> Financial Table
    const nonMetaCols = headers.slice(1).filter((h) => !isMetadataHeader(h)).length;
    if (headers.length >= 4 && numericCols < nonMetaCols) return 'table';

    // Pie / Donut if single numeric column, <= 8 positive rows, and looks like allocation/share/weight or sums ~100
    if (numericCols === 1 && dataRows.length >= 2 && dataRows.length <= 8) {
      const nums = plottable[0].values.filter((n) => !isNaN(n));
      const allPos = nums.length === dataRows.length && nums.every((n) => n > 0);
      const sum = nums.reduce((a, b) => a + b, 0);
      if (
        allPos &&
        (/(share|weight|allocation|mix|breakdown|sector|portfolio|composition)/i.test(headers.join(' ').toLowerCase()) ||
          (ySuffix === '%' && sum >= 95 && sum <= 105))
      ) {
        return 'donut';
      }
    }

    // Multi-line if 2+ numeric series with time-like labels
    if (numericCols >= 2) {
      const timeLike = dataRows.filter((r) =>
        /(\d{4}|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|q[1-4]|'\d{2}|202\d)/i.test(r.cells[0] || '')
      ).length;
      if (timeLike >= Math.ceil(dataRows.length * 0.5)) return 'line';
      return 'grouped_bar';
    }

    // Single series: if many time points (>16), line; otherwise bar
    if (dataRows.length > 18) return 'line';
    return 'bar';
  };

  /* --------------------------------------------------------------------------
     INSTITUTIONAL GROUPED FINANCIAL TABLE HTML RENDERER
     -------------------------------------------------------------------------- */
  App.renderChartTableHtml = function (chart) {
    const headers = chart.headers || ['Indicator', 'Actual', 'Forecast', 'Date'];
    const rows = chart.rows || [];
    const hasTopGroup = rows.length > 0 && rows[0].isGroup;

    let thead = '';
    if (!hasTopGroup) {
      thead = `<thead><tr>${headers.map((h) => `<th>${App.escapeHtml(h)}</th>`).join('')}</tr></thead>`;
    }

    const tbodyRows = rows
      .map((r) => {
        const cells = r.cells || [];
        if (r.isGroup) {
          return `<tr class="er-tbl-group-row">${headers
            .map((_, idx) => `<th>${App.escapeHtml(cells[idx] || '')}</th>`)
            .join('')}</tr>`;
        }
        return `<tr>${headers.map((_, idx) => `<td>${App.escapeHtml(cells[idx] || '')}</td>`).join('')}</tr>`;
      })
      .join('');

    return `<table class="er-macro-table">${thead}<tbody>${tbodyRows}</tbody></table>`;
  };

  /* --------------------------------------------------------------------------
     PURE SVG INSTITUTIONAL CHART RENDERER
     -------------------------------------------------------------------------- */
  App.renderChartSvg = function (chart, opts) {
    const W = (opts && opts.width) || 740;
    const H = (opts && opts.height) || 380;
    const isDark = chart.theme === 'dark';
    const bg = isDark ? '#0f131a' : '#ffffff';
    const ink = isDark ? '#e5e7eb' : '#26303d';
    const muted = isDark ? '#9ca3af' : '#5f6b7a';
    const grid = isDark ? '#263042' : '#dfe3ea';
    const colors = getPalette(chart.palette);
    const suffix = chart.ySuffix || '';
    const title = chart.title || '';

    const headers = chart.headers || ['Label', 'Value'];
    const dataRows = (chart.rows || []).filter((r) => !r.isGroup);
    const labels = dataRows.map((r) => (r.cells && r.cells[0]) || '');
    const plottable = App.getPlottableSeries(headers, dataRows, chart.type);
    const seriesCount = Math.max(1, plottable.length);
    const seriesNames = plottable.length ? plottable.map((p) => p.name) : headers.slice(1);
    const seriesValues = plottable.length
      ? plottable.map((p) => p.values)
      : [dataRows.map((r) => parseNum(r.cells ? r.cells[1] : ''))];

    if (!dataRows.length) {
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
        <rect width="${W}" height="${H}" fill="${bg}" />
        <text x="${W / 2}" y="${H / 2}" text-anchor="middle" fill="${muted}" font-family="Segoe UI, sans-serif" font-size="14">No data rows yet — paste data or add rows below.</text>
      </svg>`;
    }

    // PIE / DONUT CHART
    if (chart.type === 'pie' || chart.type === 'donut') {
      const vals = seriesValues[0].map((v) => (isNaN(v) || v < 0 ? 0 : v));
      const total = vals.reduce((a, b) => a + b, 0) || 1;
      const cx = W * 0.34;
      const cy = H * 0.54;
      const rOuter = Math.min(W * 0.24, H * 0.34);
      const rInner = chart.type === 'donut' ? rOuter * 0.54 : 0;

      let angle = -Math.PI / 2;
      let slicesSvg = '';
      let legendSvg = '';

      vals.forEach((v, i) => {
        const frac = v / total;
        const sweep = frac * Math.PI * 2;
        const a1 = angle;
        const a2 = angle + sweep;
        const mid = a1 + sweep / 2;
        angle = a2;

        const col = colors[i % colors.length];
        if (frac >= 0.9999) {
          slicesSvg += `<circle cx="${cx}" cy="${cy}" r="${rOuter}" fill="${col}" />`;
          if (rInner > 0) slicesSvg += `<circle cx="${cx}" cy="${cy}" r="${rInner}" fill="${bg}" />`;
        } else if (frac > 0) {
          const largeArc = sweep > Math.PI ? 1 : 0;
          const x1 = cx + rOuter * Math.cos(a1);
          const y1 = cy + rOuter * Math.sin(a1);
          const x2 = cx + rOuter * Math.cos(a2);
          const y2 = cy + rOuter * Math.sin(a2);
          let d;
          if (rInner > 0) {
            const ix1 = cx + rInner * Math.cos(a2);
            const iy1 = cy + rInner * Math.sin(a2);
            const ix2 = cx + rInner * Math.cos(a1);
            const iy2 = cy + rInner * Math.sin(a1);
            d = `M ${x1} ${y1} A ${rOuter} ${rOuter} 0 ${largeArc} 1 ${x2} ${y2} L ${ix1} ${iy1} A ${rInner} ${rInner} 0 ${largeArc} 0 ${ix2} ${iy2} Z`;
          } else {
            d = `M ${cx} ${cy} L ${x1} ${y1} A ${rOuter} ${rOuter} 0 ${largeArc} 1 ${x2} ${y2} Z`;
          }
          slicesSvg += `<path d="${d}" fill="${col}" stroke="${bg}" stroke-width="2" />`;

          if (frac >= 0.055) {
            const lr = rInner > 0 ? (rOuter + rInner) / 2 : rOuter * 0.65;
            const lx = cx + lr * Math.cos(mid);
            const ly = cy + lr * Math.sin(mid) + 4;
            slicesSvg += `<text x="${lx}" y="${ly}" text-anchor="middle" fill="#ffffff" font-family="Segoe UI, sans-serif" font-size="11.5" font-weight="700">${(frac * 100).toFixed(1)}%</text>`;
          }
        }

        const ly = 84 + i * 26;
        if (ly < H - 16) {
          legendSvg += `
            <rect x="${W * 0.61}" y="${ly - 10}" width="12" height="12" rx="2" fill="${col}" />
            <text x="${W * 0.61 + 19}" y="${ly}" fill="${ink}" font-family="Segoe UI, sans-serif" font-size="12.5">${svgEsc(
              (labels[i] || 'Item ' + (i + 1)).slice(0, 28)
            )}</text>
            <text x="${W - 22}" y="${ly}" text-anchor="end" fill="${muted}" font-family="Segoe UI, sans-serif" font-size="12" font-weight="700">${svgEsc(
              fmtVal(v, suffix)
            )} (${(frac * 100).toFixed(1)}%)</text>
          `;
        }
      });

      const centerLabel =
        chart.type === 'donut'
          ? `<text x="${cx}" y="${cy - 2}" text-anchor="middle" fill="${muted}" font-family="Segoe UI, sans-serif" font-size="11">Total</text>
             <text x="${cx}" y="${cy + 16}" text-anchor="middle" fill="${ink}" font-family="Segoe UI, sans-serif" font-size="16" font-weight="700">${svgEsc(
               fmtVal(total, suffix)
             )}</text>`
          : '';

      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
        <rect width="${W}" height="${H}" fill="${bg}" />
        <text x="${W / 2}" y="34" text-anchor="middle" fill="${ink}" font-family="Segoe UI, Arial, sans-serif" font-size="18" font-weight="700">${svgEsc(title)}</text>
        ${slicesSvg}
        ${centerLabel}
        ${legendSvg}
      </svg>`;
    }

    // HORIZONTAL BAR CHART
    if (chart.type === 'hbar') {
      const vals = seriesValues[0].map((v) => (isNaN(v) ? 0 : v));
      const minV = Math.min(0, ...vals);
      const maxV = Math.max(0, ...vals);
      const tickInfo = niceTicks(minV, maxV, 5);
      const padL = 155;
      const padR = 46;
      const padT = 56;
      const padB = 42;
      const plotW = W - padL - padR;
      const plotH = H - padT - padB;
      const xScale = (v) => padL + ((v - tickInfo.min) / (tickInfo.max - tickInfo.min || 1)) * plotW;
      const zeroX = xScale(0);
      const rowH = plotH / Math.max(1, labels.length);
      const barH = Math.min(28, rowH * 0.62);

      let gridSvg = '';
      tickInfo.ticks.forEach((t) => {
        const x = xScale(t);
        gridSvg += `<line x1="${x}" y1="${padT}" x2="${x}" y2="${padT + plotH}" stroke="${grid}" stroke-width="1" />`;
        gridSvg += `<text x="${x}" y="${padT + plotH + 18}" text-anchor="middle" fill="${muted}" font-family="Segoe UI, sans-serif" font-size="11">${svgEsc(
          fmtVal(t, suffix)
        )}</text>`;
      });

      let barsSvg = '';
      vals.forEach((v, i) => {
        const y = padT + i * rowH + (rowH - barH) / 2;
        const xVal = xScale(v);
        const bx = Math.min(zeroX, xVal);
        const bw = Math.max(1, Math.abs(xVal - zeroX));
        const col = colors[i % colors.length];
        barsSvg += `<rect x="${bx}" y="${y}" width="${bw}" height="${barH}" rx="2" fill="${col}" />`;
        barsSvg += `<text x="${padL - 10}" y="${y + barH / 2 + 4}" text-anchor="end" fill="${ink}" font-family="Segoe UI, sans-serif" font-size="11.5">${svgEsc(
          (labels[i] || '').slice(0, 22)
        )}</text>`;
        if (chart.showValues) {
          const tx = v >= 0 ? bx + bw + 6 : bx - 6;
          const anchor = v >= 0 ? 'start' : 'end';
          barsSvg += `<text x="${tx}" y="${y + barH / 2 + 4}" text-anchor="${anchor}" fill="${muted}" font-family="Segoe UI, sans-serif" font-size="11" font-weight="600">${svgEsc(
            fmtVal(v, suffix)
          )}</text>`;
        }
      });

      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
        <rect width="${W}" height="${H}" fill="${bg}" />
        <text x="${W / 2}" y="32" text-anchor="middle" fill="${ink}" font-family="Segoe UI, sans-serif" font-size="17" font-weight="700">${svgEsc(title)}</text>
        ${gridSvg}
        <line x1="${zeroX}" y1="${padT}" x2="${zeroX}" y2="${padT + plotH}" stroke="${muted}" stroke-width="1.2" />
        ${barsSvg}
      </svg>`;
    }

    // CARTESIAN CHARTS: bar, grouped_bar, stacked_bar, combo, line, area
    const padL = 62;
    const padR = 26;
    const padT = 56;
    const rotateLabels = labels.length > 7 || labels.some((l) => l.length > 8);
    const hasLegend = seriesCount > 1 || chart.type === 'combo';
    const padB = (rotateLabels ? 68 : 44) + (hasLegend ? 28 : 4);
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    // Compute min/max Y
    let allVals = [];
    if (chart.type === 'stacked_bar') {
      for (let i = 0; i < labels.length; i++) {
        let posSum = 0;
        let negSum = 0;
        for (let s = 0; s < seriesCount; s++) {
          const v = seriesValues[s][i];
          if (!isNaN(v)) {
            if (v >= 0) posSum += v;
            else negSum += v;
          }
        }
        allVals.push(posSum, negSum);
      }
    } else if (chart.type === 'bar') {
      allVals = seriesValues[0].filter((v) => !isNaN(v));
    } else {
      seriesValues.forEach((arr) => arr.forEach((v) => !isNaN(v) && allVals.push(v)));
    }

    let rawMin = allVals.length ? Math.min(...allVals) : 0;
    let rawMax = allVals.length ? Math.max(...allVals) : 10;
    if (['bar', 'grouped_bar', 'stacked_bar', 'combo'].includes(chart.type)) {
      rawMin = Math.min(0, rawMin);
      rawMax = Math.max(0, rawMax);
    } else {
      const margin = (rawMax - rawMin) * 0.1 || 0.5;
      rawMin = rawMin >= 0 && rawMin - margin < 0 ? 0 : rawMin - margin;
      rawMax = rawMax + margin;
    }

    const tickInfo = niceTicks(rawMin, rawMax, 5);
    const yScale = (v) => padT + plotH - ((v - tickInfo.min) / (tickInfo.max - tickInfo.min || 1)) * plotH;
    const zeroY = yScale(Math.max(tickInfo.min, Math.min(tickInfo.max, 0)));

    // Gridlines & Y labels
    let gridSvg = '';
    tickInfo.ticks.forEach((t) => {
      const y = yScale(t);
      const isZero = Math.abs(t) < 1e-9;
      gridSvg += `<line x1="${padL}" y1="${y}" x2="${padL + plotW}" y2="${y}" stroke="${isZero ? muted : grid}" stroke-width="${
        isZero ? 1.2 : 1
      }" />`;
      gridSvg += `<text x="${padL - 8}" y="${y + 4}" text-anchor="end" fill="${muted}" font-family="Segoe UI, sans-serif" font-size="11">${svgEsc(
        fmtVal(t, suffix)
      )}</text>`;
    });

    const n = Math.max(1, labels.length);
    const stepX = plotW / n;
    const centerX = (i) => padL + i * stepX + stepX / 2;

    // X-axis labels
    let xLabelsSvg = '';
    const maxLabels = 18;
    const labelEvery = Math.max(1, Math.ceil(n / maxLabels));
    labels.forEach((lbl, i) => {
      if (i % labelEvery !== 0 && i !== n - 1) return;
      const x = centerX(i);
      const y = padT + plotH + 15;
      const shortLbl = formatChartXLabel(lbl);
      if (rotateLabels) {
        xLabelsSvg += `<text x="${x}" y="${y}" text-anchor="end" transform="rotate(-40 ${x} ${y})" fill="${muted}" font-family="Segoe UI, sans-serif" font-size="10.5">${svgEsc(
          shortLbl
        )}</text>`;
      } else {
        xLabelsSvg += `<text x="${x}" y="${y + 3}" text-anchor="middle" fill="${muted}" font-family="Segoe UI, sans-serif" font-size="11">${svgEsc(
          shortLbl
        )}</text>`;
      }
    });

    let plotSvg = '';

    if (chart.type === 'bar') {
      const bw = Math.min(44, stepX * 0.64);
      const multiColor = chart.palette === 'institutional';
      seriesValues[0].forEach((v, i) => {
        if (isNaN(v)) return;
        const x = centerX(i) - bw / 2;
        const yv = yScale(v);
        const by = Math.min(zeroY, yv);
        const bh = Math.max(1, Math.abs(yv - zeroY));
        const col = multiColor ? colors[i % colors.length] : colors[0];
        plotSvg += `<rect x="${x}" y="${by}" width="${bw}" height="${bh}" rx="1.5" fill="${col}" />`;
        if (chart.showValues && n <= 24) {
          const ty = v >= 0 ? by - 5 : by + bh + 12;
          plotSvg += `<text x="${centerX(i)}" y="${ty}" text-anchor="middle" fill="${muted}" font-family="Segoe UI, sans-serif" font-size="9.5" font-weight="600">${svgEsc(
            fmtVal(v, suffix)
          )}</text>`;
        }
      });
    } else if (chart.type === 'grouped_bar') {
      const groupW = stepX * 0.74;
      const bw = Math.min(28, groupW / seriesCount - 2);
      const totalW = bw * seriesCount + (seriesCount - 1) * 2;
      for (let i = 0; i < n; i++) {
        const startX = centerX(i) - totalW / 2;
        for (let s = 0; s < seriesCount; s++) {
          const v = seriesValues[s][i];
          if (isNaN(v)) continue;
          const x = startX + s * (bw + 2);
          const yv = yScale(v);
          const by = Math.min(zeroY, yv);
          const bh = Math.max(1, Math.abs(yv - zeroY));
          plotSvg += `<rect x="${x}" y="${by}" width="${bw}" height="${bh}" rx="1" fill="${colors[s % colors.length]}" />`;
        }
      }
    } else if (chart.type === 'stacked_bar') {
      const bw = Math.min(44, stepX * 0.62);
      for (let i = 0; i < n; i++) {
        let posAcc = 0;
        let negAcc = 0;
        for (let s = 0; s < seriesCount; s++) {
          const v = seriesValues[s][i];
          if (isNaN(v) || v === 0) continue;
          const x = centerX(i) - bw / 2;
          let yTop, yBot;
          if (v > 0) {
            yBot = yScale(posAcc);
            posAcc += v;
            yTop = yScale(posAcc);
          } else {
            yTop = yScale(negAcc);
            negAcc += v;
            yBot = yScale(negAcc);
          }
          plotSvg += `<rect x="${x}" y="${yTop}" width="${bw}" height="${Math.max(1, yBot - yTop)}" fill="${
            colors[s % colors.length]
          }" />`;
        }
      }
    } else if (chart.type === 'combo') {
      // Series 0 = Actual Bars (Navy), Series 1+ = Forecast Line (Crimson)
      const bw = Math.min(34, stepX * 0.44);
      seriesValues[0].forEach((v, i) => {
        if (isNaN(v)) return;
        const x = centerX(i) - bw / 2;
        const yv = yScale(v);
        const by = Math.min(zeroY, yv);
        const bh = Math.max(1, Math.abs(yv - zeroY));
        plotSvg += `<rect x="${x}" y="${by}" width="${bw}" height="${bh}" fill="${colors[0]}" />`;
      });

      for (let s = 1; s < seriesCount; s++) {
        const col = colors[s % colors.length];
        let segs = [];
        let curSeg = [];
        for (let i = 0; i < n; i++) {
          const v = seriesValues[s][i];
          if (isNaN(v)) {
            if (curSeg.length) {
              segs.push(curSeg);
              curSeg = [];
            }
          } else {
            curSeg.push(`${centerX(i)},${yScale(v)}`);
          }
        }
        if (curSeg.length) segs.push(curSeg);
        segs.forEach((pts) => {
          if (pts.length >= 2) {
            plotSvg += `<polyline fill="none" stroke="${col}" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round" points="${pts.join(
              ' '
            )}" />`;
          }
        });
      }
    } else if (chart.type === 'line' || chart.type === 'area') {
      for (let s = 0; s < seriesCount; s++) {
        const col = colors[s % colors.length];
        let segs = [];
        let curSeg = [];
        for (let i = 0; i < n; i++) {
          const v = seriesValues[s][i];
          if (isNaN(v)) {
            if (curSeg.length) {
              segs.push(curSeg);
              curSeg = [];
            }
          } else {
            curSeg.push({ x: centerX(i), y: yScale(v), v });
          }
        }
        if (curSeg.length) segs.push(curSeg);

        segs.forEach((seg) => {
          if (chart.type === 'area' && seg.length >= 2) {
            const first = seg[0];
            const last = seg[seg.length - 1];
            const areaPts = `${first.x},${zeroY} ` + seg.map((p) => `${p.x},${p.y}`).join(' ') + ` ${last.x},${zeroY}`;
            plotSvg += `<polygon points="${areaPts}" fill="${col}" fill-opacity="0.18" />`;
          }
          if (seg.length >= 2) {
            plotSvg += `<polyline fill="none" stroke="${col}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" points="${seg
              .map((p) => `${p.x},${p.y}`)
              .join(' ')}" />`;
          }
          if (n <= 18) {
            seg.forEach((p) => {
              plotSvg += `<circle cx="${p.x}" cy="${p.y}" r="3.2" fill="${col}" stroke="${bg}" stroke-width="1.2" />`;
              if (chart.showValues && seriesCount === 1) {
                plotSvg += `<text x="${p.x}" y="${p.y - 8}" text-anchor="middle" fill="${muted}" font-family="Segoe UI, sans-serif" font-size="10">${svgEsc(
                  fmtVal(p.v, suffix)
                )}</text>`;
              }
            });
          }
        });
      }
    }

    // Optional Callout Arrow Annotation (e.g. "No Release" or "Release Due" like PDF pages 13-14!)
    let calloutSvg = '';
    const cIdx = Number(chart.calloutIndex);
    if (chart.calloutLabel && cIdx >= 0 && cIdx < n) {
      const cx = centerX(cIdx);
      const topY = padT + 28;
      const botY = padT + plotH - 4;
      calloutSvg = `
        <text x="${cx}" y="${topY - 7}" text-anchor="middle" fill="${ink}" font-family="Segoe UI, sans-serif" font-size="12.5" font-weight="700">${svgEsc(
          chart.calloutLabel
        )}</text>
        <line x1="${cx}" y1="${topY}" x2="${cx}" y2="${botY - 8}" stroke="${ink}" stroke-width="1.5" />
        <polygon points="${cx},${botY} ${cx - 5},${botY - 10} ${cx + 5},${botY - 10}" fill="${ink}" />
      `;
    }

    // Legend
    let legendSvg = '';
    if (hasLegend) {
      const ly = H - 14;
      const itemW = 118;
      const startX = W / 2 - (seriesNames.length * itemW) / 2;
      seriesNames.forEach((name, s) => {
        const lx = startX + s * itemW;
        const col = colors[s % colors.length];
        if (chart.type === 'line' || (chart.type === 'combo' && s > 0)) {
          legendSvg += `<line x1="${lx}" y1="${ly - 4}" x2="${lx + 22}" y2="${ly - 4}" stroke="${col}" stroke-width="3" />`;
        } else {
          legendSvg += `<rect x="${lx}" y="${ly - 9}" width="18" height="9" fill="${col}" />`;
        }
        legendSvg += `<text x="${lx + 27}" y="${ly}" fill="${muted}" font-family="Segoe UI, sans-serif" font-size="11.5" font-weight="600">${svgEsc(
          name.slice(0, 16)
        )}</text>`;
      });
    }

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
      <rect width="${W}" height="${H}" fill="${bg}" />
      <text x="${W / 2}" y="32" text-anchor="middle" fill="${ink}" font-family="Segoe UI, Arial, sans-serif" font-size="18" font-weight="700">${svgEsc(title)}</text>
      ${gridSvg}
      ${plotSvg}
      ${calloutSvg}
      ${xLabelsSvg}
      ${legendSvg}
    </svg>`;
  };

  /* --------------------------------------------------------------------------
     CONVERT SVG CHART TO HIGH-DPI PNG DATA URL (for Docs, Print & .DOCX)
     -------------------------------------------------------------------------- */
  App.chartToPngDataUrl = function (chart, scale) {
    return new Promise((resolve) => {
      const W = 740;
      const H = 380;
      const s = scale || 2;
      const svgStr = App.renderChartSvg(chart, { width: W, height: H });
      const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = W * s;
        canvas.height = H * s;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = chart.theme === 'dark' ? '#0f131a' : '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(url);
        resolve(canvas.toDataURL('image/png'));
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgStr));
      };
      img.src = url;
    });
  };

  /* --------------------------------------------------------------------------
     AUTOMATIC JAYABAYA-STYLE DATA DESCRIPTION GENERATOR
     Generates institutional equity/macro research commentary matching the house
     report style: Figure/Table reference, bold key thesis, latest print vs
     forecast/consensus, trend direction, peak/trough, spread, and implication.
     -------------------------------------------------------------------------- */
  App.generateChartCommentaryHtml = function (chart) {
    if (!chart) return '';
    const ref = (chart.figureNumber || (chart.type === 'table' ? 'Table' : 'Figure')).trim();
    const title = (chart.title || 'the dataset').trim();
    const suffix = chart.ySuffix || '';
    const headers = chart.headers || ['Category', 'Value'];
    const rows = chart.rows || [];
    const dataRows = rows.filter((r) => !r.isGroup);

    if (!dataRows.length) {
      return `<p>${App.escapeHtml(ref)} summarizes ${App.escapeHtml(title)}. Add or paste data rows to generate an automated analytical breakdown.</p>`;
    }

    const esc = App.escapeHtml;
    const fmt = (v) => esc(fmtVal(v, suffix));

    // 1. FINANCIAL DATA TABLE (e.g. US Macroeconomics Data with Actual vs Forecast)
    if (chart.type === 'table') {
      const actIdx = headers.findIndex((h) => /actual|latest|current|value/i.test(h));
      const fcIdx = headers.findIndex((h) => /forecast|consensus|estimate|expected/i.test(h));
      const groups = [];
      let curGroup = null;
      rows.forEach((r) => {
        if (r.isGroup) {
          curGroup = { name: (r.cells && r.cells[0]) || 'Section', items: [] };
          groups.push(curGroup);
        } else {
          if (!curGroup) {
            curGroup = { name: title, items: [] };
            groups.push(curGroup);
          }
          curGroup.items.push(r.cells || []);
        }
      });

      let beats = 0;
      let misses = 0;
      let inLine = 0;
      const highlights = [];

      dataRows.forEach((r) => {
        const c = r.cells || [];
        const name = c[0] || '';
        const aRaw = actIdx >= 0 ? c[actIdx] : c[1];
        const fRaw = fcIdx >= 0 ? c[fcIdx] : '';
        const aNum = parseNum(aRaw);
        const fNum = parseNum(fRaw);
        if (!isNaN(aNum) && !isNaN(fNum)) {
          const diff = aNum - fNum;
          if (Math.abs(diff) < 1e-6) inLine++;
          else if (diff > 0) {
            beats++;
            highlights.push({ name, aRaw, fRaw, dir: 'above', mag: Math.abs(diff) });
          } else {
            misses++;
            highlights.push({ name, aRaw, fRaw, dir: 'below', mag: Math.abs(diff) });
          }
        }
      });

      const groupNames = groups.map((g) => g.name).filter(Boolean);
      const scopePhrase =
        groupNames.length > 1
          ? `across ${groupNames.map((n) => `<strong>${esc(n)}</strong>`).join(', ')}`
          : `covering <strong>${dataRows.length} key indicators</strong>`;

      let stance = 'mixed macroeconomic conditions with diverging signals across sectors';
      if (beats > misses && beats >= 2) stance = '<strong>resilient upside surprises</strong> relative to consensus expectations';
      else if (misses > beats && misses >= 2) stance = '<strong>softening momentum</strong>, with multiple prints falling below market expectations';
      else if (inLine >= beats && inLine >= misses && inLine > 0) stance = '<strong>broadly in-line readings</strong>, signaling an economy tracking consensus forecasts';

      const topH = highlights.slice(0, 3).map((h) => `${esc(h.name)} (${esc(h.aRaw)} vs. ${esc(h.fRaw)} forecast)`);
      const detailSent = topH.length
        ? `Notable readings include ${topH.join(', ')}.`
        : `Across the table, ${esc(ref)} tracks ${dataRows
            .slice(0, 3)
            .map((r) => `${esc(r.cells[0])} at ${esc(r.cells[actIdx >= 0 ? actIdx : 1] || '—')}`)
            .join(', ')}.`;

      const compareClause =
        beats + misses + inLine > 0
          ? ` Out of ${beats + misses + inLine} forecasted releases, <strong>${beats} beat</strong>, <strong>${misses} missed</strong>, and <strong>${inLine} came in line</strong> with consensus.`
          : '';

      return `<p>${esc(ref)} presents ${esc(title)} ${scopePhrase}, pointing to ${stance}.${compareClause}</p><p>${detailSent} Collectively, the dataset underscores the balance of risks shaping near-term monetary policy and asset pricing.</p>`;
    }

    const plottable = App.getPlottableSeries(headers, dataRows, chart.type);
    const labels = dataRows.map((r) => formatChartXLabel((r.cells && r.cells[0]) || ''));
    const rawLabels = dataRows.map((r) => (r.cells && r.cells[0]) || '');

    if (!plottable.length) {
      return `<p>${esc(ref)} illustrates ${esc(title)} across ${dataRows.length} observations.</p>`;
    }

    // 2. PIE / DONUT CHART (Allocation / Breakdown)
    if (chart.type === 'pie' || chart.type === 'donut') {
      const vals = plottable[0].values.map((v, i) => ({
        label: rawLabels[i] || `Segment ${i + 1}`,
        val: isNaN(v) ? 0 : Math.max(0, v)
      }));
      const total = vals.reduce((s, x) => s + x.val, 0) || 1;
      const sorted = vals.slice().sort((a, b) => b.val - a.val);
      const top1 = sorted[0];
      const top2 = sorted[1];
      const small = sorted[sorted.length - 1];
      const top1Pct = ((top1.val / total) * 100).toFixed(1);
      const top2CombPct = top2 ? (((top1.val + top2.val) / total) * 100).toFixed(1) : top1Pct;

      const concPhrase =
        Number(top1Pct) >= 40
          ? `reflecting a <strong>concentrated positioning</strong> led by ${esc(top1.label)}`
          : `indicating a <strong>broadly diversified allocation</strong> across ${vals.length} segments`;

      return `<p>${esc(ref)} breaks down ${esc(title)}, ${concPhrase}. <strong>${esc(top1.label)}</strong> represents the largest share at <strong>${top1Pct}%</strong>${
        top2 ? `, followed by ${esc(top2.label)} (${((top2.val / total) * 100).toFixed(1)}%), with the top two categories accounting for <strong>${top2CombPct}%</strong> of the total` : ''
      }.</p><p>By contrast, ${esc(small.label)} carries the smallest weight at ${((small.val / total) * 100).toFixed(1)}%, highlighting where marginal exposure remains most selective.</p>`;
    }

    // 3. COMBO CHART (Actual Bars vs Forecast Line — e.g. PPI/CPI/PCE, ADP, JOLTS)
    if (chart.type === 'combo' && plottable.length >= 2) {
      const act = plottable[0];
      const fc = plottable[1];
      const validPts = [];
      for (let i = 0; i < dataRows.length; i++) {
        if (!isNaN(act.values[i])) {
          validPts.push({ i, lbl: labels[i] || rawLabels[i], a: act.values[i], f: fc.values[i] });
        }
      }
      if (!validPts.length) return `<p>${esc(ref)} compares ${esc(act.name)} against ${esc(fc.name)}.</p>`;

      const first = validPts[0];
      const last = validPts[validPts.length - 1];
      const peak = validPts.reduce((b, p) => (p.a > b.a ? p : b), validPts[0]);
      const trough = validPts.reduce((b, p) => (p.a < b.a ? p : b), validPts[0]);

      let beats = 0;
      let misses = 0;
      validPts.forEach((p) => {
        if (!isNaN(p.f)) {
          if (p.a > p.f + 1e-6) beats++;
          else if (p.a < p.f - 1e-6) misses++;
        }
      });

      const deltaTrend = last.a - first.a;
      const trendWord =
        deltaTrend > 0.15
          ? '<strong>forming a broader uptrend</strong>'
          : deltaTrend < -0.15
          ? '<strong>cooling in a downward trajectory</strong>'
          : '<strong>holding in a relatively range-bound trend</strong>';

      let latestVsFc = `stands at <strong>${fmt(last.a)}</strong> as of ${esc(last.lbl)}`;
      if (!isNaN(last.f)) {
        const diff = last.a - last.f;
        if (Math.abs(diff) < 1e-6) {
          latestVsFc = `came in <strong>in line with expectations at ${fmt(last.a)}</strong> in ${esc(last.lbl)}`;
        } else if (diff > 0) {
          latestVsFc = `printed <strong>above expectations at ${fmt(last.a)}</strong> versus the ${fmt(last.f)} forecast in ${esc(last.lbl)}`;
        } else {
          latestVsFc = `came in <strong>below expectations at ${fmt(last.a)}</strong> versus the ${fmt(last.f)} forecast in ${esc(last.lbl)}`;
        }
      }

      const surpriseTone =
        beats > misses
          ? `Over the ${first.lbl}–${last.lbl} window, actual releases beat consensus in <strong>${beats} of ${validPts.length} periods</strong>, signaling persistent upside pressure.`
          : misses > beats
          ? `Over the ${first.lbl}–${last.lbl} window, actual prints fell short of expectations in <strong>${misses} of ${validPts.length} periods</strong>, pointing to softer underlying momentum.`
          : `Across the observed period, readings have largely tracked market consensus with balanced upside and downside surprises.`;

      const calloutNote =
        chart.calloutLabel && Number(chart.calloutIndex) >= 0 && labels[Number(chart.calloutIndex)]
          ? ` Note that ${esc(labels[Number(chart.calloutIndex)])} is marked as <strong>${esc(chart.calloutLabel)}</strong>.`
          : '';

      return `<p>${esc(ref)} tracks ${esc(title)} from ${esc(first.lbl)} to ${esc(last.lbl)}, ${trendWord}. The latest ${esc(act.name)} reading ${latestVsFc}, after peaking at <strong>${fmt(
        peak.a
      )}</strong> (${esc(peak.lbl)}) and touching a period low of ${fmt(trough.a)} (${esc(trough.lbl)}).</p><p>${surpriseTone}${calloutNote} Market participants should monitor whether subsequent releases confirm this trajectory or force a repricing in policy expectations.</p>`;
    }

    // 4. MULTI-SERIES LINE / AREA / GROUPED / STACKED BAR (e.g. US 2Y vs 20Y Bond Yield)
    if (plottable.length >= 2) {
      const s1 = plottable[0];
      const s2 = plottable[1];
      const v1 = s1.values.map((v, i) => ({ v, lbl: labels[i] })).filter((x) => !isNaN(x.v));
      const v2 = s2.values.map((v, i) => ({ v, lbl: labels[i] })).filter((x) => !isNaN(x.v));

      if (v1.length && v2.length) {
        const f1 = v1[0], l1 = v1[v1.length - 1];
        const f2 = v2[0], l2 = v2[v2.length - 1];
        const d1 = l1.v - f1.v;
        const d2 = l2.v - f2.v;
        const dir1 = d1 > 0 ? 'rose' : d1 < 0 ? 'declined' : 'held steady';
        const dir2 = d2 > 0 ? 'rose' : d2 < 0 ? 'declined' : 'held steady';
        const spreadStart = f2.v - f1.v;
        const spreadEnd = l2.v - l1.v;
        const spreadDir =
          spreadEnd < 0
            ? 'an <strong>inverted spread</strong>, a historically significant warning signal'
            : spreadEnd > spreadStart + 0.05
            ? 'a <strong>widening spread</strong>'
            : spreadEnd < spreadStart - 0.05
            ? 'a <strong>narrowing spread</strong>'
            : 'a <strong>stable spread</strong>';

        return `<p>${esc(ref)} compares <strong>${esc(s1.name)}</strong> and <strong>${esc(s2.name)}</strong> from ${esc(f1.lbl)} through ${esc(l1.lbl)}. Over this timeframe, ${esc(
          s1.name
        )} ${dir1} from ${fmt(f1.v)} to <strong>${fmt(l1.v)}</strong>, while ${esc(s2.name)} ${dir2} from ${fmt(f2.v)} to <strong>${fmt(l2.v)}</strong>.</p><p>The gap between ${esc(
          s2.name
        )} and ${esc(s1.name)} currently sits at <strong>${fmt(spreadEnd)}</strong> (versus ${fmt(spreadStart)} at the start of the period), reflecting ${spreadDir} as markets price shifting growth and monetary expectations.</p>`;
      }
    }

    // 5. SINGLE-SERIES BAR / HORIZONTAL BAR / LINE / AREA (e.g. US GDP Growth, OAS Spread)
    const s0 = plottable[0];
    const pts = s0.values.map((v, i) => ({ v, lbl: labels[i] || rawLabels[i] })).filter((x) => !isNaN(x.v));
    if (!pts.length) return `<p>${esc(ref)} depicts ${esc(title)}.</p>`;

    const first = pts[0];
    const last = pts[pts.length - 1];
    const peak = pts.reduce((b, p) => (p.v > b.v ? p : b), pts[0]);
    const trough = pts.reduce((b, p) => (p.v < b.v ? p : b), pts[0]);
    const avg = pts.reduce((sum, p) => sum + p.v, 0) / pts.length;
    const negCount = pts.filter((p) => p.v < 0).length;

    const trendDesc =
      last.v > first.v && last.v > avg
        ? '<strong>an expanding upward trend</strong> above its historical average'
        : last.v < first.v && last.v < avg
        ? '<strong>a continuing slowdown</strong>, trading below its period average'
        : last.v >= avg
        ? '<strong>elevated levels</strong> relative to the multi-period mean'
        : '<strong>subdued momentum</strong> below its historical mean';

    const negNote =
      negCount > 0
        ? ` Notably, the series recorded <strong>${negCount} negative contraction period${negCount > 1 ? 's' : ''}</strong>, bottoming at ${fmt(trough.v)} in ${esc(trough.lbl)}.`
        : ` The series reached a period low of ${fmt(trough.v)} (${esc(trough.lbl)}) and averaged ${fmt(avg)} overall.`;

    return `<p>${esc(ref)} captures ${esc(title)} from ${esc(first.lbl)} to ${esc(last.lbl)}, indicating ${trendDesc}. The latest reading stands at <strong>${fmt(
      last.v
    )}</strong> (${esc(last.lbl)}), compared with a peak of <strong>${fmt(peak.v)}</strong> recorded in ${esc(peak.lbl)}.</p><p>${negNote.trim()} Sustained movement relative to the ${fmt(
      avg
    )} period average remains a key benchmark for assessing whether underlying conditions are stabilizing or deteriorating.</p>`;
  };

  /* --------------------------------------------------------------------------
     BUILD INSERTABLE HTML SNIPPET FOR BUILT-IN DOCS (100% synced with Graph Builder)
     -------------------------------------------------------------------------- */
  App.buildChartDocInnerHtml = async function (chart) {
    const caption = chart.caption || (chart.figureNumber ? `${chart.figureNumber}: ${chart.title}` : chart.title);
    if (chart.type === 'table') {
      return `${App.renderChartTableHtml(chart)}${
        caption ? `<div class="er-doc-figcaption">${App.escapeHtml(caption)}</div>` : ''
      }`;
    }
    const pngUrl = await App.chartToPngDataUrl(chart, 2);
    const borderCol = chart.theme === 'dark' ? '#273245' : '#d4d8e0';
    return `<img src="${pngUrl}" alt="${App.escapeHtml(caption)}" style="width:100%;max-width:100%;height:auto;border:1px solid ${borderCol};border-radius:3px;display:block;margin:0 auto" />${
      caption ? `<div class="er-doc-figcaption">${App.escapeHtml(caption)}</div>` : ''
    }`;
  };

  App.buildChartDocSnippet = async function (chart) {
    const inner = await App.buildChartDocInnerHtml(chart);
    const includeDesc = chart.includeDescription !== false;
    const descHtml = includeDesc ? chart.descriptionHtml || App.generateChartCommentaryHtml(chart) : '';
    return `<div class="er-doc-figure" data-chart-id="${App.escapeHtml(chart.id)}" contenteditable="false">${inner}</div>${descHtml}<p><br></p>`;
  };

  // Refresh every embedded [data-chart-id] block in an HTML string so Equity Docs
  // ALWAYS reflects the exact latest settings (type, data, palette, theme, unit, callout, caption)
  App.syncEmbeddedChartsInHtml = async function (html, charts) {
    if (!html || !charts || !charts.length || !String(html).includes('data-chart-id')) return { html, updated: 0 };
    const wrap = document.createElement('div');
    wrap.innerHTML = html;
    const nodes = Array.from(wrap.querySelectorAll('[data-chart-id]'));
    if (!nodes.length) return { html, updated: 0 };
    let updated = 0;
    for (const node of nodes) {
      const cid = node.getAttribute('data-chart-id');
      const chart = charts.find((c) => c.id === cid);
      if (!chart) continue;
      const inner = await App.buildChartDocInnerHtml(chart);
      if (node.tagName.toUpperCase() === 'FIGURE') {
        const div = document.createElement('div');
        div.className = 'er-doc-figure';
        div.setAttribute('data-chart-id', chart.id);
        div.setAttribute('contenteditable', 'false');
        div.innerHTML = inner;
        node.replaceWith(div);
      } else {
        node.className = 'er-doc-figure';
        node.setAttribute('contenteditable', 'false');
        node.innerHTML = inner;
      }
      updated++;
    }
    return { html: wrap.innerHTML, updated };
  };

  App.syncEmbeddedChartsInIssue = async function (issue) {
    if (!issue || !issue.reportSections || !issue.charts || !issue.charts.length) return 0;
    let total = 0;
    for (const sec of issue.reportSections) {
      const res = await App.syncEmbeddedChartsInHtml(sec.htmlContent, issue.charts);
      if (res.updated > 0) {
        sec.htmlContent = res.html;
        total += res.updated;
      }
    }
    if (total > 0) App.saveState(true);
    return total;
  };
})(window.EquityApp);
