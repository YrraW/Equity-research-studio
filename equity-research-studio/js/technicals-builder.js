/* ============================================================================
   EQUITYCRAFT STUDIO — Dedicated Workspace: Technical Projections Builder
   Modeled on the Technical Projections publication (SPX, DXY, TLT, XAU, BTC):
   - Dark minimalist cover page with educational disclaimer
   - Per-Asset Builder with TradingView/Chart Screenshot Upload
   - Interactive Projection Arrow & Support/Resistance Level Annotator Canvas
     (draw Yellow Base Case Arrows, Magenta Alt Case Arrows, Horizontal Levels)
   - Editable Overview, Base Case, Alternative Case 1 & Alternative Case 2
   - Built-In Docs Compiled View / Full Publication Preview / Live Google Doc Embed
   ============================================================================ */

window.EquityApp = window.EquityApp || {};

(function (App) {
  let activeAssetId = null;
  let techViewMode = 'builder'; // 'builder' | 'builtin_doc' | 'preview' | 'embed_gdoc'
  let drawTool = 'base_arrow'; // 'base_arrow' | 'alt_arrow' | 'alt2_arrow' | 'level_line'
  let techInspectorHidden = false;

  const TOOL_COLORS = {
    base_arrow: '#facc15', // Yellow Base Case projection arrow (matches TradingView PDF!)
    alt_arrow: '#ec4899',  // Pink/Magenta Alternative Case arrow
    alt2_arrow: '#e2e8f0', // White/Silver Alternative Case 2 arrow
    level_line: '#38bdf8'  // Cyan Support/Resistance dashed horizontal level
  };

  function ensureAsset(issue) {
    if (!issue.technicalsAssets) issue.technicalsAssets = [];
    if (!issue.technicalsAssets.length) {
      activeAssetId = null;
      return null;
    }
    const found = issue.technicalsAssets.find((a) => a.id === activeAssetId);
    if (found) return found;
    activeAssetId = issue.technicalsAssets[0].id;
    return issue.technicalsAssets[0];
  }

  // Render an asset's chart image + drawn projection arrows into a flat PNG dataURL
  App.renderAnnotatedAssetChart = function (asset) {
    return new Promise((resolve) => {
      if (!asset || !asset.chartImage) return resolve('');
      const anns = asset.annotations || [];
      if (!anns.length) return resolve(asset.chartImage);
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || 960;
        canvas.height = img.naturalHeight || 520;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        drawAnnotationsOnCtx(ctx, canvas.width, canvas.height, anns);
        resolve(canvas.toDataURL('image/png'));
      };
      img.onerror = () => resolve(asset.chartImage);
      img.src = asset.chartImage;
    });
  };

  function drawArrow(ctx, x1, y1, x2, y2, color, width) {
    const headLen = Math.max(12, width * 4.5);
    const angle = Math.atan2(y2 - y1, x2 - x1);
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - headLen * Math.cos(angle - Math.PI / 6), y2 - headLen * Math.sin(angle - Math.PI / 6));
    ctx.lineTo(x2 - headLen * Math.cos(angle + Math.PI / 6), y2 - headLen * Math.sin(angle + Math.PI / 6));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawAnnotationsOnCtx(ctx, W, H, anns) {
    const strokeW = Math.max(2.5, W / 280);
    (anns || []).forEach((a) => {
      const col = TOOL_COLORS[a.tool] || '#facc15';
      const x1 = a.x1 * W;
      const y1 = a.y1 * H;
      const x2 = a.x2 * W;
      const y2 = a.y2 * H;
      if (a.tool === 'level_line') {
        ctx.save();
        ctx.strokeStyle = col;
        ctx.lineWidth = strokeW;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(0, y1);
        ctx.lineTo(W, y1);
        ctx.stroke();
        if (a.label) {
          ctx.setLineDash([]);
          ctx.fillStyle = 'rgba(15,23,42,0.85)';
          ctx.fillRect(10, y1 - 22, ctx.measureText(a.label).width + 18, 20);
          ctx.fillStyle = col;
          ctx.font = `bold ${Math.max(12, Math.round(W / 60))}px Segoe UI, sans-serif`;
          ctx.fillText(a.label, 16, y1 - 7);
        }
        ctx.restore();
      } else {
        drawArrow(ctx, x1, y1, x2, y2, col, strokeW);
      }
    });
  }

  App.buildAssetCompiledHtml = function (asset, flatImgUrl) {
    const imgSrc = flatImgUrl || asset.chartImage || '';
    const figCap = asset.figureCaption
      ? `${asset.figureNumber ? asset.figureNumber + ': ' : ''}${asset.figureCaption}`
      : `${asset.figureNumber ? asset.figureNumber + ': ' : ''}${asset.name} Projections`;
    const primaryFig = imgSrc
      ? `<figure class="er-doc-figure"><img src="${imgSrc}" alt="${App.escapeHtml(figCap)}" /><figcaption class="er-doc-figcaption">${App.escapeHtml(
          figCap
        )}</figcaption></figure>`
      : '';

    const secCharts = (asset.secondaryCharts || []).filter((sc) => sc && sc.image);
    const dualHtml = secCharts.length
      ? `<div class="${secCharts.length > 1 ? 'er-dual-figures' : ''}">${secCharts
          .map(
            (sc) =>
              `<figure class="er-doc-figure"><img src="${sc.image}" alt="${App.escapeHtml(
                sc.caption || 'Supplementary Chart'
              )}" /><figcaption class="er-doc-figcaption">${App.escapeHtml(sc.caption || '')}</figcaption></figure>`
          )
          .join('')}</div>`
      : '';

    const levelsBar =
      asset.support || asset.resistance || asset.target
        ? `<p style="font-size:13px;color:#475569"><strong>Bias:</strong> ${App.escapeHtml(
            asset.bias || 'Neutral'
          )} &nbsp;|&nbsp; <strong>Support:</strong> ${App.escapeHtml(
            asset.support || '—'
          )} &nbsp;|&nbsp; <strong>Resistance:</strong> ${App.escapeHtml(
            asset.resistance || '—'
          )} &nbsp;|&nbsp; <strong>Target:</strong> ${App.escapeHtml(asset.target || '—')}</p>`
        : '';

    return `
      <h1>${App.escapeHtml(asset.name)} (${App.escapeHtml(asset.ticker)})</h1>
      ${primaryFig}
      ${levelsBar}
      ${asset.overviewHtml || ''}
      ${dualHtml}
      ${asset.baseCaseHtml ? `<h3>Base Case:</h3>${asset.baseCaseHtml}` : ''}
      ${asset.altCase1Html ? `<h3>${asset.altCase2Html ? 'Alternative Case 1:' : 'Alternative Case:'}</h3>${asset.altCase1Html}` : ''}
      ${asset.altCase2Html ? `<h3>Alternative Case 2:</h3>${asset.altCase2Html}` : ''}
    `;
  };

  App.compileFullTechnicalsPreviewHtml = async function (issue, isPrint) {
    const assets = issue.technicalsAssets || [];
    let pageCursor = 1;
    const tocEntries = assets.map((a) => {
      const start = pageCursor;
      pageCursor += 2;
      return { title: `${a.name} (${a.ticker})`, page: start };
    });
    tocEntries.push({ title: 'Glossary', page: pageCursor });

    const assetHtmls = [];
    for (const a of assets) {
      const flat = await App.renderAnnotatedAssetChart(a);
      assetHtmls.push(App.buildAssetCompiledHtml(a, flat));
    }

    return `
      ${App.renderTechnicalsCoverHtml(issue, isPrint)}
      <div class="${isPrint ? 'print-page-break' : 'gdocs-paper'}" style="${isPrint ? '' : 'min-height:auto'}">
        ${App.buildTocHtml(tocEntries)}
      </div>
      ${assetHtmls
        .map(
          (html) => `
          <div class="${isPrint ? 'print-page-break' : 'gdocs-paper'}" style="${isPrint ? '' : 'min-height:auto'}">
            ${html}
          </div>
        `
        )
        .join('')}
      <div class="${isPrint ? 'print-page-break' : 'gdocs-paper'}" style="${isPrint ? '' : 'min-height:auto'}">
        ${App.buildGlossaryHtml()}
      </div>
    `;
  };

  App.renderTechnicalsBuilder = function (container) {
    const issue = App.getActiveIssue();
    if (!issue) return;
    const assets = issue.technicalsAssets || [];
    const active = ensureAsset(issue);

    const shellCls = ['studio-3pane', techInspectorHidden ? 'inspector-hidden' : ''].filter(Boolean).join(' ');

    container.innerHTML = `
      <div class="${shellCls}">
        <!-- Left Pane: Assets Roster -->
        <aside class="studio-list-pane">
          <div class="pane-header">
            <h3>Assets (${assets.length})</h3>
            <button class="btn-primary-sm" id="btnAddTechAsset">+ Asset</button>
          </div>
          <div class="pane-scroll">
            ${assets
              .map((a, idx) => {
                const bCls =
                  a.bias === 'Bullish' ? 'badge-bullish' : a.bias === 'Bearish' ? 'badge-bearish' : 'badge-neutral';
                return `
                  <div class="sec-item ${active && active.id === a.id ? 'active' : ''}" data-tech-asset="${a.id}">
                    <div class="sec-item-title">
                      <span data-tech-list-title="${a.id}" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${App.escapeHtml(a.name)} (${App.escapeHtml(a.ticker)})</span>
                      <span class="badge-pill ${bCls}">${App.escapeHtml(a.bias || 'Neutral')}</span>
                    </div>
                    <div class="sec-item-meta" data-tech-list-meta="${a.id}">${App.escapeHtml(a.figureNumber || 'Fig')} · ${a.chartImage ? 'Chart uploaded' : 'No chart yet'}</div>
                  </div>
                `;
              })
              .join('')}
            <div style="margin-top:12px;padding-top:10px;border-top:1px solid var(--border);display:flex;flex-direction:column;gap:6px">
              <button class="btn-gold-sm full-width" id="btnTechFullPreview">📖 Preview Full Technicals</button>
              <button class="btn-ghost-sm full-width" id="btnTechPrintPdf">🖨 Print / Save Technicals PDF</button>
              <button class="btn-ghost-sm full-width" id="btnTechExportDocx">↓ Export Technicals .DOCX</button>
            </div>
          </div>
        </aside>

        <!-- Center Pane: Asset Builder OR Built-In Docs OR Preview OR Google Doc -->
        <section class="gdocs-pane">
          <div class="gdocs-header">
            <div class="gdocs-title-row">
              <span class="gdocs-doc-icon">📈</span>
              <div id="techHeaderTitle" style="flex:1;font-weight:700;font-size:15.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">
                ${active ? `${App.escapeHtml(active.name)} (${App.escapeHtml(active.ticker)}) — Technical Projections` : 'Technical Projections'}
              </div>
              <div class="gdocs-mode-switch">
                <button class="btn-ghost-sm ${techViewMode === 'builder' ? 'active-toggle' : ''}" id="btnTechModeBuilder">Asset Builder</button>
                <button class="btn-ghost-sm ${techViewMode === 'builtin_doc' ? 'active-toggle' : ''}" id="btnTechModeDoc">Built-In Docs</button>
                <button class="btn-ghost-sm ${techViewMode === 'preview' ? 'active-toggle' : ''}" id="btnTechModePreview">Full Preview</button>
                <button class="btn-ghost-sm ${techViewMode === 'embed_gdoc' ? 'active-toggle' : ''}" id="btnTechModeEmbed">Live Google Doc</button>
                <button class="btn-ghost-sm ${techInspectorHidden ? 'active-toggle' : ''}" id="btnTechToggleInsp">${
                  techInspectorHidden ? '« Cover' : 'Hide »'
                }</button>
              </div>
            </div>
            ${
              techViewMode === 'builtin_doc' && active
                ? App.renderDocsToolbarHtml('techDocs', `<button type="button" class="tb-btn tb-accent" id="btnTechSyncToDoc">↻ Refresh From Asset Builder</button>`)
                : ''
            }
          </div>

          ${renderTechCenterBody(issue, active)}
        </section>

        <!-- Right Inspector: Cover Page & Quick Charts -->
        <aside class="studio-inspector">
          <div class="pane-header">
            <h3>Technicals Cover &amp; Assets</h3>
          </div>
          <div class="inspector-body" style="display:flex;flex-direction:column;gap:12px">
            <strong style="font-size:13px">Cover Page (Minimalist Dark)</strong>
            <label style="display:flex;flex-direction:column;gap:4px;font-size:12px;font-weight:600">Date / Period (Italic)
              <input type="text" id="inpTechCovKicker" class="input-sm" value="${App.escapeHtml(
                (issue.technicalsCover && issue.technicalsCover.kicker) || issue.period || ''
              )}" />
            </label>
            <label style="display:flex;flex-direction:column;gap:4px;font-size:12px;font-weight:600">Main Title
              <input type="text" id="inpTechCovTitle" class="input-sm" value="${App.escapeHtml(
                (issue.technicalsCover && issue.technicalsCover.title) || 'Technical Projections'
              )}" />
            </label>
            <label style="display:flex;flex-direction:column;gap:4px;font-size:12px;font-weight:600">Red Disclaimer
              <textarea id="inpTechCovDisc" class="textarea-sm" rows="3">${App.escapeHtml(
                (issue.technicalsCover && issue.technicalsCover.disclaimer) || 'Created for educational purposes and Not Financial Advice'
              )}</textarea>
            </label>

            <div style="border-top:1px solid var(--border);padding-top:10px">
              <strong style="font-size:12.5px">Use Chart From Graph Builder</strong>
              <p class="muted" style="font-size:11.5px;margin:4px 0 8px">Set any Graph Builder visual as this asset's primary or supplementary chart:</p>
              ${(issue.charts || [])
                .filter((c) => c.type !== 'table')
                .map(
                  (c) => `
                  <div class="asset-mini-card">
                    <h4>${App.escapeHtml(c.title)}</h4>
                    <div style="display:flex;gap:5px;margin-top:6px">
                      <button class="btn-ghost-sm" style="flex:1" data-use-as-primary="${c.id}">Primary</button>
                      <button class="btn-ghost-sm" style="flex:1" data-use-as-secondary="${c.id}">+ Sub-Chart</button>
                    </div>
                  </div>
                `
                )
                .join('')}
            </div>
          </div>
        </aside>
      </div>
    `;

    bindTechEvents(container, issue, active);
  };

  function renderTechCenterBody(issue, active) {
    if (techViewMode === 'preview') {
      return `<div class="gdocs-desk" id="techPreviewDesk"><div class="muted">Compiling Technical Projections publication preview...</div></div>`;
    }
    if (techViewMode === 'embed_gdoc') {
      return `
        <div class="gdocs-embed-wrap">
          <div class="gdocs-embed-bar">
            <input type="text" id="inpTechGdocUrl" class="input-sm" style="flex:1" placeholder="Paste Technicals Google Doc share link..." value="${App.escapeHtml(
              issue.technicalsGoogleDocUrl || ''
            )}" />
            <button class="btn-primary-sm" id="btnLoadTechGdoc">Load Doc</button>
          </div>
          ${
            App.buildGoogleDocEmbedUrl(issue.technicalsGoogleDocUrl)
              ? `<iframe class="gdocs-embed-iframe" src="${App.escapeHtml(
                  App.buildGoogleDocEmbedUrl(issue.technicalsGoogleDocUrl)
                )}" title="Technicals Google Doc"></iframe>`
              : `<div class="empty-state">Paste a Google Doc share URL above or use the Built-In Docs editor.</div>`
          }
        </div>
      `;
    }

    if (!active) {
      return `<div class="empty-state">Click <strong>+ Asset</strong> to add S&amp;P 500, DXY, TLT, Gold, Bitcoin, or any stock ticker.</div>`;
    }

    if (techViewMode === 'builtin_doc') {
      return `
        <div class="gdocs-desk">
          <div class="gdocs-paper-sheet">
            <div id="techRichEditor" class="gdocs-paper" contenteditable="true" spellcheck="true">${
              active.customDocHtml || App.buildAssetCompiledHtml(active, active.chartImage)
            }</div>
          </div>
        </div>
      `;
    }

    // Default: Structured Asset Builder + Interactive Chart Annotator
    return `
      <div class="ws-scroll-page" style="padding:16px 20px 44px;display:flex;flex-direction:column;gap:14px">
        <!-- Asset Header Metadata -->
        <div class="card-box" style="padding:14px">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
            <strong style="font-size:13.5px">Asset Details &amp; Key Levels</strong>
            <button class="btn-danger-sm" id="btnDelTechAsset">Delete Asset</button>
          </div>
          <div class="tech-form-grid">
            <label style="font-size:12px;font-weight:600;display:flex;flex-direction:column;gap:4px">Asset Name
              <input type="text" id="inpTaName" class="input-sm" value="${App.escapeHtml(active.name || '')}" placeholder="e.g. S&P 500" />
            </label>
            <div style="display:grid;grid-template-columns:1fr 90px 110px;gap:8px">
              <label style="font-size:12px;font-weight:600;display:flex;flex-direction:column;gap:4px">Ticker
                <input type="text" id="inpTaTicker" class="input-sm" value="${App.escapeHtml(active.ticker || '')}" placeholder="SPX" />
              </label>
              <label style="font-size:12px;font-weight:600;display:flex;flex-direction:column;gap:4px">TF
                <input type="text" id="inpTaTf" class="input-sm" value="${App.escapeHtml(active.timeframe || '1D')}" />
              </label>
              <label style="font-size:12px;font-weight:600;display:flex;flex-direction:column;gap:4px">Bias
                <select id="selTaBias" class="select-sm">
                  <option value="Bullish" ${active.bias === 'Bullish' ? 'selected' : ''}>Bullish</option>
                  <option value="Bearish" ${active.bias === 'Bearish' ? 'selected' : ''}>Bearish</option>
                  <option value="Neutral" ${active.bias === 'Neutral' ? 'selected' : ''}>Neutral</option>
                </select>
              </label>
            </div>
            <label style="font-size:12px;font-weight:600;display:flex;flex-direction:column;gap:4px">Key Support
              <input type="text" id="inpTaSup" class="input-sm" value="${App.escapeHtml(active.support || '')}" placeholder="e.g. USD $7,600" />
            </label>
            <label style="font-size:12px;font-weight:600;display:flex;flex-direction:column;gap:4px">Key Resistance
              <input type="text" id="inpTaRes" class="input-sm" value="${App.escapeHtml(active.resistance || '')}" placeholder="e.g. USD $7,800" />
            </label>
            <label style="font-size:12px;font-weight:600;display:flex;flex-direction:column;gap:4px">Target Price
              <input type="text" id="inpTaTgt" class="input-sm" value="${App.escapeHtml(active.target || '')}" placeholder="e.g. USD $8,000+" />
            </label>
            <div style="display:grid;grid-template-columns:110px 1fr;gap:8px">
              <label style="font-size:12px;font-weight:600;display:flex;flex-direction:column;gap:4px">Figure #
                <input type="text" id="inpTaFigNum" class="input-sm" value="${App.escapeHtml(active.figureNumber || '')}" placeholder="Figure 3.1" />
              </label>
              <label style="font-size:12px;font-weight:600;display:flex;flex-direction:column;gap:4px">Caption
                <input type="text" id="inpTaFigCap" class="input-sm" value="${App.escapeHtml(active.figureCaption || '')}" placeholder="S&P 500 Projections" />
              </label>
            </div>
          </div>
        </div>

        <!-- Primary Chart Upload + Interactive Projection Arrow Annotator -->
        <div class="card-box" style="padding:14px">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px">
            <div>
              <strong style="font-size:13.5px">Primary Chart &amp; Projection Arrow Annotator</strong>
              <span class="muted" style="font-size:12px;margin-left:8px">Upload TradingView screenshot, then drag directly on the chart to draw Base/Alt projection arrows!</span>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              <button class="btn-primary-sm" id="btnUploadTechChart">↑ Upload Chart Image</button>
              <input type="file" id="inpUploadTechChart" accept="image/*" style="display:none" />
              ${active.chartImage ? `<button class="btn-ghost-sm" id="btnUndoAnn">↩ Undo Draw</button><button class="btn-ghost-sm" id="btnClearAnn">Clear Lines</button>` : ''}
            </div>
          </div>

          ${
            active.chartImage
              ? `
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px">
              <button class="btn-ghost-sm ${drawTool === 'base_arrow' ? 'active-toggle' : ''}" data-draw-tool="base_arrow">🟡 Base Case Arrow</button>
              <button class="btn-ghost-sm ${drawTool === 'alt_arrow' ? 'active-toggle' : ''}" data-draw-tool="alt_arrow">🩷 Alternative Arrow</button>
              <button class="btn-ghost-sm ${drawTool === 'alt2_arrow' ? 'active-toggle' : ''}" data-draw-tool="alt2_arrow">⚪ Alt Case 2 Arrow</button>
              <button class="btn-ghost-sm ${drawTool === 'level_line' ? 'active-toggle' : ''}" data-draw-tool="level_line">➖ Support/Resistance Line</button>
            </div>
            <div class="tech-annotator-wrap">
              <canvas id="techAnnotatorCanvas" class="tech-annotator-canvas"></canvas>
            </div>
          `
              : `
            <div class="tech-annotator-wrap" style="color:#94a3b8;flex-direction:column;gap:8px;padding:34px">
              <div style="font-size:14px;font-weight:600">No chart image uploaded for ${App.escapeHtml(active.ticker)} yet</div>
              <div style="font-size:12px">Upload a TradingView / Bloomberg screenshot above, or pick a chart from the right panel.</div>
            </div>
          `
          }
        </div>

        <!-- Editable Narrative & Scenario Blocks -->
        <div class="card-box" style="padding:14px;display:flex;flex-direction:column;gap:12px">
          <div>
            <strong style="font-size:13px;display:block;margin-bottom:5px">Market Overview &amp; Macro Context</strong>
            <div id="taOverviewEd" class="news-editable-prose" style="min-height:95px" contenteditable="true">${active.overviewHtml || ''}</div>
          </div>
          <div>
            <strong style="font-size:13px;display:block;margin-bottom:5px;color:var(--status-ok)">Base Case:</strong>
            <div id="taBaseEd" class="news-editable-prose" style="min-height:105px" contenteditable="true">${active.baseCaseHtml || ''}</div>
          </div>
          <div>
            <strong style="font-size:13px;display:block;margin-bottom:5px;color:var(--accent-crimson)">Alternative Case 1:</strong>
            <div id="taAlt1Ed" class="news-editable-prose" style="min-height:95px" contenteditable="true">${active.altCase1Html || ''}</div>
          </div>
          <div>
            <strong style="font-size:13px;display:block;margin-bottom:5px;color:var(--ink-secondary)">Alternative Case 2 (Optional):</strong>
            <div id="taAlt2Ed" class="news-editable-prose" style="min-height:70px" contenteditable="true">${active.altCase2Html || ''}</div>
          </div>
        </div>

        <!-- Optional Supplementary Dual Charts (like Gold M2 & Gold/SPX in PDF page 10!) -->
        <div class="card-box" style="padding:14px">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
            <strong style="font-size:13px">Supplementary Charts (${(active.secondaryCharts || []).length})</strong>
            <button class="btn-ghost-sm" id="btnAddSubChart">+ Upload Sub-Chart</button>
            <input type="file" id="inpAddSubChart" accept="image/*" style="display:none" />
          </div>
          ${
            (active.secondaryCharts || []).length
              ? `<div class="er-dual-figures">${active.secondaryCharts
                  .map(
                    (sc, idx) => `
                    <div class="card-box" style="padding:8px">
                      <img src="${sc.image}" alt="" style="width:100%;border-radius:4px" />
                      <div style="display:flex;gap:6px;margin-top:6px">
                        <input type="text" class="input-sm" style="flex:1" data-subchart-cap="${idx}" value="${App.escapeHtml(sc.caption || '')}" placeholder="Figure 3.5: Caption..." />
                        <button type="button" class="btn-danger-sm" data-del-subchart="${idx}">×</button>
                      </div>
                    </div>
                  `
                  )
                  .join('')}</div>`
              : `<div class="muted" style="font-size:12px">Add side-by-side macro comparison charts (e.g. Global M2 / Gold, Gold / S&amp;P 500 Ratio).</div>`
          }
        </div>
      </div>
    `;
  }

  function setupAnnotatorCanvas(canvas, asset) {
    if (!canvas || !asset || !asset.chartImage) return;
    const img = new Image();
    let dragging = false;
    let startPt = null;
    let curPt = null;

    function redraw() {
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      drawAnnotationsOnCtx(ctx, canvas.width, canvas.height, asset.annotations || []);
      if (dragging && startPt && curPt) {
        drawAnnotationsOnCtx(ctx, canvas.width, canvas.height, [
          { tool: drawTool, x1: startPt.x, y1: startPt.y, x2: curPt.x, y2: curPt.y }
        ]);
      }
    }

    img.onload = () => {
      canvas.width = img.naturalWidth || 960;
      canvas.height = img.naturalHeight || 520;
      redraw();
    };
    img.src = asset.chartImage;

    function getNormPt(e) {
      const rect = canvas.getBoundingClientRect();
      return {
        x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
        y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height))
      };
    }

    canvas.addEventListener('mousedown', (e) => {
      dragging = true;
      startPt = getNormPt(e);
      curPt = startPt;
    });
    canvas.addEventListener('mousemove', (e) => {
      if (!dragging) return;
      curPt = getNormPt(e);
      redraw();
    });
    window.addEventListener('mouseup', () => {
      if (!dragging) return;
      dragging = false;
      if (startPt && curPt) {
        if (!asset.annotations) asset.annotations = [];
        if (drawTool === 'level_line') {
          const lbl = prompt('Optional Support/Resistance label (e.g. $7,800 Resistance):', '') || '';
          asset.annotations.push({ tool: 'level_line', x1: 0, y1: startPt.y, x2: 1, y2: startPt.y, label: lbl });
        } else {
          const dist = Math.hypot(curPt.x - startPt.x, curPt.y - startPt.y);
          if (dist > 0.015) {
            asset.annotations.push({ tool: drawTool, x1: startPt.x, y1: startPt.y, x2: curPt.x, y2: curPt.y });
          }
        }
        App.saveState();
        redraw();
      }
    });
  }

  function bindTechEvents(container, issue, active) {
    container.querySelectorAll('[data-tech-asset]').forEach((el) => {
      el.addEventListener('click', () => {
        activeAssetId = el.getAttribute('data-tech-asset');
        if (techViewMode === 'preview') techViewMode = 'builder';
        App.render();
      });
    });

    const btnAdd = container.querySelector('#btnAddTechAsset');
    if (btnAdd) {
      btnAdd.addEventListener('click', () => {
        const name = prompt('Asset Name (e.g. NVIDIA Corp, EUR/USD, Crude Oil):', 'New Asset');
        if (!name || !name.trim()) return;
        const ticker = prompt('Ticker Symbol (e.g. NVDA, EURUSD, WTI):', 'TICK') || 'TICK';
        const figNum = 'Figure 3.' + ((issue.technicalsAssets || []).length + 1);
        const a = {
          id: App.uid('tasset'),
          name: name.trim(),
          ticker: ticker.trim().toUpperCase(),
          timeframe: '1D',
          bias: 'Bullish',
          support: '',
          resistance: '',
          target: '',
          figureNumber: figNum,
          figureCaption: `${name.trim()} Projections`,
          chartImage: '',
          annotations: [],
          secondaryCharts: [],
          overviewHtml: '<p>Write technical overview and catalyst here...</p>',
          baseCaseHtml: '<p>Describe the Base Case projection and breakout levels...</p>',
          altCase1Html: '<p>Describe the Alternative Case invalidation scenario...</p>',
          altCase2Html: ''
        };
        issue.technicalsAssets.push(a);
        activeAssetId = a.id;
        techViewMode = 'builder';
        App.saveAndRender();
      });
    }

    // View modes
    const mB = container.querySelector('#btnTechModeBuilder');
    const mD = container.querySelector('#btnTechModeDoc');
    const mP = container.querySelector('#btnTechModePreview');
    const mE = container.querySelector('#btnTechModeEmbed');
    const mPrevSide = container.querySelector('#btnTechFullPreview');
    if (mB) mB.addEventListener('click', () => { techViewMode = 'builder'; App.render(); });
    if (mD) mD.addEventListener('click', async () => {
      if (active) {
        const flat = await App.renderAnnotatedAssetChart(active);
        if (!active.customDocHtml) active.customDocHtml = App.buildAssetCompiledHtml(active, flat);
      }
      techViewMode = 'builtin_doc';
      App.render();
    });
    if (mP) mP.addEventListener('click', () => { techViewMode = 'preview'; App.render(); });
    if (mPrevSide) mPrevSide.addEventListener('click', () => { techViewMode = 'preview'; App.render(); });
    if (mE) mE.addEventListener('click', () => { techViewMode = 'embed_gdoc'; App.render(); });

    const btnTI = container.querySelector('#btnTechToggleInsp');
    if (btnTI) btnTI.addEventListener('click', () => { techInspectorHidden = !techInspectorHidden; App.render(); });

    // Async preview load
    if (techViewMode === 'preview') {
      const desk = container.querySelector('#techPreviewDesk');
      if (desk) {
        App.compileFullTechnicalsPreviewHtml(issue, false).then((html) => {
          desk.innerHTML = html;
        });
      }
    }

    // Technicals cover inputs
    const tk = container.querySelector('#inpTechCovKicker');
    const tt = container.querySelector('#inpTechCovTitle');
    const td = container.querySelector('#inpTechCovDisc');
    if (tk) tk.addEventListener('input', () => { issue.technicalsCover.kicker = tk.value; App.saveState(); });
    if (tt) tt.addEventListener('input', () => { issue.technicalsCover.title = tt.value; App.saveState(); });
    if (td) td.addEventListener('input', () => { issue.technicalsCover.disclaimer = td.value; App.saveState(); });

    // Print & DOCX buttons
    const btnPdf = container.querySelector('#btnTechPrintPdf');
    const btnDocx = container.querySelector('#btnTechExportDocx');
    if (btnPdf) btnPdf.addEventListener('click', () => App.printPublication('technicals'));
    if (btnDocx) btnDocx.addEventListener('click', () => App.exportPublicationDocx('technicals'));

    // Google Doc Embed
    const btnLg = container.querySelector('#btnLoadTechGdoc');
    const inpLg = container.querySelector('#inpTechGdocUrl');
    if (btnLg && inpLg) {
      btnLg.addEventListener('click', () => {
        issue.technicalsGoogleDocUrl = inpLg.value.trim();
        App.saveAndRender();
      });
    }

    if (!active) return;

    // Built-In Docs editor mode binding
    if (techViewMode === 'builtin_doc') {
      const ed = container.querySelector('#techRichEditor');
      const tb = container.querySelector('#techDocsToolbar');
      if (ed && tb) {
        App.bindDocsToolbarEvents(tb, ed, (html) => {
          active.customDocHtml = html;
          App.saveState();
        });
      }
      const btnSync = container.querySelector('#btnTechSyncToDoc');
      if (btnSync) {
        btnSync.addEventListener('click', async () => {
          const flat = await App.renderAnnotatedAssetChart(active);
          active.customDocHtml = App.buildAssetCompiledHtml(active, flat);
          App.saveAndRender();
          App.toast('Refreshed Built-In Doc from Asset Builder!');
        });
      }
    }

    // Use Graph Builder charts inside Technicals asset
    container.querySelectorAll('[data-use-as-primary]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const ch = (issue.charts || []).find((c) => c.id === btn.getAttribute('data-use-as-primary'));
        if (!ch) return;
        active.chartImage = await App.chartToPngDataUrl(ch, 2);
        active.annotations = [];
        App.saveAndRender();
        App.toast(`Set "${ch.title}" as primary chart for ${active.ticker}`);
      });
    });
    container.querySelectorAll('[data-use-as-secondary]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const ch = (issue.charts || []).find((c) => c.id === btn.getAttribute('data-use-as-secondary'));
        if (!ch) return;
        if (!active.secondaryCharts) active.secondaryCharts = [];
        active.secondaryCharts.push({
          image: await App.chartToPngDataUrl(ch, 2),
          caption: ch.caption || ch.title
        });
        App.saveAndRender();
        App.toast(`Added "${ch.title}" as supplementary chart`);
      });
    });

    if (techViewMode !== 'builder') return;

    // Structured asset field bindings (live-sync left asset panel & top header)
    function syncTechListCard() {
      const tNode = container.querySelector(`[data-tech-list-title="${active.id}"]`);
      if (tNode) tNode.textContent = `${active.name || 'Asset'} (${active.ticker || ''})`;
      const mNode = container.querySelector(`[data-tech-list-meta="${active.id}"]`);
      if (mNode) mNode.textContent = `${active.figureNumber || 'Fig'} · ${active.chartImage ? 'Chart uploaded' : 'No chart yet'}`;
      const hdr = container.querySelector('#techHeaderTitle');
      if (hdr) hdr.textContent = `${active.name || 'Asset'} (${active.ticker || ''}) — Technical Projections`;
    }
    const bindInput = (sel, key) => {
      const el = container.querySelector(sel);
      if (el) {
        el.addEventListener('input', () => {
          active[key] = el.value;
          active.customDocHtml = '';
          if (key === 'name' || key === 'ticker' || key === 'figureNumber') syncTechListCard();
          App.saveState();
        });
      }
    };
    bindInput('#inpTaName', 'name');
    bindInput('#inpTaTicker', 'ticker');
    bindInput('#inpTaTf', 'timeframe');
    bindInput('#inpTaSup', 'support');
    bindInput('#inpTaRes', 'resistance');
    bindInput('#inpTaTgt', 'target');
    bindInput('#inpTaFigNum', 'figureNumber');
    bindInput('#inpTaFigCap', 'figureCaption');

    const biasEl = container.querySelector('#selTaBias');
    if (biasEl) biasEl.addEventListener('change', () => { active.bias = biasEl.value; App.saveAndRender(); });

    const bindRich = (sel, key) => {
      const el = container.querySelector(sel);
      if (el) el.addEventListener('input', () => { active[key] = el.innerHTML; active.customDocHtml = ''; App.saveState(); });
    };
    bindRich('#taOverviewEd', 'overviewHtml');
    bindRich('#taBaseEd', 'baseCaseHtml');
    bindRich('#taAlt1Ed', 'altCase1Html');
    bindRich('#taAlt2Ed', 'altCase2Html');

    // Delete asset
    const btnDel = container.querySelector('#btnDelTechAsset');
    if (btnDel) {
      btnDel.addEventListener('click', () => {
        if (!confirm(`Delete technical asset "${active.name}"?`)) return;
        issue.technicalsAssets = issue.technicalsAssets.filter((a) => a.id !== active.id);
        activeAssetId = null;
        App.saveAndRender();
      });
    }

    // Upload primary TradingView chart
    const btnUp = container.querySelector('#btnUploadTechChart');
    const inpUp = container.querySelector('#inpUploadTechChart');
    if (btnUp && inpUp) {
      btnUp.addEventListener('click', () => inpUp.click());
      inpUp.addEventListener('change', async () => {
        const f = inpUp.files && inpUp.files[0];
        if (!f) return;
        active.chartImage = await App.readFileAsDataUrl(f);
        active.annotations = [];
        active.customDocHtml = '';
        App.saveAndRender();
        App.toast('Uploaded chart image — drag on the chart to draw projection arrows!');
      });
    }

    // Drawing tools
    container.querySelectorAll('[data-draw-tool]').forEach((btn) => {
      btn.addEventListener('click', () => {
        drawTool = btn.getAttribute('data-draw-tool');
        App.render();
      });
    });

    const btnUndo = container.querySelector('#btnUndoAnn');
    if (btnUndo) {
      btnUndo.addEventListener('click', () => {
        if (active.annotations && active.annotations.length) {
          active.annotations.pop();
          App.saveAndRender();
        }
      });
    }
    const btnClr = container.querySelector('#btnClearAnn');
    if (btnClr) {
      btnClr.addEventListener('click', () => {
        active.annotations = [];
        App.saveAndRender();
      });
    }

    const canvas = container.querySelector('#techAnnotatorCanvas');
    if (canvas) setupAnnotatorCanvas(canvas, active);

    // Supplementary charts
    const btnSub = container.querySelector('#btnAddSubChart');
    const inpSub = container.querySelector('#inpAddSubChart');
    if (btnSub && inpSub) {
      btnSub.addEventListener('click', () => inpSub.click());
      inpSub.addEventListener('change', async () => {
        const f = inpSub.files && inpSub.files[0];
        if (!f) return;
        if (!active.secondaryCharts) active.secondaryCharts = [];
        active.secondaryCharts.push({
          image: await App.readFileAsDataUrl(f),
          caption: f.name.replace(/\.[^.]+$/, '')
        });
        App.saveAndRender();
      });
    }
    container.querySelectorAll('[data-subchart-cap]').forEach((inp) => {
      inp.addEventListener('input', () => {
        const idx = Number(inp.getAttribute('data-subchart-cap'));
        if (active.secondaryCharts[idx]) {
          active.secondaryCharts[idx].caption = inp.value;
          App.saveState();
        }
      });
    });
    container.querySelectorAll('[data-del-subchart]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.getAttribute('data-del-subchart'));
        active.secondaryCharts.splice(idx, 1);
        App.saveAndRender();
      });
    });
  }
})(window.EquityApp);
