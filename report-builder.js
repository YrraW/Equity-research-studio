/* ============================================================================
   EQUITYCRAFT STUDIO — Dedicated Workspace: Equity Research Report Builder
   Adopts the Built-In Docs editor with:
   - Left Section Organizer (General News, US Macro Data, PPI/PCE/CPI, Labour, Fed, + Custom)
   - Center Built-In Docs Paper Sheet / Full Publication Preview / Live Google Doc Embed
   - Right 3-Tab Assets Panel: Insert Charts & Tables, Insert/Sync News Desk, Cover & Glossary
   ============================================================================ */

window.EquityApp = window.EquityApp || {};

(function (App) {
  let activeSectionId = null;
  let reportViewMode = 'builtin'; // 'builtin' | 'preview' | 'embed_gdoc'
  let reportInspectorTab = 'charts'; // 'charts' | 'news' | 'cover'
  let reportFullScreen = false;
  let reportInspectorHidden = false;

  App.setActiveReportSection = function (secId) {
    activeSectionId = secId;
    reportViewMode = 'builtin';
  };

  function ensureSection(issue) {
    if (!issue.reportSections) issue.reportSections = [];
    if (!issue.reportSections.length) {
      activeSectionId = null;
      return null;
    }
    const found = issue.reportSections.find((s) => s.id === activeSectionId);
    if (found) return found;
    activeSectionId = issue.reportSections[0].id;
    return issue.reportSections[0];
  }

  function estimateSectionPages(sections) {
    let curPage = 1;
    return sections.map((sec) => {
      const start = curPage;
      const words = App.countWords(sec.htmlContent);
      const imgs = (String(sec.htmlContent || '').match(/<img\b|<table\b|er-news-terminal-card/gi) || []).length;
      const span = Math.max(1, Math.ceil((words + imgs * 160) / 360));
      curPage += span;
      return { id: sec.id, title: sec.title, page: start };
    });
  }

  App.compileFullReportPreviewHtml = function (issue, isPrint) {
    const sections = issue.reportSections || [];
    const tocEntries = estimateSectionPages(sections);
    const lastPage = tocEntries.length ? tocEntries[tocEntries.length - 1].page + 2 : 2;
    tocEntries.push({ title: 'Glossary', page: lastPage });

    return `
      ${App.renderReportCoverHtml(issue, isPrint)}
      <div class="${isPrint ? 'print-page-break' : 'gdocs-paper'}" style="${isPrint ? '' : 'min-height:auto'}">
        ${App.buildTocHtml(tocEntries)}
      </div>
      ${sections
        .map(
          (sec) => `
          <div class="${isPrint ? 'print-page-break' : 'gdocs-paper'}" style="${isPrint ? '' : 'min-height:auto'}">
            ${sec.htmlContent || ''}
          </div>
        `
        )
        .join('')}
      <div class="${isPrint ? 'print-page-break' : 'gdocs-paper'}" style="${isPrint ? '' : 'min-height:auto'}">
        ${App.buildGlossaryHtml()}
      </div>
    `;
  };

  App.renderReportBuilder = function (container) {
    const issue = App.getActiveIssue();
    if (!issue) return;
    const activeSec = ensureSection(issue);
    const sections = issue.reportSections || [];
    const totalWords = sections.reduce((sum, s) => sum + App.countWords(s.htmlContent), 0);

    const shellClasses = [
      'studio-3pane',
      reportFullScreen ? 'fullscreen-doc' : '',
      reportInspectorHidden ? 'inspector-hidden' : ''
    ]
      .filter(Boolean)
      .join(' ');

    container.innerHTML = `
      <div class="${shellClasses}">
        <!-- Left Pane: Report Sections -->
        <aside class="studio-list-pane">
          <div class="pane-header">
            <h3>Report Sections (${sections.length})</h3>
            <button class="btn-primary-sm" id="btnAddRepSection">+ Section</button>
          </div>
          <div class="pane-scroll">
            ${sections
              .map((sec, idx) => {
                const wc = App.countWords(sec.htmlContent);
                return `
                  <div class="sec-item ${activeSec && activeSec.id === sec.id ? 'active' : ''}" data-rep-sec="${sec.id}">
                    <div class="sec-item-title">
                      <span data-rep-list-title="${sec.id}" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${idx + 1}. ${App.escapeHtml(sec.title)}</span>
                      <span style="display:flex;gap:2px">
                        ${idx > 0 ? `<button type="button" class="tb-btn" data-move-sec="${idx}:-1" title="Move Up" style="padding:1px 4px">↑</button>` : ''}
                        ${idx < sections.length - 1 ? `<button type="button" class="tb-btn" data-move-sec="${idx}:1" title="Move Down" style="padding:1px 4px">↓</button>` : ''}
                      </span>
                    </div>
                    <div class="sec-item-meta" data-rep-list-meta="${sec.id}">${wc} words</div>
                  </div>
                `;
              })
              .join('')}
            <div style="margin-top:12px;padding-top:10px;border-top:1px solid var(--border);display:flex;flex-direction:column;gap:6px">
              <button class="btn-gold-sm full-width" id="btnRepPreviewFull">📖 Preview Full Report + Cover</button>
              <button class="btn-ghost-sm full-width" id="btnRepPrintPdf">🖨 Print / Save Publication PDF</button>
              <button class="btn-ghost-sm full-width" id="btnRepExportDocx">↓ Export Report .DOCX</button>
            </div>
          </div>
        </aside>

        <!-- Center Pane: Adopted Built-In Docs Editor -->
        <section class="gdocs-pane">
          <div class="gdocs-header">
            <div class="gdocs-title-row">
              <span class="gdocs-doc-icon">📄</span>
              <input type="text" id="inpRepSecTitle" class="gdocs-title-input" value="${App.escapeHtml(
                activeSec ? activeSec.title : issue.title
              )}" placeholder="Section Title..." ${activeSec && reportViewMode === 'builtin' ? '' : 'disabled'} />
              <div class="gdocs-mode-switch">
                <button class="btn-ghost-sm ${reportViewMode === 'builtin' ? 'active-toggle' : ''}" id="btnRepModeBuiltin">Built-In Docs</button>
                <button class="btn-ghost-sm ${reportViewMode === 'preview' ? 'active-toggle' : ''}" id="btnRepModePreview">Full Preview</button>
                <button class="btn-ghost-sm ${reportViewMode === 'embed_gdoc' ? 'active-toggle' : ''}" id="btnRepModeEmbed">Live Google Doc</button>
                <button class="btn-ghost-sm ${reportFullScreen ? 'active-toggle' : ''}" id="btnRepFullScreen">${
                  reportFullScreen ? '✕ Exit Full' : '⛶ Full Screen'
                }</button>
                <button class="btn-ghost-sm ${reportInspectorHidden ? 'active-toggle' : ''}" id="btnRepToggleInsp">${
                  reportInspectorHidden ? '« Assets' : 'Hide »'
                }</button>
              </div>
            </div>

            <div class="gdocs-meta-row">
              <span class="editor-word-pill" id="repWordPill">${
                activeSec ? App.countWords(activeSec.htmlContent) : 0
              } words in section · ${totalWords} total</span>
              <span class="tb-spacer"></span>
              <button class="btn-ghost-sm" id="btnRepQuickPrint">🖨 PDF</button>
              <button class="btn-ghost-sm" id="btnRepQuickDocx">↓ .DOCX</button>
              ${activeSec && sections.length > 1 ? `<button class="btn-danger-sm" id="btnDelRepSec">Del Section</button>` : ''}
            </div>

            ${
              reportViewMode === 'builtin' && activeSec
                ? App.renderDocsToolbarHtml(
                    'repDocs',
                    `<button type="button" class="tb-btn tb-accent" id="btnTbInsertChart">+ Chart/Table</button>
                     <button type="button" class="tb-btn tb-accent" id="btnTbInsertNews">+ News</button>
                     <button type="button" class="tb-btn tb-accent" id="btnTbInsertGlossary">+ Glossary</button>`
                  )
                : ''
            }
          </div>

          ${
            reportViewMode === 'builtin'
              ? activeSec
                ? `
                  <div class="gdocs-desk">
                    <div class="gdocs-paper-sheet">
                      <div id="reportRichEditor" class="gdocs-paper" contenteditable="true" spellcheck="true">${
                        activeSec.htmlContent || ''
                      }</div>
                    </div>
                  </div>
                `
                : '<div class="empty-state">Click <strong>+ Section</strong> to start drafting your Equity Research Report.</div>'
              : reportViewMode === 'preview'
              ? `
                  <div class="gdocs-desk">
                    ${App.compileFullReportPreviewHtml(issue, false)}
                  </div>
                `
              : `
                  <div class="gdocs-embed-wrap">
                    <div class="gdocs-embed-bar">
                      <input type="text" id="inpRepGdocUrl" class="input-sm" style="flex:1" placeholder="Paste Google Doc share link (https://docs.google.com/document/d/...)" value="${App.escapeHtml(
                        issue.reportGoogleDocUrl || ''
                      )}" />
                      <button class="btn-primary-sm" id="btnLoadRepGdoc">Load Doc</button>
                      ${
                        issue.reportGoogleDocUrl
                          ? `<a class="btn-ghost-sm" href="${App.escapeHtml(
                              issue.reportGoogleDocUrl
                            )}" target="_blank" rel="noopener" style="text-decoration:none">Open Tab ↗</a>`
                          : ''
                      }
                    </div>
                    ${
                      App.buildGoogleDocEmbedUrl(issue.reportGoogleDocUrl)
                        ? `<iframe class="gdocs-embed-iframe" src="${App.escapeHtml(
                            App.buildGoogleDocEmbedUrl(issue.reportGoogleDocUrl)
                          )}" title="Live Equity Report Google Doc"></iframe>`
                        : `<div class="empty-state"><p>Paste any <code>docs.google.com/document/d/...</code> share URL above, or switch to <strong>Built-In Docs</strong> to write locally and insert charts &amp; news cards directly.</p></div>`
                    }
                  </div>
                `
          }
        </section>

        <!-- Right 3-Tab Inspector: Charts/Tables | News Desk | Cover & Glossary -->
        <aside class="studio-inspector">
          <div class="inspector-tabs">
            <button class="insp-tab ${reportInspectorTab === 'charts' ? 'active' : ''}" data-rinsp="charts">
              Charts <span class="badge-pill">${(issue.charts || []).length}</span>
            </button>
            <button class="insp-tab ${reportInspectorTab === 'news' ? 'active' : ''}" data-rinsp="news">
              News <span class="badge-pill">${(issue.newsItems || []).length}</span>
            </button>
            <button class="insp-tab ${reportInspectorTab === 'cover' ? 'active' : ''}" data-rinsp="cover">
              Cover &amp; TOC
            </button>
          </div>
          <div class="inspector-body">
            ${renderReportInspectorBody(issue)}
          </div>
        </aside>
      </div>
    `;

    bindReportEvents(container, issue, activeSec);
  };

  function renderReportInspectorBody(issue) {
    if (reportInspectorTab === 'charts') {
      const charts = issue.charts || [];
      return `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;gap:6px">
          <strong style="font-size:12.5px">From Graph &amp; Table Builder</strong>
          <button class="btn-ghost-sm" id="btnJumpGraphBuilder">Builder →</button>
        </div>
        <button class="btn-gold-sm full-width" id="btnSyncAllEmbeddedCharts" style="margin-bottom:10px" title="Refresh all charts &amp; tables already inside this document to match your latest Graph Builder settings">↻ Sync Embedded Charts</button>
        ${
          charts.length
            ? charts
                .map((c) => {
                  const typeMeta = App.CHART_TYPES.find((t) => t.id === c.type) || { label: c.type };
                  const palMeta = (App.CHART_PALETTES[c.palette] || App.CHART_PALETTES.jayabaya).name.split(' ')[0];
                  return `
                    <div class="asset-mini-card">
                      <h4>${App.escapeHtml(c.title)}</h4>
                      <div class="muted" style="font-size:11.5px;margin-bottom:8px">${App.escapeHtml(c.figureNumber || '')} · ${App.escapeHtml(
                        typeMeta.label
                      )} · ${App.escapeHtml(c.theme === 'dark' ? 'Dark' : 'Light')} · ${App.escapeHtml(palMeta)} · ${(c.rows || []).length} rows</div>
                      <button class="btn-primary-sm full-width" data-insert-chart-cursor="${c.id}">+ Insert at Cursor</button>
                    </div>
                  `;
                })
                .join('')
            : '<div class="muted" style="font-size:12.5px">No charts yet. Build a Bar, Combo, Line, Pie, or Table in Graph Builder first.</div>'
        }
      `;
    }

    if (reportInspectorTab === 'news') {
      const news = issue.newsItems || [];
      return `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;gap:6px">
          <strong style="font-size:12.5px">From News Desk</strong>
          <button class="btn-gold-sm" id="btnSyncAllNewsHere">Sync All →</button>
        </div>
        ${
          news.length
            ? news
                .map(
                  (n) => `
                <div class="asset-mini-card">
                  <h4>${App.escapeHtml(n.headline)}</h4>
                  <div class="muted" style="font-size:11.5px;margin-bottom:8px">${App.escapeHtml(n.category || 'News')} · ${App.escapeHtml(
                    n.sourcesLabel || ''
                  )}</div>
                  <button class="btn-primary-sm full-width" data-insert-news-cursor="${n.id}">+ Insert News Card</button>
                </div>
              `
                )
                .join('')
            : '<div class="muted" style="font-size:12.5px">No news summaries yet. Open News Desk to dump articles and summarize.</div>'
        }
        <button class="btn-ghost-sm full-width" style="margin-top:6px" id="btnJumpNewsDesk">Open News Desk →</button>
      `;
    }

    // Cover & TOC Designer
    const cov = issue.reportCover || {};
    return `
      <div style="display:flex;flex-direction:column;gap:10px">
        <strong style="font-size:13px">Report Cover Page</strong>
        <label style="display:flex;flex-direction:column;gap:4px;font-size:12px;font-weight:600">Kicker (Italic)
          <input type="text" id="inpRepCovKicker" class="input-sm" value="${App.escapeHtml(cov.kicker || 'Equity Research')}" />
        </label>
        <label style="display:flex;flex-direction:column;gap:4px;font-size:12px;font-weight:600">Cover Headline
          <input type="text" id="inpRepCovTitle" class="input-sm" value="${App.escapeHtml(cov.title || issue.title || '')}" />
        </label>
        <label style="display:flex;flex-direction:column;gap:4px;font-size:12px;font-weight:600">Research Group Subtitle
          <input type="text" id="inpRepCovSub" class="input-sm" value="${App.escapeHtml(cov.subtitle || '')}" />
        </label>
        <div>
          <div style="font-size:12px;font-weight:600;margin-bottom:5px">Cover Background Photo</div>
          <div style="display:flex;gap:6px">
            <button type="button" class="btn-ghost-sm" id="btnUploadRepCovBg">↑ Upload Photo</button>
            ${cov.bgImage ? `<button type="button" class="btn-danger-sm" id="btnClearRepCovBg">Clear</button>` : ''}
            <input type="file" id="inpRepCovBg" accept="image/*" style="display:none" />
          </div>
        </div>
        <div style="border-top:1px solid var(--border);padding-top:10px;margin-top:4px">
          <strong style="font-size:12.5px">Auto Glossary &amp; TOC</strong>
          <p class="muted" style="font-size:11.5px;margin:4px 0 8px">Table of Contents and Glossary are automatically included in Full Preview, PDF Print, and .DOCX Export.</p>
          <button type="button" class="btn-ghost-sm full-width" id="btnInsertGlossaryCursor">+ Insert Glossary into Current Section</button>
        </div>
      </div>
    `;
  }

  function bindReportEvents(container, issue, activeSec) {
    container.querySelectorAll('[data-rep-sec]').forEach((el) => {
      el.addEventListener('click', (e) => {
        if (e.target.closest('[data-move-sec]')) return;
        activeSectionId = el.getAttribute('data-rep-sec');
        if (reportViewMode === 'preview') reportViewMode = 'builtin';
        App.render();
      });
    });

    container.querySelectorAll('[data-move-sec]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const [idx, dir] = btn.getAttribute('data-move-sec').split(':').map(Number);
        const target = idx + dir;
        if (target < 0 || target >= issue.reportSections.length) return;
        const arr = issue.reportSections;
        [arr[idx], arr[target]] = [arr[target], arr[idx]];
        App.saveAndRender();
      });
    });

    const btnAdd = container.querySelector('#btnAddRepSection');
    if (btnAdd) {
      btnAdd.addEventListener('click', () => {
        const title = prompt('New Report Section Title (e.g., Valuation & Earnings, Sector Outlook):', 'New Section');
        if (!title || !title.trim()) return;
        const sec = {
          id: App.uid('rsec'),
          title: title.trim(),
          htmlContent: `<h1>${App.escapeHtml(title.trim())}</h1><p>Start writing your analysis here...</p>`
        };
        issue.reportSections.push(sec);
        activeSectionId = sec.id;
        reportViewMode = 'builtin';
        App.saveAndRender();
      });
    }

    const btnDel = container.querySelector('#btnDelRepSec');
    if (btnDel && activeSec) {
      btnDel.addEventListener('click', () => {
        if (!confirm(`Delete section "${activeSec.title}"?`)) return;
        issue.reportSections = issue.reportSections.filter((s) => s.id !== activeSec.id);
        activeSectionId = null;
        App.saveAndRender();
      });
    }

    // Mode toggles
    const b1 = container.querySelector('#btnRepModeBuiltin');
    const b2 = container.querySelector('#btnRepModePreview');
    const b3 = container.querySelector('#btnRepModeEmbed');
    const bPrev = container.querySelector('#btnRepPreviewFull');
    const openFullPreview = async () => {
      if (App.syncEmbeddedChartsInIssue) await App.syncEmbeddedChartsInIssue(issue);
      reportViewMode = 'preview';
      App.render();
    };
    if (b1) b1.addEventListener('click', () => { reportViewMode = 'builtin'; App.render(); });
    if (b2) b2.addEventListener('click', openFullPreview);
    if (bPrev) bPrev.addEventListener('click', openFullPreview);
    if (b3) b3.addEventListener('click', () => { reportViewMode = 'embed_gdoc'; App.render(); });

    const btnFs = container.querySelector('#btnRepFullScreen');
    if (btnFs) btnFs.addEventListener('click', () => { reportFullScreen = !reportFullScreen; App.render(); });

    const btnInsp = container.querySelector('#btnRepToggleInsp');
    if (btnInsp) btnInsp.addEventListener('click', () => { reportInspectorHidden = !reportInspectorHidden; App.render(); });

    container.querySelectorAll('[data-rinsp]').forEach((tab) => {
      tab.addEventListener('click', () => {
        reportInspectorTab = tab.getAttribute('data-rinsp');
        App.render();
      });
    });

    // Title edit (live-sync left panel section name)
    const titleInp = container.querySelector('#inpRepSecTitle');
    if (titleInp && activeSec) {
      titleInp.addEventListener('input', () => {
        activeSec.title = titleInp.value;
        const secIdx = issue.reportSections.findIndex((s) => s.id === activeSec.id);
        const tNode = container.querySelector(`[data-rep-list-title="${activeSec.id}"]`);
        if (tNode) tNode.textContent = `${secIdx + 1}. ${activeSec.title || 'Untitled Section'}`;
        App.saveState();
      });
    }

    // Built-in docs editor binding
    const editorEl = container.querySelector('#reportRichEditor');
    const toolbarEl = container.querySelector('#repDocsToolbar');
    if (editorEl && toolbarEl && activeSec) {
      App.bindDocsToolbarEvents(toolbarEl, editorEl, (newHtml) => {
        activeSec.htmlContent = newHtml;
        const secWc = App.countWords(newHtml);
        const pill = document.getElementById('repWordPill');
        if (pill) {
          const totalWords = issue.reportSections.reduce((sum, s) => sum + App.countWords(s.htmlContent), 0);
          pill.textContent = `${secWc} words in section · ${totalWords} total`;
        }
        const mNode = container.querySelector(`[data-rep-list-meta="${activeSec.id}"]`);
        if (mNode) mNode.textContent = `${secWc} words`;
        App.saveState();
      });

      const tbChart = container.querySelector('#btnTbInsertChart');
      if (tbChart) tbChart.addEventListener('click', () => { reportInspectorTab = 'charts'; reportInspectorHidden = false; App.render(); });
      const tbNews = container.querySelector('#btnTbInsertNews');
      if (tbNews) tbNews.addEventListener('click', () => { reportInspectorTab = 'news'; reportInspectorHidden = false; App.render(); });
      const tbGl = container.querySelector('#btnTbInsertGlossary');
      if (tbGl) {
        tbGl.addEventListener('click', () => {
          App.insertHtmlAtCursor(editorEl, App.buildGlossaryHtml());
          activeSec.htmlContent = editorEl.innerHTML;
          App.saveState(true);
          App.toast('Inserted Glossary into section');
        });
      }
    }

    // Google Doc Embed URL
    const btnGdoc = container.querySelector('#btnLoadRepGdoc');
    const inpGdoc = container.querySelector('#inpRepGdocUrl');
    if (btnGdoc && inpGdoc) {
      btnGdoc.addEventListener('click', () => {
        issue.reportGoogleDocUrl = inpGdoc.value.trim();
        App.saveAndRender();
      });
    }

    // Auto-sync any already-embedded charts in the active Built-In Doc to match latest Graph Builder settings!
    if (reportViewMode === 'builtin' && editorEl && activeSec && String(activeSec.htmlContent || '').includes('data-chart-id')) {
      App.syncEmbeddedChartsInHtml(activeSec.htmlContent, issue.charts).then((res) => {
        if (res.updated > 0 && document.body.contains(editorEl)) {
          // Only replace DOM if an embedded figure actually changed
          if (editorEl.innerHTML !== res.html) {
            activeSec.htmlContent = res.html;
            editorEl.innerHTML = res.html;
            App.saveState(true);
          }
        }
      });
    }

    const btnSyncEmbedded = container.querySelector('#btnSyncAllEmbeddedCharts');
    if (btnSyncEmbedded) {
      btnSyncEmbedded.addEventListener('click', async () => {
        const count = await App.syncEmbeddedChartsInIssue(issue);
        if (editorEl && activeSec) editorEl.innerHTML = activeSec.htmlContent || '';
        if (count > 0) {
          App.toast(`Synced ${count} embedded chart${count === 1 ? '' : 's'} with your latest Graph Builder settings!`);
        } else {
          App.toast('No embedded charts found yet — click "+ Insert at Cursor" below to add one.', 'warn');
        }
      });
    }

    // Inspector actions: insert charts at cursor
    container.querySelectorAll('[data-insert-chart-cursor]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const cid = btn.getAttribute('data-insert-chart-cursor');
        const chart = (issue.charts || []).find((c) => c.id === cid);
        if (!chart || !activeSec) return;
        const snippet = await App.buildChartDocSnippet(chart);
        if (reportViewMode === 'builtin' && editorEl) {
          App.insertHtmlAtCursor(editorEl, snippet);
          activeSec.htmlContent = editorEl.innerHTML;
          App.saveState(true);
        } else {
          activeSec.htmlContent = (activeSec.htmlContent || '') + snippet;
          reportViewMode = 'builtin';
          App.saveAndRender();
        }
        App.toast(`Inserted "${chart.title}"!`);
      });
    });

    // Inspector actions: insert single news card or sync all news
    container.querySelectorAll('[data-insert-news-cursor]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nid = btn.getAttribute('data-insert-news-cursor');
        const item = (issue.newsItems || []).find((n) => n.id === nid);
        if (!item || !activeSec) return;
        const snippet = App.buildNewsDocSnippet(item);
        if (reportViewMode === 'builtin' && editorEl) {
          App.insertHtmlAtCursor(editorEl, snippet);
          activeSec.htmlContent = editorEl.innerHTML;
          App.saveState(true);
        } else {
          activeSec.htmlContent = (activeSec.htmlContent || '') + snippet;
          reportViewMode = 'builtin';
          App.saveAndRender();
        }
        App.toast(`Inserted news story "${item.headline}"!`);
      });
    });

    const btnSyncNews = container.querySelector('#btnSyncAllNewsHere');
    if (btnSyncNews && activeSec) {
      btnSyncNews.addEventListener('click', () => {
        if (!issue.newsItems || !issue.newsItems.length) return App.toast('No news stories in News Desk yet.', 'warn');
        activeSec.htmlContent =
          `<h1>${App.escapeHtml(activeSec.title)}</h1>` + issue.newsItems.map((n) => App.buildNewsDocSnippet(n)).join('');
        reportViewMode = 'builtin';
        App.saveAndRender();
        App.toast(`Synced ${issue.newsItems.length} news stories into ${activeSec.title}!`);
      });
    }

    const btnJumpG = container.querySelector('#btnJumpGraphBuilder');
    if (btnJumpG) btnJumpG.addEventListener('click', () => App.switchWorkspace('graphs'));
    const btnJumpN = container.querySelector('#btnJumpNewsDesk');
    if (btnJumpN) btnJumpN.addEventListener('click', () => App.switchWorkspace('news'));

    // Cover page inputs
    const ck = container.querySelector('#inpRepCovKicker');
    const ct = container.querySelector('#inpRepCovTitle');
    const cs = container.querySelector('#inpRepCovSub');
    if (ck) ck.addEventListener('input', () => { issue.reportCover.kicker = ck.value; App.saveState(); });
    if (ct) ct.addEventListener('input', () => { issue.reportCover.title = ct.value; App.saveState(); });
    if (cs) cs.addEventListener('input', () => { issue.reportCover.subtitle = cs.value; App.saveState(); });

    const btnCovBg = container.querySelector('#btnUploadRepCovBg');
    const inpCovBg = container.querySelector('#inpRepCovBg');
    const btnClrBg = container.querySelector('#btnClearRepCovBg');
    if (btnCovBg && inpCovBg) {
      btnCovBg.addEventListener('click', () => inpCovBg.click());
      inpCovBg.addEventListener('change', async () => {
        const f = inpCovBg.files && inpCovBg.files[0];
        if (!f) return;
        issue.reportCover.bgImage = await App.readFileAsDataUrl(f);
        App.saveAndRender();
        App.toast('Updated report cover photo');
      });
    }
    if (btnClrBg) btnClrBg.addEventListener('click', () => { issue.reportCover.bgImage = ''; App.saveAndRender(); });

    const btnInsGl = container.querySelector('#btnInsertGlossaryCursor');
    if (btnInsGl && activeSec) {
      btnInsGl.addEventListener('click', () => {
        const gHtml = App.buildGlossaryHtml();
        if (reportViewMode === 'builtin' && editorEl) {
          App.insertHtmlAtCursor(editorEl, gHtml);
          activeSec.htmlContent = editorEl.innerHTML;
          App.saveState(true);
        } else {
          activeSec.htmlContent = (activeSec.htmlContent || '') + gHtml;
          reportViewMode = 'builtin';
          App.saveAndRender();
        }
        App.toast('Inserted full Glossary!');
      });
    }

    // Export / Print buttons
    const triggerPdf = () => App.printPublication('report');
    const triggerDocx = () => App.exportPublicationDocx('report');
    ['#btnRepPrintPdf', '#btnRepQuickPrint'].forEach((sel) => {
      const el = container.querySelector(sel);
      if (el) el.addEventListener('click', triggerPdf);
    });
    ['#btnRepExportDocx', '#btnRepQuickDocx'].forEach((sel) => {
      const el = container.querySelector(sel);
      if (el) el.addEventListener('click', triggerDocx);
    });
  }
})(window.EquityApp);
