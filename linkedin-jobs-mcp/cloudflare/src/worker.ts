/**
 * Cloudflare Workers version of linkedin-jobs-mcp, for use as a custom connector in
 * Claude chat (web, desktop and phone).
 *
 * It covers searching, job details, saved searches and "what's new". Applying needs a
 * browser logged in as you, which a Worker doesn't have: here Claude gives you the apply
 * link and can log what you applied to. Use the local server (../src) for form filling.
 *
 * The connector URL is https://<worker>/mcp/<MCP_TOKEN>. Treat it like a password.
 */
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { z } from "zod";
import { getJobDetails, RateLimitedError, searchJobs, setRetryDelays, type SearchParams } from "../../src/search.js";
import { searchAdzuna, searchRemotive, type FallbackJob } from "./fallback.js";

// LinkedIn often blocks Cloudflare's IPs outright; long retries only make Claude wait.
setRetryDelays([2000]);

interface Env {
  JOBS_KV: KVNamespace;
  MCP_TOKEN: string;
  ADZUNA_APP_ID?: string;
  ADZUNA_APP_KEY?: string;
  ADZUNA_COUNTRY?: string;
}

interface SearchResult {
  source: string;
  note?: string;
  jobs: Array<Record<string, unknown>>;
}

const CACHE_TTL_S = 900;

/** LinkedIn first; if it refuses, sources with public APIs. Results are cached for 15 minutes. */
async function findJobs(env: Env, p: SearchParams): Promise<SearchResult> {
  const cacheKey = `cache:${JSON.stringify(p)}`;
  const cached = await env.JOBS_KV.get<SearchResult>(cacheKey, "json");
  if (cached) return cached;

  let result: SearchResult;
  try {
    result = { source: "linkedin", jobs: (await searchJobs(p)).map((j) => ({ ...j, source: "linkedin" })) };
  } catch (err) {
    if (!(err instanceof RateLimitedError)) throw err;
    const wantsRemote = p.workplace?.includes("remote") || /remote/i.test(p.location ?? "");
    const used: string[] = [];
    const jobs: FallbackJob[] = [];
    const problems: string[] = [];
    if (env.ADZUNA_APP_ID && env.ADZUNA_APP_KEY) {
      try {
        jobs.push(...(await searchAdzuna(p, env.ADZUNA_APP_ID, env.ADZUNA_APP_KEY, env.ADZUNA_COUNTRY || "us")));
        used.push("Adzuna");
      } catch (e: any) {
        problems.push(e.message);
      }
    }
    if (wantsRemote || used.length === 0) {
      try {
        jobs.push(...(await searchRemotive(p)));
        used.push("Remotive (remote jobs only)");
      } catch (e: any) {
        problems.push(e.message);
      }
    }
    if (used.length === 0) {
      throw new Error(`LinkedIn is blocking searches from this server, and the backup sources failed (${problems.join("; ")}).`);
    }
    const setupHint =
      env.ADZUNA_APP_ID && env.ADZUNA_APP_KEY
        ? ""
        : " For non-remote jobs, the owner can add free Adzuna API keys (ADZUNA_APP_ID / ADZUNA_APP_KEY) to the Worker.";
    result = {
      source: used.join(" + "),
      note: `LinkedIn is blocking searches from this server right now, so these results come from ${used.join(" and ")}. Each job's url is where to read more and apply; get_job_details only works for LinkedIn jobs.${setupHint}`,
      jobs: jobs.slice(0, p.limit ?? 25) as unknown as Array<Record<string, unknown>>,
    };
  }
  await env.JOBS_KV.put(cacheKey, JSON.stringify(result), { expirationTtl: CACHE_TTL_S });
  return result;
}

interface SavedSearch {
  name: string;
  params: Record<string, unknown>;
  createdAt: string;
}
interface ApplicationRecord {
  jobId: string;
  title?: string;
  company?: string;
  url: string;
  status: string;
  at: string;
  note?: string;
}

const SEEN_LIMIT = 5000;

const searchShape = {
  keywords: z.string().describe('Job title, skills or company, e.g. "data analyst"'),
  location: z.string().optional().describe('City, state, country or "Remote"'),
  posted_within: z.enum(["24h", "week", "month", "any"]).optional().describe("Only jobs posted in this window"),
  workplace: z.array(z.enum(["onsite", "remote", "hybrid"])).optional(),
  experience: z.array(z.enum(["internship", "entry", "associate", "mid-senior", "director", "executive"])).optional(),
  job_type: z.array(z.enum(["full-time", "part-time", "contract", "temporary", "internship"])).optional(),
  easy_apply_only: z.boolean().optional().describe("Only jobs you can apply to inside LinkedIn"),
  sort_by: z.enum(["recent", "relevant"]).optional().describe("Default: recent"),
  limit: z.number().int().min(1).max(50).optional().describe("Max results (default 25)"),
};
const searchSchema = z.object(searchShape);

const toParams = (a: z.infer<typeof searchSchema>): SearchParams => ({
  keywords: a.keywords,
  location: a.location,
  postedWithin: a.posted_within,
  workplace: a.workplace,
  experience: a.experience,
  jobType: a.job_type,
  easyApplyOnly: a.easy_apply_only,
  sortBy: a.sort_by,
  limit: a.limit,
});

