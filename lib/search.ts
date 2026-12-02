/**
 * Deterministic search shared by the website and the MCP server.
 * No LLM or embeddings: alias maps + keyword scoring only.
 */
import { getAllOpportunities } from "./opportunities";
import { CASH_NOTE, SURVIVOR_REFERRAL, opportunityUrl } from "./site";
import {
  DISASTERS,
  WAY_LABELS,
  type Disaster,
  type Opportunity,
  type WayToHelp,
} from "./types";

export type SearchInput = {
  query?: string;
  location?: string;
  waysToHelp?: WayToHelp[];
  disaster?: string;
  remoteOnly?: boolean;
  limit?: number;
};

/** How closely a listing matches the requested location. */
export type LocationMatch = "town" | "county" | "region" | "state" | null;

export type SearchHit = Opportunity & {
  url: string;
  locationMatch: LocationMatch;
  /** e.g. "Requires adults 18+" when the user mentioned a minor. */
  warnings?: string[];
};

export type SearchOutput = {
  results: SearchHit[];
  /** Number of matches before `limit` was applied. */
  total: number;
  /** Present when nothing matched, or the location is outside our coverage. */
  suggestion?: string;
  /** Non-local, remote-friendly options offered when the location has no listings. */
  alternatives?: SearchHit[];
  /** Set when the text reads like a survivor asking for aid: no listings are returned. */
  audience?: "survivor";
  interpreted: {
    location?: string;
    locationRecognized: boolean;
    /** "local" = a town or county was named; "region"/"state" = broader. */
    locationLevel: "local" | "region" | "state" | null;
    locationMatches: number | null;
    waysToHelp: WayToHelp[];
    disaster?: Disaster;
    remoteOnly: boolean;
    supplyIntent: boolean;
    minorMentioned: boolean;
    keywords: string[];
  };
};

export const DEFAULT_LIMIT = 10;
export const MAX_LIMIT = 20;

// ---------------------------------------------------------------------------
// Location aliases
// ---------------------------------------------------------------------------

const STATES: Record<string, string> = {
  alabama: "AL", alaska: "AK", arizona: "AZ", arkansas: "AR", california: "CA",
  colorado: "CO", connecticut: "CT", delaware: "DE", florida: "FL", georgia: "GA",
  hawaii: "HI", idaho: "ID", illinois: "IL", indiana: "IN", iowa: "IA", kansas: "KS",
  kentucky: "KY", louisiana: "LA", maine: "ME", maryland: "MD", massachusetts: "MA",
  michigan: "MI", minnesota: "MN", mississippi: "MS", missouri: "MO", montana: "MT",
  nebraska: "NE", nevada: "NV", "new hampshire": "NH", "new jersey": "NJ",
  "new mexico": "NM", "new york": "NY", "north carolina": "NC", "north dakota": "ND",
  ohio: "OH", oklahoma: "OK", oregon: "OR", pennsylvania: "PA", "rhode island": "RI",
  "south carolina": "SC", "south dakota": "SD", tennessee: "TN", texas: "TX", utah: "UT",
  vermont: "VT", virginia: "VA", washington: "WA", "west virginia": "WV",
  wisconsin: "WI", wyoming: "WY", "district of columbia": "DC",
};
const STATE_CODES = new Set(Object.values(STATES));
/** 2-letter codes that are also common English words; ignored inside free text. */
const AMBIGUOUS_CODES = new Set(["IN", "OR", "ME", "OK", "HI", "PA", "MA", "LA", "OH", "DE", "AL", "ID", "MI", "MO", "CO", "WA", "VA", "GA", "SC", "DC", "NE"]);

/** County names that are also common first/last names; only matched as "X County" in free text. */
const AMBIGUOUS_COUNTIES = new Set(["mitchell", "avery", "henderson", "rutherford", "mcdowell", "santa rosa"]);

type Place = { state: string; counties?: string[]; regions?: string[]; town?: string };

const WNC = "western nc";
const PANHANDLE = "florida panhandle";
const SAN_ANGELO = "san angelo";
const CONCHO = "concho valley";

