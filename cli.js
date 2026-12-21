#!/usr/bin/env node
import {readFile} from 'node:fs/promises';
import {capture, compare, csv} from './watch.js';
const help = `maestro-ad-watch capture "HubSpot" linkedin 10 > first.json
maestro-ad-watch capture "HubSpot" linkedin 10 > second.json
maestro-ad-watch compare first.json second.json > changes.csv
Choose linkedin or meta and a sample of 1 to 50. Defaults are linkedin and 10.`;
const [cmd, a, b, c, ...extra] = process.argv.slice(2);
try {
  if (!cmd || cmd === '--help') console.log(help);
  else if (cmd === 'capture' && !extra.length) {
    const data = await capture(a, b, c === undefined ? 10 : Number(c));
    if (!data.total) console.error('No matches. Check the advertiser name in the Maestro B2B Ad Library.');
    console.log(JSON.stringify(data, null, 2));
  } else if (cmd === 'compare' && a && b && !c) {
    const pair = await Promise.all([a,b].map(async file => JSON.parse(await readFile(file, 'utf8'))));
    process.stdout.write(csv(compare(...pair)));
  } else throw Error(help);
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
