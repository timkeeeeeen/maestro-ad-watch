# Track an advertiser’s LinkedIn or Meta ads in Pipedream

Use a scheduled Node.js step to collect the latest ads from the [Maestro B2B Ad Library](https://maestrogtm.com/b2b-ad-library/). The search is public. You can run this example without a Maestro account or API key.

1. Add a weekly Schedule trigger to a Pipedream workflow.
2. Add a **Run Node.js code** step. Copy the contents of [search-ads.mjs](./search-ads.mjs) into the editor.
3. Set **Advertiser** to `HubSpot`, **Platform** to LinkedIn and **Results per page** to 10. Leave **Keyword** blank. Run a test.
4. Open a URL from the returned `items`. Each row includes the ad ID, advertiser, platform, headline, format and URL. Some ads have no headline.
5. To track new ads in a sheet, look up each row by platform and ad ID. Append a row only if the pair is new. Store IDs as text. Treat headlines and advertiser names as external text and write them as plain values so the sheet won’t run them as formulas.

To search across advertisers, clear **Advertiser** and use a phrase like `invoice` in **Keyword**. Try the same search on Meta to compare offers across platforms.

The step requests the newest results first. For another page, pass `next_offset` to **Offset** and keep the same filters. Stop at `null`. New ads can move older records between pages, so keep the ID check. An ad dropping out of the latest results doesn’t tell you whether the advertiser stopped running it.

This example uses the [public search API](https://library.maestrogtm.com/agent-guide.md). We tested its code in Node.js with the Pipedream SDK and live search results. Pipedream’s hosted editor and app registry integration remain untested.