/** Towns and regions → counties/regions used by our listings. */
const PLACES: Record<string, Place> = {
  asheville: { state: "NC", counties: ["Buncombe"], regions: [WNC] },
  "black mountain": { state: "NC", counties: ["Buncombe"], regions: [WNC], town: "black mountain" },
  swannanoa: { state: "NC", counties: ["Buncombe"], regions: [WNC], town: "swannanoa" },
  weaverville: { state: "NC", counties: ["Buncombe"], regions: [WNC] },
  hendersonville: { state: "NC", counties: ["Henderson"], regions: [WNC] },
  marion: { state: "NC", counties: ["McDowell"], regions: [WNC] },
  burnsville: { state: "NC", counties: ["Yancey"], regions: [WNC], town: "burnsville" },
  "spruce pine": { state: "NC", counties: ["Mitchell"], regions: [WNC], town: "spruce pine" },
  bakersville: { state: "NC", counties: ["Mitchell"], regions: [WNC], town: "bakersville" },
  boone: { state: "NC", counties: ["Watauga"], regions: [WNC] },
  "blowing rock": { state: "NC", counties: ["Watauga"], regions: [WNC] },
  newland: { state: "NC", counties: ["Avery"], regions: [WNC] },
  rutherfordton: { state: "NC", counties: ["Rutherford"], regions: [WNC] },
  "chimney rock": { state: "NC", counties: ["Rutherford"], regions: [WNC] },
  "lake lure": { state: "NC", counties: ["Rutherford"], regions: [WNC] },
  lansing: { state: "NC", counties: ["Ashe"], regions: [WNC] },
  "west jefferson": { state: "NC", counties: ["Ashe"], regions: [WNC] },
  "western north carolina": { state: "NC", regions: [WNC] },
  "western nc": { state: "NC", regions: [WNC] },
  wnc: { state: "NC", regions: [WNC] },
  "blue ridge": { state: "NC", regions: [WNC] },
  pensacola: { state: "FL", counties: ["Escambia"], regions: [PANHANDLE] },
  "gulf breeze": { state: "FL", counties: ["Santa Rosa"], regions: [PANHANDLE] },
  milton: { state: "FL", counties: ["Santa Rosa"], regions: [PANHANDLE] },
  navarre: { state: "FL", counties: ["Santa Rosa"], regions: [PANHANDLE] },
  "florida panhandle": { state: "FL", regions: [PANHANDLE] },
  panhandle: { state: "FL", regions: [PANHANDLE] },
  "san angelo": { state: "TX", regions: [SAN_ANGELO] },
  "concho valley": { state: "TX", regions: [CONCHO] },
  "tom green": { state: "TX", regions: [SAN_ANGELO] },
};

function countyIndex(): Map<string, string> {
  // county name (lowercase) → state, from the data itself
  const m = new Map<string, string>();
  for (const o of getAllOpportunities()) for (const c of o.counties) m.set(c.toLowerCase(), o.state);
  return m;
}

/** Human label for the region a listing is in, e.g. "western NC". */
export function regionLabel(o: Pick<Opportunity, "state">): string {
  if (o.state === "NC") return "western NC";
  if (o.state === "FL") return "the Florida Panhandle";
  if (o.state === "TX") return "the San Angelo area";
  return o.state;
}

function listingRegions(o: Opportunity): string[] {
  if (o.state === "NC") return [WNC];
  if (o.state === "FL") return [PANHANDLE];
  if (o.state === "TX") return [SAN_ANGELO, CONCHO];
  return [];
}

type ParsedLocation = {
  raw: string;
  states: Set<string>;
  counties: Set<string>; // lowercase
  regions: Set<string>;
  towns: Set<string>; // lowercase, matched against `area`
  specific: boolean; // has town/county/region (not just a state)
  recognized: boolean;
  /** phrases consumed from the text (lowercase) */
  consumed: string[];
};

function emptyLocation(raw: string): ParsedLocation {
  return { raw, states: new Set(), counties: new Set(), regions: new Set(), towns: new Set(), specific: false, recognized: false, consumed: [] };
}

function hasPhrase(text: string, phrase: string): boolean {
  return new RegExp(`(^|[^a-z])${phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z]|$)`).test(text);
}

/**
 * Parse a location from text. `strictCodes` = only accept uppercase,
 * non-ambiguous 2-letter state codes (used for free-text queries).
 */
