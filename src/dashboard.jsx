import {useState} from 'react';
import {createRoot} from 'react-dom/client';
import {useStore, Entry, send, isToday} from './ui';

function download(name, text) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text])); a.download = name; a.click();
}
const cell = v => { let s = String(v ?? ''); if (/^[=+\-@]/.test(s)) s = "'" + s; return `"${s.replaceAll('"', '""')}"`; };
const pairs = ws => ws.map(w => ({word: w.originalText, meaning: w.translatedText}));
const csv = ws => '\ufeff' + [['Word', 'Meaning'], ...pairs(ws).map(p => [p.word, p.meaning])].map(r => r.map(cell).join(',')).join('\r\n');

async function importJson(e, target) {
  try {
    const list = JSON.parse(await e.target.files[0].text());
    const language = new Intl.DisplayNames(['en'], {type: 'language'}).of(target);
    const words = list.map(w => ({sourceLanguage: 'Auto', targetLanguage: language, createdAt: new Date().toISOString(),
        sourceUrl: '', pageTitle: '', isFavorite: false, learningStatus: 'new', ...w,
        originalText: w.word ?? w.originalText, translatedText: w.meaning ?? w.translatedText, id: crypto.randomUUID()}))
      .filter(w => typeof w.originalText === 'string' && typeof w.translatedText === 'string');
    await send({type: 'import', words});
    alert(`Read ${words.length} entries. Existing words were kept as they are.`);
  } catch { alert('Choose a JSON file exported from this extension.'); }
  e.target.value = '';
}

function Review({words}) {
  const [id, setId] = useState(), [shown, show] = useState(false), [done, setDone] = useState([]);
  const due = words.filter(w => w.learningStatus !== 'known' && !done.includes(w.id))
    .sort((a, b) => (b.learningStatus === 'practice') - (a.learningStatus === 'practice'));
  const w = due.find(x => x.id === id) || due[0];
  if (!w) return <p className="py-10">Nothing left to review. New translations will appear here.</p>;
  const mark = async learningStatus => {
    show(false); setDone([...done, w.id]); setId();
    await send({type: 'patch', id: w.id, data: {learningStatus, reviewedAt: new Date().toISOString()}});
  };
  return <div className="text-center py-10">
    <button className="w-full !py-14" onClick={() => { setId(w.id); show(true); }}>
      <div className="head !text-4xl">{w.originalText}</div>
      <div className="text-2xl mt-4">{shown ? w.translatedText : <span className="mute">Show meaning</span>}</div>
    </button>
    {shown && <div className="flex gap-3 justify-center mt-4">
      <button onClick={() => mark('practice')}>Need practice</button><button onClick={() => mark('known')}>Known</button></div>}
  </div>;
}

function Dashboard() {
  const {words, settings, setting} = useStore();
  const [tab, setTab] = useState('words'), [q, setQ] = useState(''), [from, setFrom] = useState(''), [to, setTo] = useState('');
  const [old, setOld] = useState(false), [fav, setFav] = useState(false), [sel, setSel] = useState([]);
  const list = words.filter(w => (w.originalText + ' ' + w.translatedText).toLowerCase().includes(q.toLowerCase())
      && (!from || w.sourceLanguage === from) && (!to || w.targetLanguage === to) && (!fav || w.isFavorite))
    .sort((a, b) => (old ? 1 : -1) * a.createdAt.localeCompare(b.createdAt));
  const picked = list.filter(w => sel.includes(w.id)).map(w => w.id);
  const options = (field, value, set, title) => <select value={value} onChange={e => set(e.target.value)}>
    <option value="">{title}</option>{[...new Set(words.map(w => w[field]))].map(x => <option key={x}>{x}</option>)}</select>;
  const remove = ids => confirm(`Delete ${ids.length} saved word(s)?`) && send({type: 'remove', ids});
  const edit = w => {
    const originalText = prompt('Word or phrase', w.originalText)?.trim(); if (!originalText) return;
    const translatedText = prompt('Meaning', w.translatedText)?.trim(); if (!translatedText) return;
    send({type: 'patch', id: w.id, data: {originalText, translatedText}});
  };
  const count = f => words.filter(f).length;
  return <main className="max-w-3xl mx-auto p-6">
    <header className="flex flex-wrap gap-2 items-center mb-3">
      <h1 className="head !text-3xl mr-auto">Your vocabulary</h1>
      {['words', 'review'].map(t => <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>{t === 'words' ? 'Words' : 'Review'}</button>)}
      <button onClick={() => setting({theme: settings.theme === 'dark' ? 'light' : 'dark'})}>{settings.theme === 'dark' ? 'Light mode' : 'Dark mode'}</button>
    </header>
    <p className="mute mb-4">{words.length} total, {count(w => isToday(w.createdAt))} added today, {count(w => isToday(w.reviewedAt))} reviewed today, {count(w => w.learningStatus === 'known')} learned, {count(w => w.learningStatus === 'practice')} to revise</p>
    {tab === 'review' ? <Review words={words}/> : <>
      <div className="flex flex-wrap gap-2 mb-2">
        <input className="flex-1" placeholder="Search words and meanings" value={q} onChange={e => setQ(e.target.value)}/>
        {options('sourceLanguage', from, setFrom, 'Any source')}{options('targetLanguage', to, setTo, 'Any target')}
        <button onClick={() => setOld(!old)}>{old ? 'Oldest first' : 'Newest first'}</button>
        <button aria-pressed={fav} onClick={() => setFav(!fav)}>Favorites</button>
      </div>
      <div className="flex flex-wrap gap-2 items-center">
        <button onClick={() => setSel(picked.length === list.length ? [] : list.map(w => w.id))}>Select all</button>
        <button disabled={!picked.length} onClick={() => remove(picked)}>Delete selected ({picked.length})</button>
        <button onClick={() => download('vocabulary.csv', csv(words))}>Export CSV</button>
        <button onClick={() => download('vocabulary.json', JSON.stringify(pairs(words), null, 2))}>Export JSON</button>
        <label className="mute">Import JSON <input type="file" accept=".json" onChange={e => importJson(e, settings.target || 'si')}/></label>
        <label className="mute">Translate into <select value={settings.target || 'si'} onChange={e => setting({target: e.target.value})}>
          {[['si','Sinhala'],['ta','Tamil'],['en','English'],['hi','Hindi'],['ja','Japanese'],['fr','French']].map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></label>
      </div>
      <ul>{list.map(w => <Entry key={w.id} w={w}>
        <input type="checkbox" aria-label="Select" checked={sel.includes(w.id)} onChange={() => setSel(sel.includes(w.id) ? sel.filter(i => i !== w.id) : [...sel, w.id])}/>
        <div className="order-last flex gap-1">
          <button aria-label="Favorite" aria-pressed={w.isFavorite} onClick={() => send({type: 'patch', id: w.id, data: {isFavorite: !w.isFavorite}})}>{w.isFavorite ? '★' : '☆'}</button>
          <button onClick={() => edit(w)}>Edit</button><button onClick={() => remove([w.id])}>Delete</button>
          {/^(https?|file):/.test(w.sourceUrl) && <a className="mute self-center" href={w.sourceUrl} target="_blank" rel="noreferrer">Source</a>}
        </div>
      </Entry>)}</ul>
      {!list.length && <p className="mute py-8">No words match. Translate something or clear the filters.</p>}
    </>}
  </main>;
}
createRoot(document.getElementById('root')).render(<Dashboard/>);
