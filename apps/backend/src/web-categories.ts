import type { WebCategory } from "@getkids/shared";

/**
 * Static category → domain map for the M7 web filter.
 *
 * The lists are intentionally small and **representative**, not
 * exhaustive — they exist so the parent UI has meaningful "categories"
 * to toggle and so the on-device DNS filter has a starting blocklist.
 *
 * Production deployments should swap this for a maintained third-party
 * list (CleanBrowsing, NextDNS, OISD, ShallaList, etc.) that is updated
 * out-of-band. The shape stays the same: `Record<WebCategory, string[]>`.
 *
 * Each entry is an apex domain. The on-device filter applies a suffix
 * match, so `pornhub.com` blocks `*.pornhub.com` as well.
 */
export const CATEGORY_DOMAINS: Record<WebCategory, string[]> = {
  adult: [
    "pornhub.com",
    "xvideos.com",
    "xnxx.com",
    "youporn.com",
    "redtube.com",
    "xhamster.com",
    "tnaflix.com",
    "spankbang.com",
    "stripchat.com",
    "chaturbate.com",
    "onlyfans.com",
    "fansly.com",
    "mym.fans",
    "redgifs.com",
    "rule34.xxx",
    "e621.net",
  ],
  gambling: [
    "bet365.com",
    "betfair.com",
    "pokerstars.com",
    "888casino.com",
    "williamhill.com",
    "draftkings.com",
    "fanduel.com",
    "ladbrokes.com",
    "betway.com",
    "unibet.com",
    "bovada.lv",
    "stake.com",
    "1xbet.com",
    "judisbola.com",
    "sbobet.com",
    "ibcbet.com",
  ],
  social: [
    "facebook.com",
    "instagram.com",
    "tiktok.com",
    "snapchat.com",
    "x.com",
    "twitter.com",
    "discord.com",
    "discord.gg",
    "reddit.com",
    "pinterest.com",
    "tumblr.com",
    "weibo.com",
    "vk.com",
    "telegram.org",
    "t.me",
    "threads.net",
    "bsky.app",
    "mastodon.social",
  ],
  gaming: [
    "roblox.com",
    "fortnite.com",
    "epicgames.com",
    "minecraft.net",
    "steamcommunity.com",
    "store.steampowered.com",
    "miniclip.com",
    "kongregate.com",
    "crazygames.com",
    "poki.com",
    "y8.com",
    "agar.io",
    "krunker.io",
    "shellshock.io",
    "geforce.com",
    "ea.com",
    "leagueoflegends.com",
  ],
  streaming: [
    "youtube.com",
    "netflix.com",
    "primevideo.com",
    "hulu.com",
    "disneyplus.com",
    "hbomax.com",
    "max.com",
    "twitch.tv",
    "kick.com",
    "iqiyi.com",
    "vidio.com",
    "viu.com",
    "vimeo.com",
    "dailymotion.com",
    "bilibili.com",
  ],
  news: [
    "cnn.com",
    "foxnews.com",
    "bbc.com",
    "bbc.co.uk",
    "nytimes.com",
    "reuters.com",
    "apnews.com",
    "kompas.com",
    "detik.com",
    "tribunnews.com",
    "tempo.co",
    "liputan6.com",
  ],
  drugs: [
    "leafly.com",
    "weedmaps.com",
    "high-supplies.com",
    "cocaine.org",
    "erowid.org",
    "bluelight.org",
    "shroomery.org",
  ],
  weapons: [
    "gunbroker.com",
    "budsgunshop.com",
    "armslist.com",
    "cabelas.com",
    "palmettostatearmory.com",
    "ar15.com",
  ],
  violence: [
    "liveleak.com",
    "bestgore.com",
    "documentingreality.com",
    "theync.com",
    "ogrish.com",
  ],
};

export function resolveBlockedDomains(opts: {
  webCategories: Record<string, boolean>;
  customBlocked: string[];
}): string[] {
  const set = new Set<string>(opts.customBlocked);
  for (const [cat, on] of Object.entries(opts.webCategories)) {
    if (!on) continue;
    const domains = CATEGORY_DOMAINS[cat as WebCategory];
    if (domains) {
      for (const d of domains) set.add(d);
    }
  }
  return Array.from(set).sort();
}

export function reasonForHost(
  host: string,
  opts: {
    webCategories: Record<string, boolean>;
    customBlocked: string[];
    customAllowed: string[];
  },
): string | null {
  // Allow rules win over block.
  if (matchAny(host, opts.customAllowed)) return null;
  if (matchAny(host, opts.customBlocked)) return "custom:blocklist";
  for (const [cat, on] of Object.entries(opts.webCategories)) {
    if (!on) continue;
    const domains = CATEGORY_DOMAINS[cat as WebCategory];
    if (!domains) continue;
    if (matchAny(host, domains)) return `category:${cat}`;
  }
  return null;
}

function matchAny(host: string, list: string[]): boolean {
  const h = host.toLowerCase();
  for (const rule of list) {
    const r = rule.toLowerCase();
    if (h === r || h.endsWith(`.${r}`)) return true;
  }
  return false;
}
