import {useEffect, useState} from 'react';
import './style.css';
export function useStore() {
  const [s, set] = useState({words: [], settings: {}});
  useEffect(() => {
    const load = () => chrome.storage.local.get(['words', 'settings']).then(d =>
      set({words: d.words || [], settings: {enabled: true, target: 'si', theme: 'light', ...d.settings}}));
    load(); chrome.storage.onChanged.addListener(load);
    return () => chrome.storage.onChanged.removeListener(load);
  }, []);
  useEffect(() => { document.documentElement.dataset.theme = s.settings.theme; }, [s.settings.theme]);
  const setting = patch => chrome.storage.local.set({settings: {...s.settings, ...patch}});
  return {...s, setting};
}
export const send = async m => {
  const r = await chrome.runtime.sendMessage(m);
  if (!r?.ok) alert('Could not save: ' + (r?.error || 'no response'));
};
export const isToday = d => d && new Date(d).toDateString() === new Date().toDateString();
export function Entry({w, children}) {
  return <li className="entry">{children}<div className="flex-1 min-w-0">
    <div className="head">{w.originalText}</div><div>{w.translatedText}</div>
    <div className="mute">{w.sourceLanguage} to {w.targetLanguage}, {new Date(w.createdAt).toLocaleString()}, seen {w.timesSeen || 1}×</div>
  </div></li>;
}
