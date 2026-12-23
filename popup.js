const enabledToggle = document.getElementById('enabledToggle');
const sourcePickerEl = document.getElementById('sourceLangPicker');
const targetPickerEl = document.getElementById('targetLangPicker');

const activePickers = [];

/**
 * Creates a searchable language dropdown inside the given container.
 */
function createSearchablePicker({ container, options, value, onChange }) {
  let currentValue = value;
  let isOpen = false;

  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.className = 'picker-trigger';

  const triggerLabel = document.createElement('span');
  triggerLabel.className = 'picker-trigger-label';

  const chevron = document.createElement('svg');
  chevron.setAttribute('width', '14');
  chevron.setAttribute('height', '14');
  chevron.setAttribute('viewBox', '0 0 24 24');
  chevron.setAttribute('fill', 'none');
  chevron.setAttribute('stroke', 'currentColor');
  chevron.setAttribute('stroke-width', '2');
  chevron.className = 'picker-chevron';
  chevron.innerHTML = '<path d="m6 9 6 6 6-6"/>';

  trigger.append(triggerLabel, chevron);

  const dropdown = document.createElement('div');
  dropdown.className = 'picker-dropdown';

  const searchWrap = document.createElement('div');
  searchWrap.className = 'picker-search-wrap';

  const searchInput = document.createElement('input');
  searchInput.type = 'text';
  searchInput.className = 'picker-search';
  searchInput.placeholder = 'Search language...';
  searchWrap.appendChild(searchInput);

  const list = document.createElement('div');
  list.className = 'picker-list';

  dropdown.append(searchWrap, list);
  container.append(trigger, dropdown);

  function updateTriggerLabel() {
    const match = options.find((opt) => opt.code === currentValue);
    triggerLabel.textContent = match ? match.label : currentValue;
  }

  function renderOptions(query = '') {
    list.innerHTML = '';
    const q = query.trim().toLowerCase();
    const filtered = q
      ? options.filter(
          (opt) =>
            opt.label.toLowerCase().includes(q) || opt.code.toLowerCase().includes(q)
        )
      : options;

    if (filtered.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'picker-empty';
      empty.textContent = 'No matching language';
      list.appendChild(empty);
      return;
    }

    for (const opt of filtered) {
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'picker-option';
      if (opt.code === currentValue) {
        item.classList.add('selected');
      }

      const name = document.createElement('span');
      name.textContent = opt.label;

      const code = document.createElement('span');
      code.className = 'picker-code';
      code.textContent = opt.code;

      item.append(name, code);
      item.addEventListener('click', () => {
        currentValue = opt.code;
        updateTriggerLabel();
        close();
        onChange(opt.code);
      });

      list.appendChild(item);
    }
  }

  function open() {
    for (const p of activePickers) {
      if (p !== api) p.close();
    }
    isOpen = true;
    trigger.classList.add('open');
    dropdown.classList.add('open');
    searchInput.value = '';
    renderOptions('');
    requestAnimationFrame(() => searchInput.focus());
  }

  function close() {
    if (!isOpen) return;
    isOpen = false;
    trigger.classList.remove('open');
    dropdown.classList.remove('open');
  }

  trigger.addEventListener('click', (e) => {
    e.stopPropagation();
    if (isOpen) {
      close();
    } else {
      open();
    }
  });

  dropdown.addEventListener('click', (e) => e.stopPropagation());

  searchInput.addEventListener('input', () => {
    renderOptions(searchInput.value);
  });

  searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      close();
      trigger.focus();
    } else if (e.key === 'Enter') {
      const firstOption = list.querySelector('.picker-option');
      if (firstOption) firstOption.click();
    }
  });

  updateTriggerLabel();

  const api = {
    setValue(newVal) {
      currentValue = newVal;
      updateTriggerLabel();
    },
    close,
  };
  activePickers.push(api);
  return api;
}

document.addEventListener('click', () => {
  for (const p of activePickers) p.close();
});

const sourceOptions = [{ code: 'auto', label: 'Auto-detect' }, ...globalThis.STT_LANGUAGES];
const targetOptions = [...globalThis.STT_LANGUAGES];

const sourcePicker = createSearchablePicker({
  container: sourcePickerEl,
  options: sourceOptions,
  value: 'auto',
  onChange: (code) => chrome.storage.sync.set({ sourceLang: code }),
});

const targetPicker = createSearchablePicker({
  container: targetPickerEl,
  options: targetOptions,
  value: 'id',
  onChange: (code) => chrome.storage.sync.set({ targetLang: code }),
});

chrome.storage.sync.get(['enabled', 'sourceLang', 'targetLang'], (res) => {
  enabledToggle.checked = res.enabled !== undefined ? Boolean(res.enabled) : true;
  sourcePicker.setValue(res.sourceLang || 'auto');
  targetPicker.setValue(res.targetLang || 'id');
});

enabledToggle.addEventListener('change', () => {
  chrome.storage.sync.set({ enabled: enabledToggle.checked });
});
