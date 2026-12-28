/* ============================================================================
   EQUITYCRAFT STUDIO — Adopted Built-In Docs Engine
   Provides the Google-Docs-style rich paper editor, formatting pill toolbar,
   cursor-aware insertion (Charts, Tables, News Cards, Images, Glossary),
   Auto Table of Contents (dotted leaders), Publication Preview, and Live
   Google Doc Embed support for both Equity Report & Technicals builders.
   ============================================================================ */

window.EquityApp = window.EquityApp || {};

(function (App) {
  let savedRange = null;

  App.saveEditorSelection = function (editorEl) {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    if (editorEl && editorEl.contains(range.commonAncestorContainer)) {
      savedRange = range.cloneRange();
    }
  };

  App.insertHtmlAtCursor = function (editorEl, html) {
    if (!editorEl) return;
    editorEl.focus();

    // For block-level visuals (charts, tables, news cards), insert cleanly at the
    // top-level block boundary so Chrome contenteditable never strips data-chart-id!
    if (/data-chart-id=|er-doc-figure|er-news-terminal-card/.test(html)) {
      const temp = document.createElement('div');
      temp.innerHTML = html;
      const nodes = Array.from(temp.childNodes);
      const frag = document.createDocumentFragment();
      let lastInserted = null;
      nodes.forEach((n) => {
        lastInserted = n;
        frag.appendChild(n);
      });

      const sel = window.getSelection();
      let anchorBlock = null;
      const activeRange =
        savedRange && editorEl.contains(savedRange.commonAncestorContainer)
          ? savedRange
          : sel && sel.rangeCount > 0 && editorEl.contains(sel.getRangeAt(0).commonAncestorContainer)
          ? sel.getRangeAt(0)
          : null;

      if (activeRange) {
        let cur = activeRange.commonAncestorContainer;
        while (cur && cur.parentNode !== editorEl) cur = cur.parentNode;
        if (cur && cur.parentNode === editorEl) anchorBlock = cur;
      }

      if (anchorBlock && anchorBlock.parentNode === editorEl) {
        anchorBlock.parentNode.insertBefore(frag, anchorBlock.nextSibling);
      } else {
        editorEl.appendChild(frag);
      }

      if (lastInserted && sel) {
        const nextRange = document.createRange();
        nextRange.selectNodeContents(lastInserted);
        nextRange.collapse(false);
        sel.removeAllRanges();
        sel.addRange(nextRange);
      }
      App.saveEditorSelection(editorEl);
      return;
    }

    const sel = window.getSelection();
    if (savedRange && editorEl.contains(savedRange.commonAncestorContainer)) {
      sel.removeAllRanges();
      sel.addRange(savedRange);
    } else {
      const range = document.createRange();
      range.selectNodeContents(editorEl);
      range.collapse(false);
      sel.removeAllRanges();
      sel.addRange(range);
    }
    try {
      document.execCommand('insertHTML', false, html);
    } catch {
      editorEl.insertAdjacentHTML('beforeend', html);
    }
    App.saveEditorSelection(editorEl);
  };

  App.buildGoogleDocEmbedUrl = function (rawUrl) {
    const s = String(rawUrl || '').trim();
    if (!s) return '';
    const m = s.match(/docs\.google\.com\/document\/d\/([a-zA-Z0-9_-]+)/);
    if (!m) return '';
    return `https://docs.google.com/document/d/${m[1]}/edit?embedded=true`;
  };

  App.renderDocsToolbarHtml = function (prefix, extraButtonsHtml) {
    return `
      <div class="gdocs-toolbar" id="${prefix}Toolbar">
        <button type="button" class="tb-btn" data-doc-cmd="undo" title="Undo">↩</button>
        <button type="button" class="tb-btn" data-doc-cmd="redo" title="Redo">↪</button>
        <span class="tb-sep"></span>
        <select class="select-sm" data-doc-block="1" title="Paragraph Style" style="padding:3px 6px;font-size:12px">
          <option value="P">Normal text</option>
          <option value="H1">Heading 1</option>
          <option value="H2">Heading 2</option>
          <option value="H3">Heading 3</option>
          <option value="BLOCKQUOTE">Callout Quote</option>
        </select>
        <span class="badge-pill" title="House Report Font (Locked)" style="font-family:'Lusitana',Georgia,serif;font-size:12px;padding:3px 9px">Lusitana</span>
        <span class="tb-sep"></span>
        <button type="button" class="tb-btn" data-doc-cmd="bold" title="Bold (Ctrl+B)"><strong>B</strong></button>
        <button type="button" class="tb-btn" data-doc-cmd="italic" title="Italic (Ctrl+I)"><em>I</em></button>
        <button type="button" class="tb-btn" data-doc-cmd="underline" title="Underline (Ctrl+U)"><u>U</u></button>
        <button type="button" class="tb-btn" data-doc-highlight="1" title="Highlight Text" style="background:#fef08a;color:#111">H</button>
        <span class="tb-sep"></span>
        <button type="button" class="tb-btn" data-doc-cmd="justifyLeft" title="Align Left">⯇</button>
        <button type="button" class="tb-btn" data-doc-cmd="justifyCenter" title="Center">≡</button>
        <button type="button" class="tb-btn" data-doc-cmd="justifyFull" title="Justify">▤</button>
        <button type="button" class="tb-btn" data-doc-cmd="insertUnorderedList" title="Bulleted List">• List</button>
        <button type="button" class="tb-btn" data-doc-cmd="insertOrderedList" title="Numbered List">1. List</button>
        <button type="button" class="tb-btn" data-doc-insert-img="1" title="Upload &amp; Insert Screenshot/Image">🖼 Image</button>
        <button type="button" class="tb-btn" data-doc-pagebreak="1" title="Insert Page Break">--- Page</button>
        <input type="file" data-doc-img-input="1" accept="image/*" style="display:none" />
        ${extraButtonsHtml ? `<span class="tb-sep"></span>${extraButtonsHtml}` : ''}
      </div>
    `;
  };

  App.bindDocsToolbarEvents = function (toolbarEl, editorEl, onChange) {
    if (!toolbarEl || !editorEl) return;

    editorEl.addEventListener('mouseup', () => App.saveEditorSelection(editorEl));
    editorEl.addEventListener('keyup', () => App.saveEditorSelection(editorEl));
    editorEl.addEventListener('input', () => {
      if (typeof onChange === 'function') onChange(editorEl.innerHTML);
    });

    // Support Tab key indentation cleanly inside Built-In Docs
    editorEl.addEventListener('keydown', (e) => {
      if (e.key === 'Tab') {
        e.preventDefault();
        document.execCommand('insertHTML', false, '&nbsp;&nbsp;&nbsp;&nbsp;');
        if (typeof onChange === 'function') onChange(editorEl.innerHTML);
      }
    });

    toolbarEl.querySelectorAll('[data-doc-cmd]').forEach((btn) => {
      btn.addEventListener('mousedown', (e) => e.preventDefault());
      btn.addEventListener('click', () => {
        editorEl.focus();
        document.execCommand(btn.getAttribute('data-doc-cmd'), false, null);
        if (typeof onChange === 'function') onChange(editorEl.innerHTML);
      });
    });

    const blockSel = toolbarEl.querySelector('[data-doc-block]');
    if (blockSel) {
      blockSel.addEventListener('change', () => {
        editorEl.focus();
        document.execCommand('formatBlock', false, blockSel.value);
        if (typeof onChange === 'function') onChange(editorEl.innerHTML);
      });
    }

    const fontSel = toolbarEl.querySelector('[data-doc-font]');
    if (fontSel) {
      fontSel.addEventListener('change', () => {
        editorEl.focus();
        document.execCommand('fontName', false, 'Lusitana');
        if (typeof onChange === 'function') onChange(editorEl.innerHTML);
      });
    }

    const hlBtn = toolbarEl.querySelector('[data-doc-highlight]');
    if (hlBtn) {
      hlBtn.addEventListener('mousedown', (e) => e.preventDefault());
      hlBtn.addEventListener('click', () => {
        editorEl.focus();
        document.execCommand('hiliteColor', false, '#fef08a');
        if (typeof onChange === 'function') onChange(editorEl.innerHTML);
      });
    }

    const pbBtn = toolbarEl.querySelector('[data-doc-pagebreak]');
    if (pbBtn) {
      pbBtn.addEventListener('click', () => {
        App.insertHtmlAtCursor(editorEl, '<hr class="er-page-break print-page-break" /><p><br></p>');
        if (typeof onChange === 'function') onChange(editorEl.innerHTML);
      });
    }

    const imgBtn = toolbarEl.querySelector('[data-doc-insert-img]');
    const imgInp = toolbarEl.querySelector('[data-doc-img-input]');
    if (imgBtn && imgInp) {
      imgBtn.addEventListener('click', () => imgInp.click());
      imgInp.addEventListener('change', async () => {
        const f = imgInp.files && imgInp.files[0];
        if (!f) return;
        const dataUrl = await App.readFileAsDataUrl(f);
        const cap = prompt('Optional figure caption (e.g. Figure 2.10: Implied Fed Funds Target Rate):', f.name.replace(/\.[^.]+$/, ''));
        const html = `<figure class="er-doc-figure"><img src="${dataUrl}" alt="${App.escapeHtml(cap || 'Figure')}" />${
          cap ? `<figcaption class="er-doc-figcaption">${App.escapeHtml(cap)}</figcaption>` : ''
        }</figure><p><br></p>`;
        App.insertHtmlAtCursor(editorEl, html);
        if (typeof onChange === 'function') onChange(editorEl.innerHTML);
        imgInp.value = '';
        App.toast('Inserted image into Built-In Doc');
      });
    }
  };

  /* --------------------------------------------------------------------------
     AUTO TABLE OF CONTENTS & CATEGORIZED GLOSSARY HTML BUILDERS
     -------------------------------------------------------------------------- */
  App.buildTocHtml = function (entries) {
    return `
      <div class="er-toc-block">
        <div class="er-toc-title">Table of Contents</div>
        ${entries
          .map(
            (e) => `
            <div class="er-toc-row">
              <span>${App.escapeHtml(e.title)}</span>
              <span class="er-toc-dots"></span>
              <span>${App.escapeHtml(String(e.page))}</span>
            </div>
          `
          )
          .join('')}
      </div>
    `;
  };

  App.buildGlossaryHtml = function () {
    const items = (App.state && App.state.glossary) || [];
    if (!items.length) return '<h1>Glossary</h1><p>No glossary entries defined.</p>';
    const grouped = {};
    items.forEach((g) => {
      const cat = g.category || 'General';
      if (!grouped[cat]) grouped[cat] = [];
      grouped[cat].push(g);
    });
    return (
      '<h1>Glossary</h1>' +
      Object.keys(grouped)
        .map(
          (cat) => `
          <h3>${App.escapeHtml(cat)}</h3>
          <ul>
            ${grouped[cat]
              .map((g) => `<li><strong>${App.escapeHtml(g.term)}:</strong> ${App.escapeHtml(g.definition)}</li>`)
              .join('')}
          </ul>
        `
        )
        .join('')
    );
  };

  App.renderReportCoverHtml = function (issue, isPrint) {
    const cov = issue.reportCover || {};
    const settings = (App.state && App.state.settings) || {};
    const op = cov.overlayOpacity !== undefined ? Number(cov.overlayOpacity) : 0.62;
    const pos = cov.bgPosition || 'top';
    const bgStyle = cov.bgImage
      ? `background-image: linear-gradient(180deg, rgba(10,16,30,${Math.max(0.05, op * 0.28).toFixed(2)}) 0%, rgba(8,13,24,${op.toFixed(
          2
        )}) 56%, rgba(0,0,0,${Math.min(0.98, op + 0.34).toFixed(2)}) 100%), url('${cov.bgImage}'); background-size: cover; background-position: center ${pos};`
      : `background: radial-gradient(circle at 75% 22%, #294578 0%, #14223d 52%, #090e1a 100%);`;
    const showLogo = cov.showLogo !== undefined ? cov.showLogo : true;
    const logoHtml = showLogo
      ? settings.logoDataUrl
        ? `<div class="er-cover-logo"><img src="${settings.logoDataUrl}" alt="Logo" /></div>`
        : `<div class="er-cover-logo">${App.escapeHtml(settings.crestText || 'JR')}</div>`
      : '';

    return `
      <div class="${isPrint ? 'print-cover-page' : 'er-cover-card'} cover-report" style="${bgStyle}">
        ${logoHtml}
        <div class="er-cover-kicker">${App.escapeHtml(cov.kicker || 'Equity Research')}</div>
        <div class="er-cover-title">${App.escapeHtml(cov.title || issue.title || 'Equity Research Report')}</div>
        <div class="er-cover-sub">${App.escapeHtml(cov.subtitle || settings.researchGroup || 'Jayabaya Research Group')}</div>
      </div>
    `;
  };

  App.renderTechnicalsCoverHtml = function (issue, isPrint) {
    const cov = issue.technicalsCover || {};
    const settings = (App.state && App.state.settings) || {};
    const op = cov.overlayOpacity !== undefined ? Number(cov.overlayOpacity) : 0.72;
    const pos = cov.bgPosition || 'center';
    const bgStyle = cov.bgImage
      ? `background-color:${App.escapeHtml(cov.bgColor || '#171717')}; background-image: linear-gradient(180deg, rgba(16,16,16,${op.toFixed(
          2
        )}) 0%, rgba(12,12,12,${Math.min(0.96, op + 0.14).toFixed(2)}) 100%), url('${
          cov.bgImage
        }'); background-size: cover; background-position: center ${pos};`
      : `background:${App.escapeHtml(cov.bgColor || '#171717')};`;
    const showLogo = Boolean(cov.showLogo);
    const logoHtml = showLogo
      ? settings.logoDataUrl
        ? `<div class="er-cover-logo"><img src="${settings.logoDataUrl}" alt="Logo" /></div>`
        : `<div class="er-cover-logo">${App.escapeHtml(settings.crestText || 'JR')}</div>`
      : '';

    return `
      <div class="${isPrint ? 'print-cover-page' : 'er-cover-card'} cover-technicals" style="${bgStyle}">
        ${logoHtml}
        <div class="er-cover-kicker">${App.escapeHtml(cov.kicker || issue.period || 'September 2026')}</div>
        <div class="er-cover-title">${App.escapeHtml(cov.title || 'Technical Projections')}</div>
        <div class="er-cover-disclaimer">${App.escapeHtml(
          cov.disclaimer || 'Created for educational purposes and Not Financial Advice'
        )}</div>
      </div>
    `;
  };
})(window.EquityApp);
