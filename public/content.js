// Translation detector. Google's page markup is not a public API: if capture stops, update these selectors.
const RESULT = 'span.ryNqvb, [jsname="W297wb"]';
let timer, pending = '', saved = '';
const names = new Intl.DisplayNames(['en'], {type: 'language'});
const label = code => { try { return names.of(code); } catch { return code; } };

function read() {
  const q = new URLSearchParams(location.search);
  const originalText = document.querySelector('textarea')?.value.trim();
  const translatedText = [...new Set([...document.querySelectorAll(RESULT)])]
    .map(e => e.textContent).join('').trim();
  // Skip empty results and long passages: this is a vocabulary list.
  if (!originalText || !translatedText || originalText.length > 200) return null;
  const sl = q.get('sl') || 'auto';
  const detected = [...document.querySelectorAll('[role="tab"][aria-selected="true"]')]
    .map(e => e.textContent.match(/^(.*?)\s*-\s*Detected/i)?.[1]).find(Boolean);
  return {originalText, translatedText,
    sourceLanguage: sl === 'auto' ? detected || 'Auto' : label(sl),
    targetLanguage: label(q.get('tl') || 'en')};
}

// Save only after the pair has stayed unchanged for 2 seconds, to skip half-typed words.
new MutationObserver(check).observe(document.body, {subtree: true, childList: true, characterData: true});
document.addEventListener('input', check, true);
function check() {
  const data = read(), sig = JSON.stringify(data);
  if (sig === pending) return;
  pending = sig; clearTimeout(timer);
  if (data && sig !== saved) timer = setTimeout(async () => {
    try {
      if ((await chrome.runtime.sendMessage({type: 'capture', data}))?.ok) saved = sig;
    } catch { /* extension was reloaded; refresh this tab */ }
  }, 2000);
}
check();
