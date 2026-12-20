import * as cheerio from "cheerio";

/**
 * Job search via LinkedIn's public (logged-out) job pages. No login, no account risk.
 * Requests are sent plainly and spaced out; if LinkedIn answers with a bot check we
 * report it rather than trying to get around it.
 */

const BASE = "https://www.linkedin.com/jobs-guest/jobs/api";
const MIN_GAP_MS = 1500;
let lastRequest = 0;

export class RateLimitedError extends Error {}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let RETRY_DELAYS_MS = [10_000, 30_000];
/** Hosts whose IPs LinkedIn blocks outright (e.g. Cloudflare) gain nothing from long retries. */
export function setRetryDelays(ms: number[]) {
  RETRY_DELAYS_MS = ms;
}

async function get(url: string): Promise<string> {
  const wait = lastRequest + MIN_GAP_MS - Date.now();
  if (wait > 0) await sleep(wait);
  lastRequest = Date.now();

  let res = await fetch(url, { headers: { "Accept-Language": "en-US,en;q=0.9" } });
  for (const delay of RETRY_DELAYS_MS) {
    if (res.status !== 429) break;
    await sleep(delay);
    lastRequest = Date.now();
    res = await fetch(url, { headers: { "Accept-Language": "en-US,en;q=0.9" } });
  }
  if (res.status === 429) throw new RateLimitedError("LinkedIn rate-limited the request (HTTP 429). Wait a few minutes and try again.");
  if (!res.ok) throw new Error(`LinkedIn returned HTTP ${res.status} for ${url}`);
  const html = await res.text();
  if (html.includes('http-equiv="refresh"') && html.includes("_0x")) {
    throw new RateLimitedError(
      "LinkedIn answered with a bot check instead of results. Wait a few minutes and try again, or search fewer pages at once.",
    );
  }
  return html;
}

export interface SearchParams {
  keywords: string;
  location?: string;
  postedWithin?: "24h" | "week" | "month" | "any";
  workplace?: Array<"onsite" | "remote" | "hybrid">;
  experience?: Array<"internship" | "entry" | "associate" | "mid-senior" | "director" | "executive">;
  jobType?: Array<"full-time" | "part-time" | "contract" | "temporary" | "internship">;
  easyApplyOnly?: boolean;
  sortBy?: "recent" | "relevant";
  limit?: number;
}

export interface JobSummary {
  id: string;
  title: string;
  company: string;
  location: string;
  postedAt?: string;
  postedText?: string;
  url: string;
  salary?: string;
}

const TPR = { "24h": "r86400", week: "r604800", month: "r2592000" } as const;
const WT = { onsite: "1", remote: "2", hybrid: "3" } as const;
const EXP = { internship: "1", entry: "2", associate: "3", "mid-senior": "4", director: "5", executive: "6" } as const;
const JT = { "full-time": "F", "part-time": "P", contract: "C", temporary: "T", internship: "I" } as const;

function buildQuery(p: SearchParams, start: number): string {
  const q = new URLSearchParams({ keywords: p.keywords, start: String(start) });
  if (p.location) q.set("location", p.location);
  if (p.postedWithin && p.postedWithin !== "any") q.set("f_TPR", TPR[p.postedWithin]);
  if (p.workplace?.length) q.set("f_WT", p.workplace.map((w) => WT[w]).join(","));
  if (p.experience?.length) q.set("f_E", p.experience.map((e) => EXP[e]).join(","));
  if (p.jobType?.length) q.set("f_JT", p.jobType.map((j) => JT[j]).join(","));
  if (p.easyApplyOnly) q.set("f_AL", "true");
  q.set("sortBy", p.sortBy === "relevant" ? "R" : "DD");
  return q.toString();
}

const clean = (s: string | undefined) => (s ?? "").replace(/\s+/g, " ").trim();

export function parseSearchHtml(html: string): JobSummary[] {
  const $ = cheerio.load(html);
  const jobs: JobSummary[] = [];
  $("li").each((_, li) => {
    const card = $(li).find("[data-entity-urn]").first();
    const id = card.attr("data-entity-urn")?.match(/jobPosting:(\d+)/)?.[1];
    if (!id) return;
    const time = $(li).find("time").first();
    jobs.push({
      id,
      title: clean($(li).find(".base-search-card__title").text()),
      company: clean($(li).find(".base-search-card__subtitle").text()),
      location: clean($(li).find(".job-search-card__location").text()),
      postedAt: time.attr("datetime"),
      postedText: clean(time.text()) || undefined,
      salary: clean($(li).find(".job-search-card__salary-info").text()) || undefined,
      url: `https://www.linkedin.com/jobs/view/${id}/`,
    });
  });
  return jobs;
}

export async function searchJobs(p: SearchParams): Promise<JobSummary[]> {
  const limit = Math.min(Math.max(p.limit ?? 25, 1), 100);
  const out = new Map<string, JobSummary>();
  // LinkedIn serves 10 cards per page.
  for (let start = 0; out.size < limit && start < 200; start += 10) {
    const page = parseSearchHtml(await get(`${BASE}/seeMoreJobPostings/search?${buildQuery(p, start)}`));
    if (page.length === 0) break;
    for (const j of page) out.set(j.id, j);
  }
  return [...out.values()].slice(0, limit);
}

export interface JobDetails extends JobSummary {
  description: string;
  criteria: Record<string, string>;
  applicants?: string;
  applyMethod: "easy-apply" | "external" | "unknown";
}

export async function getJobDetails(id: string): Promise<JobDetails> {
  if (!/^\d+$/.test(id)) throw new Error("job_id must be the numeric LinkedIn job id");
  const html = await get(`${BASE}/jobPosting/${id}`);
  const $ = cheerio.load(html);

  const criteria: Record<string, string> = {};
  $(".description__job-criteria-item").each((_, el) => {
    const k = clean($(el).find(".description__job-criteria-subheader").text());
    const v = clean($(el).find(".description__job-criteria-text").text());
    if (k) criteria[k] = v;
  });

  // Turn the description HTML into readable text with line breaks.
  const desc = $(".show-more-less-html__markup").first();
  desc.find("br").replaceWith("\n");
  desc.find("li").each((_, li) => {
    $(li).prepend("• ").append("\n");
  });
  desc.find("p, ul, ol").each((_, el) => {
    $(el).append("\n");
  });
  const description = desc
    .text()
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n");

  const applyMethod = html.includes("apply-link-offsite")
    ? "external"
    : html.includes("apply-link-onsite")
      ? "easy-apply"
      : "unknown";

  return {
    id,
    title: clean($(".top-card-layout__title").first().text()),
    company: clean($(".topcard__org-name-link").first().text()),
    location: clean($(".topcard__flavor--bullet").first().text()),
    postedText: clean($(".posted-time-ago__text").first().text()) || undefined,
    applicants: clean($(".num-applicants__caption").first().text()) || undefined,
    salary: clean($(".salary").first().text()) || undefined,
    url: `https://www.linkedin.com/jobs/view/${id}/`,
    criteria,
    description,
    applyMethod,
  };
}
