#!/usr/bin/env node
import { promises as fs } from "node:fs";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { getJobDetails, searchJobs, type SearchParams } from "./search.js";
import {
  loadApplications,
  loadSearches,
  loadSeen,
  paths,
  saveSearches,
  saveSeen,
  HOME_DIR,
} from "./store.js";
import {
  cancelApplication,
  closeBrowser,
  continueApplication,
  login,
  startEasyApply,
  submitApplication,
  type StepResult,
} from "./apply.js";

const server = new McpServer({ name: "linkedin-jobs", version: "0.1.0" });

type Content = { type: "text"; text: string } | { type: "image"; data: string; mimeType: string };
const json = (data: unknown) => ({ content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }] });

async function wrap(fn: () => Promise<{ content: Content[] }>) {
  try {
    return await fn();
  } catch (err: any) {
    return { content: [{ type: "text" as const, text: `Error: ${err?.message ?? String(err)}` }], isError: true };
  }
}

async function stepResponse(r: StepResult) {
  const content: Content[] = [{ type: "text", text: JSON.stringify(r, null, 2) }];
  if (r.screenshot) {
    const data = await fs.readFile(r.screenshot).catch(() => null);
    if (data) content.push({ type: "image", data: data.toString("base64"), mimeType: "image/png" });
  }
  return { content };
}

// ---------------------------------------------------------------- search

const searchShape = {
  keywords: z.string().describe('Job title, skills or company, e.g. "data analyst"'),
  location: z.string().optional().describe('City, state, country or "Remote"'),
  posted_within: z.enum(["24h", "week", "month", "any"]).optional().describe("Only jobs posted in this window"),
  workplace: z.array(z.enum(["onsite", "remote", "hybrid"])).optional(),
  experience: z.array(z.enum(["internship", "entry", "associate", "mid-senior", "director", "executive"])).optional(),
  job_type: z.array(z.enum(["full-time", "part-time", "contract", "temporary", "internship"])).optional(),
  easy_apply_only: z.boolean().optional().describe("Only jobs you can apply to inside LinkedIn"),
  sort_by: z.enum(["recent", "relevant"]).optional().describe("Default: recent"),
  limit: z.number().int().min(1).max(100).optional().describe("Max results (default 25)"),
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

server.tool(
  "search_jobs",
  "Search LinkedIn job postings (public listings, no login needed). Returns id, title, company, location, posted date and link.",
  searchShape,
  async (a) => wrap(async () => json(await searchJobs(toParams(a)))),
);

server.tool(
  "get_job_details",
  "Full details for one job: description, seniority, employment type, applicant count, and whether it uses Easy Apply or an external site.",
  { job_id: z.string().describe("Numeric LinkedIn job id from search results") },
  async ({ job_id }) => wrap(async () => json(await getJobDetails(job_id))),
);

// ---------------------------------------------------------------- saved searches / new jobs

server.tool(
  "save_search",
  "Save a job search under a name so check_new_jobs can watch it for new postings. Replaces a saved search with the same name.",
  { name: z.string(), ...searchShape },
  async ({ name, ...rest }) =>
    wrap(async () => {
      const all = (await loadSearches()).filter((s) => s.name !== name);
      all.push({ name, params: rest, createdAt: new Date().toISOString() });
      await saveSearches(all);
      return json({ saved: name, searches: all.map((s) => s.name) });
    }),
);

server.tool("list_saved_searches", "List your saved job searches.", {}, async () => wrap(async () => json(await loadSearches())));

server.tool(
  "delete_saved_search",
  "Delete a saved job search by name.",
  { name: z.string() },
  async ({ name }) =>
    wrap(async () => {
      const all = await loadSearches();
      await saveSearches(all.filter((s) => s.name !== name));
      return json({ deleted: all.some((s) => s.name === name) ? name : null });
    }),
);

server.tool(
  "check_new_jobs",
  "Run saved searches and return only jobs you haven't seen before, then remember them as seen. The first run of a search returns everything it finds.",
  {
    name: z.string().optional().describe("Saved search to check; omit to check all"),
    mark_seen: z.boolean().optional().describe("Remember the returned jobs so they aren't shown again (default true)"),
  },
  async ({ name, mark_seen }) =>
    wrap(async () => {
      const searches = (await loadSearches()).filter((s) => !name || s.name === name);
      if (searches.length === 0) throw new Error(name ? `No saved search named "${name}".` : "No saved searches yet. Use save_search first.");
      const seen = await loadSeen();
      const now = new Date().toISOString();
      const results: Record<string, unknown[]> = {};
      for (const s of searches) {
        const params = toParams(searchSchema.parse(s.params));
        const jobs = await searchJobs({ ...params, sortBy: "recent", postedWithin: params.postedWithin ?? "week" });
        const fresh = jobs.filter((j) => !seen[j.id]);
        results[s.name] = fresh;
        if (mark_seen !== false) for (const j of fresh) seen[j.id] = now;
      }
      if (mark_seen !== false) await saveSeen(seen);
      return json(results);
    }),
);

// ---------------------------------------------------------------- applying

server.tool(
  "linkedin_login",
  "Open a browser window on LinkedIn's login page and wait (up to 5 minutes) for the user to sign in themselves. Needed once before applying; the session is saved.",
  {},
  async () => wrap(async () => json({ result: await login() })),
);

const answersSchema = z
  .record(z.string(), z.string())
  .optional()
  .describe('Answers for screening questions, keyed by (part of) the question text, e.g. {"years of experience with SQL": "4"}');

server.tool(
  "start_easy_apply",
  "Open a job in the logged-in browser and fill its Easy Apply form from profile.json plus any answers given. Stops when a question needs an answer or at the final review page. NEVER submits. External-site jobs are opened in the browser for the user to finish.",
  { job_id: z.string(), answers: answersSchema },
  async ({ job_id, answers }) => wrap(async () => stepResponse(await startEasyApply(job_id, answers))),
);

server.tool(
  "continue_application",
  "Continue the open Easy Apply form, filling the given answers (or whatever the user typed in the browser). Stops at the next question needing input or at the review page.",
  { answers: answersSchema },
  async ({ answers }) => wrap(async () => stepResponse(await continueApplication(answers))),
);

server.tool(
  "submit_application",
  "Submit the application that is on its review page. Only call this after showing the user what will be sent and getting their explicit OK for this specific job.",
  { confirm: z.literal(true).describe("Must be true: the user approved sending this application") },
  async () => wrap(async () => stepResponse(await submitApplication())),
);

server.tool("cancel_application", "Discard the Easy Apply form that is in progress.", {}, async () =>
  wrap(async () => json({ result: await cancelApplication() })),
);

server.tool(
  "list_applications",
  "Show the log of applications submitted, opened on external sites, or abandoned through this server.",
  {},
  async () => wrap(async () => json(await loadApplications())),
);

server.tool("close_browser", "Close the automation browser window.", {}, async () =>
  wrap(async () => {
    await closeBrowser();
    return json({ closed: true });
  }),
);

server.tool(
  "get_setup_info",
  "Where this server keeps its files (profile.json with your details and screening answers, saved searches, application log).",
  {},
  async () => wrap(async () => json({ home: HOME_DIR, ...paths })),
);

const shutdown = async () => {
  await closeBrowser();
  process.exit(0);
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

await server.connect(new StdioServerTransport());
