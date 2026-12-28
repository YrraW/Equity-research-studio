/* ============================================================================
   EQUITYCRAFT STUDIO — Main Application Shell & Controller
   Handles navigation, branding/AI settings modal, export hub, quick search,
   theme toggle, and keyboard shortcuts.
   ============================================================================ */

window.EquityApp = window.EquityApp || {};

(function (App) {
  const WORKSPACE_LABELS = {
    projects: 'Research Issues',
    report: 'Equity Report Docs',
    technicals: 'Technicals Builder',
    cover: 'Cover Designer',
    graphs: 'Graph & Table Builder',
    news: 'News Desk & Summary',
    glossary: 'Glossary Bank'
  };

  App.switchWorkspace = function (ws) {
    App.activeWorkspace = ws || 'report';
    App.render();
    if (typeof App.initGitHubSync === 'function') App.initGitHubSync();
  };

  function updateChrome() {
    const issue = App.getActiveIssue();
    const settings = (App.state && App.state.settings) || {};

    // Theme
    document.documentElement.setAttribute('data-theme', settings.theme === 'dark' ? 'dark' : 'light');
    const btnTheme = document.getElementById('btnThemeToggle');
    if (btnTheme) btnTheme.textContent = settings.theme === 'dark' ? 'Light Mode' : 'Dark Mode';

    // Brand
    const crestEl = document.getElementById('brandCrestEl');
    if (crestEl) {
      crestEl.innerHTML = settings.logoDataUrl
        ? `<img src="${settings.logoDataUrl}" alt="Logo" />`
        : App.escapeHtml(settings.crestText || 'JR');
    }
    const bn = document.getElementById('brandNameEl');
    const bs = document.getElementById('brandSubEl');
    if (bn) bn.textContent = settings.brandTitle || 'EquityCraft';
    if (bs) bs.textContent = settings.researchGroup || 'Jayabaya Research Group';

    // Active issue display
    const pEl = document.getElementById('railActiveIssuePeriod');
    const tEl = document.getElementById('railActiveIssueTitle');
    const topT = document.getElementById('topIssueTitle');
    const topB = document.getElementById('topWorkspaceBadge');
    const topS = document.getElementById('topStatsSummary');

    if (issue) {
      if (pEl) pEl.textContent = (issue.period || 'ISSUE').toUpperCase();
      if (tEl) tEl.textContent = issue.title || 'Untitled Issue';
      if (topT) topT.textContent = `${issue.title || 'Issue'} — ${issue.period || ''}`;
      if (topS) {
        topS.textContent = `${(issue.charts || []).length} visuals · ${(issue.newsItems || []).length} news · ${(issue.technicalsAssets || []).length} assets`;
      }
    }
    if (topB) topB.textContent = WORKSPACE_LABELS[App.activeWorkspace] || 'Equity Research';

    // Rail counts
    const setTxt = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = String(val);
    };
    setTxt('railIssueCount', (App.state.issues || []).length);
    setTxt('railReportSecCount', issue ? (issue.reportSections || []).length : 0);
    setTxt('railTechCount', issue ? (issue.technicalsAssets || []).length : 0);
    setTxt('railChartCount', issue ? (issue.charts || []).length : 0);
    setTxt('railNewsCount', issue ? (issue.newsItems || []).length : 0);
    setTxt('railGlossaryCount', (App.state.glossary || []).length);

    // Rail active highlight
    document.querySelectorAll('.rail-btn[data-workspace]').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-workspace') === App.activeWorkspace);
    });
    document.querySelectorAll('.issue-qpill[data-quick-ws]').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-quick-ws') === App.activeWorkspace);
    });
  }

  App.render = function () {
    updateChrome();
    const mount = document.getElementById('workspaceMount');
    if (!mount) return;
    switch (App.activeWorkspace) {
      case 'projects':
        App.renderProjectsHub(mount);
        break;
      case 'report':
        App.renderReportBuilder(mount);
        break;
      case 'technicals':
        App.renderTechnicalsBuilder(mount);
        break;
      case 'cover':
        App.renderCoverDesigner(mount);
        break;
      case 'graphs':
        App.renderGraphBuilder(mount);
        break;
      case 'news':
        App.renderNewsDesk(mount);
        break;
      case 'glossary':
        App.renderGlossaryBank(mount);
        break;
      default:
        App.renderReportBuilder(mount);
    }
  };

  function openExportModal() {
    const issue = App.getActiveIssue();
    if (!issue) return;
    const html = `
      <div style="display:flex;flex-direction:column;gap:14px">
        <p class="muted" style="margin:0">Export publication-ready files for <strong>${App.escapeHtml(issue.title)}</strong> (${App.escapeHtml(
      issue.period
    )}):</p>

        <div class="card-box" style="padding:13px">
          <strong style="display:block;margin-bottom:6px">1. Equity Research Report (Cover + Auto TOC + Sections + Glossary)</strong>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button class="btn-primary-sm" id="expRepPdf">🖨 Print / Save as PDF</button>
            <button class="btn-gold-sm" id="expRepDocx">↓ Download .DOCX (Word / Google Docs)</button>
          </div>
        </div>

        <div class="card-box" style="padding:13px">
          <strong style="display:block;margin-bottom:6px">2. Technical Projections (Dark Cover + Auto TOC + Annotated Charts + Glossary)</strong>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button class="btn-primary-sm" id="expTechPdf">🖨 Print / Save as PDF</button>
            <button class="btn-gold-sm" id="expTechDocx">↓ Download .DOCX (Word / Google Docs)</button>
          </div>
        </div>

        <div class="card-box" style="padding:13px">
          <strong style="display:block;margin-bottom:6px">3. Full Workspace Backup (.JSON)</strong>
          <button class="btn-secondary" id="expJsonBtn">↓ Download JSON Backup</button>
        </div>
      </div>
    `;
    App.openModal('Export Publications & Backup', html);
    document.getElementById('expRepPdf').onclick = () => { App.closeModal(); App.printPublication('report'); };
    document.getElementById('expRepDocx').onclick = () => { App.closeModal(); App.exportPublicationDocx('report'); };
    document.getElementById('expTechPdf').onclick = () => { App.closeModal(); App.printPublication('technicals'); };
    document.getElementById('expTechDocx').onclick = () => { App.closeModal(); App.exportPublicationDocx('technicals'); };
    document.getElementById('expJsonBtn').onclick = () => { App.closeModal(); App.exportJsonBackup(); };
  }

  function openSettingsModal() {
    const s = App.state.settings || App.createDefaultSettings();
    const ai = s.ai || { provider: 'gemini', model: 'gemini-2.5-flash', apiKey: '' };
    const html = `
      <form id="settingsForm" class="modal-form">
        <strong style="font-size:13.5px">Research Group Branding</strong>
        <label>Research Group Name (shown on Cover Page &amp; Sidebar)
          <input type="text" id="setGroup" class="input-sm full-width" value="${App.escapeHtml(s.researchGroup || '')}" />
        </label>
        <div style="display:grid;grid-template-columns:1fr 120px;gap:10px">
          <label>App Display Title
            <input type="text" id="setBrand" class="input-sm full-width" value="${App.escapeHtml(s.brandTitle || 'EquityCraft')}" />
          </label>
          <label>Monogram / Crest
            <input type="text" id="setCrest" class="input-sm full-width" maxlength="4" value="${App.escapeHtml(s.crestText || 'JR')}" />
          </label>
        </div>
        <div>
          <div style="font-size:12.5px;font-weight:600;color:var(--ink-secondary);margin-bottom:5px">Custom Group Logo (replaces crest on Cover Page)</div>
          <div style="display:flex;gap:8px;align-items:center">
            <button type="button" class="btn-ghost-sm" id="btnUploadLogo">↑ Upload Logo PNG/JPG</button>
            ${s.logoDataUrl ? `<button type="button" class="btn-danger-sm" id="btnRemoveLogo">Remove Logo</button>` : ''}
            <input type="file" id="inpUploadLogo" accept="image/*" style="display:none" />
          </div>
        </div>

        <hr style="border:none;border-top:1px solid var(--border);margin:4px 0" />
        <strong style="font-size:13.5px">Optional AI Summarizer Key (BYOK — Stored Locally Only)</strong>
        <p class="muted" style="margin:0;font-size:12px">News Desk already includes a fast built-in offline summarizer. Optionally add your own Gemini or OpenAI API key to unlock AI Deep Synthesize.</p>
        <div style="display:grid;grid-template-columns:140px 1fr;gap:10px">
          <label>Provider
            <select id="setAiProv" class="select-sm">
              <option value="gemini" ${ai.provider !== 'openai' ? 'selected' : ''}>Google Gemini</option>
              <option value="openai" ${ai.provider === 'openai' ? 'selected' : ''}>OpenAI</option>
            </select>
          </label>
          <label>Model
            <input type="text" id="setAiModel" class="input-sm" value="${App.escapeHtml(ai.model || 'gemini-2.5-flash')}" />
          </label>
        </div>
        <label>API Key (optional)
          <input type="password" id="setAiKey" class="input-sm full-width" value="${App.escapeHtml(ai.apiKey || '')}" placeholder="AIza... or sk-..." />
        </label>

        <div class="modal-actions">
          <button type="button" class="btn-secondary" id="btnCancelSet">Cancel</button>
          <button type="submit" class="btn-primary">Save Settings</button>
        </div>
      </form>
    `;
    App.openModal('Branding & AI Settings', html);
    document.getElementById('btnCancelSet').onclick = App.closeModal;

    const btnLogo = document.getElementById('btnUploadLogo');
    const inpLogo = document.getElementById('inpUploadLogo');
    const btnRemLogo = document.getElementById('btnRemoveLogo');
    if (btnLogo && inpLogo) {
      btnLogo.onclick = () => inpLogo.click();
      inpLogo.onchange = async () => {
        const f = inpLogo.files && inpLogo.files[0];
        if (!f) return;
        s.logoDataUrl = await App.readFileAsDataUrl(f);
        App.saveState(true);
        openSettingsModal();
        App.toast('Uploaded group logo');
      };
    }
    if (btnRemLogo) {
      btnRemLogo.onclick = () => {
        s.logoDataUrl = '';
        App.saveState(true);
        openSettingsModal();
      };
    }

    document.getElementById('settingsForm').onsubmit = (e) => {
      e.preventDefault();
      s.researchGroup = document.getElementById('setGroup').value.trim() || 'Jayabaya Research Group';
      s.brandTitle = document.getElementById('setBrand').value.trim() || 'EquityCraft';
      s.crestText = document.getElementById('setCrest').value.trim() || 'JR';
      s.ai = {
        provider: document.getElementById('setAiProv').value,
        model: document.getElementById('setAiModel').value.trim() || 'gemini-2.5-flash',
        apiKey: document.getElementById('setAiKey').value.trim()
      };
      App.state.settings = s;
      App.closeModal();
      App.saveAndRender();
      App.toast('Saved settings');
    };
  }

  function openQuickSearchModal() {
    const issue = App.getActiveIssue();
    if (!issue) return;
    const items = [
      ...(issue.reportSections || []).map((s) => ({ type: 'Report Section', title: s.title, ws: 'report', id: s.id })),
      ...(issue.technicalsAssets || []).map((a) => ({ type: 'Technical Asset', title: `${a.name} (${a.ticker})`, ws: 'technicals', id: a.id })),
      ...(issue.charts || []).map((c) => ({ type: 'Chart / Table', title: `${c.figureNumber || ''} ${c.title}`, ws: 'graphs', id: c.id })),
      ...(issue.newsItems || []).map((n) => ({ type: 'News Story', title: n.headline, ws: 'news', id: n.id })),
      ...(App.state.glossary || []).map((g) => ({ type: 'Glossary', title: `${g.term} (${g.category})`, ws: 'glossary', id: g.id }))
    ];

    const html = `
      <div style="display:flex;flex-direction:column;gap:10px">
        <input type="text" id="inpQuickSearch" class="input-sm full-width" placeholder="Jump to any section, chart, news story, asset, or glossary term..." autofocus />
        <div id="quickSearchResults" style="max-height:360px;overflow-y:auto;display:flex;flex-direction:column;gap:5px"></div>
      </div>
    `;
    App.openModal('Quick Search (Ctrl+K)', html);
    const inp = document.getElementById('inpQuickSearch');
    const out = document.getElementById('quickSearchResults');

    function renderHits(q) {
      const low = q.toLowerCase().trim();
      const hits = items.filter((it) => !low || it.title.toLowerCase().includes(low) || it.type.toLowerCase().includes(low)).slice(0, 24);
      out.innerHTML = hits.length
        ? hits
            .map(
              (h, idx) => `
              <button type="button" class="btn-ghost-sm full-width" data-qs-idx="${idx}" style="justify-content:space-between;padding:8px 10px">
                <span style="font-weight:600;overflow:hidden;text-overflow:ellipsis">${App.escapeHtml(h.title)}</span>
                <span class="badge-pill">${App.escapeHtml(h.type)}</span>
              </button>
            `
            )
            .join('')
        : '<div class="muted" style="padding:16px;text-align:center">No matches found.</div>';

      out.querySelectorAll('[data-qs-idx]').forEach((btn) => {
        btn.onclick = () => {
          const h = hits[Number(btn.getAttribute('data-qs-idx'))];
          App.closeModal();
          if (h.ws === 'report' && App.setActiveReportSection) App.setActiveReportSection(h.id);
          App.switchWorkspace(h.ws);
        };
      });
    }

    inp.addEventListener('input', () => renderHits(inp.value));
    renderHits('');
    setTimeout(() => inp.focus(), 40);
  }

  function init() {
    App.loadState();

    // Navigation bindings
    document.querySelectorAll('.rail-btn[data-workspace]').forEach((btn) => {
      btn.addEventListener('click', () => App.switchWorkspace(btn.getAttribute('data-workspace')));
    });
    document.querySelectorAll('.issue-qpill[data-quick-ws]').forEach((btn) => {
      btn.addEventListener('click', () => App.switchWorkspace(btn.getAttribute('data-quick-ws')));
    });

    const btnSw = document.getElementById('btnRailSwitchIssue');
    if (btnSw) btnSw.addEventListener('click', () => App.switchWorkspace('projects'));

    const toggleSidebar = () => document.body.classList.toggle('sidebar-collapsed');
    const b1 = document.getElementById('btnToggleSidebar');
    const b2 = document.getElementById('btnCollapseSidebarInside');
    if (b1) b1.addEventListener('click', toggleSidebar);
    if (b2) b2.addEventListener('click', toggleSidebar);

    const btnSave = document.getElementById('btnUniversalSave');
    if (btnSave) btnSave.addEventListener('click', () => { App.saveState(true); App.toast('All data saved locally'); });

    const btnGhSync = document.getElementById('btnTeamGitHubSync');
    if (btnGhSync && typeof App.openGitHubSyncModal === 'function') {
      btnGhSync.addEventListener('click', () => App.openGitHubSyncModal());
    }

    const btnExp = document.getElementById('btnOpenExport');
    if (btnExp) btnExp.addEventListener('click', openExportModal);

    const btnSet = document.getElementById('btnOpenSettings');
    if (btnSet) btnSet.addEventListener('click', openSettingsModal);

    const btnTheme = document.getElementById('btnThemeToggle');
    if (btnTheme) {
      btnTheme.addEventListener('click', () => {
        App.state.settings.theme = App.state.settings.theme === 'dark' ? 'light' : 'dark';
        App.saveAndRender();
      });
    }

    const btnCmd = document.getElementById('btnCommandPalette');
    if (btnCmd) btnCmd.addEventListener('click', openQuickSearchModal);

    // Modal close
    const closeBtn = document.getElementById('modalCloseBtn');
    const backdrop = document.getElementById('modalBackdrop');
    if (closeBtn) closeBtn.addEventListener('click', App.closeModal);
    if (backdrop) {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) App.closeModal();
      });
    }

    // Global keyboard shortcuts
    window.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        App.saveState(true);
        App.toast('Saved all work locally');
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openQuickSearchModal();
      } else if ((e.ctrlKey || e.metaKey) && e.key === '\\') {
        e.preventDefault();
        toggleSidebar();
      } else if (e.key === 'Escape') {
        App.closeModal();
      }
    });

    App.render();
    if (typeof App.initGitHubSync === 'function') App.initGitHubSync();
  }

  window.addEventListener('DOMContentLoaded', init);
})(window.EquityApp);
