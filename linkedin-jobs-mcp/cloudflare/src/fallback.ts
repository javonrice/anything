import type { SearchParams } from "../../src/search.js";

/**
 * Job sources with public APIs, used when LinkedIn refuses requests from Cloudflare.
 *  - Adzuna: aggregates many job boards. Needs a free app id/key (developer.adzuna.com).
 *  - Remotive: remote jobs only, no key. Its terms ask for light use and a link back,
 *    so results are cached and each job links to Remotive.
 */

export interface FallbackJob {
  id: string;
  source: "adzuna" | "remotive";
  title: string;
  company: string;
  location: string;
  postedAt?: string;
  salary?: string;
  url: string;
  description: string;
}

const stripHtml = (s: string) =>
  s.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const clip = (s: string, n = 600) => (s.length > n ? `${s.slice(0, n)}…` : s);

const STOP = new Set(["and", "the", "for", "with", "job", "jobs", "remote", "senior", "junior", "entry", "level"]);
/**
 * Remotive's own search matches loosely, so keep only jobs where every keyword (hyphens and
 * spaces ignored) appears in the title, or the whole phrase appears in the tags/description.
 */
function matchesKeywords(keywords: string, title: string, body: string): boolean {
  const squash = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "");
  const words = keywords.toLowerCase().split(/[\s,/]+/).filter((w) => w.length > 2 && !STOP.has(w)).map(squash);
  if (words.length === 0) return true;
  const t = squash(title);
  if (words.every((w) => t.includes(w))) return true;
  return squash(body).includes(squash(keywords));
}

const DAYS = { "24h": 1, week: 7, month: 30 } as const;

export async function searchAdzuna(p: SearchParams, appId: string, appKey: string, country = "us"): Promise<FallbackJob[]> {
  const limit = Math.min(p.limit ?? 25, 50);
  const q = new URLSearchParams({
    app_id: appId,
    app_key: appKey,
    what: p.keywords,
    results_per_page: String(limit),
    sort_by: p.sortBy === "relevant" ? "relevance" : "date",
    "content-type": "application/json",
  });
  // Adzuna has no remote filter, so put "remote" in the search words instead.
  if (p.workplace?.includes("remote") && !/remote/i.test(p.keywords)) q.set("what", `${p.keywords} remote`);
  if (p.location && !/^remote$/i.test(p.location)) q.set("where", p.location);
  if (p.postedWithin && p.postedWithin !== "any") q.set("max_days_old", String(DAYS[p.postedWithin]));
  const jt = new Set(p.jobType ?? []);
  if (jt.has("full-time") && !jt.has("part-time")) q.set("full_time", "1");
  if (jt.has("part-time") && !jt.has("full-time")) q.set("part_time", "1");
  if (jt.has("contract") && jt.size === 1) q.set("contract", "1");

  const res = await fetch(`https://api.adzuna.com/v1/api/jobs/${country}/search/1?${q}`);
  if (!res.ok) throw new Error(`Adzuna returned HTTP ${res.status}`);
  const data: any = await res.json();
  return (data.results ?? []).map((r: any) => ({
    id: `adzuna-${r.id}`,
    source: "adzuna" as const,
    title: stripHtml(r.title ?? ""),
    company: r.company?.display_name ?? "",
    location: r.location?.display_name ?? "",
    postedAt: r.created,
    salary:
      r.salary_min && r.salary_max
        ? `$${Math.round(r.salary_min).toLocaleString()}–$${Math.round(r.salary_max).toLocaleString()}${r.salary_is_predicted === "1" ? " (estimated)" : ""}`
        : undefined,
    url: r.redirect_url,
    description: clip(stripHtml(r.description ?? "")),
  }));
}

export async function searchRemotive(p: SearchParams): Promise<FallbackJob[]> {
  const limit = Math.min(p.limit ?? 25, 50);
  const res = await fetch(`https://remotive.com/api/remote-jobs?${new URLSearchParams({ search: p.keywords, limit: String(limit) })}`);
  if (!res.ok) throw new Error(`Remotive returned HTTP ${res.status}`);
  const data: any = await res.json();
  const cutoff = p.postedWithin && p.postedWithin !== "any" ? Date.now() - DAYS[p.postedWithin] * 86_400_000 : 0;
  return (data.jobs ?? [])
    .filter((j: any) => !cutoff || Date.parse(j.publication_date) >= cutoff)
    .filter((j: any) => matchesKeywords(p.keywords, j.title ?? "", `${(j.tags ?? []).join(" ")} ${stripHtml(j.description ?? "")}`))
    .map((j: any) => ({
      id: `remotive-${j.id}`,
      source: "remotive" as const,
      title: j.title,
      company: j.company_name,
      location: `Remote (${j.candidate_required_location || "anywhere"})`,
      postedAt: j.publication_date,
      salary: j.salary || undefined,
      url: j.url,
      description: clip(stripHtml(j.description ?? "")),
    }));
}
