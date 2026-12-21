export function options(name, platform = 'linkedin', limit = 10) {
  const advertiser = String(name ?? '').trim();
  if (!advertiser || advertiser.length > 180) throw Error('Enter an advertiser name.');
  if (!['linkedin', 'meta'].includes(platform)) throw Error('Choose linkedin or meta.');
  if (!Number.isInteger(limit) || limit < 1 || limit > 50) throw Error('Choose a sample of 1 to 50 ads.');
  return {advertiser, platform, limit};
}

export async function capture(name, platform, limit, request = fetch) {
  const filter = options(name, platform, limit);
  const query = new URLSearchParams({...filter, sort: 'newest'});
  const response = await request('https://library.maestrogtm.com/api/v1/search?' + query, {
    signal: AbortSignal.timeout(20000), headers: {Accept: 'application/json'}
  });
  if (!response.ok) throw Error('Ad Library returned HTTP ' + response.status + '. Try again later.');
  const {items, total} = await response.json();
  if (!Array.isArray(items) || !Number.isInteger(total) || total < items.length ||
      items.length > filter.limit || (!items.length && total)) throw Error('Unexpected search response.');
  const ads = items.map(a => ({
    id: String(a.id ?? ''), headline: String(a.headline || '').trim(),
    format: String(a.format || ''), start: a.run?.start || '', end: a.run?.end || '',
    url: 'https://library.maestrogtm.com/ad/' + encodeURIComponent(a.id)
  }));
  return validate({version: 1, captured: new Date().toISOString(), filter, total, ads});
}

export function validate(data) {
  const {advertiser, platform, limit} = data?.filter || {};
  const filter = options(advertiser, platform, limit);
  const valid = data.version === 1 && Number.isFinite(Date.parse(data.captured)) &&
    Number.isInteger(data.total) && Array.isArray(data.ads) &&
    data.ads.length <= limit && data.total >= data.ads.length &&
    new Set(data.ads.map(a => a.id)).size === data.ads.length &&
    data.ads.every(a => ['id','headline','format','start','end','url'].every(k => typeof a[k] === 'string') &&
      (platform === 'meta' ? /^meta-[0-9]+$/ : /^[0-9]+$/).test(a.id) &&
      a.url === 'https://library.maestrogtm.com/ad/' + a.id);
  if (!valid) throw Error('Invalid snapshot. Use a saved Ad Watch JSON file.');
  return {...data, filter};
}

export function compare(before, after) {
  const a = validate(before), b = validate(after);
  if (JSON.stringify(a.filter) !== JSON.stringify(b.filter))
    throw Error('Choose the same advertiser, platform, and sample size for both snapshots.');
  if (Date.parse(a.captured) > Date.parse(b.captured)) throw Error('Put the older snapshot first.');
  const old = new Set(a.ads.map(x => x.id)), current = new Set(b.ads.map(x => x.id));
  return [
    ...b.ads.map(ad => ({...ad, status: old.has(ad.id) ? 'both' : 'added'})),
    ...a.ads.filter(ad => !current.has(ad.id)).map(ad => ({...ad, status: 'missing'}))
  ];
}

function cell(text) {
  const value = String(text ?? '');
  const guarded = /^[\s\u0000-\u001f]*[=+@-]|^[\t\r\n]/.test(value) ? "'" + value : value;
  return '"' + guarded.replaceAll('"', '""') + '"';
}
export function csv(rows) {
  const columns = ['status','id','headline','format','start','end','url'];
  return [columns.join(','), ...rows.map(row => columns.map(k => cell(row[k])).join(','))].join('\r\n') + '\r\n';
}
