import {createRoot} from 'react-dom/client';
import {useStore, Entry, isToday} from './ui';
function Popup() {
  const {words, settings, setting} = useStore();
  return <main className="w-90 p-4">
    <label className="flex justify-between mb-3">Save automatically
      <input type="checkbox" checked={!!settings.enabled} onChange={e => setting({enabled: e.target.checked})}/></label>
    <p className="head">{words.filter(w => isToday(w.createdAt)).length} saved today, {words.length} in total</p>
    <ul>{[...words].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5).map(w => <Entry key={w.id} w={w}/>)}</ul>
    {!words.length && <p className="mute py-4">Translate a word on translate.google.com, or select text, right-click and choose “Translate and save”.</p>}
    <button className="w-full mt-3" onClick={() => chrome.runtime.openOptionsPage()}>Open vocabulary dashboard</button>
  </main>;
}
createRoot(document.getElementById('root')).render(<Popup/>);
