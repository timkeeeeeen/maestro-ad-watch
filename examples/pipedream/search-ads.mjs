import {
  axios, ConfigurationError,
} from "@pipedream/platform";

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
  description: "Find public ads by advertiser, keyword, or ad ID. Returns ad IDs and record links. [API guide](https://library.maestrogtm.com/agent-guide.md)",
  props: {
    keyword: {
      type: "string",
      label: "Keyword",
      optional: true,
      description: "Enter up to 12 words or an ad ID. Numbers alone count as an ID. Punctuation separates words. Use public terms only.",
    },
    advertiser: {
      type: "string",
      label: "Advertiser",
      optional: true,
      description: "Enter a public company name such as HubSpot. Use up to 160 characters.",
    },
    platform: {
      type: "string",
      label: "Platform",
      optional: true,
      description: "Leave blank to search all platforms.",
      options: [
        {
          label: "LinkedIn",
          value: "linkedin",
        },
        {
          label: "Meta",
          value: "meta",
        },
        {
          label: "Google",
          value: "google",
        },
        {
          label: "TikTok",
          value: "tiktok",
        },
      ],
    },
    limit: {
      type: "integer",
      label: "Results per page",
      default: 10,
      description: "Number of ads to return, from 1 to 50.",
    },
    offset: {
      type: "integer",
      label: "Offset",
      default: 0,
      description: "Start with 0. For another page, use next_offset from the prior result. Stop when it is null.",
    },
  },
  async run({ $ }) {
    const text = (s, max, name) => {
      if (s == null) return "";
      if (typeof s !== "string" || /[\p{Cc}\u2028\u2029]/u.test(s)
        || /[\uD800-\uDFFF]/u.test(s) || s.trim().length > max) {
        throw new ConfigurationError(name + " must be one line of up to " + max + " characters. Some emoji count as two.");
      }
      return s.trim();
    };
    const q = text(this.keyword, 200, "Keyword");
    const advertiser = text(this.advertiser, 160, "Advertiser");
    if (!q && !advertiser) throw new ConfigurationError("Enter a keyword or advertiser.");
    const words = q.match(/[\p{L}\p{N}]+/gu) || [];
    if (q && (!words.length || words.length > 12)) {
      throw new ConfigurationError("Enter 1 to 12 words or an ad ID. Punctuation separates words.");
    }
    const byPlatform = {
      linkedin: /^\d+$/,
      meta: /^meta-\d+$/,
      google: /^google-[A-Za-z0-9]+$/,
      tiktok: /^tiktok-\d+$/,
    };
    const {
      platform, limit = 10, offset = 0,
    } = this;
    if (platform != null && platform !== "" && (typeof platform !== "string" || !Object.hasOwn(byPlatform, platform))) {
      throw new ConfigurationError("Choose LinkedIn, Meta, Google, or TikTok.");
    }
    const exact = Object.keys(byPlatform).find((k) => byPlatform[k].test(q));
    if (exact && platform && exact !== platform) throw new ConfigurationError("This ad ID belongs to another platform.");
    if (!Number.isInteger(limit) || limit < 1 || limit > 50) throw new ConfigurationError("Limit must be an integer from 1 to 50.");
    if (!Number.isSafeInteger(offset) || offset < 0 || offset > 1000000) {
      throw new ConfigurationError("Offset must be an integer from 0 to 1000000.");
    }
    const params = {
      sort: "newest",
      limit,
      offset,
    };
    if (q) params.q = q;
    if (advertiser) params.advertiser = advertiser;
    if (platform) params.platform = platform;
    const page = await axios($, {
      baseURL: "https://library.maestrogtm.com/api/v1",
      url: "/search",
      params,
      timeout: 25000,
      maxRedirects: 0,
    });
    if (page?.error || page?.success === false || !Array.isArray(page?.items)
      || page.items.length > limit || (offset === 0 && !page.items.length && page.total)) {
      throw new Error("Invalid ad search response.");
    }
    if (page.limit !== limit || page.offset !== offset || !Number.isSafeInteger(page.total)
      || page.total < page.items.length
      || (page.next_offset !== null && (page.next_offset !== offset + limit
        || !page.items.length || page.next_offset > 1000000))) {
      throw new Error("Unexpected pagination from Maestro Ad Library.");
    }
    const seen = new Set();
    const items = page.items.map((row) => {
      const {
        id, advertiser, platform: channel, headline, format, url,
      } = row || {};
      if (typeof id !== "string" || typeof channel !== "string" || !Object.hasOwn(byPlatform, channel)
        || !byPlatform[channel].test(id) || (platform && channel !== platform)
        || (exact && id !== q) || seen.has(id)) {
        throw new Error("Unexpected ad ID or platform.");
      }
      if (params.advertiser && advertiser !== params.advertiser) {
        throw new Error("Unexpected advertiser in search results.");
      }
      seen.add(id);
      if (typeof advertiser !== "string" || !advertiser.trim() || (headline != null && typeof headline !== "string")
        || (format != null && typeof format !== "string")) throw new Error("Unexpected ad metadata.");
      const direct = "https://maestrogtm.com/b2b-ad-library/ad/" + id;
      if (url !== "https://library.maestrogtm.com/ad/" + id && url !== direct) throw new Error("Unexpected ad URL.");
      return {
        id,
        advertiser,
        platform: channel,
        headline,
        format,
        url: direct,
      };
    });
    $.export("$summary", "Returned " + items.length + (items.length === 1
      ? " ad."
      : " ads."));
    return {
      items,
      total: page.total,
      total_capped: page.total_capped === true,
      next_offset: page.next_offset,
    };
  },
};
