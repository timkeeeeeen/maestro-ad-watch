# Compare LinkedIn and Meta ad examples in a spreadsheet

Pull a small sample from the [Maestro B2B Ad Library](https://maestrogtm.com/b2b-ad-library/) into Excel or Power BI. The [Power Query file](./Maestro.pq) asks for two HubSpot LinkedIn ads, then uses the next offset to fetch up to two more. You can change the company and platform and refresh without rewriting the query.

## Import the sample

1. Copy the contents of [Maestro.pq](./Maestro.pq).
2. In Excel or Power BI Desktop, create a blank Power Query. Open **Advanced Editor**, replace the query with the copied text and select **Done**.
3. If the host asks for credentials, choose **Anonymous** for `https://library.maestrogtm.com`. The public endpoint needs no API key. The company, network and page settings go to the library. Use public advertiser names.
4. Load the table. Look for six text columns and up to four rows. Open a URL to compare the original ad with its headline and format.
5. To compare platforms, duplicate the query, change `Network` to `"meta"` in the copy and refresh both tables.

Use the platform and ad ID together to identify a record. Two ads can reuse the same image. One ad can move between pages while a refresh runs, so the query removes repeated IDs. To keep a dated sample, save a separate copy before you refresh.

If the query returns no rows, check the advertiser name in the library. For page limits and filters, see the [public API guide](https://library.maestrogtm.com/agent-guide.md). The [Node.js example](../pipedream/) uses the same filters.

The query passed Microsoft’s syntax parser. We also checked both pages against the live API in Node.js. We have yet to run the query in Excel or Power BI.
