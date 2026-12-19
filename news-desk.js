/* ============================================================================
   EQUITYCRAFT STUDIO — Dedicated Workspace: News Desk & Editable Summarizer
   Clean publication-first news layout:
   1. Main Title (directly editable)
   2. Correlated Image right under the Main Title (upload, drag-drop, or Ctrl+V paste)
   3. Source Option dropdown (Bloomberg, Reuters, FT, WSJ, CNBC, Custom...)
   4. Upload news files (.docx, .txt, .md, .html) or paste raw articles from
      one or multiple sources -> Auto-Summarize -> 100% editable summary prose
   5. 1-Click Push Story / Push All to Equity Report Docs
   ============================================================================ */

window.EquityApp = window.EquityApp || {};

(function (App) {
  let selectedNewsId = null;
  let aiSummarizing = false;
  let newsFullScreen = false;
  let newsListHidden = false;
  let newsSourcesHidden = false;

  const NEWS_CATEGORIES = [
    'General News',
    'The Fed',
    'Macro & Bonds',
    'Geopolitics & Trade',
    'Equities & AI',
    'Commodities & Energy',
    'Earnings & Tech',
    'Digital Assets'
  ];

  const SOURCE_PRESETS = [
    'Bloomberg',
    'Reuters',
    'Financial Times',
    'Wall Street Journal',
    'CNBC',
    'Investing.com',
    'TradingEconomics',
    'Yahoo Finance',
    'Seeking Alpha',
    'Custom'
  ];

  /* --------------------------------------------------------------------------
     OFFLINE FINANCIAL & MACRO MULTI-SOURCE SUMMARIZER ENGINE
     -------------------------------------------------------------------------- */
  const FINANCE_KEYWORDS = [
    'fed', 'federal reserve', 'rate', 'hike', 'cut', 'inflation', 'cpi', 'ppi', 'pce', 'gdp',
    'yield', 'treasury', 'bond', 'tariff', 'trade', 'dollar', 'dxy', 'gold', 'oil', 'crude',
    'recession', 'payroll', 'unemployment', 'jobs', 'earnings', 'revenue', 'margin', 'guidance',
    'selloff', 'rally', 'surge', 'slump', 'drop', 'billion', 'trillion', 'million', 'percent',
    '%', 'bp', 'bps', 'basis point', 'buyback', 'qe', 'quantitative', 'central bank', 'debt',
    'deficit', 'ai', 'chip', 'semiconductor', 'sanction', 'conflict', 'strike', 'forecast',
    'consensus', 'outlook', 'policy', 'chairman', 'secretary', 'president', 'market', 'investor',
    'stock', 'equity', 'futures', 'spread', 'credit'
  ];

  const NOISE_PATTERNS = [
    /^(sign up|subscribe|read more|click here|advertisement|sponsored|share this|follow us|copyright|all rights reserved|related articles|more from|watch live|listen to|cookies|privacy policy)/i,
    /^(by\s+[A-Z][a-z]+\s+[A-Z][a-z]+|updated\s+\w+\s+\d+|published\s+\w+)/i,
    /^https?:\/\//i
  ];

  function tokenizeWords(str) {
    return String(str || '')
      .toLowerCase()
      .replace(/[^a-z0-9%$]+/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2);
  }

  function jaccardSim(a, b) {
    const sa = new Set(tokenizeWords(a));
    const sb = new Set(tokenizeWords(b));
    if (!sa.size || !sb.size) return 0;
    let inter = 0;
    sa.forEach((w) => {
      if (sb.has(w)) inter++;
    });
    return inter / (sa.size + sb.size - inter);
  }

  function cleanAndSplitSentences(rawText) {
    const cleanedLines = String(rawText || '')
      .replace(/\r\n/g, '\n')
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 18 && !NOISE_PATTERNS.some((rx) => rx.test(l)));

    const joined = cleanedLines.join(' ').replace(/\s+/g, ' ');
    const protectedText = joined.replace(
      /\b(U\.S|U\.K|E\.U|Mr|Mrs|Ms|Dr|Sen|Rep|Gov|St|Inc|Corp|Ltd|Co|No|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\./g,
      '$1<DOT>'
    );

    return protectedText
      .split(/(?<=[.!?])\s+(?=[A-Z0-9"“])/)
      .map((s) => s.replace(/<DOT>/g, '.').trim())
      .filter((s) => s.length >= 28 && s.length <= 420);
  }

  App.summarizeNewsOffline = function (rawSources, existingHeadline, preferredSource) {
    const validSources = (rawSources || []).filter((s) => s && s.rawText && s.rawText.trim().length > 15);
    if (!validSources.length) {
      return {
        headline: existingHeadline || 'Untitled News Story',
        sourcesLabel: preferredSource || 'Bloomberg',
        bullets: ['Upload a news file or paste article text, then click Summarize News.'],
        summaryHtml: '<p>Upload a news file or paste raw article text on the right, then click <strong>Summarize News</strong>.</p>'
      };
    }

    const sourceNames = [];
    const candidates = [];
    const globalFreq = {};

    validSources.forEach((src) => {
      const name = (src.sourceName || preferredSource || 'Bloomberg').trim();
      if (name && !sourceNames.includes(name)) sourceNames.push(name);
      const sents = cleanAndSplitSentences(src.rawText);
      sents.forEach((sent, idx) => {
        tokenizeWords(sent).forEach((w) => {
          globalFreq[w] = (globalFreq[w] || 0) + 1;
        });
        candidates.push({ sent, idx, total: sents.length, sourceName: name });
      });
    });

    candidates.forEach((c) => {
      const low = c.sent.toLowerCase();
      let score = 0;
      if (c.idx === 0) score += 4.5;
      else if (c.idx === 1) score += 2.8;
      else if (c.idx === 2) score += 1.5;

      FINANCE_KEYWORDS.forEach((kw) => {
        if (low.includes(kw)) score += 1.25;
      });

      const numMatches = c.sent.match(/(\$\d[\d,.]*|\d+(\.\d+)?%|\d+\s*(bp|bps|billion|trillion|million|k))/gi) || [];
      score += Math.min(4, numMatches.length * 1.4);

      if (/[“"][^”"]{10,}[”"]/.test(c.sent)) score += 1.5;
      if (/\b(said|warned|announced|signaled|proposed|reported|projected|stated|defied)\b/i.test(c.sent)) score += 1.1;

      const toks = tokenizeWords(c.sent);
      const avgFreq = toks.length ? toks.reduce((sum, t) => sum + (globalFreq[t] || 0), 0) / toks.length : 0;
      score += Math.min(3, avgFreq * 0.45);

      if (c.sent.length >= 65 && c.sent.length <= 240) score += 1.2;
      c.score = score;
    });

    const sorted = candidates.slice().sort((a, b) => b.score - a.score);
    const chosen = [];
    for (const cand of sorted) {
      if (chosen.length >= 6) break;
      const dup = chosen.some((ex) => jaccardSim(ex.sent, cand.sent) > 0.52);
      if (!dup) chosen.push(cand);
    }

    chosen.sort((a, b) => a.idx - b.idx);

    const bullets = chosen.slice(0, 3).map((c) => {
      let txt = c.sent.trim();
      if (!/[.!?]$/.test(txt)) txt += '.';
      return txt;
    });

    const proseSents = chosen.slice(0, 6).map((c) => {
      let txt = c.sent.trim();
      if (!/[.!?]$/.test(txt)) txt += '.';
      return txt;
    });
    const sourcesLabel = sourceNames.join(', ') || preferredSource || 'Bloomberg';

    const paragraphs = [];
    if (proseSents.length <= 2) {
      paragraphs.push(proseSents.join(' ') + ` (${sourcesLabel})`);
    } else if (proseSents.length <= 4) {
      paragraphs.push(proseSents.slice(0, 2).join(' '));
      paragraphs.push(proseSents.slice(2).join(' ') + ` (${sourcesLabel})`);
    } else {
      paragraphs.push(proseSents.slice(0, 2).join(' '));
      paragraphs.push(proseSents.slice(2, 4).join(' '));
      paragraphs.push(proseSents.slice(4).join(' ') + ` (${sourcesLabel})`);
    }

    let headline = (existingHeadline || '').trim();
    if (!headline || /^untitled/i.test(headline) || /^new news/i.test(headline)) {
      const firstLine = (validSources[0].rawText || '').trim().split('\n')[0].trim();
      if (firstLine.length >= 16 && firstLine.length <= 105 && !/[.!?]$/.test(firstLine)) {
        headline = firstLine;
      } else if (bullets[0]) {
        headline = bullets[0].split(/[,;—–]/)[0].replace(/\.$/, '').slice(0, 88);
      } else {
        headline = 'Market News Summary';
      }
    }

    return {
      headline,
      sourcesLabel,
      bullets,
      summaryHtml: paragraphs.map((p) => `<p>${App.escapeHtml(p)}</p>`).join('')
    };
  };

  /* --------------------------------------------------------------------------
     BUILD INSERTABLE HTML FOR EQUITY REPORT BUILT-IN DOCS
     Exact order: Main Title -> Correlated Image -> (Optional Card) -> Summary
     -------------------------------------------------------------------------- */
  App.buildNewsDocSnippet = function (item) {
    const titleHtml = `<h2>${App.escapeHtml(item.headline || 'Market Update')}</h2>`;

    const imgHtml = item.imageDataUrl
      ? `<div class="er-doc-figure"><img src="${item.imageDataUrl}" alt="${App.escapeHtml(
          item.headline || 'News Image'
        )}" style="width:100%;max-width:100%;height:auto;border:1px solid #d4d8e0;border-radius:3px;display:block;margin:0 auto" />${
          item.imageCaption ? `<div class="er-doc-figcaption">${App.escapeHtml(item.imageCaption)}</div>` : ''
        }</div>`
      : '';

    const srcTag = item.sourcesLabel ? `Summary · ${item.sourcesLabel}` : 'Summary';
    const cardHtml =
      item.showTerminalCard && item.bullets && item.bullets.length
        ? `
        <div class="er-news-terminal-card" data-news-id="${App.escapeHtml(item.id)}">
          <div class="er-news-terminal-headline">${App.escapeHtml(item.headline || 'Market Update')}</div>
          <div class="er-news-terminal-inner">
            <div class="er-news-terminal-sub">${App.escapeHtml(srcTag)}</div>
            <ul class="er-news-terminal-bullets">
              ${item.bullets.map((b) => `<li>${App.escapeHtml(b)}</li>`).join('')}
            </ul>
          </div>
        </div>
      `
        : '';

    return `${titleHtml}${imgHtml}${cardHtml}${item.summaryHtml || ''}<p><br></p>`;
  };

  function ensureSelection(issue) {
    if (!issue.newsItems) issue.newsItems = [];
    if (!issue.newsItems.length) {
      selectedNewsId = null;
      return null;
    }
    const found = issue.newsItems.find((n) => n.id === selectedNewsId);
    if (found) return found;
    selectedNewsId = issue.newsItems[0].id;
    return issue.newsItems[0];
  }

  function createNewStory() {
    return {
      id: App.uid('news'),
      headline: 'New News Story',
      category: 'General News',
      sourcesLabel: 'Bloomberg',
      date: new Date().toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
      showTerminalCard: false,
      imageDataUrl: '',
      imageCaption: '',
      rawSources: [{ id: App.uid('src'), sourceName: 'Bloomberg', url: '', rawText: '', fileName: '' }],
      bullets: [],
      summaryHtml: '<p>Upload a news document or paste raw article text on the right, then click <strong>Summarize News</strong>. You can edit every word here.</p>'
    };
  }

  async function extractTextFromUploadedNewsFile(file) {
    const lower = file.name.toLowerCase();
    if (lower.endsWith('.docx')) {
      if (typeof App.extractDocxText !== 'function') {
        throw new Error('DOCX reader not loaded. Please refresh the page.');
      }
      const buf = await file.arrayBuffer();
      return await App.extractDocxText(buf);
    }
    const raw = await App.readFileAsText(file);
    if (lower.endsWith('.html') || lower.endsWith('.htm')) {
      const div = document.createElement('div');
      div.innerHTML = raw;
      div.querySelectorAll('script,style,nav,header,footer').forEach((el) => el.remove());
      return (div.innerText || div.textContent || '').replace(/\n{3,}/g, '\n\n').trim();
    }
    return raw.trim();
  }

  App.renderNewsDesk = function (container) {
    const issue = App.getActiveIssue();
    if (!issue) return;
    const active = ensureSelection(issue);

    const activeSrcPreset =
      active && SOURCE_PRESETS.includes(active.sourcesLabel) ? active.sourcesLabel : 'Custom';

    const layoutCls = [
      'news-studio-layout',
      newsFullScreen ? 'news-fullscreen' : '',
      newsListHidden ? 'news-list-hidden' : ''
    ]
      .filter(Boolean)
      .join(' ');

    container.innerHTML = `
      <div class="${layoutCls}">
        <!-- Left Queue: All News Stories -->
        <aside class="studio-list-pane">
          <div class="pane-header">
            <h3>News Stories (${issue.newsItems.length})</h3>
            <div style="display:flex;gap:4px">
              <button class="btn-primary-sm" id="btnNewNewsStory">+ Story</button>
              <button class="btn-ghost-sm" id="btnCollapseNewsList" title="Collapse Stories List">«</button>
            </div>
          </div>
          <div style="padding:8px 10px;border-bottom:1px solid var(--border);display:flex;gap:6px;flex-wrap:wrap">
            <button class="btn-ghost-sm" style="flex:1" id="btnBulkDumpNews" title="Paste multiple articles at once separated by ---">⚡ Bulk Dump</button>
            <button class="btn-gold-sm" style="flex:1" id="btnPushAllNewsToReport" title="Compile all news stories into General News section">Push All →</button>
          </div>
          <div class="pane-scroll">
            ${
              issue.newsItems.length
                ? issue.newsItems
                    .map(
                      (n) => `
                      <div class="sec-item ${active && active.id === n.id ? 'active' : ''}" data-select-news="${n.id}">
                        <div class="sec-item-title">
                          <span data-news-list-title="${n.id}" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${App.escapeHtml(n.headline || 'Untitled')}</span>
                        </div>
                        <div class="sec-item-meta" data-news-list-meta="${n.id}">${App.escapeHtml(n.sourcesLabel || 'Source')} · ${
                          n.imageDataUrl ? '🖼 Image' : 'No img'
                        } · ${(n.rawSources || []).length} src</div>
                      </div>
                    `
                    )
                    .join('')
                : '<div class="empty-state">No news stories yet. Click <strong>+ Story</strong> or <strong>Bulk Dump</strong>.</div>'
            }
          </div>
        </aside>

        <!-- Main Area: Top Action Bar + Clean 2-Column Layout -->
        <div style="display:flex;flex-direction:column;min-height:0;overflow:hidden">
          ${
            active
              ? `
            <div class="gdocs-header" style="padding:10px 18px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
                <button class="btn-ghost-sm ${newsListHidden ? 'active-toggle' : ''}" id="btnToggleNewsList" title="Show / Hide Stories Panel">${
                  newsListHidden ? '☰ Stories' : '« Hide List'
                }</button>
                <span style="font-size:18px">📰</span>
                <strong style="font-size:14.5px">News Story Studio</strong>
                <span class="badge-pill" id="topNewsSrcBadge" style="background:var(--accent-navy-soft);color:var(--accent-navy)">${App.escapeHtml(
                  active.sourcesLabel || 'Bloomberg'
                )}</span>
              </div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
                <button class="btn-ghost-sm ${newsSourcesHidden ? 'active-toggle' : ''}" id="btnToggleNewsSources" title="Show / Hide Upload &amp; Source Dump Column">${
                  newsSourcesHidden ? '« Show Sources' : 'Hide Sources »'
                }</button>
                <button class="btn-ghost-sm ${newsFullScreen ? 'active-toggle' : ''}" id="btnNewsFullScreen" title="Toggle Full Screen News Studio">${
                  newsFullScreen ? '✕ Exit Full Screen' : '⛶ Full Screen'
                }</button>
                <button class="btn-primary-sm" id="btnSummarizeOffline" ${aiSummarizing ? 'disabled' : ''}>✦ Summarize News</button>
                <button class="btn-ghost-sm" id="btnSummarizeAi" ${aiSummarizing ? 'disabled' : ''} title="Use Gemini / OpenAI API key from Settings for deeper synthesis">${
                  aiSummarizing ? 'Synthesizing...' : '✨ AI Deep Synthesize'
                }</button>
                <button class="btn-gold-sm" id="btnPushOneNewsToReport">+ Push to Report</button>
                <button class="btn-danger-sm" id="btnDeleteNews">Del</button>
              </div>
            </div>

            <div class="news-split-editor ${newsSourcesHidden ? 'sources-hidden' : ''}">
              <!-- LEFT COLUMN: Main Publication Card (Main Title -> Correlated Image -> Source -> Editable Summary) -->
              <div class="card-box" style="padding:18px 20px;display:flex;flex-direction:column;gap:14px">
                <!-- 1. MAIN TITLE -->
                <div>
                  <label style="display:block;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.6px;color:var(--ink-muted);margin-bottom:5px">1. Main Title</label>
                  <input type="text" id="inpNewsHeadline" class="input-sm full-width" style="font-family:var(--font-serif);font-size:19px;font-weight:700;padding:9px 12px" value="${App.escapeHtml(
                    active.headline || ''
                  )}" placeholder="Enter Main News Headline..." />
                </div>

                <!-- 2. CORRELATED IMAGE DIRECTLY UNDER MAIN TITLE -->
                <div>
                  <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;gap:8px;flex-wrap:wrap">
                    <label style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.6px;color:var(--ink-muted)">2. Correlated News Image (Under Main Title)</label>
                    <div style="display:flex;gap:6px">
                      <button type="button" class="btn-primary-sm" id="btnUploadNewsImg">${active.imageDataUrl ? '↻ Replace Image' : '↑ Upload Image'}</button>
                      ${active.imageDataUrl ? `<button type="button" class="btn-danger-sm" id="btnClearNewsImg">Remove</button>` : ''}
                      <input type="file" id="inpUploadNewsImg" accept="image/*" style="display:none" />
                    </div>
                  </div>
                  <div id="newsImgDropZone" style="border:2px dashed var(--border-strong);border-radius:8px;background:var(--bg-elevated);padding:${
                    active.imageDataUrl ? '10px' : '26px 16px'
                  };text-align:center;cursor:pointer;transition:0.15s ease">
                    ${
                      active.imageDataUrl
                        ? `
                          <img src="${active.imageDataUrl}" alt="Correlated news image" style="max-width:100%;max-height:340px;object-fit:contain;border-radius:5px;display:block;margin:0 auto;border:1px solid var(--border)" />
                          <input type="text" id="inpNewsImgCap" class="input-sm full-width" style="margin-top:8px;text-align:center;font-size:12px" value="${App.escapeHtml(
                            active.imageCaption || ''
                          )}" placeholder="Optional image caption (e.g. Bloomberg Terminal Summary / Market Chart)..." />
                        `
                        : `
                          <div style="font-size:24px;margin-bottom:4px">🖼</div>
                          <div style="font-weight:700;font-size:13.5px;color:var(--ink-primary)">Click to upload, drag &amp; drop an image, or press Ctrl+V to paste a screenshot</div>
                          <div class="muted" style="font-size:12px;margin-top:3px">Appears directly under the Main Title in your News Panel and Equity Report</div>
                        `
                    }
                  </div>
                </div>

                <!-- 3. SOURCE OPTION & METADATA -->
                <div style="display:grid;grid-template-columns:${
                  activeSrcPreset === 'Custom' ? 'minmax(0,1fr) minmax(0,1fr) minmax(0,1fr) 86px' : 'minmax(0,1fr) minmax(0,1fr) 86px'
                };gap:8px;align-items:end;padding-top:4px;border-top:1px solid var(--border)">
                  <label style="display:flex;flex-direction:column;gap:4px;font-size:11.5px;font-weight:700;color:var(--ink-secondary);min-width:0">
                    3. News Source
                    <select id="selNewsSourcePreset" class="select-sm" style="width:100%;min-width:0">
                      ${SOURCE_PRESETS.map(
                        (sp) => `<option value="${App.escapeHtml(sp)}" ${activeSrcPreset === sp ? 'selected' : ''}>${App.escapeHtml(sp)}</option>`
                      ).join('')}
                    </select>
                  </label>
                  ${
                    activeSrcPreset === 'Custom'
                      ? `
                    <label style="display:flex;flex-direction:column;gap:4px;font-size:11.5px;font-weight:700;color:var(--ink-secondary);min-width:0">
                      Custom Source
                      <input type="text" id="inpNewsSourcesLbl" class="input-sm" style="width:100%;min-width:0" value="${App.escapeHtml(
                        active.sourcesLabel || ''
                      )}" placeholder="e.g. Nikkei..." />
                    </label>
                  `
                      : ''
                  }
                  <label style="display:flex;flex-direction:column;gap:4px;font-size:11.5px;font-weight:700;color:var(--ink-secondary);min-width:0">
                    Category
                    <select id="selNewsCat" class="select-sm" style="width:100%;min-width:0">
                      ${NEWS_CATEGORIES.map(
                        (cat) => `<option value="${cat}" ${active.category === cat ? 'selected' : ''}>${cat}</option>`
                      ).join('')}
                    </select>
                  </label>
                  <label style="display:flex;flex-direction:column;gap:4px;font-size:11.5px;font-weight:700;color:var(--ink-secondary);min-width:0">
                    Date
                    <input type="text" id="inpNewsDate" class="input-sm" style="width:100%;min-width:0" value="${App.escapeHtml(
                      active.date || ''
                    )}" placeholder="Sep 2026" />
                  </label>
                </div>

                <!-- 4. EDITABLE SUMMARIZED NEWS -->
                <div>
                  <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;flex-wrap:wrap;gap:6px">
                    <span style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.6px;color:var(--ink-muted)">4. Summarized News (Directly Editable)</span>
                    <div style="display:flex;gap:3px;align-items:center">
                      <button type="button" class="tb-btn" data-news-cmd="bold" title="Bold"><strong>B</strong></button>
                      <button type="button" class="tb-btn" data-news-cmd="italic" title="Italic"><em>I</em></button>
                      <button type="button" class="tb-btn" data-news-cmd="underline" title="Underline"><u>U</u></button>
                      <button type="button" class="tb-btn" id="btnNewsHighlight" style="background:#fef08a;color:#111" title="Highlight">H</button>
                      <button type="button" class="tb-btn" data-news-cmd="undo" title="Undo">↩</button>
                    </div>
                  </div>
                  <div id="newsRichEditor" class="news-editable-prose" contenteditable="true" spellcheck="true">${
                    active.summaryHtml || ''
                  }</div>
                  <div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;flex-wrap:wrap;gap:8px">
                    <span class="muted" style="font-size:11.5px" id="newsWordCountLbl">${App.countWords(
                      active.summaryHtml
                    )} words</span>
                    <div style="display:flex;gap:8px;align-items:center">
                      <label style="display:flex;align-items:center;gap:5px;font-size:11.5px;font-weight:600;color:var(--ink-secondary);cursor:pointer">
                        <input type="checkbox" id="chkShowTerminalCard" ${active.showTerminalCard ? 'checked' : ''} />
                        Also include dark bullet card
                      </label>
                      <button type="button" class="btn-ghost-sm" id="btnCopyNewsSummary">Copy Text</button>
                    </div>
                  </div>
                </div>

                ${
                  active.showTerminalCard
                    ? `
                  <div class="er-news-terminal-card" style="margin:4px 0 0">
                    <div class="er-news-terminal-headline" id="liveNewsCardHeadline">${App.escapeHtml(active.headline || 'Story Headline')}</div>
                    <div class="er-news-terminal-inner">
                      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
                        <span class="er-news-terminal-sub" style="margin:0" id="liveNewsCardSrc">Summary · ${App.escapeHtml(
                          active.sourcesLabel || 'Market Sources'
                        )}</span>
                        <button type="button" class="btn-ghost-sm" id="btnAddNewsBullet" style="background:#262c36;color:#f8fafc;border-color:#3a4250;font-size:11px;padding:2px 7px">+ Bullet</button>
                      </div>
                      <div style="display:flex;flex-direction:column;gap:6px">
                        ${(active.bullets || [])
                          .map(
                            (b, bIdx) => `
                            <div style="display:flex;gap:6px;align-items:flex-start">
                              <span style="color:#f59e0b;font-weight:700;padding-top:4px">•</span>
                              <textarea rows="2" data-news-bullet="${bIdx}" style="flex:1;background:#0f1216;color:#fbbf24;border:1px solid #2e3440;border-radius:4px;padding:5px 8px;font-size:12.5px;line-height:1.45;resize:vertical">${App.escapeHtml(
                                b
                              )}</textarea>
                              <button type="button" data-del-bullet="${bIdx}" title="Remove bullet" style="background:transparent;border:none;color:#9ca3af;cursor:pointer;font-size:16px;padding:2px 5px">×</button>
                            </div>
                          `
                          )
                          .join('')}
                      </div>
                    </div>
                  </div>
                `
                    : ''
                }
              </div>

              <!-- RIGHT COLUMN: Upload News Article File / Dump Raw News Sources -->
              <div class="news-sources-col">
                <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;gap:8px;flex-wrap:wrap">
                  <div>
                    <strong style="font-size:14px">Upload or Paste News to Summarize</strong>
                    <div class="muted" style="font-size:12px">Upload <strong>.docx, .txt, .md, or .html</strong> news articles, or paste raw text from one or multiple sources.</div>
                  </div>
                  <div style="display:flex;gap:6px">
                    <button class="btn-primary-sm" id="btnUploadNewsFile">↑ Upload News File</button>
                    <input type="file" id="inpUploadNewsFile" accept=".docx,.txt,.md,.html,.htm" style="display:none" />
                    <button class="btn-ghost-sm" id="btnAddRawSource">+ Add Source</button>
                  </div>
                </div>

                ${(active.rawSources || [])
                  .map((src, sIdx) => {
                    const srcPreset = SOURCE_PRESETS.includes(src.sourceName) ? src.sourceName : 'Custom';
                    return `
                      <div class="news-source-card" data-src-drop="${sIdx}">
                        <div style="display:flex;gap:6px;align-items:center;margin-bottom:8px;flex-wrap:wrap">
                          <select class="select-sm" style="width:142px;font-weight:700" data-src-preset="${sIdx}">
                            ${SOURCE_PRESETS.map(
                              (sp) => `<option value="${App.escapeHtml(sp)}" ${srcPreset === sp ? 'selected' : ''}>${App.escapeHtml(sp)}</option>`
                            ).join('')}
                          </select>
                          ${
                            srcPreset === 'Custom'
                              ? `<input type="text" class="input-sm" style="width:120px" data-src-name="${sIdx}" value="${App.escapeHtml(
                                  src.sourceName || ''
                                )}" placeholder="Source name..." />`
                              : ''
                          }
                          <input type="text" class="input-sm" style="flex:1;min-width:110px" data-src-url="${sIdx}" value="${App.escapeHtml(
                            src.url || ''
                          )}" placeholder="Optional link or file name..." />
                          <button type="button" class="btn-ghost-sm" data-upload-for-src="${sIdx}" title="Upload .docx/.txt article into this source box">↑ File</button>
                          ${
                            (active.rawSources || []).length > 1
                              ? `<button type="button" class="btn-danger-sm" data-del-src="${sIdx}">×</button>`
                              : ''
                          }
                        </div>
                        <textarea class="textarea-sm full-width" rows="8" data-src-text="${sIdx}" placeholder="Paste raw news article text here, or drop a .docx / .txt file onto this box...">${App.escapeHtml(
                          src.rawText || ''
                        )}</textarea>
                      </div>
                    `;
                  })
                  .join('')}

                <button class="btn-primary full-width" id="btnSummarizeOfflineBottom" style="margin-top:6px" ${
                  aiSummarizing ? 'disabled' : ''
                }>✦ Summarize Uploaded / Pasted News</button>
              </div>
            </div>
          `
              : `<div class="empty-state">Click <strong>+ Story</strong> to start writing or uploading news.</div>`
          }
        </div>
      </div>
    `;

    bindNewsEvents(container, issue, active);
  };

  function bindNewsEvents(container, issue, active) {
    container.querySelectorAll('[data-select-news]').forEach((el) => {
      el.addEventListener('click', () => {
        selectedNewsId = el.getAttribute('data-select-news');
        App.render();
      });
    });

    const btnNew = container.querySelector('#btnNewNewsStory');
    if (btnNew) {
      btnNew.addEventListener('click', () => {
        const s = createNewStory();
        issue.newsItems.unshift(s);
        selectedNewsId = s.id;
        App.saveAndRender();
      });
    }

    // Collapsible panels & Full Screen toggles
    const btnColList = container.querySelector('#btnCollapseNewsList');
    const btnTogList = container.querySelector('#btnToggleNewsList');
    const btnTogSrc = container.querySelector('#btnToggleNewsSources');
    const btnFs = container.querySelector('#btnNewsFullScreen');
    if (btnColList) btnColList.addEventListener('click', () => { newsListHidden = true; App.render(); });
    if (btnTogList) btnTogList.addEventListener('click', () => { newsListHidden = !newsListHidden; App.render(); });
    if (btnTogSrc) btnTogSrc.addEventListener('click', () => { newsSourcesHidden = !newsSourcesHidden; App.render(); });
    if (btnFs) btnFs.addEventListener('click', () => { newsFullScreen = !newsFullScreen; App.render(); });

    // Bulk dump modal
    const btnBulk = container.querySelector('#btnBulkDumpNews');
    if (btnBulk) {
      btnBulk.addEventListener('click', () => {
        const html = `
          <div class="modal-form">
            <p class="muted" style="margin:0">Paste multiple raw news articles below separated by <code>---</code> on its own line. Each block becomes its own auto-summarized &amp; editable story!</p>
            <label>Default Source
              <select id="inpBulkSrc" class="select-sm full-width">
                ${SOURCE_PRESETS.filter((s) => s !== 'Custom')
                  .map((s) => `<option value="${App.escapeHtml(s)}">${App.escapeHtml(s)}</option>`)
                  .join('')}
              </select>
            </label>
            <label>Raw Articles (separate stories with <code>---</code>)
              <textarea id="txtBulkArticles" class="textarea-sm full-width" rows="12" placeholder="Article 1 headline and text...&#10;---&#10;Article 2 headline and text..."></textarea>
            </label>
            <div class="modal-actions">
              <button type="button" class="btn-secondary" id="btnCancelBulk">Cancel</button>
              <button type="button" class="btn-primary" id="btnRunBulk">Auto-Summarize All Stories</button>
            </div>
          </div>
        `;
        App.openModal('Bulk Dump & Auto-Summarize News', html);
        document.getElementById('btnCancelBulk').onclick = App.closeModal;
        document.getElementById('btnRunBulk').onclick = () => {
          const raw = document.getElementById('txtBulkArticles').value.trim();
          const defSrc = document.getElementById('inpBulkSrc').value.trim() || 'Bloomberg';
          if (!raw) return App.toast('Paste at least one article.', 'warn');
          const chunks = raw
            .split(/\n\s*---+\s*\n/)
            .map((c) => c.trim())
            .filter(Boolean);
          chunks.forEach((chunk) => {
            const rawSources = [{ id: App.uid('src'), sourceName: defSrc, url: '', rawText: chunk }];
            const res = App.summarizeNewsOffline(rawSources, '', defSrc);
            const item = {
              id: App.uid('news'),
              headline: res.headline,
              category: 'General News',
              sourcesLabel: res.sourcesLabel,
              date: issue.period || 'Sep 2026',
              showTerminalCard: false,
              imageDataUrl: '',
              imageCaption: '',
              rawSources,
              bullets: res.bullets,
              summaryHtml: res.summaryHtml
            };
            issue.newsItems.push(item);
            selectedNewsId = item.id;
          });
          App.closeModal();
          App.saveAndRender();
          App.toast(`Auto-summarized ${chunks.length} news stor${chunks.length === 1 ? 'y' : 'ies'}!`);
        };
      });
    }

    // Push ALL stories to Equity Report
    const btnPushAll = container.querySelector('#btnPushAllNewsToReport');
    if (btnPushAll) {
      btnPushAll.addEventListener('click', () => {
        if (!issue.newsItems.length) return App.toast('No news stories to push.', 'warn');
        let sec = (issue.reportSections || []).find((s) => /news/i.test(s.title)) || issue.reportSections[0];
        if (!sec) {
          sec = { id: App.uid('rsec'), title: 'General News', pageHint: 1, htmlContent: '' };
          issue.reportSections.unshift(sec);
        }
        sec.htmlContent =
          `<h1>${App.escapeHtml(sec.title)}</h1>` + issue.newsItems.map((n) => App.buildNewsDocSnippet(n)).join('');
        App.saveState(true);
        if (App.setActiveReportSection) App.setActiveReportSection(sec.id);
        App.switchWorkspace('report');
        App.toast(`Compiled ${issue.newsItems.length} news stories into "${sec.title}"!`);
      });
    }

    if (!active) return;

    function syncNewsListCard() {
      const tNode = container.querySelector(`[data-news-list-title="${active.id}"]`);
      if (tNode) tNode.textContent = active.headline || 'Untitled';
      const mNode = container.querySelector(`[data-news-list-meta="${active.id}"]`);
      if (mNode) {
        mNode.textContent = `${active.sourcesLabel || 'Source'} · ${active.imageDataUrl ? '🖼 Image' : 'No img'} · ${(active.rawSources || []).length} src`;
      }
      const topBadge = container.querySelector('#topNewsSrcBadge');
      if (topBadge) topBadge.textContent = active.sourcesLabel || 'Source';
    }

    // Main Title binding
    const hInp = container.querySelector('#inpNewsHeadline');
    if (hInp) {
      hInp.addEventListener('input', () => {
        active.headline = hInp.value;
        const cardH = document.getElementById('liveNewsCardHeadline');
        if (cardH) cardH.textContent = active.headline || 'Story Headline';
        syncNewsListCard();
        App.saveState();
      });
    }

    // Source option dropdown & custom input
    const srcPresetSel = container.querySelector('#selNewsSourcePreset');
    const srcLblInp = container.querySelector('#inpNewsSourcesLbl');
    if (srcPresetSel) {
      srcPresetSel.addEventListener('change', () => {
        const val = srcPresetSel.value;
        if (val === 'Custom') {
          active.sourcesLabel = '';
        } else {
          active.sourcesLabel = val;
          if (active.rawSources && active.rawSources.length === 1) {
            active.rawSources[0].sourceName = val;
          }
        }
        App.saveAndRender();
      });
    }
    if (srcLblInp) {
      srcLblInp.addEventListener('input', () => {
        active.sourcesLabel = srcLblInp.value;
        if (active.rawSources && active.rawSources.length === 1) {
          active.rawSources[0].sourceName = srcLblInp.value;
        }
        const lbl = document.getElementById('liveNewsCardSrc');
        if (lbl) lbl.textContent = 'Summary · ' + (active.sourcesLabel || 'Market Sources');
        syncNewsListCard();
        App.saveState();
      });
    }

    const catSel = container.querySelector('#selNewsCat');
    const dateInp = container.querySelector('#inpNewsDate');
    const chkCard = container.querySelector('#chkShowTerminalCard');
    if (catSel) catSel.addEventListener('change', () => { active.category = catSel.value; App.saveState(); });
    if (dateInp) dateInp.addEventListener('input', () => { active.date = dateInp.value; App.saveState(); });
    if (chkCard) chkCard.addEventListener('change', () => { active.showTerminalCard = chkCard.checked; App.saveAndRender(); });

    // Correlated Image Upload (Click, Drag & Drop, AND Ctrl+V Clipboard Screenshot Paste!)
    const btnImg = container.querySelector('#btnUploadNewsImg');
    const inpImg = container.querySelector('#inpUploadNewsImg');
    const btnClrImg = container.querySelector('#btnClearNewsImg');
    const imgDropZone = container.querySelector('#newsImgDropZone');
    const imgCapInp = container.querySelector('#inpNewsImgCap');

    async function setCorrelatedImage(file) {
      if (!file || !file.type.startsWith('image/')) return App.toast('Please upload a valid image file (PNG, JPG, WebP).', 'warn');
      active.imageDataUrl = await App.readFileAsDataUrl(file);
      App.saveAndRender();
      App.toast('Uploaded correlated news image!');
    }

    if (btnImg && inpImg) {
      btnImg.addEventListener('click', (e) => { e.stopPropagation(); inpImg.click(); });
      inpImg.addEventListener('change', async () => {
        const f = inpImg.files && inpImg.files[0];
        inpImg.value = '';
        if (f) await setCorrelatedImage(f);
      });
    }
    if (imgDropZone) {
      imgDropZone.addEventListener('click', (e) => {
        if (e.target.tagName === 'INPUT') return;
        if (inpImg) inpImg.click();
      });
      imgDropZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        imgDropZone.style.borderColor = 'var(--accent-navy)';
      });
      imgDropZone.addEventListener('dragleave', () => {
        imgDropZone.style.borderColor = 'var(--border-strong)';
      });
      imgDropZone.addEventListener('drop', async (e) => {
        e.preventDefault();
        imgDropZone.style.borderColor = 'var(--border-strong)';
        const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (f) await setCorrelatedImage(f);
      });
    }
    if (imgCapInp) {
      imgCapInp.addEventListener('input', () => {
        active.imageCaption = imgCapInp.value;
        App.saveState();
      });
    }
    if (btnClrImg) {
      btnClrImg.addEventListener('click', (e) => {
        e.stopPropagation();
        active.imageDataUrl = '';
        active.imageCaption = '';
        App.saveAndRender();
      });
    }

    // Support pasting screenshot images directly with Ctrl+V anywhere in News Desk!
    container.addEventListener('paste', async (e) => {
      const items = e.clipboardData && e.clipboardData.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        if (items[i].type && items[i].type.startsWith('image/')) {
          const file = items[i].getAsFile();
          if (file) {
            e.preventDefault();
            await setCorrelatedImage(file);
            return;
          }
        }
      }
    });

    // News File Upload (.docx, .txt, .md, .html) -> extracts text & auto-summarizes!
    let targetUploadSrcIdx = -1;
    const btnUpFile = container.querySelector('#btnUploadNewsFile');
    const inpUpFile = container.querySelector('#inpUploadNewsFile');

    async function ingestNewsFileIntoSource(file, sIdx) {
      try {
        const text = await extractTextFromUploadedNewsFile(file);
        if (!text || text.length < 15) return App.toast('No readable text found in that file.', 'warn');
        const idx = sIdx >= 0 && active.rawSources[sIdx] ? sIdx : 0;
        if (!active.rawSources[idx]) {
          active.rawSources.push({ id: App.uid('src'), sourceName: active.sourcesLabel || 'Bloomberg', url: file.name, rawText: text });
        } else if (sIdx < 0 && active.rawSources[idx].rawText && active.rawSources[idx].rawText.trim().length > 20) {
          // Append as a new source if first box already has text
          active.rawSources.push({ id: App.uid('src'), sourceName: active.sourcesLabel || 'Bloomberg', url: file.name, rawText: text });
        } else {
          active.rawSources[idx].rawText = text;
          active.rawSources[idx].url = file.name;
        }
        // Auto-summarize immediately on upload!
        const res = App.summarizeNewsOffline(active.rawSources, active.headline, active.sourcesLabel);
        active.headline = res.headline;
        active.sourcesLabel = res.sourcesLabel;
        active.bullets = res.bullets;
        active.summaryHtml = res.summaryHtml;
        App.saveAndRender();
        App.toast(`Uploaded "${file.name}" and generated editable summary!`);
      } catch (err) {
        App.toast('Could not read news file: ' + (err.message || err), 'error');
      }
    }

    if (btnUpFile && inpUpFile) {
      btnUpFile.addEventListener('click', () => {
        targetUploadSrcIdx = -1;
        inpUpFile.click();
      });
      inpUpFile.addEventListener('change', async () => {
        const f = inpUpFile.files && inpUpFile.files[0];
        inpUpFile.value = '';
        if (f) await ingestNewsFileIntoSource(f, targetUploadSrcIdx);
      });
    }

    container.querySelectorAll('[data-upload-for-src]').forEach((btn) => {
      btn.addEventListener('click', () => {
        targetUploadSrcIdx = Number(btn.getAttribute('data-upload-for-src'));
        if (inpUpFile) inpUpFile.click();
      });
    });

    container.querySelectorAll('[data-src-drop]').forEach((card) => {
      card.addEventListener('dragover', (e) => {
        e.preventDefault();
        card.style.borderColor = 'var(--accent-navy)';
      });
      card.addEventListener('dragleave', () => {
        card.style.borderColor = 'var(--border)';
      });
      card.addEventListener('drop', async (e) => {
        e.preventDefault();
        card.style.borderColor = 'var(--border)';
        const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (!f) return;
        if (f.type && f.type.startsWith('image/')) {
          await setCorrelatedImage(f);
        } else {
          await ingestNewsFileIntoSource(f, Number(card.getAttribute('data-src-drop')));
        }
      });
    });

    // Source card dropdowns & textareas
    container.querySelectorAll('[data-src-preset]').forEach((sel) => {
      sel.addEventListener('change', () => {
        const i = Number(sel.getAttribute('data-src-preset'));
        if (!active.rawSources[i]) return;
        active.rawSources[i].sourceName = sel.value === 'Custom' ? '' : sel.value;
        const names = active.rawSources.map((s) => (s.sourceName || '').trim()).filter((v, idx, a) => v && a.indexOf(v) === idx);
        if (names.length) active.sourcesLabel = names.join(', ');
        App.saveAndRender();
      });
    });
    container.querySelectorAll('[data-src-name]').forEach((el) => {
      el.addEventListener('input', () => {
        const i = Number(el.getAttribute('data-src-name'));
        if (active.rawSources[i]) {
          active.rawSources[i].sourceName = el.value;
          const names = active.rawSources.map((s) => (s.sourceName || '').trim()).filter((v, idx, a) => v && a.indexOf(v) === idx);
          if (names.length) active.sourcesLabel = names.join(', ');
          syncNewsListCard();
          App.saveState();
        }
      });
    });
    container.querySelectorAll('[data-src-url]').forEach((el) => {
      el.addEventListener('input', () => {
        const i = Number(el.getAttribute('data-src-url'));
        if (active.rawSources[i]) {
          active.rawSources[i].url = el.value;
          App.saveState();
        }
      });
    });
    container.querySelectorAll('[data-src-text]').forEach((el) => {
      el.addEventListener('input', () => {
        const i = Number(el.getAttribute('data-src-text'));
        if (active.rawSources[i]) {
          active.rawSources[i].rawText = el.value;
          App.saveState();
        }
      });
    });
    container.querySelectorAll('[data-del-src]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const i = Number(btn.getAttribute('data-del-src'));
        active.rawSources.splice(i, 1);
        App.saveAndRender();
      });
    });

    const btnAddSrc = container.querySelector('#btnAddRawSource');
    if (btnAddSrc) {
      btnAddSrc.addEventListener('click', () => {
        active.rawSources.push({ id: App.uid('src'), sourceName: 'Reuters', url: '', rawText: '' });
        App.saveAndRender();
      });
    }

    // Editable bullets (when optional terminal card is toggled on)
    container.querySelectorAll('[data-news-bullet]').forEach((ta) => {
      ta.addEventListener('input', () => {
        const idx = Number(ta.getAttribute('data-news-bullet'));
        active.bullets[idx] = ta.value;
        App.saveState();
      });
    });
    container.querySelectorAll('[data-del-bullet]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.getAttribute('data-del-bullet'));
        active.bullets.splice(idx, 1);
        App.saveAndRender();
      });
    });
    const btnAddBullet = container.querySelector('#btnAddNewsBullet');
    if (btnAddBullet) {
      btnAddBullet.addEventListener('click', () => {
        if (!active.bullets) active.bullets = [];
        active.bullets.push('New takeaway point...');
        App.saveAndRender();
      });
    }

    // Editable Rich-Text Prose Summary
    const richEl = container.querySelector('#newsRichEditor');
    if (richEl) {
      richEl.addEventListener('input', () => {
        active.summaryHtml = richEl.innerHTML;
        const wc = document.getElementById('newsWordCountLbl');
        if (wc) wc.textContent = App.countWords(active.summaryHtml) + ' words';
        App.saveState();
      });
    }
    container.querySelectorAll('[data-news-cmd]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (richEl) richEl.focus();
        document.execCommand(btn.getAttribute('data-news-cmd'), false, null);
        if (richEl) {
          active.summaryHtml = richEl.innerHTML;
          App.saveState();
        }
      });
    });
    const btnHl = container.querySelector('#btnNewsHighlight');
    if (btnHl) {
      btnHl.addEventListener('click', () => {
        if (richEl) richEl.focus();
        document.execCommand('hiliteColor', false, '#fef08a');
        if (richEl) {
          active.summaryHtml = richEl.innerHTML;
          App.saveState();
        }
      });
    }

    const btnCopy = container.querySelector('#btnCopyNewsSummary');
    if (btnCopy) {
      btnCopy.addEventListener('click', () => {
        const txt = `${active.headline}\nSource: ${active.sourcesLabel}\n\n` + App.stripHtml(active.summaryHtml);
        navigator.clipboard.writeText(txt).then(() => App.toast('Copied news summary to clipboard!'));
      });
    }

    // Run offline summarize
    const runOfflineSummarize = () => {
      const hasText = (active.rawSources || []).some((s) => s.rawText && s.rawText.trim().length > 15);
      if (!hasText) return App.toast('Upload a news file or paste article text on the right first.', 'warn');
      const res = App.summarizeNewsOffline(active.rawSources, active.headline, active.sourcesLabel);
      active.headline = res.headline;
      active.sourcesLabel = res.sourcesLabel;
      active.bullets = res.bullets;
      active.summaryHtml = res.summaryHtml;
      App.saveAndRender();
      App.toast('Generated editable summary from your news source!');
    };
    const btnOff = container.querySelector('#btnSummarizeOffline');
    const btnOff2 = container.querySelector('#btnSummarizeOfflineBottom');
    if (btnOff) btnOff.addEventListener('click', runOfflineSummarize);
    if (btnOff2) btnOff2.addEventListener('click', runOfflineSummarize);

    // Optional AI Deep Synthesize
    const btnAi = container.querySelector('#btnSummarizeAi');
    if (btnAi) {
      btnAi.addEventListener('click', async () => {
        const valid = (active.rawSources || []).filter((s) => s.rawText && s.rawText.trim().length > 15);
        if (!valid.length) return App.toast('Upload or paste raw article text first.', 'warn');
        if (!App.hasAiKey()) {
          App.toast('No API key set — running offline summarizer instead (add an optional Gemini/OpenAI key in Settings for AI rewrite).', 'warn');
          runOfflineSummarize();
          return;
        }
        aiSummarizing = true;
        App.render();
        try {
          const sourcesBundle = valid
            .map((s, i) => `SOURCE ${i + 1} (${s.sourceName || active.sourcesLabel || 'Wire'}):\n${s.rawText.trim()}`)
            .join('\n\n---\n\n');
          const sys =
            'You are a senior institutional equity & macro research editor. Synthesize the provided news sources into JSON with exact keys: "headline" (string), "bullets" (array of 3 concise factual bullet strings), and "paragraphs" (array of 2-3 clean institutional equity research summary paragraphs, ending the last paragraph with the cited sources in parentheses). Return ONLY valid JSON without markdown fences.';
          const rawOut = await App.callAiPrompt(sys, sourcesBundle);
          const cleaned = rawOut.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
          const parsed = JSON.parse(cleaned);
          if (parsed.headline) active.headline = parsed.headline;
          if (Array.isArray(parsed.bullets) && parsed.bullets.length) active.bullets = parsed.bullets;
          if (Array.isArray(parsed.paragraphs) && parsed.paragraphs.length) {
            active.summaryHtml = parsed.paragraphs.map((p) => `<p>${App.escapeHtml(p)}</p>`).join('');
          }
          active.sourcesLabel =
            valid
              .map((s) => s.sourceName || active.sourcesLabel || 'Source')
              .filter((v, i, a) => v && a.indexOf(v) === i)
              .join(', ') || active.sourcesLabel;
          App.toast('AI synthesis complete — edit any word freely!');
        } catch (err) {
          App.toast('AI synthesis failed: ' + err.message, 'error');
        } finally {
          aiSummarizing = false;
          App.saveAndRender();
        }
      });
    }

    // Push single story to Equity Report
    const btnPushOne = container.querySelector('#btnPushOneNewsToReport');
    if (btnPushOne) {
      btnPushOne.addEventListener('click', () => {
        let sec = (issue.reportSections || []).find((s) => /news/i.test(s.title)) || issue.reportSections[0];
        if (!sec) return App.toast('Create a report section first.', 'warn');
        sec.htmlContent = (sec.htmlContent || '') + App.buildNewsDocSnippet(active);
        App.saveState(true);
        if (App.setActiveReportSection) App.setActiveReportSection(sec.id);
        App.switchWorkspace('report');
        App.toast(`Pushed "${active.headline}" into ${sec.title}!`);
      });
    }

    const btnDel = container.querySelector('#btnDeleteNews');
    if (btnDel) {
      btnDel.addEventListener('click', () => {
        if (!confirm(`Delete news story "${active.headline}"?`)) return;
        issue.newsItems = issue.newsItems.filter((n) => n.id !== active.id);
        selectedNewsId = null;
        App.saveAndRender();
        App.toast('Deleted news story');
      });
    }
  }
})(window.EquityApp);
