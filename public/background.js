import {update, settings, key} from './storage.js';

chrome.runtime.onInstalled.addListener(() => chrome.contextMenus.create(
  {id: 'translate', title: 'Translate and save "%s"', contexts: ['selection']}));

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  const text = info.selectionText?.trim();
  if (!text) return;
  const {target} = await settings();
  const source = {id: tab.id, url: tab.url || info.pageUrl, title: tab.title || 'PDF document'};
  const where = {tabId: tab.id, frameIds: [info.frameId || 0]};
  try {
    // Chrome's PDF viewer cannot show a bubble, so it uses the small window below.
    const [{result: isPdf}] = await chrome.scripting.executeScript(
      {target: where, func: () => document.contentType === 'application/pdf'});
    if (isPdf || tab.id < 0) throw new Error('PDF');
    const show = async (message) => chrome.scripting.executeScript({target: where, func: bubble, args: [text, message]});
    await show('Translating…');
    try {
      // Unofficial Google endpoint: free and keyless, but may be rate limited or change.
      const res = await fetch('https://translate.googleapis.com/translate_a/single?' +
        new URLSearchParams({client: 'gtx', sl: 'auto', tl: target, dt: 't', q: text}));
      if (!res.ok) throw new Error(res.status);
      const json = await res.json();
      const translatedText = json[0].map(part => part[0]).join('').trim();
      await show(translatedText);
      const names = new Intl.DisplayNames(['en'], {type: 'language'});
      if (text.length <= 200) await capture({originalText: text, translatedText,
        sourceLanguage: names.of(json[2]), targetLanguage: names.of(target)}, source);
    } catch (e) {
      console.error(e);
      await show('Could not translate or save. Please try again.');
    }
  } catch {
    const win = await chrome.windows.create({url: 'about:blank', type: 'popup', width: 440, height: 620});
    const id = win.tabs[0].id;
    await chrome.storage.session.set({['p' + id]: {text, url: source.url, title: source.title}});
    await chrome.tabs.update(id, {url: 'https://translate.google.com/?' +
      new URLSearchParams({sl: 'auto', tl: target, text, op: 'translate'})});
  }
});

// Runs inside the web page, so it cannot use anything from outside its own body.
function bubble(original, translated) {
  let box = document.getElementById('vocab-saver-bubble');
  let pos = box && [box.style.left, box.style.top];
  box?.remove();
  if (!pos) {
    const sel = getSelection();
    const r = sel.rangeCount ? sel.getRangeAt(0).getBoundingClientRect() : {left: 20, bottom: 20};
    pos = [Math.max(8, Math.min(r.left, innerWidth - 340)) + 'px',
      Math.max(8, Math.min(r.bottom + 8, innerHeight - 180)) + 'px'];
  }
  box = document.createElement('div');
  box.id = 'vocab-saver-bubble';
  box.style.cssText = 'all:initial;position:fixed;z-index:2147483647;width:300px;max-height:240px;overflow:auto;padding:14px;border-radius:10px;background:#fff;color:#17213f;border:1px solid #d9e0ee;box-shadow:0 8px 28px #0004;font:16px system-ui,sans-serif';
  box.style.left = pos[0]; box.style.top = pos[1];
  const add = (tag, value, css) => {
    const el = document.createElement(tag);
    el.textContent = value; el.style.cssText = 'all:initial;display:block;font:inherit;color:inherit;' + css;
    box.append(el); return el;
  };
  add('button', '✕', 'float:right;cursor:pointer;padding:0 4px').onclick = () => box.remove();
  add('div', original.slice(0, 200), 'font-size:13px;color:#5d6783;margin-bottom:6px');
  add('div', translated, 'font-size:20px');
  document.documentElement.append(box);
}

const norm = s => s.replace(/\s+/g, ' ').trim();

async function capture(data, tab) {
  if (!(await settings()).enabled) return;
  const p = (await chrome.storage.session.get('p' + tab.id))['p' + tab.id];
  const from = p && norm(p.text) === norm(data.originalText) ? p : tab;
  const word = {...data, id: crypto.randomUUID(), sourceUrl: from.url, pageTitle: from.title,
    createdAt: new Date().toISOString(), isFavorite: false, learningStatus: 'new', timesSeen: 1};
  await update(words => {
    const old = words.find(w => key(w) === key(word));
    if (!old) return [word, ...words];
    return words.map(w => w === old ? {...w, timesSeen: (w.timesSeen || 1) + 1, lastSeenAt: word.createdAt} : w);
  });
}

chrome.runtime.onMessage.addListener((m, sender, reply) => {
  const jobs = {
    capture: () => capture(m.data, sender.tab),
    patch: () => update(ws => ws.map(w => w.id === m.id ? {...w, ...m.data} : w)),
    remove: () => update(ws => ws.filter(w => !m.ids.includes(w.id))),
    import: () => update(ws => {
      const seen = new Set(ws.map(key));
      return [...ws, ...m.words.filter(w => !seen.has(key(w)) && seen.add(key(w)))];
    })
  };
  if (!jobs[m.type]) return;
  jobs[m.type]().then(() => reply({ok: true}), e => reply({ok: false, error: e.message}));
  return true;
});
