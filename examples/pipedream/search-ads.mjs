import { axios, ConfigurationError } from "@pipedream/platform";

// Candidate for Connect. Public endpoint, no connected account required.
export default {
  key: "maestro_ad_library-search-ads",
  name: "Search Ads",
  version: "0.0.1",
  type: "action",
  ai: "optimized",
  annotations: {
    readOnlyHint: true,
    destructiveHint: false,
    openWorldHint: true,
  },
  description: "Find public LinkedIn and Meta ad examples by advertiser or keyword. Returns ad IDs and record links. [API guide](https://library.maestrogtm.com/agent-guide.md)",
  props: {
    keyword: {
      type: "string", label: "Keyword", optional: true,
      description: "Words in the ad copy, such as invoice. Supply a keyword, an advertiser, or both.",
    },
    advertiser: {
      type: "string", label: "Advertiser", optional: true,
      description: "Company to search for, such as HubSpot.",
    },
    platform: {
      type: "string", label: "Platform", optional: true,
      description: "Leave blank to search both platforms.",
      options: [{ label: "LinkedIn", value: "linkedin" }, { label: "Meta", value: "meta" }],
    },
    limit: {
      type: "integer", label: "Results per page", default: 10,
      description: "Number of ads to return, from 1 to 50.",
    },
    offset: {
      type: "integer", label: "Offset", default: 0,
      description: "Start with 0. For another page, use next_offset from the prior result. Stop when it is null.",
    },
  },
  async run({ $ }) {
    const q = this.keyword?.trim();
    const advertiser = this.advertiser?.trim();
    if (!q && !advertiser) throw new ConfigurationError("Enter a keyword or advertiser.");
    const { platform, limit = 10, offset = 0 } = this;
    if (platform && !["linkedin", "meta"].includes(platform)) throw new ConfigurationError("Choose LinkedIn or Meta.");
    if (!Number.isInteger(limit) || limit < 1 || limit > 50) throw new ConfigurationError("Limit must be an integer from 1 to 50.");
    if (!Number.isSafeInteger(offset) || offset < 0) throw new ConfigurationError("Offset must be a nonnegative integer.");
    const params = { sort: "newest", limit, offset };
    if (q) params.q = q;
    if (advertiser) params.advertiser = advertiser;
    if (platform) params.platform = platform;
    const page = await axios($, {
      baseURL: "https://library.maestrogtm.com/api/v1",
      url: "/search", params, timeout: 25000,
    });
    if (!Array.isArray(page?.items)) throw new Error("Expected an array of ads.");
    const items = page.items.map(({ id, advertiser, platform, headline, format, url }) => {
      if (id == null || !url) throw new Error("An ad is missing its ID or URL.");
      const key = String(id);
      if (!/^[A-Za-z0-9_-]+$/.test(key)) throw new Error("Invalid ad ID.");
      const direct = "https://maestrogtm.com/b2b-ad-library/ad/" + key;
      if (url !== "https://library.maestrogtm.com/ad/" + key && url !== direct) {
        throw new Error("Unexpected ad URL.");
      }
      return { id: key, advertiser, platform, headline, format, url: direct };
    });
    $.export("$summary", "Returned " + items.length + (items.length === 1 ? " ad." : " ads."));
    return { items, total: page.total, next_offset: page.next_offset ?? null };
  },
};
