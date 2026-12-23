# Select to Translate

A lightweight Manifest V3 browser extension that translates selected text on any webpage using the **Brave Translate API** (`https://translate.brave.com/translate_a/t`) and displays the result in a floating tooltip.

## Features

- **Select-to-Translate Tooltip**: Highlight any text on a webpage to show a floating **Translate** button near the selection.
- **Floating Result Card**: Displays the translated text in a clean tooltip anchored to the selected text, with a quick target-language selector, **Copy** button, and **Close** (`Esc` or click outside) support.
- **Right-Click Context Menu**: Right-click any selected text and choose **Translate "..."** to open the translation tooltip directly (also works inside `<input>` and `<textarea>` fields).
- **Shadow DOM Isolation**: Tooltip styles are encapsulated in a Shadow DOM so host page styles never break the UI.
- **Automatic Light & Dark Theme**: Adapts to your system `prefers-color-scheme`.
- **Settings Popup**: Toggle the extension on/off and set default source and target languages via `chrome.storage.sync`.
- **CSP-Safe Requests**: Translation requests to the Brave Translate API (`https://translate.brave.com/translate_a/t`) are handled by the background service worker (`background.js`) so pages with strict Content Security Policies still work.

## Project Structure

```text
select-to-translate/
├── manifest.json   # Extension manifest (MV3)
├── languages.js    # Shared list of all supported languages
├── background.js   # Service worker handling API requests & context menu
├── content.js      # Selection listener and Shadow DOM tooltip UI
├── popup.html      # Extension popup markup
├── popup.css       # Extension popup styles
├── popup.js        # Extension popup settings & searchable language picker
└── icons/          # Extension icons (16px, 48px, 128px)
```

## Installation (Load Unpacked)

1. Open `chrome://extensions` (or `brave://extensions` / `edge://extensions`).
2. Enable **Developer mode** in the top-right corner.
3. Click **Load unpacked** and select the `select-to-translate` folder.

## Usage

- **Via Tooltip Button**: Highlight any text on a webpage, click **Translate**, and view the translation in the floating card.
- **Via Context Menu**: Highlight any text, right-click, and select **Translate "..."**.
- **Settings**: Click the extension icon in the browser toolbar to enable/disable the extension or change your default source and target languages.
