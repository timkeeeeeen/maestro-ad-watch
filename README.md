# Maestro Ad Watch

Compare two samples of LinkedIn or Meta ads from the same company. Get the headlines, formats, observed dates, and a link to each ad in the [Maestro B2B Ad Library](https://maestrogtm.com/b2b-ad-library/).

[Open Ad Watch in your browser](https://timkeeeeeen.github.io/maestro-ad-watch/) or use the command line below. Neither requires an API key.

[Test the Chrome extension preview](https://timkeeeeeen.github.io/maestro-ad-watch/chrome-preview/) to save your last two samples locally and compare them without importing files.

## Check what changed this week

1. Search for an advertiser and save the results as a JSON file.
2. Next week, repeat the search with the same platform and sample size.
3. Compare the snapshots and open the ads marked **added**. Check the offer, creative, and landing page before you decide what to test.

| Status | Meaning |
| --- | --- |
| added | In the newer sample only |
| both | In both samples |
| missing | In the older sample only |

The comparison uses platform ad IDs. Two ads can share a creative. If an ID drops out of the newest 10 results, the advertiser may still be running that ad. Run length alone cannot tell you whether it brought in customers.

[Check date coverage with SQLite](https://timkeeeeeen.github.io/maestro-ad-watch/examples/date-coverage/). Eight fictional observations show how to count distinct ads and report a median when some dates are missing.

## Search from a script or spreadsheet

[Compare two advertisers in Excel](https://timkeeeeeen.github.io/maestro-ad-watch/worksheet/help.html) using the browser worksheet. Download the workbook and check one advertiser’s format totals at a time.

[Run the Pipedream SDK example locally](./examples/pipedream/) to inspect matching ads and page through results. Pipedream retired its hosted Workflows editor in December 2026.

[Load a sample into Excel or Power BI](./examples/power-query/) with Power Query. Compare the links and IDs with the results in your browser.

## Run locally

Use Node.js 20 or newer. No dependencies to install.

```sh
git clone https://github.com/timkeeeeeen/maestro-ad-watch.git
cd maestro-ad-watch
node --test test.js
node cli.js capture "HubSpot" linkedin 10 > first.json
```

Run the next two commands later, when you want to compare results.

```sh
node cli.js capture "HubSpot" linkedin 10 > second.json
node cli.js compare first.json second.json > changes.csv
```

Choose `linkedin` or `meta` and 1 to 50 results. Use the advertiser's exact name in the library. A capture sends these filters to the public [search API](https://library.maestrogtm.com/agent-guide.md). Comparison runs locally. The JSON files contain public ad details and your search parameters. Keep them out of version control.

## Use from JavaScript

```js
import {capture, compare, csv} from './watch.js';
import {readFile} from 'node:fs/promises';

const before = JSON.parse(await readFile('first.json', 'utf8'));
const now = await capture('HubSpot', 'linkedin', 10);
console.log(csv(compare(before, now).filter(row => row.status === 'added')));
```

[Maestro](https://maestrogtm.com/) maintains the library. For research in an AI assistant, see [the MCP setup instructions](https://maestrogtm.com/b2b-ad-library/connect/).

## Why did an ad disappear from my comparison?

A limited sample can change even if the advertiser is still running the ad. Check that both searches used the same company name, platform, and sample size. If the result still looks wrong, share the public ad IDs and search settings in [Ad Watch Discussions](https://github.com/timkeeeeeen/maestro-ad-watch/discussions). Leave private campaign exports out of the thread.
