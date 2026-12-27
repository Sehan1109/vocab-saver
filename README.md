# Vocabulary Saver
1. `npm install && npm run build` (Node 18+)
2. chrome://extensions > Developer mode > Load unpacked > select `dist`
3. For PDFs on your computer, turn on "Allow access to file URLs" for the extension.

## Test checklist
- Type a word on translate.google.com, wait 2 s, check the popup.
- Right-click a selection on a website, an online PDF and a local PDF.
- Translate the same word twice: one entry, "seen 2×".
- Restart Chrome: words remain. Export, delete, import.
- Turn saving off: nothing new is saved.

Data stays in chrome.storage.local (about 10 MB). Uninstalling removes it, so export backups.
Selected text is sent to translate.google.com; avoid confidential documents.
