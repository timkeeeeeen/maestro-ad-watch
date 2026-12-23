# Search ads with the Pipedream SDK

[Pipedream retired Workflows on December 17, 2026](https://pipedream.com/docs/workflows.md). Connect remains available. The [Maestro Ad Library integration request](https://github.com/PipedreamHQ/pipedream/issues/22956) is open. This example runs locally while that request is under review. The Connect action key is provisional.

## Try a single search

Use the [Maestro B2B Ad Library](https://maestrogtm.com/b2b-ad-library/) without an account or API key.

```sh
curl -fsS 'https://library.maestrogtm.com/api/v1/search?q=invoice&limit=1'
```

## Run the component code locally

From the root of an Ad Watch checkout, use Node.js 20 or newer. The install below places the SDK in a temporary directory and leaves the checkout unchanged.

```sh
work=$(mktemp -d) || exit 1
cp examples/pipedream/search-ads.mjs "$work/"
(
  cd "$work" || exit 1
  npm install --prefix "$PWD" --no-save --ignore-scripts --no-fund --no-audit @pipedream/platform@3.4.0 || exit 1
  node --input-type=module <<'JS'
const { default: step } = await import('./search-ads.mjs')
const filters = { advertiser: 'HubSpot', platform: 'linkedin', limit: 2, offset: 0 }
const result = await step.run.call(filters, { $: { export() {} } })
console.log(JSON.stringify(result, null, 2))
JS
)
```

This test uses the SDK for a live HTTPS request. The local script prints the results and ignores the Pipedream summary. It doesn't test hosted execution or Connect authentication.

For a keyword search, replace `advertiser: 'HubSpot'` with `keyword: 'invoice'`. Choose `linkedin` or `meta`. For another page, pass the returned `next_offset` as `offset` and keep the other filters. Stop at `null`.

The advertiser filter is case sensitive. Use the name as it appears on the ad, such as `HubSpot`. If `total_capped` is true, the total is a lower bound. Use `next_offset` to check for another page. The action stops if a response contains a different advertiser or ad ID.

The action checks that each URL belongs to the returned ad ID and points you directly to its page on maestrogtm.com. Save each platform and ad ID pair once. Preserve IDs as text. If you copy the results into a spreadsheet, write the returned strings as plain values to prevent formula execution. Some ads lack headlines. An ad can move out of a sample when newer records arrive.

See the [public API guide](https://library.maestrogtm.com/agent-guide.md) for the search parameters.

For a spreadsheet, [import two pages of results with Power Query](../power-query/). The query uses the same HubSpot filters as this example.