const json = (data: unknown) => ({ content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }] });
async function wrap(fn: () => Promise<ReturnType<typeof json>>) {
  try {
    return await fn();
  } catch (err: any) {
    return { content: [{ type: "text" as const, text: `Error: ${err?.message ?? String(err)}` }], isError: true };
  }
}

function buildServer(env: Env): McpServer {
  const kv = env.JOBS_KV;
  const read = async <T>(key: string, fallback: T) => ((await kv.get<T>(key, "json")) ?? fallback);
  const write = (key: string, v: unknown) => kv.put(key, JSON.stringify(v));

  const server = new McpServer({ name: "linkedin-jobs", version: "0.2.0" });

  server.tool(
    "search_jobs",
    "Search job postings. Uses LinkedIn's public listings; if LinkedIn is blocking the server, falls back to Adzuna and Remotive and says so in `note`. Returns id, title, company, location, posted date and link.",
    searchShape,
    async (a) => wrap(async () => json(await findJobs(env, toParams(a)))),
  );

  server.tool(
    "get_job_details",
    "Full details for one job: description, seniority, employment type, applicant count, whether it uses Easy Apply or an external site, and the link to apply.",
    { job_id: z.string().describe("Numeric LinkedIn job id from search results") },
    async ({ job_id }) =>
      wrap(async () => {
        if (!/^\d+$/.test(job_id)) throw new Error("Details are only available for LinkedIn jobs. For other sources, the search result already has the description and the url to apply.");
        return json(await getJobDetails(job_id));
      }),
  );

  server.tool(
    "save_search",
    "Save a job search under a name so check_new_jobs can watch it. Replaces a saved search with the same name.",
    { name: z.string(), ...searchShape },
    async ({ name, ...rest }) =>
      wrap(async () => {
        const all = (await read<SavedSearch[]>("searches", [])).filter((s) => s.name !== name);
        all.push({ name, params: rest, createdAt: new Date().toISOString() });
        await write("searches", all);
        return json({ saved: name, searches: all.map((s) => s.name) });
      }),
  );

  server.tool("list_saved_searches", "List saved job searches.", {}, async () =>
    wrap(async () => json(await read<SavedSearch[]>("searches", []))),
  );

  server.tool("delete_saved_search", "Delete a saved job search by name.", { name: z.string() }, async ({ name }) =>
    wrap(async () => {
      const all = await read<SavedSearch[]>("searches", []);
      await write("searches", all.filter((s) => s.name !== name));
      return json({ deleted: all.some((s) => s.name === name) ? name : null });
    }),
  );

  server.tool(
    "check_new_jobs",
    "Run saved searches and return only jobs not seen before, then remember them. The first run of a search returns everything it finds.",
    {
      name: z.string().optional().describe("Saved search to check; omit to check all"),
      mark_seen: z.boolean().optional().describe("Remember returned jobs so they aren't shown again (default true)"),
    },
    async ({ name, mark_seen }) =>
      wrap(async () => {
        const searches = (await read<SavedSearch[]>("searches", [])).filter((s) => !name || s.name === name);
        if (searches.length === 0) throw new Error(name ? `No saved search named "${name}".` : "No saved searches yet. Use save_search first.");
        const seen = await read<Record<string, string>>("seen", {});
        const now = new Date().toISOString();
        const results: Record<string, unknown[]> = {};
        for (const s of searches) {
          const p = toParams(searchSchema.parse(s.params));
          const found = await findJobs(env, { ...p, sortBy: "recent", postedWithin: p.postedWithin ?? "week" });
          const fresh = found.jobs.filter((j) => !seen[String(j.id)]);
          results[s.name] = found.note ? [{ note: found.note }, ...fresh] : fresh;
          if (mark_seen !== false) for (const j of fresh) seen[String(j.id)] = now;
        }
        if (mark_seen !== false) {
          const trimmed = Object.fromEntries(Object.entries(seen).sort((a, b) => b[1].localeCompare(a[1])).slice(0, SEEN_LIMIT));
          await write("seen", trimmed);
        }
        return json(results);
      }),
  );

  server.tool(
    "log_application",
    "Record that the user applied to (or decided to skip) a job, for tracking. Call it when the user says they applied.",
    {
      job_id: z.string(),
      title: z.string().optional(),
      company: z.string().optional(),
      status: z.enum(["applied", "skipped", "interviewing", "offer", "rejected"]).optional().describe("Default: applied"),
      note: z.string().optional(),
    },
    async ({ job_id, title, company, status, note }) =>
      wrap(async () => {
        const all = await read<ApplicationRecord[]>("applications", []);
        const rec = { jobId: job_id, title, company, url: /^\d+$/.test(job_id) ? `https://www.linkedin.com/jobs/view/${job_id}/` : "", status: status ?? "applied", at: new Date().toISOString(), note };
        all.push(rec);
        await write("applications", all);
        return json(rec);
      }),
  );

  server.tool("list_applications", "Show the log of jobs the user applied to or tracked.", {}, async () =>
    wrap(async () => json(await read<ApplicationRecord[]>("applications", []))),
  );

  return server;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const [, base, token] = url.pathname.split("/");
    if (base !== "mcp") return new Response("linkedin-jobs MCP server. Connect at /mcp/<token>.", { status: 404 });
    if (!env.MCP_TOKEN || token !== env.MCP_TOKEN) return new Response("Not found", { status: 404 });

    // Stateless: a fresh server and transport for each request.
    const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    await buildServer(env).connect(transport);
    return transport.handleRequest(request);
  },
};