function parseLocation(text: string, strictCodes: boolean): ParsedLocation {
  const loc = emptyLocation(text.trim());
  const lower = ` ${text.toLowerCase().replace(/[’']/g, "'")} `;

  // Longest phrases first so "west jefferson" wins over shorter matches.
  const placeKeys = Object.keys(PLACES).sort((a, b) => b.length - a.length);
  for (const key of placeKeys) {
    if (!hasPhrase(lower, key)) continue;
    const p = PLACES[key];
    loc.states.add(p.state);
    p.counties?.forEach((c) => loc.counties.add(c.toLowerCase()));
    p.regions?.forEach((r) => loc.regions.add(r));
    if (p.town) loc.towns.add(p.town);
    loc.specific = true;
    loc.consumed.push(key);
  }
  for (const [county, state] of countyIndex()) {
    if (hasPhrase(lower, `${county} county`) || hasPhrase(lower, `${county} co`) || ((!strictCodes || !AMBIGUOUS_COUNTIES.has(county)) && hasPhrase(lower, county))) {
      loc.counties.add(county);
      loc.states.add(state);
      loc.specific = true;
      loc.consumed.push(`${county} county`, `${county} co`, county);
    }
  }
  for (const [name, code] of Object.entries(STATES)) {
    if (hasPhrase(lower, name)) {
      // "west virginia" also contains "virginia"; skip the shorter one
      if (name === "virginia" && hasPhrase(lower, "west virginia")) continue;
      loc.states.add(code);
      loc.consumed.push(name);
    }
  }
  const codeMatches = strictCodes ? text.match(/\b[A-Z]{2}\b/g) ?? [] : text.toUpperCase().match(/\b[A-Z]{2}\b/g) ?? [];
  for (const code of codeMatches) {
    if (!STATE_CODES.has(code)) continue;
    if (strictCodes && AMBIGUOUS_CODES.has(code)) continue;
    loc.states.add(code);
    loc.consumed.push(code.toLowerCase());
  }
  loc.recognized = loc.states.size > 0 || loc.specific;
  return loc;
}

/** Location score for one listing: 4 = named town, 3 = county, 2 = region, 1 = state only, 0 = no match. */
function locationScore(o: Opportunity, loc: ParsedLocation): number {
  const area = o.area.toLowerCase();
  if (loc.specific) {
    for (const t of loc.towns) if (area.includes(t)) return 4;
    if (o.counties.some((c) => loc.counties.has(c.toLowerCase()))) return 3;
    if (listingRegions(o).some((r) => loc.regions.has(r))) return 2;
    return 0;
  }
  return loc.states.has(o.state) ? 1 : 0;
}

// ---------------------------------------------------------------------------
// Keyword vocabulary
// ---------------------------------------------------------------------------

const STOPWORDS = new Set(
  `i im i'm i'd ive i've a an the and or to of for in on at near around with my me we our us you your can could
  how what where who which want wanted like would will help helping helped ways way disaster disasters relief recovery
  hurricane hurricanes storm storms free week weeks next month months day days time only are there is any do does
  from it its this that be am have has had some roles role opportunities opportunity need needed needs after area
  areas local nearby people someone get involved out about find looking interested also just so but if then than
  please thanks thank know good best right now currently into able something anything things thing other others
  lot lots much many more most very really give wants wanting willing ready spare weekend weekends today
  tomorrow soon still even few couple year years yr yrs old`.split(/\s+/).filter(Boolean),
);

const WAY_WORDS: Record<string, WayToHelp | "volunteer"> = {
  donate: "donate_money", donation: "donate_money", donations: "donate_money", donating: "donate_money",
  money: "donate_money", cash: "donate_money", fund: "donate_money", funds: "donate_money",
  financial: "donate_money", financially: "donate_money", contribute: "donate_money", dollars: "donate_money",
  supplies: "donate_supplies", supply: "donate_supplies", goods: "donate_supplies", items: "donate_supplies",
  clothes: "donate_supplies", clothing: "donate_supplies", ship: "donate_supplies", shipping: "donate_supplies",
  remote: "volunteer_remote", remotely: "volunteer_remote", online: "volunteer_remote",
  virtual: "volunteer_remote", virtually: "volunteer_remote",
  skill: "offer_skills", skills: "offer_skills", skilled: "offer_skills", professional: "offer_skills",
  expertise: "offer_skills",
  onsite: "volunteer_onsite", "on-site": "volunteer_onsite", "in-person": "volunteer_onsite",
  travel: "volunteer_onsite",
  volunteer: "volunteer", volunteers: "volunteer", volunteering: "volunteer",
};

