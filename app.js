import {capture, compare, csv, validate} from './watch.js';
const el = id => document.getElementById(id);
let previous, current, rows, revision = 0;
const describe = text => { el('message').textContent = text; };
function clear() {
  ++revision;
  el('results').hidden = true;
  el('submit').disabled = false;
  current = rows = undefined;
}
function download(content, type, extension) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([content], {type}));
  a.download = 'ad-watch-' + current.filter.platform + '-' + current.captured.replace(/[:.]/g,'-') + '.' + extension;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
el('save').onclick = () => download(JSON.stringify(current,null,2), 'application/json', 'json');
el('csv').onclick = () => download(csv(rows), 'text/csv;charset=utf-8', 'csv');
function reset() {
  clear();
  previous = undefined;
  el('file').value = '';
  el('reset').hidden = true;
  describe('Ready for a new search.');
}
el('reset').onclick = reset;
el('search').oninput = () => { clear(); describe(previous ? 'Keep all three settings the same to compare.' : 'Choose Find ads to load this search.'); };
el('file').onchange = async () => {
  const file = el('file').files[0];
  if (!file) return reset();
  clear();
  previous = undefined;
  el('reset').hidden = false;
  const check = revision;
  try {
    if (file.size > 2e6) throw Error();
    const input = validate(JSON.parse(await file.text()));
    if (check !== revision) return;
    const {advertiser,platform,limit} = input.filter;
    if (![10,25,50].includes(limit)) el('limit').add(new Option(limit + ' ads',String(limit)));
    el('brand').value = advertiser;
    el('platform').value = platform;
    el('limit').value = limit;
    previous = input;
    describe('Snapshot loaded from ' + new Date(input.captured).toLocaleString() + '. Choose Find ads to compare.');
  } catch {
    if (check === revision) {reset();describe('Choose a valid Ad Watch JSON snapshot under 2 MB.');}
  }
};
el('search').onsubmit = async e => {
  e.preventDefault();
  clear();
  const check = revision;
  el('submit').disabled = true;
  describe('Checking the Ad Library…');
  try {
    const data = await capture(el('brand').value,el('platform').value,Number(el('limit').value));
    if (check !== revision) return;
    current = data;
    rows = previous ? compare(previous, current) : current.ads.map(a => ({...a,status:'current'}));
    if (!rows.length) return describe('No results. Check the exact advertiser name or try the other platform.');
    describe(previous ? 'Added and missing refer to changes in the sample since ' + new Date(previous.captured).toLocaleString() + '.' : 'Save this snapshot to compare it with your next search.');
    el('count').textContent = previous ? ['added','both','missing'].map(k => rows.filter(r => r.status === k).length + ' ' + (k === 'both' ? 'in both' : k)).join(' · ') : data.ads.length + ' of ' + data.total.toLocaleString() + ' ads';
    el('list').replaceChildren(...rows.map(ad => {
      const item = document.createElement('li'), tag = document.createElement('small'), content = document.createElement('div');
      const link = document.createElement('a'), info = document.createElement('p');
      tag.className = tag.textContent = ad.status;
      link.href = ad.url;
      link.target = '_blank';
      link.rel = 'noopener';
      link.textContent = (ad.headline || 'Ad ' + ad.id) + ' ↗';
      info.textContent = [ad.format, ad.start && 'First seen ' + ad.start, ad.end && 'Last seen ' + ad.end].filter(Boolean).join(' · ');
      content.append(link,info);
      item.append(tag,content);
      return item;
    }));
    el('results').hidden = false;
  } catch(error) {
    if (check === revision) describe(error.message);
  } finally {
    if (check === revision) el('submit').disabled = false;
  }
};
