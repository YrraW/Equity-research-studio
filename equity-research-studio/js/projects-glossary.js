/* ============================================================================
   EQUITYCRAFT STUDIO — Research Issues Hub & Shared Glossary Bank
   ============================================================================ */

window.EquityApp = window.EquityApp || {};

(function (App) {
  let glossarySearch = '';
  let glossaryCatFilter = 'all';

  /* --------------------------------------------------------------------------
     WORKSPACE: RESEARCH ISSUES HUB
     -------------------------------------------------------------------------- */
  App.renderProjectsHub = function (container) {
    const issues = (App.state && App.state.issues) || [];
    const active = App.getActiveIssue();
    const settings = (App.state && App.state.settings) || {};

    container.innerHTML = `
      <div class="ws-scroll-page">
        <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:14px;flex-wrap:wrap">
          <div>
            <div style="font-size:11.5px;font-weight:700;letter-spacing:0.9px;text-transform:uppercase;color:var(--accent-gold)">${App.escapeHtml(
              settings.researchGroup || 'Jayabaya Research Group'
            )}</div>
            <h1 style="margin:2px 0 4px;font-family:var(--font-serif);font-size:24px">Equity Research Issues</h1>
            <p class="muted" style="margin:0">Each issue holds its own Equity Research Report, Technical Projections, Graph &amp; Table Library, and News Desk.</p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button class="btn-secondary" id="btnImportJsonBackup">↑ Restore JSON</button>
            <input type="file" id="inpImportJsonBackup" accept=".json" style="display:none" />
            <button class="btn-primary" id="btnCreateNewIssue">+ New Research Issue</button>
          </div>
        </div>

        <div class="projects-grid">
          ${issues
            .map((iss) => {
              const isAct = active && active.id === iss.id;
              const repWords = (iss.reportSections || []).reduce((s, x) => s + App.countWords(x.htmlContent), 0);
              return `
                <div class="project-card ${isAct ? 'active-issue' : ''}">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
                    <span class="badge-pill" style="background:var(--accent-gold-soft);color:var(--accent-gold)">${App.escapeHtml(
                      iss.period || 'Issue'
                    )}</span>
                    ${isAct ? '<span class="badge-pill badge-bullish">Active Issue</span>' : ''}
                  </div>
                  <div>
                    <h3 style="margin:4px 0 2px;font-size:17px;font-family:var(--font-serif)">${App.escapeHtml(iss.title)}</h3>
                    <div class="muted" style="font-size:12px">
                      ${(iss.reportSections || []).length} Report sections (${repWords} w) · ${(iss.technicalsAssets || []).length} Technical assets · ${(iss.charts || []).length} Charts · ${(iss.newsItems || []).length} News
                    </div>
                  </div>
                  <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:4px">
                    <button class="btn-primary-sm" data-open-issue="${iss.id}:report">📄 Report Docs</button>
                    <button class="btn-primary-sm" data-open-issue="${iss.id}:technicals">📈 Technicals</button>
                    <button class="btn-ghost-sm" data-open-issue="${iss.id}:graphs">📊 Graph Builder</button>
                    <button class="btn-ghost-sm" data-open-issue="${iss.id}:news">📰 News Desk</button>
                  </div>
                  <div style="display:flex;justify-content:space-between;align-items:center;border-top:1px solid var(--border);padding-top:8px;margin-top:4px">
                    <button class="btn-ghost-sm" data-dup-issue="${iss.id}">Duplicate Issue</button>
                    ${
                      issues.length > 1
                        ? `<button class="btn-danger-sm" data-del-issue="${iss.id}">Delete</button>`
                        : '<span class="muted" style="font-size:11px">Primary Issue</span>'
                    }
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>
      </div>
    `;

    container.querySelectorAll('[data-open-issue]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [issId, ws] = btn.getAttribute('data-open-issue').split(':');
        App.state.activeIssueId = issId;
        App.saveState(true);
        App.switchWorkspace(ws);
      });
    });

    container.querySelectorAll('[data-dup-issue]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const issId = btn.getAttribute('data-dup-issue');
        const orig = issues.find((i) => i.id === issId);
        if (!orig) return;
        const copy = JSON.parse(JSON.stringify(orig));
        copy.id = App.uid('issue');
        copy.title = orig.title + ' (Copy)';
        copy.createdAt = new Date().toISOString();
        App.state.issues.unshift(copy);
        App.state.activeIssueId = copy.id;
        App.saveAndRender();
        App.toast('Duplicated research issue');
      });
    });

    container.querySelectorAll('[data-del-issue]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const issId = btn.getAttribute('data-del-issue');
        const orig = issues.find((i) => i.id === issId);
        if (!orig || !confirm(`Delete research issue "${orig.title}"?`)) return;
        App.state.issues = App.state.issues.filter((i) => i.id !== issId);
        if (App.state.activeIssueId === issId && App.state.issues.length) {
          App.state.activeIssueId = App.state.issues[0].id;
        }
        App.saveAndRender();
        App.toast('Deleted issue');
      });
    });

    const btnNew = container.querySelector('#btnCreateNewIssue');
    if (btnNew) {
      btnNew.addEventListener('click', () => {
        const html = `
          <form id="newIssueForm" class="modal-form">
            <label>Issue Headline / Theme
              <input type="text" id="inpNewIssTitle" class="input-sm full-width" placeholder="e.g., Q4 Pivot & Yield Curve Steepening" required />
            </label>
            <label>Publication Period / Month
              <input type="text" id="inpNewIssPeriod" class="input-sm full-width" value="${App.escapeHtml(
                new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
              )}" required />
            </label>
            <div class="modal-actions">
              <button type="button" class="btn-secondary" id="btnCancelNewIss">Cancel</button>
              <button type="submit" class="btn-primary">Create Research Issue</button>
            </div>
          </form>
        `;
        App.openModal('New Equity Research Issue', html);
        document.getElementById('btnCancelNewIss').onclick = App.closeModal;
        document.getElementById('newIssueForm').onsubmit = (e) => {
          e.preventDefault();
          const title = document.getElementById('inpNewIssTitle').value.trim();
          const period = document.getElementById('inpNewIssPeriod').value.trim();
          const created = App.createBlankIssue({ title, period });
          App.state.issues.unshift(created);
          App.state.activeIssueId = created.id;
          App.closeModal();
          App.saveState(true);
          App.switchWorkspace('report');
          App.toast('Created "' + title + '"');
        };
      });
    }

    const btnImp = container.querySelector('#btnImportJsonBackup');
    const inpImp = container.querySelector('#inpImportJsonBackup');
    if (btnImp && inpImp) {
      btnImp.addEventListener('click', () => inpImp.click());
      inpImp.addEventListener('change', async () => {
        const f = inpImp.files && inpImp.files[0];
        if (!f) return;
        try {
          const parsed = JSON.parse(await App.readFileAsText(f));
          if (!parsed || !Array.isArray(parsed.issues)) throw new Error('Invalid EquityCraft backup JSON.');
          App.state = parsed;
          App.saveAndRender();
          App.toast('Restored workspace backup!');
        } catch (err) {
          App.toast('Backup restore failed: ' + err.message, 'error');
        }
      });
    }
  };

  /* --------------------------------------------------------------------------
     WORKSPACE: SHARED GLOSSARY BANK
     -------------------------------------------------------------------------- */
  App.renderGlossaryBank = function (container) {
    const all = (App.state && App.state.glossary) || [];
    const cats = Array.from(new Set(all.map((g) => g.category || 'General')));
    const q = glossarySearch.toLowerCase().trim();
    const filtered = all.filter((g) => {
      if (glossaryCatFilter !== 'all' && g.category !== glossaryCatFilter) return false;
      if (!q) return true;
      return (
        (g.term || '').toLowerCase().includes(q) ||
        (g.definition || '').toLowerCase().includes(q) ||
        (g.category || '').toLowerCase().includes(q)
      );
    });

    container.innerHTML = `
      <div class="ws-scroll-page">
        <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap;margin-bottom:16px">
          <div>
            <h1 style="margin:0 0 4px;font-family:var(--font-serif);font-size:23px">Shared Institutional Glossary Bank</h1>
            <p class="muted" style="margin:0">Automatically appended to both your Equity Research Report and Technical Projections publications.</p>
          </div>
          <button class="btn-primary" id="btnAddGlossaryTerm">+ Add Glossary Term</button>
        </div>

        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px">
          <input type="text" id="inpGlSearch" class="input-sm" style="width:280px" placeholder="Search terms or definitions..." value="${App.escapeHtml(
            glossarySearch
          )}" />
          <select id="selGlCat" class="select-sm">
            <option value="all">All Categories (${all.length})</option>
            ${cats.map((c) => `<option value="${App.escapeHtml(c)}" ${glossaryCatFilter === c ? 'selected' : ''}>${App.escapeHtml(c)}</option>`).join('')}
          </select>
        </div>

        <div class="glossary-grid">
          ${filtered
            .map(
              (g) => `
              <div class="card-box" style="padding:14px;display:flex;flex-direction:column;gap:6px">
                <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px">
                  <span class="badge-pill" style="background:var(--accent-navy-soft);color:var(--accent-navy)">${App.escapeHtml(g.category)}</span>
                  <div style="display:flex;gap:4px">
                    <button class="btn-ghost-sm" data-edit-gl="${g.id}">Edit</button>
                    <button class="btn-danger-sm" data-del-gl="${g.id}">×</button>
                  </div>
                </div>
                <strong style="font-size:14.5px">${App.escapeHtml(g.term)}</strong>
                <div style="font-size:13px;color:var(--ink-secondary);line-height:1.5">${App.escapeHtml(g.definition)}</div>
              </div>
            `
            )
            .join('')}
        </div>
      </div>
    `;

    const sInp = container.querySelector('#inpGlSearch');
    if (sInp) sInp.addEventListener('input', () => { glossarySearch = sInp.value; App.render(); });
    const cSel = container.querySelector('#selGlCat');
    if (cSel) cSel.addEventListener('change', () => { glossaryCatFilter = cSel.value; App.render(); });

    function openTermModal(existing) {
      const html = `
        <form id="glTermForm" class="modal-form">
          <label>Category
            <input type="text" id="inpGlCat" class="input-sm full-width" list="glCatList" value="${App.escapeHtml(
              (existing && existing.category) || 'Technicals'
            )}" required />
            <datalist id="glCatList">
              ${cats.map((c) => `<option value="${App.escapeHtml(c)}">`).join('')}
            </datalist>
          </label>
          <label>Term
            <input type="text" id="inpGlTerm" class="input-sm full-width" value="${App.escapeHtml(
              (existing && existing.term) || ''
            )}" placeholder="e.g. Option-Adjusted Spread (OAS)" required />
          </label>
          <label>Definition
            <textarea id="inpGlDef" class="textarea-sm full-width" rows="4" required>${App.escapeHtml(
              (existing && existing.definition) || ''
            )}</textarea>
          </label>
          <div class="modal-actions">
            <button type="button" class="btn-secondary" id="btnCancelGl">Cancel</button>
            <button type="submit" class="btn-primary">${existing ? 'Save Changes' : 'Add Term'}</button>
          </div>
        </form>
      `;
      App.openModal(existing ? 'Edit Glossary Term' : 'Add Glossary Term', html);
      document.getElementById('btnCancelGl').onclick = App.closeModal;
      document.getElementById('glTermForm').onsubmit = (e) => {
        e.preventDefault();
        const category = document.getElementById('inpGlCat').value.trim();
        const term = document.getElementById('inpGlTerm').value.trim();
        const definition = document.getElementById('inpGlDef').value.trim();
        if (existing) {
          existing.category = category;
          existing.term = term;
          existing.definition = definition;
        } else {
          App.state.glossary.push({ id: App.uid('gl'), category, term, definition });
        }
        App.closeModal();
        App.saveAndRender();
        App.toast(existing ? 'Updated glossary term' : 'Added glossary term');
      };
    }

    const btnAdd = container.querySelector('#btnAddGlossaryTerm');
    if (btnAdd) btnAdd.addEventListener('click', () => openTermModal(null));
    container.querySelectorAll('[data-edit-gl]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = App.state.glossary.find((g) => g.id === btn.getAttribute('data-edit-gl'));
        if (item) openTermModal(item);
      });
    });
    container.querySelectorAll('[data-del-gl]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-del-gl');
        App.state.glossary = App.state.glossary.filter((g) => g.id !== id);
        App.saveAndRender();
      });
    });
  };
})(window.EquityApp);