const CONSTRUCTION = ["construction", "rebuild", "skilled trades"];
const CLEANUP = ["debris", "cleanup", "tree removal"];
const SORTING = ["warehouse", "sorting", "logistics"];

const SKILL_WORDS: Record<string, string[]> = {
  contractor: CONSTRUCTION, contractors: CONSTRUCTION, carpenter: CONSTRUCTION, carpenters: CONSTRUCTION,
  carpentry: CONSTRUCTION, construction: CONSTRUCTION, builder: CONSTRUCTION, builders: CONSTRUCTION,
  building: CONSTRUCTION, build: CONSTRUCTION, rebuild: CONSTRUCTION, rebuilding: CONSTRUCTION,
  roofer: CONSTRUCTION, roofing: CONSTRUCTION, electrician: CONSTRUCTION, plumber: CONSTRUCTION,
  plumbing: CONSTRUCTION, drywall: CONSTRUCTION, framing: CONSTRUCTION, handyman: CONSTRUCTION,
  trades: CONSTRUCTION, tradesperson: CONSTRUCTION, homes: CONSTRUCTION, house: CONSTRUCTION,
  houses: CONSTRUCTION,
  debris: CLEANUP, cleanup: CLEANUP, clean: CLEANUP, chainsaw: CLEANUP, sawyer: CLEANUP, tree: CLEANUP,
  trees: CLEANUP, muck: CLEANUP, mucking: CLEANUP,
  warehouse: SORTING, sorting: SORTING, sort: SORTING, logistics: SORTING, inventory: SORTING,
  phone: ["phone"], phones: ["phone"], calls: ["phone"], call: ["phone"], calling: ["phone"],
  hotline: ["phone"], "data entry": ["data entry"],
  weatherize: ["weatherizing"], weatherizing: ["weatherizing"], weatherization: ["weatherizing"],
  insulation: ["weatherizing"], skirting: ["weatherizing"], winter: ["weatherizing"],
  alert: ["alerts"], alerts: ["alerts"], signup: ["signup"],
  team: ["teams", "groups"], teams: ["teams", "groups"], group: ["teams", "groups"], groups: ["teams", "groups"],
  mission: ["mission trip"], missions: ["mission trip"],
};

const DISASTER_WORDS: Record<string, Disaster> = {
  helene: "Hurricane Helene",
  isaias: "Hurricane Isaias",
  flood: "Texas floods (San Angelo)",
  floods: "Texas floods (San Angelo)",
  flooding: "Texas floods (San Angelo)",
};

export function normalizeDisaster(input?: string): Disaster | undefined {
  if (!input) return undefined;
  const s = input.toLowerCase();
  if (s.includes("helene")) return "Hurricane Helene";
  if (s.includes("isaias")) return "Hurricane Isaias";
  if (s.includes("texas") || s.includes("flood") || s.includes("san angelo")) return "Texas floods (San Angelo)";
  return DISASTERS.find((d) => d.toLowerCase() === s);
}

