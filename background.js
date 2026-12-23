const TRANSLATE_ENDPOINT = 'https://translate.brave.com/translate_a/t';
const API_KEY = 'qztbjzBqJueQZLFkwTTJrieu8Vw3789u';

const DEFAULT_SETTINGS = {
  enabled: true,
  sourceLang: 'auto',
  targetLang: 'id',
};

chrome.runtime.onInstalled.addListener(async () => {
  const existing = await chrome.storage.sync.get(Object.keys(DEFAULT_SETTINGS));
  const updates = {};
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    if (existing[key] === undefined) {
      updates[key] = value;
    }
  }
  if (Object.keys(updates).length > 0) {
    await chrome.storage.sync.set(updates);
  }

  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: 'select-to-translate-selection',
      title: 'Translate "%s"',
      contexts: ['selection'],
    });
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId !== 'select-to-translate-selection' || !tab?.id) {
    return;
  }

  const text = typeof info.selectionText === 'string' ? info.selectionText.trim() : '';
  if (!text) return;

  chrome.tabs
    .sendMessage(tab.id, {
      type: 'SHOW_TRANSLATION_TOOLTIP',
      text,
    })
    .catch(() => {
      // Ignore tabs where content scripts cannot run (e.g. chrome:// pages)
    });
});

/**
 * Normalizes the JSON response from translate.brave.com/translate_a/t.
 * Handles both ["translated"] and [["translated", "en"]] shapes.
 */
function parseTranslateResponse(data) {
  if (!Array.isArray(data) || data.length === 0) {
    throw new Error('Unexpected translation response format.');
  }

  let detectedLang = null;
  const parts = data.map((item) => {
    if (typeof item === 'string') {
      return item;
    }
    if (Array.isArray(item) && typeof item[0] === 'string') {
      if (!detectedLang && typeof item[1] === 'string') {
        detectedLang = item[1];
      }
      return item[0];
    }
    return '';
  });

  return {
    translatedText: parts.join('\n'),
    detectedLang,
  };
}

/**
 * Calls the Brave Translate API endpoint and returns the translated text.
 */
async function translateText({ text, sourceLang = 'auto', targetLang = 'id' }) {
  const params = new URLSearchParams({
    anno: '3',
    client: 'te_lib',
    format: 'text',
    v: '1.0',
    key: API_KEY,
    sl: sourceLang || 'auto',
    tl: targetLang || 'id',
  });

  const body = new URLSearchParams();
  body.append('q', text);

  const response = await fetch(`${TRANSLATE_ENDPOINT}?${params.toString()}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: body.toString(),
  });

  if (!response.ok) {
    throw new Error(`Translation request failed with status ${response.status}`);
  }

  const data = await response.json();
  return parseTranslateResponse(data);
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== 'TRANSLATE') {
    return false;
  }

  const text = typeof message.text === 'string' ? message.text.trim() : '';
  if (!text) {
    sendResponse({ ok: false, error: 'No text provided for translation.' });
    return false;
  }

  translateText({
    text,
    sourceLang: message.sourceLang,
    targetLang: message.targetLang,
  })
    .then((result) => {
      sendResponse({ ok: true, ...result });
    })
    .catch((err) => {
      sendResponse({
        ok: false,
        error: err instanceof Error ? err.message : 'Translation failed.',
      });
    });

  return true;
});
