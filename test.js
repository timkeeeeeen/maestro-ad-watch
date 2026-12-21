import {test} from 'node:test';
import assert from 'node:assert/strict';
import {capture, compare, csv, validate} from './watch.js';
const example = (ids, platform='linkedin') => capture('Example', platform, 10, async url => {
  assert.equal(new URL(url).searchParams.get('sort'), 'newest');
  return Response.json({total: ids.length, items: ids.map(id => ({id, headline: 'Hello'}))});
});
test('compare different samples by ID', async () => {
  const result = compare(await example(['1','2']), await example(['3','2']));
  assert.deepEqual(result.map(r => r.status), ['added','both','missing']);
});
test('preserve long Meta IDs, handle empty results', async () => {
  const result = compare(await example([], 'meta'), await example(['meta-123456789012345678'], 'meta'));
  assert.equal(result[0].url,'https://library.maestrogtm.com/ad/meta-123456789012345678');
  assert.equal(result[0].end, '');
});
test('reject mismatched filters, unsafe links, and duplicate IDs', async () => {
  const a = await example(['1']), b = await example([], 'meta');
  assert.throws(() => compare(a,b), /same advertiser/);
  assert.throws(() => validate({...a, ads:[{...a.ads[0],url:'https://example.org/'}]}), /Invalid/);
  await assert.rejects(example(['1','1']), /Invalid/);
});
test('escape CSV quotes, newlines and spreadsheet formulas', () => {
  const out = csv([{headline:' =1+1', format:'a,"b"\nc'}]);
  assert.ok(out.includes("' =1+1"));
  assert.ok(out.includes('"a,""b""\nc"'));
});
test('stop on errors and invalid limits', async () => {
  await assert.rejects(capture('Example','meta',51), /1 to 50/);
  await assert.rejects(capture('Example','meta',10,async () => new Response(null,{status:429})), /429/);
});