function haystack(o: Opportunity): string {
  return [o.title, o.organization, o.summary, o.area, o.counties.join(" "), o.tags.join(" "), o.disaster, o.requirements.join(" ")]
    .join(" ")
    .toLowerCase();
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[’']/g, "'")
    .replace(/in person/g, "in-person")
    .replace(/on site/g, "onsite")
    .replace(/sign up/g, "signup")
    .split(/[^a-z0-9'\-]+/)
    .map((t) => t.replace(/^'+|'+$/g, ""))
    .filter((t) => t.length > 1 && !STOPWORDS.has(t));
}

// ---------------------------------------------------------------------------
// Intent detection (deterministic regexes)
// ---------------------------------------------------------------------------

/** Remote intent: becomes a hard remote-friendly filter. */
const REMOTE_INTENT = /\b(?:remote|remotely|from home|online|virtual|virtually|can'?t travel|cannot travel|unable to travel)\b/g;

/** First-person survivor phrasing. These users are referred to 211 / FEMA, not shown helper listings. */
const SURVIVOR_PATTERNS: RegExp[] = [
  /\bi\s+(?:really\s+)?need\s+help\b(?!\s+(?:finding|choosing|deciding|figuring|picking|to\s+(?:find|choose|decide|pick)))/,
  /\b(?:i|we)\s+(?:really\s+)?need\s+(?:assistance|aid|food|shelter|housing|water|money|a place to stay|somewhere to stay)\b/,
  /(?<!\b(?:they|people|survivors|families|who|others|folks|residents|victims|neighbors)\s)\bneed\s+(?:food|shelter|housing|emergency housing)\b/,
  /\blost\s+(?:my|our)\s+(?:home|house|apartment|trailer|car|belongings|everything|job)\b/,
  /\b(?:i|we)\s+(?:was|were|got|have been|am|are)\s+(?:affected|impacted|displaced|flooded|evacuated)\b/,
  /\b(?:my|our)\s+(?:home|house|apartment)\s+(?:was|got|is)\s+(?:destroyed|flooded|damaged)\b/,
  /\bfema\s+(?:assistance|aid|help|application|claim|grant)\b/,
  /\bapply\s+(?:for|to|with)\s+fema\b/,
  /\bwhere\s+can\s+i\s+get\b/,
];

export function isSurvivorQuery(text: string): boolean {
  const t = text.toLowerCase().replace(/[’']/g, "'");
  return SURVIVOR_PATTERNS.some((re) => re.test(t));
}

/** Words that are never place names in the "in/near X" fallback. */
const NON_PLACE = new Set([
  ...Object.keys({ helene: 1, isaias: 1, flood: 1, floods: 1, flooding: 1, hurricane: 1, storm: 1 }),
  "january", "february", "march", "april", "may", "june", "july", "august", "september", "october",
  "november", "december", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday",
]);

/** Giving physical goods: a giving verb followed by a goods noun. */
const SUPPLY_INTENT =
  /\b(?:send|ship|mail|donate|give|bring|drop off|collect|deliver)\b[^.?!]*\b(?:clothes|clothing|water|food|blankets?|diapers|supplies|goods|items|canned|toiletries|hygiene)\b/;
const SUPPLY_WORDS_RE =
  /\b(?:send|ship|shipping|mail|donate|give|bring|drop off|collect|deliver|clothes|clothing|water|food|blankets?|diapers|supplies|goods|items|canned|toiletries|hygiene)\b/gi;

/** Mentions of someone under 18. */
const MINOR_RE =
  /\b(?:(?:1[0-7]|[1-9])\s*-?\s*(?:years?|yrs?|yo)(?:\s*-?\s*old)?|aged?\s+(?:1[0-7]|[1-9])|teens?|teenagers?|kids?|child|children|minors?|my\s+(?:son|daughter)|high\s+school(?:ers?)?|youth\s+group)\b/i;
const ADULT_ONLY = /18\s*\+|adults?\s+only|18\s+or\s+older|age\s+18/i;

/** Extra words that follow "in/near/from" but are not places. */
const NOT_A_PLACE = new Set([
  "person", "general", "particular", "order", "addition", "case", "mind", "touch", "advance", "kind", "return",
  "charge", "line", "need", "nursing", "medicine", "law", "accounting", "tech", "education", "teaching",
  "healthcare", "logistics", "the", "a", "an", "my", "our", "your", "this", "that", "any", "some",
]);

function isNonPlaceWord(w: string): boolean {
  return (
    STOPWORDS.has(w) || NON_PLACE.has(w) || NOT_A_PLACE.has(w) || Boolean(WAY_WORDS[w]) ||
    Boolean(SKILL_WORDS[w]) || Boolean(DISASTER_WORDS[w]) || /^\d/.test(w)
  );
}

/**
 * Unknown place after "in / near / around / from", any case: "lawyer in queens",
 * "volunteer in Brooklyn, NY" → "Brooklyn, NY". Returns null if none.
 */
function unknownPlace(text: string): string | null {
  const re = /\b(?:in|near|around|from)\s+([a-z][\w'.-]*(?:\s+[a-z][\w'.-]*){0,2})(\s*,\s*[a-z]{2}\b)?/gi;
  for (const m of text.matchAll(re)) {
    const words = m[1].split(/\s+/);
    const kept: string[] = [];
    for (const w of words) {
      const lw = w.toLowerCase().replace(/[.,']+$/, "");
      if (isNonPlaceWord(lw) || PLACES[lw] || STATES[lw]) break;
      kept.push(w.replace(/[.,]+$/, ""));
    }
    if (!kept.length) continue;
    const code = m[2]?.replace(/[\s,]/g, "").toUpperCase();
    const suffix = code && kept.length === words.length && STATE_CODES.has(code) ? `, ${code}` : "";
    return kept.join(" ") + suffix;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Search
// ---------------------------------------------------------------------------

export function searchOpportunities(input: SearchInput, opts: { ref?: string } = {}): SearchOutput {
  const all = getAllOpportunities();
  const limit = Math.max(1, Math.min(MAX_LIMIT, Math.floor(input.limit ?? DEFAULT_LIMIT)));
  let ways = (input.waysToHelp ?? []).filter(Boolean);
  let disaster = normalizeDisaster(input.disaster);
  let remoteOnly = Boolean(input.remoteOnly);
  let query = (input.query ?? "").trim();

  // ---- survivors seeking aid are referred out, never shown helper listings
  if (query && isSurvivorQuery(query)) {
    return {
      results: [],
      total: 0,
      audience: "survivor",
      suggestion: SURVIVOR_REFERRAL,
      interpreted: {
        location: input.location?.trim() || undefined,
        locationRecognized: false,
        locationLevel: null,
        locationMatches: null,
        waysToHelp: ways,
        disaster,
        remoteOnly,
        supplyIntent: false,
        minorMentioned: false,
        keywords: [],
      },
    };
  }

  // ---- remote intent in free text → hard remote-friendly filter
  const lowerQuery = query.toLowerCase().replace(/[’']/g, "'");
  if (REMOTE_INTENT.test(lowerQuery)) {
    remoteOnly = true;
    query = lowerQuery.replace(REMOTE_INTENT, " ");
  }
  REMOTE_INTENT.lastIndex = 0;

  // ---- a disaster named in free text → hard filter (unless given explicitly)
  if (!disaster && query) {
    const named = new Set<Disaster>();
    for (const t of tokenize(query)) if (DISASTER_WORDS[t]) named.add(DISASTER_WORDS[t]);
    if (/\bsan angelo\b|\btexas floods?\b/i.test(query)) named.add("Texas floods (San Angelo)");
    if (named.size === 1) disaster = [...named][0];
  }

  // ---- giving physical goods ("send clothes and water") → donate-supplies intent
  let supplyIntent = false;
  if (query && !ways.length && SUPPLY_INTENT.test(query.toLowerCase())) {
    supplyIntent = true;
    ways = ["donate_supplies"];
    query = query.replace(SUPPLY_WORDS_RE, " ");
  }

  // ---- a minor mentioned ("my 15 year old") → flag 18+ listings, never drop them
  const minorMentioned = Boolean(query) && MINOR_RE.test(query);
  if (minorMentioned) query = query.replace(new RegExp(MINOR_RE.source, "gi"), " ");

  // ---- location: explicit field, or extracted from the free-text query
  let loc: ParsedLocation | null = null;
  if (input.location?.trim()) {
    loc = parseLocation(input.location, false);
    loc.raw = input.location.trim();
  } else if (query) {
    const fromQuery = parseLocation(query, true);
    const unknown = unknownPlace(query);
    if (fromQuery.specific) {
      loc = fromQuery;
      loc.raw = originalSlice(query, fromQuery.consumed[0]);
    } else if (fromQuery.recognized) {
      // Only a state was recognised. Keep "Brooklyn, NY" whole if a town precedes it.
      loc = fromQuery;
      loc.raw = unknown && /, [A-Z]{2}$/.test(unknown) ? unknown : originalSlice(query, fromQuery.consumed[0]);
    } else if (unknown) {
      loc = emptyLocation(unknown);
    }
    if (loc) {
      let q = ` ${query.toLowerCase()} `;
      const phrases = [...loc.consumed];
      if (unknown) phrases.push(unknown.toLowerCase().replace(/, [a-z]{2}$/, ""));
      for (const phrase of phrases) q = q.replace(new RegExp(`(^|[^a-z])${escapeRe(phrase)}([^a-z]|$)`, "g"), " ");
      query = q;
    }
  }
  const locationLevel: SearchOutput["interpreted"]["locationLevel"] = !loc
    ? null
    : loc.counties.size || loc.towns.size || (!loc.recognized && loc.raw)
      ? "local"
      : loc.specific
        ? "region"
        : "state";

  // ---- keywords
  const tokens = tokenize(query);
  const keywords = [...new Set(tokens)];

  // ---- hard filters
  const filtered = all.filter((o) => {
    if (ways.length && !ways.some((w) => o.waysToHelp.includes(w))) return false;
    if (disaster && o.disaster !== disaster) return false;
    if (remoteOnly && !o.remoteFriendly) return false;
    return true;
  });

  // ---- score
  // Strong signals (skills, ways other than plain "volunteer", other keywords) decide
  // whether a listing matches. Weak signals ("volunteer", disaster names, remote
  // phrasing) only affect ranking.
  const isWeak = (t: string) =>
    WAY_WORDS[t] === "volunteer" || WAY_WORDS[t] === "volunteer_remote" || Boolean(DISASTER_WORDS[t]);
  const strongKeywords = keywords.filter((t) => !isWeak(t) && (WAY_WORDS[t] || SKILL_WORDS[t] || t.length > 2));

  type Scored = { o: Opportunity; loc: number; strong: number; q: number };
  const scored: Scored[] = filtered.map((o) => {
    const hay = haystack(o);
    let strong = 0;
    let weak = 0;
    if (remoteOnly && o.waysToHelp.includes("volunteer_remote")) weak += 3;
    for (const t of keywords) {
      const way = WAY_WORDS[t];
      if (way === "volunteer") {
        if (o.waysToHelp.some((w) => w.startsWith("volunteer"))) weak += 1;
      } else if (way === "volunteer_remote") {
        if (o.waysToHelp.includes("volunteer_remote")) weak += 3;
        else if (o.remoteFriendly) weak += 2;
      } else if (way) {
        if (o.waysToHelp.includes(way)) strong += 3;
      }
      const tags = SKILL_WORDS[t];
      if (tags && o.tags.some((tag) => tags.includes(tag))) strong += 3;
      const d = DISASTER_WORDS[t];
      if (d && o.disaster === d) weak += 2;
      if (!way && !tags && !d && t.length > 2 && new RegExp(`\\b${t.replace(/[^a-z0-9]/g, "")}`).test(hay)) strong += 1;
    }
    return { o, loc: loc ? locationScore(o, loc) : 0, strong, q: strong + weak };
  });

  const byRank = (a: Scored, b: Scored) =>
    b.loc * 2 + b.q - (a.loc * 2 + a.q) || b.loc - a.loc || a.o.id.localeCompare(b.o.id);

  let matches = scored;
  if (strongKeywords.length) matches = matches.filter((s) => s.strong > 0);
  if (loc) matches = matches.filter((s) => s.loc > 0);
  matches.sort(byRank);

  const toHit = (o: Opportunity, locScore = 0): SearchHit => {
    const hit: SearchHit = { ...o, url: opportunityUrl(o.id, opts.ref), locationMatch: loc ? LOCATION_LEVELS[locScore] : null };
    if (minorMentioned && o.requirements.some((r) => ADULT_ONLY.test(r))) hit.warnings = ["Requires adults 18+"];
    return hit;
  };

  const out: SearchOutput = {
    results: matches.slice(0, limit).map((s) => toHit(s.o, s.loc)),
    total: matches.length,
    interpreted: {
      location: loc?.raw,
      locationRecognized: loc ? loc.recognized : false,
      locationLevel,
      locationMatches: loc ? scored.filter((s) => s.loc > 0).length : null,
      waysToHelp: ways,
      disaster,
      remoteOnly,
      supplyIntent,
      minorMentioned,
      keywords,
    },
  };

  if (out.total > 0) return out;

  // ---- honest empty states. "alternatives" are never presented as matches.
  const inLocation = loc ? scored.filter((s) => s.loc > 0) : scored;
  const remoteAlternatives = () =>
    scored
      .filter((s) => s.o.remoteFriendly)
      .sort((a, b) => Number(b.o.waysToHelp.includes("volunteer_remote")) - Number(a.o.waysToHelp.includes("volunteer_remote")) || a.o.id.localeCompare(b.o.id))
      .slice(0, limit)
      .map((s) => toHit(s.o, s.loc));

  // 1. supplies: nothing verified; offer money donations in the same area instead
  if (ways.length === 1 && ways[0] === "donate_supplies") {
    const money = all
      .filter((o) => o.waysToHelp.includes("donate_money") && (!disaster || o.disaster === disaster))
      .map((o) => ({ o, l: loc ? locationScore(o, loc) : 0 }));
    const local = loc ? money.filter((m) => m.l > 0) : [];
    const pool = (local.length ? local : money).sort((a, b) => b.l - a.l || a.o.id.localeCompare(b.o.id));
    out.alternatives = pool.slice(0, limit).map((m) => toHit(m.o, m.l));
    out.suggestion =
      `No verified supply requests right now. Organizations often prefer cash; confirm before shipping anything. ${CASH_NOTE} ` +
      `"alternatives" lists money-donation options${local.length && loc ? ` in ${loc.raw}'s area` : ""} instead. They are not supply requests.`;
    return out;
  }

  // 2. the location has no listings at all
  if (loc && inLocation.length === 0) {
    const alternatives = remoteAlternatives();
    const unmatchedSkill = strongKeywords.length && !scored.some((s) => s.strong > 0) ? ` ${noListingAsksFor(strongKeywords)}.` : "";
    out.suggestion =
      `Relief Index has no published listings near "${loc.raw}". V0 covers only Hurricane Helene (western North Carolina), Hurricane Isaias (Florida Panhandle) and the Texas floods (San Angelo).${unmatchedSkill} ` +
      (alternatives.length
        ? `You can still help from anywhere: "alternatives" lists ${alternatives.length} remote-friendly option(s) (remote volunteering, alert signups and donations). These are NOT local to "${loc.raw}".`
        : "Try removing filters to see remote-friendly options and donations.");
    if (alternatives.length) out.alternatives = alternatives;
    return out;
  }

  // 3. the location has listings, but none ask for this skill
  if (strongKeywords.length) {
    const alternatives = loc
      ? [...inLocation].sort(byRank).slice(0, limit).map((s) => toHit(s.o, s.loc))
      : remoteAlternatives();
    if (alternatives.length) {
      out.alternatives = alternatives;
      out.suggestion = loc
        ? `${noListingAsksFor(strongKeywords)}; these are other ways to help in ${loc.raw} (in "alternatives", not matches). Try fewer keywords for a broader search.`
        : `${noListingAsksFor(strongKeywords)}; these are ways to help from anywhere (in "alternatives", not matches). Try fewer keywords for a broader search.`;
      return out;
    }
  }

  const parts: string[] = [];
  if (strongKeywords.length) parts.push(`no listing matched "${strongKeywords.join(" ")}"`);
  if (ways.length) parts.push(`way to help: ${ways.map((w) => WAY_LABELS[w]).join(", ")}`);
  if (disaster) parts.push(`disaster: ${disaster}`);
  if (remoteOnly) parts.push("remote-friendly only");
  out.suggestion = `No published listings match this search (${parts.join("; ") || "no criteria"}). Try fewer keywords, a broader location (a state rather than a town), or removing filters. Relief Index does not invent listings to fill gaps.`;
  return out;
}

// ---------------------------------------------------------------------------
// Helpers for intents and empty states
// ---------------------------------------------------------------------------

const LOCATION_LEVELS: Record<number, LocationMatch> = { 0: null, 1: "state", 2: "region", 3: "county", 4: "town" };

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** The phrase as the user typed it (keeps their capitalisation). */
function originalSlice(text: string, lowerPhrase: string | undefined): string {
  if (!lowerPhrase) return text;
  const m = text.match(new RegExp(`(?:^|[^a-z])(${escapeRe(lowerPhrase)})(?:[^a-z]|$)`, "i"));
  return m ? m[1] : lowerPhrase;
}

/** "No listing asks for nurses specifically" / "No listing mentions "x y" specifically". */
function noListingAsksFor(words: string[]): string {
  if (words.length === 1 && /(?:er|or|ist|ian|nurse|medic|ant|ent|tech)$/.test(words[0])) {
    return `No listing asks for ${words[0]}s specifically`;
  }
  return `No listing mentions "${words.join(" ")}" specifically`;
}
