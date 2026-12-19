/* ============================================================================
   EQUITYCRAFT STUDIO — State Store, Persistence, Utilities & Optional AI Bridge
   100% Local browser storage (localStorage) + JSON Backup/Restore
   ============================================================================ */

window.EquityApp = window.EquityApp || {};

(function (App) {
  const STORAGE_KEY = 'EquityCraftStudio_v1';
  App.DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';

  App.state = null;
  App.activeWorkspace = 'report'; // 'projects' | 'report' | 'technicals' | 'graphs' | 'news' | 'glossary'

  App.uid = function (prefix) {
    return (prefix || 'id') + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  };

  App.escapeHtml = function (str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  };

  App.stripHtml = function (html) {
    const div = document.createElement('div');
    div.innerHTML = html || '';
    return (div.textContent || div.innerText || '').replace(/\s+/g, ' ').trim();
  };

  App.countWords = function (htmlOrText) {
    const txt = App.stripHtml(htmlOrText);
    if (!txt) return 0;
    return txt.split(/\s+/).filter(Boolean).length;
  };

  App.readFileAsDataUrl = function (file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.readAsDataURL(file);
    });
  };

  App.readFileAsText = function (file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Failed to read text file'));
      reader.readAsText(file);
    });
  };

  App.getActiveIssue = function () {
    if (!App.state || !App.state.issues || !App.state.issues.length) return null;
    const found = App.state.issues.find((i) => i.id === App.state.activeIssueId);
    return found || App.state.issues[0];
  };

  App.loadState = function () {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.issues) && parsed.issues.length > 0) {
          App.state = parsed;
          if (!App.state.settings) App.state.settings = App.createDefaultSettings();
          if (!Array.isArray(App.state.glossary)) App.state.glossary = App.createSeedGlossary();
          return App.state;
        }
      }
    } catch (err) {
      console.warn('Could not load saved state, initializing seed data:', err);
    }
    App.state = App.createInitialState();
    App.saveState(true);
    return App.state;
  };

  let saveTimer = null;
  App.saveState = function (immediate, opts) {
    const skipAutoPush = Boolean(opts && opts.skipAutoPush);
    const doSave = () => {
      try {
        const activeIss = App.getActiveIssue();
        if (activeIss && !skipAutoPush) {
          activeIss.updatedAt = new Date().toISOString();
        }
        localStorage.setItem(STORAGE_KEY, JSON.stringify(App.state));
        const el = document.getElementById('saveStatusText');
        if (el) el.textContent = 'Saved ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        if (!skipAutoPush && typeof App.scheduleGitHubAutoPush === 'function') {
          App.scheduleGitHubAutoPush();
        }
      } catch (err) {
        console.error('Storage save error:', err);
        App.toast('Local storage almost full — export a JSON backup or resize large images.', 'warn');
      }
    };
    if (immediate) {
      if (saveTimer) clearTimeout(saveTimer);
      doSave();
    } else {
      const el = document.getElementById('saveStatusText');
      if (el) el.textContent = 'Saving...';
      if (saveTimer) clearTimeout(saveTimer);
      saveTimer = setTimeout(doSave, 350);
    }
  };

  App.saveAndRender = function () {
    App.saveState(true);
    if (typeof App.render === 'function') App.render();
  };

  // Toast helper
  let toastTimer = null;
  App.toast = function (msg, kind) {
    const el = document.getElementById('toastEl');
    if (!el) return;
    el.textContent = msg;
    el.className = 'toast show' + (kind === 'warn' ? ' toast-warn' : kind === 'error' ? ' toast-error' : '');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.classList.remove('show');
    }, 3200);
  };

  // Shared modal helper
  App.openModal = function (title, html, opts) {
    const backdrop = document.getElementById('modalBackdrop');
    const dialog = document.getElementById('modalDialogEl');
    const titleEl = document.getElementById('modalTitle');
    const bodyEl = document.getElementById('modalBody');
    if (!backdrop || !titleEl || !bodyEl) return;
    titleEl.textContent = title || 'Dialog';
    bodyEl.innerHTML = html || '';
    if (dialog) {
      dialog.style.maxWidth = (opts && opts.maxWidth) || '620px';
    }
    backdrop.classList.add('open');
  };

  App.closeModal = function () {
    const backdrop = document.getElementById('modalBackdrop');
    if (backdrop) backdrop.classList.remove('open');
  };

  // Optional BYOK AI caller (Gemini or OpenAI) — falls back cleanly if no key is set
  App.hasAiKey = function () {
    const ai = App.state && App.state.settings && App.state.settings.ai;
    return Boolean(ai && ai.apiKey && ai.apiKey.trim().length > 6);
  };

  App.callAiPrompt = async function (systemPrompt, userPrompt) {
    const ai = (App.state && App.state.settings && App.state.settings.ai) || {};
    const provider = ai.provider || 'gemini';
    const apiKey = String(ai.apiKey || '').trim();
    if (!apiKey) throw new Error('No AI API key configured in Settings.');

    if (provider === 'openai') {
      const model = (ai.model || 'gpt-4o-mini').trim();
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + apiKey
        },
        body: JSON.stringify({
          model,
          temperature: 0.3,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt }
          ]
        })
      });
      if (!res.ok) throw new Error('OpenAI error (' + res.status + '): ' + (await res.text()).slice(0, 220));
      const data = await res.json();
      return (data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) || '';
    }

    // Default: Google Gemini API
    const model = (ai.model || App.DEFAULT_GEMINI_MODEL).trim();
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: { temperature: 0.3 }
      })
    });
    if (!res.ok) throw new Error('Gemini API error (' + res.status + '): ' + (await res.text()).slice(0, 220));
    const json = await res.json();
    const parts =
      (json.candidates && json.candidates[0] && json.candidates[0].content && json.candidates[0].content.parts) || [];
    return parts.map((p) => p.text || '').join('\n').trim();
  };
})(window.EquityApp);
