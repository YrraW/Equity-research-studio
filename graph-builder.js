/* ============================================================================
   EQUITYCRAFT STUDIO — Dedicated Workspace: Graph & Table Auto-Builder
   - Paste raw data from Excel, CSV, Bloomberg, FRED, TradingEconomics, or upload .csv
   - Auto-detects chart/table type & instantly renders live preview
   - Switch between Bar, Combo (Bar + Forecast Line), Line, Area, Grouped Bar,
     Stacked Bar, Horizontal Bar, Pie, Donut, or Styled Financial Table with 1 click
   - Full interactive spreadsheet grid editor + Callout annotations ("No Release")
   - Download PNG / SVG or 1-Click Insert into Equity Report or Technicals Doc!
   ============================================================================ */

window.EquityApp = window.EquityApp || {};

(function (App) {
  let selectedChartId = null;
  let rawPasteDraft = '';

  const QUICK_PRESETS = {
    macro_table: {
      title: 'US Macroeconomics Data',
      figureNumber: 'Table 2.1',
      raw: `=== Economic growth ===
GDP Growth QoQ,1.50%,1.50%,26-Aug
Manufacturing PMI,54.6,55.2,1-Sep
Services PMI,55.4,54.1,3-Sep
Retail Sales MoM,-0.60%,0.10%,14-Aug
=== Inflation ===
CPI YoY,3.40%,3.40%,11-Sep
PPI YoY,5.40%,5.30%,9-Sep
PCE YoY,3.30%,3.30%,25-Aug
=== Jobs market ===
Non-Farm Payroll,162k,55k,4-Sep
Unemployment Rate,4.10%,4.10%,4-Sep`
    },
    inflation_combo: {
      title: 'US CPI vs Forecast (% YoY)',
      figureNumber: 'Figure 2.5',
      raw: `Month,CPI,Forecast
Aug,2.90%,2.95%
Sep,3.00%,3.10%
Oct,,
Nov,2.70%,3.10%
Dec,2.70%,2.70%
Jan,2.45%,2.55%
Feb,2.40%,2.45%
Mar,3.30%,3.35%
Apr,3.80%,3.70%
May,4.15%,4.20%
Jun,3.50%,3.80%
Jul,3.40%,3.40%
Aug,3.40%,3.40%`
    },
    sector_pie: {
      title: 'Revenue Breakdown by Segment (%)',
      figureNumber: 'Figure 2.6',
      raw: `Segment,Share %
Data Center & AI,44%
Cloud Infrastructure,26%
Enterprise Software,16%
Consumer Devices,9%
Services & Other,5%`
    },
    yields_line: {
      title: 'US 2Y vs 10Y vs 20Y Treasury Yields (%)',
      figureNumber: 'Figure 2.2',
      raw: `Date,US 2Y,US 10Y,US 20Y
Jan 26,3.54%,4.20%,4.79%
Mar 26,3.92%,4.45%,4.95%
May 26,4.08%,4.62%,5.12%
Jul 26,4.24%,4.78%,5.18%
Sep 26,4.66%,4.99%,5.38%`
    }
  };

  function ensureSelection(issue) {
    if (!issue.charts) issue.charts = [];
    if (!issue.charts.length) {
      selectedChartId = null;
      return null;
    }
    const found = issue.charts.find((c) => c.id === selectedChartId);
    if (found) return found;
    selectedChartId = issue.charts[0].id;
    return issue.charts[0];
  }

  function createNewChartObj(issue) {
    const idx = (issue.charts || []).length + 1;
    return {
      id: App.uid('chart'),
      title: 'New Data Visual ' + idx,
      figureNumber: 'Figure 2.' + idx,
      caption: 'Figure 2.' + idx + ': New Data Visual',
      type: 'bar',
      palette: 'jayabaya',
      theme: 'light',
      ySuffix: '%',
      showValues: true,
      calloutIndex: -1,
      calloutLabel: '',
      headers: ['Period', 'Actual'],
      rows: [
        { isGroup: false, cells: ['Q1', '2.1'] },
        { isGroup: false, cells: ['Q2', '2.8'] },
        { isGroup: false, cells: ['Q3', '1.9'] },
        { isGroup: false, cells: ['Q4', '3.4'] }
      ]
    };
  }

  App.renderGraphBuilder = function (container) {
    const issue = App.getActiveIssue();
    if (!issue) return;
    const active = ensureSelection(issue);
    if (active && !active.descriptionHtml) {
      active.descriptionHtml = App.generateChartCommentaryHtml(active);
      if (active.includeDescription === undefined) active.includeDescription = true;
    }

    container.innerHTML = `
      <div class="graph-studio-layout">
        <!-- Left Chart & Table Library -->
        <aside class="studio-list-pane">
          <div class="pane-header">
            <h3>Charts &amp; Tables (${issue.charts.length})</h3>
            <button class="btn-primary-sm" id="btnNewChart">+ New</button>
          </div>
          <div class="pane-scroll">
            ${
              issue.charts.length
                ? issue.charts
                    .map((ch) => {
                      const typeMeta = App.CHART_TYPES.find((t) => t.id === ch.type) || { label: ch.type };
                      return `
                        <div class="sec-item ${active && active.id === ch.id ? 'active' : ''}" data-select-chart="${ch.id}">
                          <div class="sec-item-title">
                            <span data-chart-list-title="${ch.id}" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${App.escapeHtml(ch.title || 'Untitled Visual')}</span>
                            <span class="badge-pill">${App.escapeHtml(typeMeta.label.split(' ')[0])}</span>
                          </div>
                          <div class="sec-item-meta" data-chart-list-meta="${ch.id}">${App.escapeHtml(ch.figureNumber || 'Figure')} · ${(ch.rows || []).length} rows</div>
                        </div>
                      `;
                    })
                    .join('')
                : '<div class="empty-state">No charts yet. Click <strong>+ New</strong> or paste data on the right.</div>'
            }
          </div>
        </aside>

        <!-- Center: Live Chart Stage + Editable Spreadsheet Grid -->
        <section class="graph-center-pane">
          ${
            active
              ? `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">
              <div style="display:flex;gap:8px;align-items:center;flex:1;min-width:240px">
                <input type="text" id="inpChartFigNum" class="input-sm" style="width:110px;font-weight:700" value="${App.escapeHtml(
                  active.figureNumber || ''
                )}" placeholder="Figure 2.1" />
                <input type="text" id="inpChartTitle" class="input-sm" style="flex:1;font-weight:700" value="${App.escapeHtml(
                  active.title || ''
                )}" placeholder="Chart / Table Title..." />
              </div>
              <div style="display:flex;gap:6px;flex-wrap:wrap">
                <button class="btn-gold-sm" id="btnInsertChartReport" title="Insert straight into active Equity Report section">+ Insert to Report</button>
                <button class="btn-primary-sm" id="btnDownloadChartPng">↓ PNG</button>
                <button class="btn-ghost-sm" id="btnDownloadChartSvg">↓ SVG</button>
                <button class="btn-danger-sm" id="btnDeleteChart">Del</button>
              </div>
            </div>

            <!-- Chart Type Switcher -->
            <div class="chart-type-pills" role="group" aria-label="Chart Type">
              ${App.CHART_TYPES.map(
                (t) => `<button class="chart-type-pill ${active.type === t.id ? 'active' : ''}" data-chart-type="${t.id}">${t.label}</button>`
              ).join('')}
            </div>

            <!-- Live Visual Preview Stage -->
            <div class="chart-stage-card ${active.theme === 'dark' ? 'theme-dark-chart' : 'theme-light-chart'}" id="chartLiveStage">
              <div id="chartRenderOutput" style="width:100%;display:flex;justify-content:center;overflow-x:auto">
                ${active.type === 'table' ? App.renderChartTableHtml(active) : App.renderChartSvg(active)}
              </div>
              <div class="chart-stage-caption" id="chartCaptionPreview">${App.escapeHtml(
                active.caption || `${active.figureNumber ? active.figureNumber + ': ' : ''}${active.title}`
              )}</div>
            </div>

            <!-- Style & Callout Options Strip -->
            <div class="card-box" style="padding:12px 14px;display:flex;flex-wrap:wrap;gap:10px;align-items:center">
              <label style="display:flex;align-items:center;gap:6px;font-size:12px;font-weight:600">
                Palette
                <select id="selChartPalette" class="select-sm">
                  ${Object.keys(App.CHART_PALETTES)
                    .map(
                      (k) => `<option value="${k}" ${active.palette === k ? 'selected' : ''}>${App.CHART_PALETTES[k].name}</option>`
                    )
                    .join('')}
                </select>
              </label>
              <label style="display:flex;align-items:center;gap:6px;font-size:12px;font-weight:600">
                Canvas
                <select id="selChartTheme" class="select-sm">
                  <option value="light" ${active.theme !== 'dark' ? 'selected' : ''}>Publication Light</option>
                  <option value="dark" ${active.theme === 'dark' ? 'selected' : ''}>Terminal Dark</option>
                </select>
              </label>
              <label style="display:flex;align-items:center;gap:6px;font-size:12px;font-weight:600">
                Unit
                <input type="text" id="inpChartSuffix" class="input-sm" style="width:58px" value="${App.escapeHtml(
                  active.ySuffix || ''
                )}" placeholder="%, $, k" />
              </label>
              <label style="display:flex;align-items:center;gap:5px;font-size:12px;font-weight:600;cursor:pointer">
                <input type="checkbox" id="chkChartShowVals" ${active.showValues ? 'checked' : ''} />
                Data Labels
              </label>
              <label style="display:flex;align-items:center;gap:6px;font-size:12px;font-weight:600">
                Callout
                <select id="selChartCalloutIdx" class="select-sm">
                  <option value="-1">None</option>
                  ${(active.rows || [])
                    .filter((r) => !r.isGroup)
                    .map(
                      (r, i) =>
                        `<option value="${i}" ${Number(active.calloutIndex) === i ? 'selected' : ''}>At: ${App.escapeHtml(
                          (r.cells && r.cells[0]) || 'Row ' + (i + 1)
                        )}</option>`
                    )
                    .join('')}
                </select>
                <input type="text" id="inpChartCalloutLbl" class="input-sm" style="width:115px" value="${App.escapeHtml(
                  active.calloutLabel || ''
                )}" placeholder="e.g. No Release" />
              </label>
            </div>

            <!-- Auto-Generated Report Commentary (Jayabaya House Style — Fully Editable) -->
            <div class="card-box" style="padding:14px">
              <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;flex-wrap:wrap;gap:8px">
                <div>
                  <strong style="font-size:13.5px">Report Commentary (Auto-Generated Brief)</strong>
                  <span class="muted" style="font-size:12px;margin-left:8px">Matches your Equity Research report style — click below to edit</span>
                </div>
                <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">
                  <label style="display:flex;align-items:center;gap:5px;font-size:12px;font-weight:600;cursor:pointer">
                    <input type="checkbox" id="chkIncludeDesc" ${active.includeDescription !== false ? 'checked' : ''} />
                    Include on Insert
                  </label>
                  <button type="button" class="btn-ghost-sm" id="btnRegenCommentary" title="Re-generate commentary from the latest data and chart settings">↻ Regenerate</button>
                  <button type="button" class="btn-ghost-sm" id="btnAiPolishCommentary" title="Optionally refine with Gemini / OpenAI API key from Settings">✨ AI Polish</button>
                </div>
              </div>
              <div id="chartCommentaryEd" class="news-editable-prose" style="min-height:92px" contenteditable="true" spellcheck="true">${
                active.descriptionHtml || App.generateChartCommentaryHtml(active)
              }</div>
            </div>

            <!-- Editable Spreadsheet Data Grid -->
            <div class="card-box" style="padding:14px">
              <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;flex-wrap:wrap;gap:8px">
                <div>
                  <strong style="font-size:13.5px">Live Data Sheet</strong>
                  <span class="muted" style="font-size:12px;margin-left:8px">Edit any cell — chart updates immediately</span>
                </div>
                <div style="display:flex;gap:6px;flex-wrap:wrap">
                  <button class="btn-ghost-sm" id="btnAddDataRow">+ Row</button>
                  <button class="btn-ghost-sm" id="btnFlipRowOrder" title="Reverse row order (Chronological ↑↓)">⇄ Flip Order</button>
                  <button class="btn-ghost-sm" id="btnAddGroupRow" title="Add navy section divider row for Financial Tables">+ Section Row</button>
                  <button class="btn-ghost-sm" id="btnAddDataCol">+ Column</button>
                  <button class="btn-ghost-sm" id="btnDelLastCol">- Last Col</button>
                </div>
              </div>
              <div class="data-grid-wrap">
                <table class="data-grid-table" id="chartDataGrid">
                  <thead>
                    <tr>
                      <th style="width:34px;text-align:center;font-size:11px">#</th>
                      ${(active.headers || [])
                        .map(
                          (h, cIdx) =>
                            `<th><input type="text" data-grid-hdr="${cIdx}" value="${App.escapeHtml(h)}" placeholder="Col ${cIdx + 1}" /></th>`
                        )
                        .join('')}
                      <th style="width:54px;text-align:center;font-size:11px">Act</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${(active.rows || [])
                      .map((row, rIdx) => {
                        return `
                          <tr class="${row.isGroup ? 'data-grid-row-group' : ''}">
                            <td style="text-align:center;font-size:11px;color:var(--ink-muted)">${row.isGroup ? 'SEC' : rIdx + 1}</td>
                            ${(active.headers || [])
                              .map(
                                (_, cIdx) =>
                                  `<td><input type="text" data-grid-cell="${rIdx}:${cIdx}" value="${App.escapeHtml(
                                    (row.cells && row.cells[cIdx]) || ''
                                  )}" /></td>`
                              )
                              .join('')}
                            <td style="text-align:center">
                              <button type="button" class="tb-btn" data-toggle-group="${rIdx}" title="Toggle Navy Group Row">G</button>
                              <button type="button" class="tb-btn" data-del-row="${rIdx}" title="Delete row">×</button>
                            </td>
                          </tr>
                        `;
                      })
                      .join('')}
                  </tbody>
                </table>
              </div>
            </div>
          `
              : `<div class="empty-state">Select or create a chart to begin.</div>`
          }
        </section>

        <!-- Right Panel: Smart Auto-Extract & Paste Data Generator -->
        <aside class="studio-inspector">
          <div class="pane-header">
            <h3>Auto-Create from Data</h3>
            <button class="btn-primary-sm" id="btnUploadCsv" title="Upload an Excel (.xlsx) workbook or .csv/.tsv file">↑ Excel / .CSV</button>
            <input type="file" id="inpUploadCsv" accept=".xlsx,.csv,.tsv,.txt" style="display:none" />
          </div>
          <div class="inspector-body" id="dataDropZone" style="display:flex;flex-direction:column;gap:12px">
            <p class="muted" style="margin:0;font-size:12.5px">
              <strong>Upload an Excel (.xlsx) / .CSV file</strong> (or drag &amp; drop it here), or paste raw numbers copied from <strong>Excel, Bloomberg, FRED, or Investing.com</strong>. Multi-sheet Excel workbooks are supported!
            </p>
            <textarea id="txtRawDataDump" class="textarea-sm full-width" rows="11" placeholder="Example 1 (Excel / CSV):&#10;Month,PPI,Forecast&#10;Jan,2.9%,2.7%&#10;Feb,3.4%,2.9%&#10;Mar,4.0%,4.6%&#10;&#10;Example 2 (Pie):&#10;US Tech: 42%&#10;Treasuries: 33%&#10;Gold: 25%">${App.escapeHtml(
              rawPasteDraft
            )}</textarea>

            <div style="display:flex;gap:6px">
              <button class="btn-primary full-width" id="btnAutoGenerateNew">✦ Auto-Create New Visual</button>
            </div>
            <button class="btn-secondary full-width" id="btnAutoReplaceActive" ${active ? '' : 'disabled'}>Replace Current Chart's Data</button>

            <div style="border-top:1px solid var(--border);padding-top:12px">
              <div style="font-size:11.5px;font-weight:700;text-transform:uppercase;color:var(--ink-muted);margin-bottom:8px">Quick Financial Templates</div>
              <div style="display:flex;flex-direction:column;gap:6px">
                <button class="btn-ghost-sm full-width" style="justify-content:flex-start" data-load-preset="macro_table">⊞ Macro Table (Economic / Inflation / Jobs)</button>
                <button class="btn-ghost-sm full-width" style="justify-content:flex-start" data-load-preset="inflation_combo">📊 Inflation Combo (Actual Bar + Forecast Line)</button>
                <button class="btn-ghost-sm full-width" style="justify-content:flex-start" data-load-preset="sector_pie">◔ Allocation / Revenue Breakdown Pie</button>
                <button class="btn-ghost-sm full-width" style="justify-content:flex-start" data-load-preset="yields_line">📈 Treasury Yield Curve Multi-Line</button>
              </div>
            </div>

            ${
              active
                ? `
              <div style="border-top:1px solid var(--border);padding-top:12px">
                <label style="display:flex;flex-direction:column;gap:5px;font-size:12px;font-weight:600;color:var(--ink-secondary)">
                  Figure Caption (shown in Report Docs)
                  <input type="text" id="inpChartCaption" class="input-sm full-width" value="${App.escapeHtml(
                    active.caption || ''
                  )}" placeholder="Figure 2.1: US GDP Growth..." />
                </label>
              </div>
            `
                : ''
            }
          </div>
        </aside>
      </div>
    `;

    bindGraphEvents(container, issue, active);
  };

  function refreshLiveStage(active) {
    const out = document.getElementById('chartRenderOutput');
    const stage = document.getElementById('chartLiveStage');
    const cap = document.getElementById('chartCaptionPreview');
    if (out) {
      out.innerHTML = active.type === 'table' ? App.renderChartTableHtml(active) : App.renderChartSvg(active);
    }
    if (stage) {
      stage.className = 'chart-stage-card ' + (active.theme === 'dark' ? 'theme-dark-chart' : 'theme-light-chart');
    }
    if (cap) {
      cap.textContent = active.caption || `${active.figureNumber ? active.figureNumber + ': ' : ''}${active.title}`;
    }
    if (!active.descriptionEdited) {
      active.descriptionHtml = App.generateChartCommentaryHtml(active);
      const ed = document.getElementById('chartCommentaryEd');
      if (ed && document.activeElement !== ed) ed.innerHTML = active.descriptionHtml;
    }
  }

  function bindGraphEvents(container, issue, active) {
    container.querySelectorAll('[data-select-chart]').forEach((el) => {
      el.addEventListener('click', () => {
        selectedChartId = el.getAttribute('data-select-chart');
        App.render();
      });
    });

    const btnNew = container.querySelector('#btnNewChart');
    if (btnNew) {
      btnNew.addEventListener('click', () => {
        const c = createNewChartObj(issue);
        issue.charts.push(c);
        selectedChartId = c.id;
        App.saveAndRender();
        App.toast('Created new chart');
      });
    }

    const dumpEl = container.querySelector('#txtRawDataDump');
    if (dumpEl) {
      dumpEl.addEventListener('input', () => {
        rawPasteDraft = dumpEl.value;
      });
    }

    container.querySelectorAll('[data-load-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-load-preset');
        const preset = QUICK_PRESETS[key];
        if (!preset) return;
        rawPasteDraft = preset.raw;
        if (dumpEl) dumpEl.value = preset.raw;
        const parsed = App.parseRawDataToDataset(preset.raw);
        const c = {
          id: App.uid('chart'),
          title: preset.title,
          figureNumber: preset.figureNumber,
          caption: `${preset.figureNumber}: ${preset.title}`,
          type: parsed.suggestedType,
          palette: parsed.suggestedType === 'donut' ? 'institutional' : 'jayabaya',
          theme: 'light',
          ySuffix: parsed.ySuffix,
          showValues: parsed.suggestedType === 'donut' || parsed.suggestedType === 'bar',
          calloutIndex: key === 'inflation_combo' ? 2 : -1,
          calloutLabel: key === 'inflation_combo' ? 'No Release' : '',
          headers: parsed.headers,
          rows: parsed.rows
        };
        issue.charts.push(c);
        selectedChartId = c.id;
        App.saveAndRender();
        App.toast(`Auto-created ${parsed.suggestedType.toUpperCase()} from template!`);
      });
    });

    function importParsedSheet(sheetTitle, parsed, tsvRaw, forceTable) {
      if (tsvRaw) rawPasteDraft = tsvRaw;
      const chosenType = forceTable ? 'table' : parsed.suggestedType;
      const figNum = (chosenType === 'table' ? 'Table 2.' : 'Figure 2.') + (issue.charts.length + 1);
      const c = {
        id: App.uid('chart'),
        title: sheetTitle,
        figureNumber: figNum,
        caption: `${figNum}: ${sheetTitle}`,
        type: chosenType,
        palette: chosenType === 'donut' ? 'institutional' : 'jayabaya',
        theme: 'light',
        ySuffix: parsed.ySuffix,
        showValues: parsed.rows.length <= 12,
        calloutIndex: -1,
        calloutLabel: '',
        includeDescription: true,
        descriptionEdited: false,
        headers: parsed.headers,
        rows: parsed.rows
      };
      c.descriptionHtml = App.generateChartCommentaryHtml(c);
      issue.charts.push(c);
      selectedChartId = c.id;
      return c;
    }

    async function handleSpreadsheetFile(file) {
      if (!file) return;
      const lower = file.name.toLowerCase();
      const baseName = file.name.replace(/\.[^.]+$/, '');

      if (lower.endsWith('.xlsx')) {
        try {
          App.toast('Reading Excel workbook...');
          const buf = await file.arrayBuffer();
          const sheets = await App.parseXlsxArrayBuffer(buf);
          if (!sheets.length) return App.toast('No data rows found inside this Excel file.', 'warn');

          if (sheets.length === 1) {
            const sh = sheets[0];
            const title = sh.name && !/^sheet\s*1$/i.test(sh.name) ? `${baseName} — ${sh.name}` : baseName;
            importParsedSheet(title, sh.parsed, sh.tsv, false);
            App.saveAndRender();
            App.toast(`Imported Excel "${file.name}" → auto-built ${sh.parsed.suggestedType.toUpperCase()} (${sh.parsed.rows.length} rows)!`);
            return;
          }

          // Multi-sheet Excel workbook picker modal!
          const modalHtml = `
            <div style="display:flex;flex-direction:column;gap:10px">
              <p class="muted" style="margin:0">Found <strong>${sheets.length} worksheets</strong> in <strong>${App.escapeHtml(file.name)}</strong>. Pick a sheet to import as a Chart or Financial Table, or import all sheets at once:</p>
              <div style="display:flex;flex-direction:column;gap:7px;max-height:340px;overflow-y:auto">
                ${sheets
                  .map(
                    (sh, idx) => `
                    <div class="card-box" style="padding:10px 12px;display:flex;align-items:center;justify-content:space-between;gap:8px">
                      <div style="min-width:0">
                        <strong style="display:block;font-size:13.5px">${App.escapeHtml(sh.name)}</strong>
                        <span class="muted" style="font-size:11.5px">${sh.rowCount} rows × ${sh.colCount} cols · Auto-detected: <strong>${App.escapeHtml(
                          sh.parsed.suggestedType.toUpperCase()
                        )}</strong></span>
                      </div>
                      <div style="display:flex;gap:5px;flex-shrink:0">
                        <button type="button" class="btn-primary-sm" data-xlsx-imp="${idx}:auto">Import Chart</button>
                        <button type="button" class="btn-ghost-sm" data-xlsx-imp="${idx}:table">As Table</button>
                      </div>
                    </div>
                  `
                  )
                  .join('')}
              </div>
              <div class="modal-actions" style="justify-content:space-between">
                <button type="button" class="btn-gold-sm" id="btnXlsxImportAll">Import All ${sheets.length} Sheets</button>
                <button type="button" class="btn-secondary" id="btnXlsxCancel">Close</button>
              </div>
            </div>
          `;
          App.openModal('Import Excel Workbook (.xlsx)', modalHtml);
          document.getElementById('btnXlsxCancel').onclick = App.closeModal;
          document.querySelectorAll('[data-xlsx-imp]').forEach((btn) => {
            btn.onclick = () => {
              const [idxStr, mode] = btn.getAttribute('data-xlsx-imp').split(':');
              const sh = sheets[Number(idxStr)];
              if (!sh) return;
              importParsedSheet(sh.name || baseName, sh.parsed, sh.tsv, mode === 'table');
              App.closeModal();
              App.saveAndRender();
              App.toast(`Imported sheet "${sh.name}"!`);
            };
          });
          document.getElementById('btnXlsxImportAll').onclick = () => {
            sheets.forEach((sh) => importParsedSheet(sh.name || baseName, sh.parsed, sh.tsv, false));
            App.closeModal();
            App.saveAndRender();
            App.toast(`Imported all ${sheets.length} Excel worksheets!`);
          };
        } catch (err) {
          App.toast('Excel read error: ' + (err.message || err), 'error');
        }
        return;
      }

      if (lower.endsWith('.xls')) {
        return App.toast('Legacy .xls format detected — please Save As .xlsx or .csv in Excel first.', 'warn');
      }

      // CSV / TSV / TXT
      const text = await App.readFileAsText(file);
      const parsed = App.parseRawDataToDataset(text);
      if (!parsed.rows.length) return App.toast('No data rows found in file.', 'warn');
      importParsedSheet(baseName, parsed, text, false);
      App.saveAndRender();
      App.toast(`Imported ${file.name} → auto-built ${parsed.suggestedType.toUpperCase()}!`);
    }

    const btnCsv = container.querySelector('#btnUploadCsv');
    const inpCsv = container.querySelector('#inpUploadCsv');
    if (btnCsv && inpCsv) {
      btnCsv.addEventListener('click', () => inpCsv.click());
      inpCsv.addEventListener('change', async () => {
        const file = inpCsv.files && inpCsv.files[0];
        inpCsv.value = '';
        await handleSpreadsheetFile(file);
      });
    }

    // Drag & drop Excel (.xlsx) or CSV directly onto the Auto-Create panel
    const dropZone = container.querySelector('#dataDropZone');
    if (dropZone) {
      dropZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropZone.style.outline = '2px dashed var(--accent-navy)';
      });
      dropZone.addEventListener('dragleave', () => {
        dropZone.style.outline = '';
      });
      dropZone.addEventListener('drop', async (e) => {
        e.preventDefault();
        dropZone.style.outline = '';
        const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (file) await handleSpreadsheetFile(file);
      });
    }

    const btnAutoNew = container.querySelector('#btnAutoGenerateNew');
    if (btnAutoNew) {
      btnAutoNew.addEventListener('click', () => {
        const raw = (dumpEl && dumpEl.value.trim()) || '';
        if (!raw) return App.toast('Paste data into the box first.', 'warn');
        const parsed = App.parseRawDataToDataset(raw);
        if (!parsed.rows.length) return App.toast('Could not detect any rows in pasted text.', 'warn');
        const figNum = (parsed.suggestedType === 'table' ? 'Table 2.' : 'Figure 2.') + (issue.charts.length + 1);
        const plotSeries = App.getPlottableSeries(parsed.headers, parsed.rows.filter((r) => !r.isGroup), parsed.suggestedType);
        const title =
          (plotSeries.length ? plotSeries.map((s) => s.name) : parsed.headers.slice(1)).join(' vs ') +
          (parsed.ySuffix ? ` (${parsed.ySuffix})` : ' Analysis');
        const c = {
          id: App.uid('chart'),
          title,
          figureNumber: figNum,
          caption: `${figNum}: ${title}`,
          type: parsed.suggestedType,
          palette: 'jayabaya',
          theme: 'light',
          ySuffix: parsed.ySuffix,
          showValues: parsed.rows.length <= 12,
          calloutIndex: -1,
          calloutLabel: '',
          includeDescription: true,
          descriptionEdited: false,
          headers: parsed.headers,
          rows: parsed.rows
        };
        c.descriptionHtml = App.generateChartCommentaryHtml(c);
        issue.charts.push(c);
        selectedChartId = c.id;
        App.saveAndRender();
        App.toast(`Auto-detected ${parsed.suggestedType.toUpperCase()} (${parsed.rows.length} rows)!`);
      });
    }

    const btnAutoReplace = container.querySelector('#btnAutoReplaceActive');
    if (btnAutoReplace && active) {
      btnAutoReplace.addEventListener('click', () => {
        const raw = (dumpEl && dumpEl.value.trim()) || '';
        if (!raw) return App.toast('Paste data into the box first.', 'warn');
        const parsed = App.parseRawDataToDataset(raw);
        if (!parsed.rows.length) return App.toast('Could not detect any rows.', 'warn');
        active.headers = parsed.headers;
        active.rows = parsed.rows;
        active.ySuffix = parsed.ySuffix;
        active.type = parsed.suggestedType;
        active.descriptionEdited = false;
        active.descriptionHtml = App.generateChartCommentaryHtml(active);
        App.saveAndRender();
        App.toast(`Updated data → switched to ${parsed.suggestedType.toUpperCase()}!`);
      });
    }

    if (!active) return;

    // Chart metadata bindings (live-sync left panel + chart stage + caption)
    const titleEl = container.querySelector('#inpChartTitle');
    const figEl = container.querySelector('#inpChartFigNum');
    const capEl = container.querySelector('#inpChartCaption');
    function syncChartListCard() {
      const tNode = container.querySelector(`[data-chart-list-title="${active.id}"]`);
      if (tNode) tNode.textContent = active.title || 'Untitled Visual';
      const mNode = container.querySelector(`[data-chart-list-meta="${active.id}"]`);
      if (mNode) mNode.textContent = `${active.figureNumber || 'Figure'} · ${(active.rows || []).length} rows`;
    }
    if (titleEl) {
      titleEl.addEventListener('input', () => {
        active.title = titleEl.value;
        active.caption = `${active.figureNumber ? active.figureNumber + ': ' : ''}${active.title}`;
        if (capEl) capEl.value = active.caption;
        syncChartListCard();
        refreshLiveStage(active);
        App.saveState();
      });
    }
    if (figEl) {
      figEl.addEventListener('input', () => {
        active.figureNumber = figEl.value;
        active.caption = `${active.figureNumber ? active.figureNumber + ': ' : ''}${active.title}`;
        if (capEl) capEl.value = active.caption;
        syncChartListCard();
        refreshLiveStage(active);
        App.saveState();
      });
    }
    if (capEl) {
      capEl.addEventListener('input', () => {
        active.caption = capEl.value;
        refreshLiveStage(active);
        App.saveState();
      });
    }

    container.querySelectorAll('[data-chart-type]').forEach((btn) => {
      btn.addEventListener('click', () => {
        active.type = btn.getAttribute('data-chart-type');
        if (!active.descriptionEdited) active.descriptionHtml = App.generateChartCommentaryHtml(active);
        App.saveAndRender();
      });
    });

    // Editable Auto-Generated Commentary bindings
    const commEd = container.querySelector('#chartCommentaryEd');
    if (commEd) {
      commEd.addEventListener('input', () => {
        active.descriptionHtml = commEd.innerHTML;
        active.descriptionEdited = true;
        App.saveState();
      });
    }
    const chkDesc = container.querySelector('#chkIncludeDesc');
    if (chkDesc) {
      chkDesc.addEventListener('change', () => {
        active.includeDescription = chkDesc.checked;
        App.saveState(true);
      });
    }
    const btnRegen = container.querySelector('#btnRegenCommentary');
    if (btnRegen) {
      btnRegen.addEventListener('click', () => {
        active.descriptionEdited = false;
        active.descriptionHtml = App.generateChartCommentaryHtml(active);
        if (commEd) commEd.innerHTML = active.descriptionHtml;
        App.saveState(true);
        App.toast('Regenerated report commentary from latest data!');
      });
    }
    const btnAiPol = container.querySelector('#btnAiPolishCommentary');
    if (btnAiPol) {
      btnAiPol.addEventListener('click', async () => {
        if (!App.hasAiKey()) {
          active.descriptionEdited = false;
          active.descriptionHtml = App.generateChartCommentaryHtml(active);
          if (commEd) commEd.innerHTML = active.descriptionHtml;
          App.saveState(true);
          return App.toast('Refreshed with offline report writer (add an optional Gemini/OpenAI key in Settings for AI polish).', 'warn');
        }
        btnAiPol.disabled = true;
        btnAiPol.textContent = 'Polishing...';
        try {
          const dataPreview = [active.headers.join(' | '), ...active.rows.slice(0, 25).map((r) => r.cells.join(' | '))].join('\n');
          const sys =
            'You are a senior equity & macro research analyst at Jayabaya Research Group. Write 2 concise institutional report paragraphs analyzing the given chart/table in clean HTML (<p> and <strong> tags only, no headings). Reference the exact Figure/Table number, highlight key trends, beats/misses vs forecast, peaks/troughs, and macro/market implications.';
          const prompt = `Figure/Table: ${active.figureNumber} — ${active.title} (Type: ${active.type}, Unit: ${active.ySuffix || 'none'})\nData:\n${dataPreview}`;
          const out = await App.callAiPrompt(sys, prompt);
          const clean = out.replace(/^```html\s*/i, '').replace(/```\s*$/i, '').trim();
          active.descriptionHtml = clean.startsWith('<p') ? clean : `<p>${App.escapeHtml(clean)}</p>`;
          active.descriptionEdited = true;
          if (commEd) commEd.innerHTML = active.descriptionHtml;
          App.saveState(true);
          App.toast('Polished commentary with AI!');
        } catch (err) {
          App.toast('AI polish failed: ' + err.message, 'error');
        } finally {
          btnAiPol.disabled = false;
          btnAiPol.textContent = '✨ AI Polish';
        }
      });
    }

    const palEl = container.querySelector('#selChartPalette');
    const thmEl = container.querySelector('#selChartTheme');
    const sufEl = container.querySelector('#inpChartSuffix');
    const valChk = container.querySelector('#chkChartShowVals');
    const calIdx = container.querySelector('#selChartCalloutIdx');
    const calLbl = container.querySelector('#inpChartCalloutLbl');

    if (palEl) palEl.addEventListener('change', () => { active.palette = palEl.value; refreshLiveStage(active); App.saveState(true); });
    if (thmEl) thmEl.addEventListener('change', () => { active.theme = thmEl.value; refreshLiveStage(active); App.saveState(true); });
    if (sufEl) sufEl.addEventListener('input', () => { active.ySuffix = sufEl.value; refreshLiveStage(active); App.saveState(true); });
    if (valChk) valChk.addEventListener('change', () => { active.showValues = valChk.checked; refreshLiveStage(active); App.saveState(true); });
    if (calIdx) calIdx.addEventListener('change', () => { active.calloutIndex = Number(calIdx.value); refreshLiveStage(active); App.saveState(true); });
    if (calLbl) calLbl.addEventListener('input', () => { active.calloutLabel = calLbl.value; refreshLiveStage(active); App.saveState(true); });

    // Spreadsheet grid bindings
    container.querySelectorAll('[data-grid-hdr]').forEach((inp) => {
      inp.addEventListener('input', () => {
        const c = Number(inp.getAttribute('data-grid-hdr'));
        active.headers[c] = inp.value;
        refreshLiveStage(active);
        App.saveState();
      });
    });

    container.querySelectorAll('[data-grid-cell]').forEach((inp) => {
      inp.addEventListener('input', () => {
        const [r, c] = inp.getAttribute('data-grid-cell').split(':').map(Number);
        if (active.rows[r]) {
          active.rows[r].cells[c] = inp.value;
          refreshLiveStage(active);
          App.saveState();
        }
      });
    });

    container.querySelectorAll('[data-del-row]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const r = Number(btn.getAttribute('data-del-row'));
        active.rows.splice(r, 1);
        App.saveAndRender();
      });
    });

    container.querySelectorAll('[data-toggle-group]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const r = Number(btn.getAttribute('data-toggle-group'));
        if (active.rows[r]) {
          active.rows[r].isGroup = !active.rows[r].isGroup;
          App.saveAndRender();
        }
      });
    });

    const btnAddRow = container.querySelector('#btnAddDataRow');
    if (btnAddRow) {
      btnAddRow.addEventListener('click', () => {
        active.rows.push({ isGroup: false, cells: active.headers.map((_, i) => (i === 0 ? 'New Row' : '0')) });
        App.saveAndRender();
      });
    }
    const btnFlip = container.querySelector('#btnFlipRowOrder');
    if (btnFlip) {
      btnFlip.addEventListener('click', () => {
        active.rows.reverse();
        App.saveAndRender();
        App.toast('Flipped row order');
      });
    }
    const btnAddGroup = container.querySelector('#btnAddGroupRow');
    if (btnAddGroup) {
      btnAddGroup.addEventListener('click', () => {
        active.rows.push({ isGroup: true, cells: ['Section Header', ...active.headers.slice(1)] });
        App.saveAndRender();
      });
    }
    const btnAddCol = container.querySelector('#btnAddDataCol');
    if (btnAddCol) {
      btnAddCol.addEventListener('click', () => {
        active.headers.push('Series ' + active.headers.length);
        active.rows.forEach((r) => r.cells.push(r.isGroup ? '' : '0'));
        App.saveAndRender();
      });
    }
    const btnDelCol = container.querySelector('#btnDelLastCol');
    if (btnDelCol) {
      btnDelCol.addEventListener('click', () => {
        if (active.headers.length <= 2) return App.toast('Keep at least 2 columns.', 'warn');
        active.headers.pop();
        active.rows.forEach((r) => r.cells.pop());
        App.saveAndRender();
      });
    }

    // Export PNG & SVG
    const btnPng = container.querySelector('#btnDownloadChartPng');
    if (btnPng) {
      btnPng.addEventListener('click', async () => {
        if (active.type === 'table') return App.toast('Use "Insert to Report" or .DOCX export for styled financial tables.', 'warn');
        const url = await App.chartToPngDataUrl(active, 2);
        const a = document.createElement('a');
        a.href = url;
        a.download = (active.title || 'chart').replace(/[^a-z0-9_-]+/gi, '_') + '.png';
        a.click();
        App.toast('Downloaded high-res PNG chart!');
      });
    }

    const btnSvg = container.querySelector('#btnDownloadChartSvg');
    if (btnSvg) {
      btnSvg.addEventListener('click', () => {
        if (active.type === 'table') return App.toast('SVG download is for charts; tables export as clean HTML/DOCX.', 'warn');
        const svg = App.renderChartSvg(active);
        const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = (active.title || 'chart').replace(/[^a-z0-9_-]+/gi, '_') + '.svg';
        a.click();
        URL.revokeObjectURL(url);
        App.toast('Downloaded vector SVG chart!');
      });
    }

    const btnDel = container.querySelector('#btnDeleteChart');
    if (btnDel) {
      btnDel.addEventListener('click', () => {
        if (!confirm(`Delete "${active.title}"?`)) return;
        issue.charts = issue.charts.filter((c) => c.id !== active.id);
        selectedChartId = null;
        App.saveAndRender();
        App.toast('Chart deleted');
      });
    }

    // 1-Click Insert straight into Equity Report section modal
    const btnInsert = container.querySelector('#btnInsertChartReport');
    if (btnInsert) {
      btnInsert.addEventListener('click', () => {
        const sections = issue.reportSections || [];
        if (!sections.length) return App.toast('No Equity Report sections exist yet.', 'warn');
        const html = `
          <div class="modal-form">
            <p class="muted" style="margin:0">Choose which Equity Report section to insert <strong>${App.escapeHtml(active.title)}</strong> into:</p>
            <label>Target Section
              <select id="selTargetRepSec" class="select-sm full-width">
                ${sections.map((s) => `<option value="${s.id}">${App.escapeHtml(s.title)}</option>`).join('')}
              </select>
            </label>
            <div class="modal-actions">
              <button type="button" class="btn-secondary" id="btnCancelInsCh">Cancel</button>
              <button type="button" class="btn-primary" id="btnConfirmInsCh">Insert &amp; Open Report</button>
            </div>
          </div>
        `;
        App.openModal('Insert Visual into Equity Report', html);
        document.getElementById('btnCancelInsCh').onclick = App.closeModal;
        document.getElementById('btnConfirmInsCh').onclick = async () => {
          const secId = document.getElementById('selTargetRepSec').value;
          const sec = sections.find((s) => s.id === secId);
          if (!sec) return;
          const snippet = await App.buildChartDocSnippet(active);
          sec.htmlContent = (sec.htmlContent || '') + snippet;
          App.closeModal();
          App.saveState(true);
          if (App.setActiveReportSection) App.setActiveReportSection(sec.id);
          App.switchWorkspace('report');
          App.toast(`Inserted "${active.title}" into ${sec.title}!`);
        };
      });
    }
  }
})(window.EquityApp);
