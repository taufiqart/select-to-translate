(() => {
  if (window.__selectToTranslateLoaded) return;
  window.__selectToTranslateLoaded = true;

  const LANGUAGES = globalThis.STT_LANGUAGES || [{ code: 'id', label: 'Indonesian' }];
  const getLanguageLabel =
    globalThis.STT_getLanguageLabel || ((code) => code);

  const state = {
    enabled: true,
    sourceLang: 'auto',
    targetLang: 'id',
    mode: 'idle', // 'idle' | 'button' | 'result'
    selectedText: '',
    anchorRect: null,
    lastContextMenuPos: null,
    requestId: 0,
  };

  // Load initial settings
  chrome.storage.sync.get(['enabled', 'sourceLang', 'targetLang'], (res) => {
    if (res.enabled !== undefined) state.enabled = Boolean(res.enabled);
    if (res.sourceLang) state.sourceLang = res.sourceLang;
    if (res.targetLang) state.targetLang = res.targetLang;
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'sync') return;
    if (changes.enabled) {
      state.enabled = Boolean(changes.enabled.newValue);
      if (!state.enabled) hideTooltip();
    }
    if (changes.sourceLang?.newValue) {
      state.sourceLang = changes.sourceLang.newValue;
    }
    if (changes.targetLang?.newValue) {
      state.targetLang = changes.targetLang.newValue;
    }
  });

  // Create Shadow DOM host
  const host = document.createElement('select-to-translate-root');
  host.style.cssText =
    'position: fixed; top: 0; left: 0; width: 0; height: 0; z-index: 2147483647; pointer-events: none;';
  const shadow = host.attachShadow({ mode: 'open' });

  const style = document.createElement('style');
  style.textContent = `
    :host {
      all: initial;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, Helvetica, Arial, sans-serif;
    }

    * {
      box-sizing: border-box;
    }

    .stt-container {
      position: fixed;
      pointer-events: auto;
      z-index: 2147483647;
      animation: sttFadeIn 0.14s cubic-bezier(0.16, 1, 0.3, 1);
    }

    @keyframes sttFadeIn {
      from {
        opacity: 0;
        transform: translateY(4px) scale(0.97);
      }
      to {
        opacity: 1;
        transform: translateY(0) scale(1);
      }
    }

    .stt-btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 6px 11px;
      border-radius: 9999px;
      border: 1px solid rgba(255, 255, 255, 0.14);
      background: #18181b;
      color: #fafafa;
      font-size: 12.5px;
      font-weight: 500;
      line-height: 1;
      cursor: pointer;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.28), 0 2px 6px rgba(0, 0, 0, 0.16);
      transition: background 0.15s ease, transform 0.12s ease;
      user-select: none;
    }

    .stt-btn:hover {
      background: #27272a;
      transform: translateY(-1px);
    }

    .stt-btn:active {
      transform: translateY(0);
    }

    .stt-btn svg {
      width: 14px;
      height: 14px;
      color: #60a5fa;
      flex-shrink: 0;
    }

    .stt-card {
      width: 340px;
      max-width: calc(100vw - 24px);
      border-radius: 12px;
      border: 1px solid rgba(255, 255, 255, 0.12);
      background: #18181b;
      color: #f4f4f5;
      box-shadow: 0 16px 40px rgba(0, 0, 0, 0.36), 0 4px 12px rgba(0, 0, 0, 0.2);
      overflow: visible;
      font-size: 13.5px;
      line-height: 1.5;
    }

    .stt-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 8px 10px 8px 12px;
      background: #202024;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: 12px 12px 0 0;
    }

    .stt-lang-bar {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 11.5px;
      font-weight: 600;
      color: #a1a1aa;
      min-width: 0;
    }

    .stt-badge {
      padding: 2px 6px;
      border-radius: 5px;
      background: rgba(96, 165, 250, 0.14);
      color: #93c5fd;
      text-transform: uppercase;
      letter-spacing: 0.03em;
    }

    .stt-lang-picker {
      position: relative;
    }

    .stt-lang-trigger {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      background: #27272a;
      color: #e4e4e7;
      border: 1px solid rgba(255, 255, 255, 0.12);
      border-radius: 6px;
      padding: 3px 8px;
      font-size: 11.5px;
      font-weight: 500;
      cursor: pointer;
      outline: none;
      max-width: 150px;
    }

    .stt-lang-trigger:hover,
    .stt-lang-trigger.open {
      border-color: #60a5fa;
    }

    .stt-lang-trigger-text {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .stt-lang-dropdown {
      position: absolute;
      top: calc(100% + 4px);
      left: 0;
      width: 210px;
      z-index: 10;
      background: #202024;
      border: 1px solid rgba(255, 255, 255, 0.14);
      border-radius: 8px;
      box-shadow: 0 12px 28px rgba(0, 0, 0, 0.45);
      overflow: hidden;
      display: none;
    }

    .stt-lang-dropdown.open {
      display: block;
    }

    .stt-lang-search-wrap {
      padding: 6px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
    }

    .stt-lang-search {
      width: 100%;
      padding: 5px 8px;
      border-radius: 6px;
      border: 1px solid rgba(255, 255, 255, 0.12);
      background: #18181b;
      color: #f4f4f5;
      font-size: 12px;
      outline: none;
    }

    .stt-lang-search:focus {
      border-color: #60a5fa;
    }

    .stt-lang-list {
      max-height: 170px;
      overflow-y: auto;
      padding: 4px;
    }

    .stt-lang-list::-webkit-scrollbar {
      width: 5px;
    }

    .stt-lang-list::-webkit-scrollbar-thumb {
      background: rgba(255, 255, 255, 0.2);
      border-radius: 999px;
    }

    .stt-lang-option {
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      padding: 5px 7px;
      border: none;
      border-radius: 5px;
      background: transparent;
      color: #e4e4e7;
      font-size: 12px;
      text-align: left;
      cursor: pointer;
    }

    .stt-lang-option:hover {
      background: rgba(96, 165, 250, 0.16);
      color: #ffffff;
    }

    .stt-lang-option.selected {
      color: #60a5fa;
      font-weight: 600;
    }

    .stt-lang-code {
      font-size: 10.5px;
      color: #71717a;
      flex-shrink: 0;
    }

    .stt-lang-empty {
      padding: 10px 8px;
      text-align: center;
      color: #71717a;
      font-size: 11.5px;
    }

    .stt-actions {
      display: flex;
      align-items: center;
      gap: 4px;
    }

    .stt-icon-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 26px;
      height: 26px;
      border-radius: 6px;
      border: none;
      background: transparent;
      color: #a1a1aa;
      cursor: pointer;
      transition: background 0.12s ease, color 0.12s ease;
    }

    .stt-icon-btn:hover {
      background: rgba(255, 255, 255, 0.1);
      color: #fafafa;
    }

    .stt-icon-btn.copied {
      color: #4ade80;
    }

    .stt-body {
      padding: 12px 14px;
      max-height: 240px;
      overflow-y: auto;
      white-space: pre-wrap;
      word-break: break-word;
      user-select: text;
    }

    .stt-body::-webkit-scrollbar {
      width: 6px;
    }

    .stt-body::-webkit-scrollbar-thumb {
      background: rgba(255, 255, 255, 0.2);
      border-radius: 999px;
    }

    .stt-loading {
      display: flex;
      align-items: center;
      gap: 8px;
      color: #a1a1aa;
      font-size: 13px;
    }

    .stt-spinner {
      width: 15px;
      height: 15px;
      border: 2px solid rgba(96, 165, 250, 0.25);
      border-top-color: #60a5fa;
      border-radius: 50%;
      animation: sttSpin 0.7s linear infinite;
    }

    @keyframes sttSpin {
      to {
        transform: rotate(360deg);
      }
    }

    .stt-error {
      color: #fca5a5;
      font-size: 13px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .stt-retry-btn {
      align-self: flex-start;
      padding: 4px 10px;
      border-radius: 6px;
      border: 1px solid rgba(252, 165, 165, 0.35);
      background: rgba(239, 68, 68, 0.12);
      color: #fecaca;
      font-size: 12px;
      cursor: pointer;
    }

    .stt-retry-btn:hover {
      background: rgba(239, 68, 68, 0.22);
    }

    @media (prefers-color-scheme: light) {
      .stt-btn {
        background: #ffffff;
        color: #18181b;
        border-color: rgba(0, 0, 0, 0.1);
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.14), 0 2px 6px rgba(0, 0, 0, 0.08);
      }
      .stt-btn:hover {
        background: #f4f4f5;
      }
      .stt-btn svg {
        color: #2563eb;
      }
      .stt-card {
        background: #ffffff;
        color: #18181b;
        border-color: rgba(0, 0, 0, 0.1);
        box-shadow: 0 16px 40px rgba(0, 0, 0, 0.16), 0 4px 12px rgba(0, 0, 0, 0.08);
      }
      .stt-header {
        background: #f4f4f5;
        border-bottom-color: rgba(0, 0, 0, 0.08);
      }
      .stt-lang-bar {
        color: #52525b;
      }
      .stt-badge {
        background: rgba(37, 99, 235, 0.1);
        color: #1d4ed8;
      }
      .stt-lang-trigger {
        background: #ffffff;
        color: #18181b;
        border-color: rgba(0, 0, 0, 0.14);
      }
      .stt-lang-dropdown {
        background: #ffffff;
        border-color: rgba(0, 0, 0, 0.12);
        box-shadow: 0 12px 28px rgba(0, 0, 0, 0.16);
      }
      .stt-lang-search-wrap {
        border-bottom-color: rgba(0, 0, 0, 0.08);
      }
      .stt-lang-search {
        background: #f4f4f5;
        color: #18181b;
        border-color: rgba(0, 0, 0, 0.12);
      }
      .stt-lang-option {
        color: #27272a;
      }
      .stt-lang-option:hover {
        background: rgba(37, 99, 235, 0.1);
        color: #18181b;
      }
      .stt-lang-option.selected {
        color: #2563eb;
      }
      .stt-icon-btn {
        color: #52525b;
      }
      .stt-icon-btn:hover {
        background: rgba(0, 0, 0, 0.06);
        color: #18181b;
      }
      .stt-body::-webkit-scrollbar-thumb {
        background: rgba(0, 0, 0, 0.18);
      }
      .stt-loading {
        color: #71717a;
      }
      .stt-error {
        color: #dc2626;
      }
      .stt-retry-btn {
        color: #b91c1c;
        border-color: rgba(220, 38, 38, 0.3);
        background: rgba(220, 38, 38, 0.08);
      }
    }
  `;

  const container = document.createElement('div');
  container.className = 'stt-container';
  container.style.display = 'none';

  shadow.appendChild(style);
  shadow.appendChild(container);
  document.documentElement.appendChild(host);

  function positionContainer(anchorRect) {
    if (!anchorRect) return;
    const margin = 10;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    // Measure current container size
    container.style.visibility = 'hidden';
    container.style.display = 'block';
    const box = container.getBoundingClientRect();

    let left = anchorRect.left + anchorRect.width / 2 - box.width / 2;
    left = Math.max(margin, Math.min(left, vw - box.width - margin));

    // Prefer above the selection; fall back to below if not enough space
    let top = anchorRect.top - box.height - 8;
    if (top < margin) {
      top = anchorRect.bottom + 8;
    }
    if (top + box.height > vh - margin) {
      top = Math.max(margin, vh - box.height - margin);
    }

    container.style.left = `${Math.round(left)}px`;
    container.style.top = `${Math.round(top)}px`;
    container.style.visibility = 'visible';
  }

  function hideTooltip() {
    state.mode = 'idle';
    state.requestId += 1;
    container.style.display = 'none';
    container.innerHTML = '';
  }

  function showTranslateButton(text, rect) {
    state.mode = 'button';
    state.selectedText = text;
    state.anchorRect = rect;

    container.innerHTML = '';
    const btn = document.createElement('button');
    btn.className = 'stt-btn';
    btn.type = 'button';
    btn.innerHTML = `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="m5 8 6 6"/>
        <path d="m4 14 6-6 2-3"/>
        <path d="M2 5h12"/>
        <path d="M7 2h1"/>
        <path d="m22 22-5-10-5 10"/>
        <path d="M14 18h6"/>
      </svg>
      <span>Translate</span>
    `;

    // Prevent clearing selection on mousedown
    btn.addEventListener('mousedown', (e) => {
      e.preventDefault();
      e.stopPropagation();
    });

    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      triggerTranslation();
    });

    container.appendChild(btn);
    positionContainer(rect);
  }

  function buildResultCard() {
    container.innerHTML = '';
    const card = document.createElement('div');
    card.className = 'stt-card';

    const header = document.createElement('div');
    header.className = 'stt-header';

    const langBar = document.createElement('div');
    langBar.className = 'stt-lang-bar';

    const sourceBadge = document.createElement('span');
    sourceBadge.className = 'stt-badge';
    sourceBadge.textContent = state.sourceLang === 'auto' ? 'Auto' : state.sourceLang;

    const arrow = document.createElement('span');
    arrow.textContent = '→';

    const targetPicker = document.createElement('div');
    targetPicker.className = 'stt-lang-picker';

    const targetTrigger = document.createElement('button');
    targetTrigger.type = 'button';
    targetTrigger.className = 'stt-lang-trigger';
    targetTrigger.title = 'Target language';

    const targetTriggerText = document.createElement('span');
    targetTriggerText.className = 'stt-lang-trigger-text';
    targetTriggerText.textContent = getLanguageLabel(state.targetLang);

    const chevron = document.createElement('span');
    chevron.textContent = '▾';
    chevron.style.fontSize = '10px';
    targetTrigger.append(targetTriggerText, chevron);

    const dropdown = document.createElement('div');
    dropdown.className = 'stt-lang-dropdown';

    const searchWrap = document.createElement('div');
    searchWrap.className = 'stt-lang-search-wrap';

    const searchInput = document.createElement('input');
    searchInput.type = 'text';
    searchInput.className = 'stt-lang-search';
    searchInput.placeholder = 'Search language...';
    searchWrap.appendChild(searchInput);

    const langList = document.createElement('div');
    langList.className = 'stt-lang-list';
    dropdown.append(searchWrap, langList);
    targetPicker.append(targetTrigger, dropdown);

    function renderLangOptions(query = '') {
      langList.innerHTML = '';
      const q = query.trim().toLowerCase();
      const filtered = q
        ? LANGUAGES.filter(
            (lang) =>
              lang.label.toLowerCase().includes(q) ||
              lang.code.toLowerCase().includes(q)
          )
        : LANGUAGES;

      if (filtered.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'stt-lang-empty';
        empty.textContent = 'No matching language';
        langList.appendChild(empty);
        return;
      }

      for (const lang of filtered) {
        const optBtn = document.createElement('button');
        optBtn.type = 'button';
        optBtn.className = 'stt-lang-option';
        if (lang.code === state.targetLang) {
          optBtn.classList.add('selected');
        }

        const labelSpan = document.createElement('span');
        labelSpan.textContent = lang.label;

        const codeSpan = document.createElement('span');
        codeSpan.className = 'stt-lang-code';
        codeSpan.textContent = lang.code;

        optBtn.append(labelSpan, codeSpan);
        optBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          state.targetLang = lang.code;
          targetTriggerText.textContent = lang.label;
          dropdown.classList.remove('open');
          targetTrigger.classList.remove('open');
          chrome.storage.sync.set({ targetLang: state.targetLang });
          triggerTranslation();
        });

        langList.appendChild(optBtn);
      }
    }

    targetTrigger.addEventListener('click', (e) => {
      e.stopPropagation();
      const willOpen = !dropdown.classList.contains('open');
      dropdown.classList.toggle('open', willOpen);
      targetTrigger.classList.toggle('open', willOpen);
      if (willOpen) {
        searchInput.value = '';
        renderLangOptions('');
        requestAnimationFrame(() => searchInput.focus());
      }
    });

    dropdown.addEventListener('click', (e) => e.stopPropagation());
    searchInput.addEventListener('input', () => {
      renderLangOptions(searchInput.value);
    });
    searchInput.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Escape') {
        dropdown.classList.remove('open');
        targetTrigger.classList.remove('open');
      } else if (e.key === 'Enter') {
        const firstOpt = langList.querySelector('.stt-lang-option');
        if (firstOpt) firstOpt.click();
      }
    });

    card.addEventListener('click', () => {
      dropdown.classList.remove('open');
      targetTrigger.classList.remove('open');
    });

    langBar.append(sourceBadge, arrow, targetPicker);

    const actions = document.createElement('div');
    actions.className = 'stt-actions';

    const copyBtn = document.createElement('button');
    copyBtn.className = 'stt-icon-btn';
    copyBtn.type = 'button';
    copyBtn.title = 'Copy translation';
    copyBtn.innerHTML = `
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>
        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
      </svg>
    `;

    const closeBtn = document.createElement('button');
    closeBtn.className = 'stt-icon-btn';
    closeBtn.type = 'button';
    closeBtn.title = 'Close (Esc)';
    closeBtn.innerHTML = `
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M18 6 6 18"/>
        <path d="m6 6 12 12"/>
      </svg>
    `;
    closeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      hideTooltip();
    });

    actions.append(copyBtn, closeBtn);
    header.append(langBar, actions);

    const body = document.createElement('div');
    body.className = 'stt-body';

    card.append(header, body);
    container.appendChild(card);

    return { sourceBadge, copyBtn, body };
  }

  function triggerTranslation() {
    if (!chrome.runtime?.id) return;

    state.mode = 'result';
    const currentReqId = ++state.requestId;
    const { sourceBadge, copyBtn, body } = buildResultCard();

    body.innerHTML = `
      <div class="stt-loading">
        <div class="stt-spinner"></div>
        <span>Translating...</span>
      </div>
    `;
    positionContainer(state.anchorRect);

    chrome.runtime.sendMessage(
      {
        type: 'TRANSLATE',
        text: state.selectedText,
        sourceLang: state.sourceLang,
        targetLang: state.targetLang,
      },
      (response) => {
        if (currentReqId !== state.requestId) return;

        if (chrome.runtime.lastError || !response?.ok) {
          const errMsg =
            chrome.runtime.lastError?.message ||
            response?.error ||
            'Unable to translate selected text.';
          body.innerHTML = '';
          const errBox = document.createElement('div');
          errBox.className = 'stt-error';

          const msg = document.createElement('span');
          msg.textContent = errMsg;

          const retry = document.createElement('button');
          retry.className = 'stt-retry-btn';
          retry.type = 'button';
          retry.textContent = 'Retry';
          retry.addEventListener('click', (e) => {
            e.stopPropagation();
            triggerTranslation();
          });

          errBox.append(msg, retry);
          body.appendChild(errBox);
          positionContainer(state.anchorRect);
          return;
        }

        if (response.detectedLang) {
          sourceBadge.textContent = response.detectedLang;
        }

        const translated = response.translatedText || '';
        body.textContent = translated;

        copyBtn.onclick = async (e) => {
          e.stopPropagation();
          try {
            await navigator.clipboard.writeText(translated);
            copyBtn.classList.add('copied');
            setTimeout(() => copyBtn.classList.remove('copied'), 1200);
          } catch {
            // Ignore clipboard permission errors
          }
        };

        positionContainer(state.anchorRect);
      }
    );
  }

  function getSelectionData() {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0 || selection.isCollapsed) {
      return null;
    }

    const text = selection.toString().trim();
    if (!text) return null;

    const range = selection.getRangeAt(0);
    const rect = range.getBoundingClientRect();
    if (!rect || (rect.width === 0 && rect.height === 0)) {
      return null;
    }

    return { text, rect };
  }

  function handleSelectionEnd(event) {
    if (!state.enabled) return;
    if (event.composedPath && event.composedPath().includes(host)) return;

    // Defer slightly so browser selection state settles
    setTimeout(() => {
      const data = getSelectionData();
      if (!data) {
        if (state.mode === 'button') hideTooltip();
        return;
      }
      showTranslateButton(data.text, data.rect);
    }, 10);
  }

  document.addEventListener('mouseup', handleSelectionEnd);
  document.addEventListener('keyup', (e) => {
    if (e.key === 'Escape') {
      hideTooltip();
      return;
    }
    if (e.shiftKey || e.key === 'Shift') {
      handleSelectionEnd(e);
    }
  });

  document.addEventListener('mousedown', (e) => {
    if (state.mode === 'idle') return;
    if (e.composedPath && e.composedPath().includes(host)) return;
    hideTooltip();
  });

  document.addEventListener('contextmenu', (e) => {
    state.lastContextMenuPos = {
      left: e.clientX,
      top: e.clientY,
      bottom: e.clientY,
      width: 0,
      height: 0,
    };
  });

  chrome.runtime.onMessage.addListener((message) => {
    if (message?.type !== 'SHOW_TRANSLATION_TOOLTIP') return;

    const data = getSelectionData();
    const text = (typeof message.text === 'string' && message.text.trim()) || data?.text || '';
    if (!text) return;

    const rect = data?.rect ||
      state.lastContextMenuPos || {
        left: window.innerWidth / 2,
        top: window.innerHeight / 3,
        bottom: window.innerHeight / 3,
        width: 0,
        height: 0,
      };

    state.selectedText = text;
    state.anchorRect = rect;
    triggerTranslation();
  });

  window.addEventListener(
    'scroll',
    () => {
      if (state.mode === 'button') {
        hideTooltip();
      }
    },
    { passive: true }
  );
})();
