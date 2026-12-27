// One writer (the service worker) plus a queue prevents lost updates between tabs.
let queue = Promise.resolve();
export const update = fn => {
  const run = queue.then(async () => {
    const {words = []} = await chrome.storage.local.get('words');
    await chrome.storage.local.set({words: fn(words)});
  });
  queue = run.catch(console.error);
  return run;
};
export const settings = async () => ({enabled: true, target: 'si',
  ...(await chrome.storage.local.get('settings')).settings});
export const key = w => `${w.originalText.trim().toLowerCase()}|${w.targetLanguage}`;
