import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";

/** All local state lives here (override with LINKEDIN_MCP_HOME). */
export const HOME_DIR =
  process.env.LINKEDIN_MCP_HOME ?? path.join(os.homedir(), ".linkedin-jobs-mcp");

export const paths = {
  profile: path.join(HOME_DIR, "profile.json"),
  searches: path.join(HOME_DIR, "saved-searches.json"),
  seen: path.join(HOME_DIR, "seen-jobs.json"),
  applications: path.join(HOME_DIR, "applications.json"),
  browserProfile: path.join(HOME_DIR, "browser-profile"),
  screenshots: path.join(HOME_DIR, "screenshots"),
};

async function readJson<T>(file: string, fallback: T): Promise<T> {
  try {
    return JSON.parse(await fs.readFile(file, "utf8")) as T;
  } catch (err: any) {
    if (err?.code === "ENOENT") return fallback;
    throw new Error(`Could not read ${file}: ${err.message}`);
  }
}

async function writeJson(file: string, data: unknown): Promise<void> {
  await fs.mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(data, null, 2));
  await fs.rename(tmp, file);
}

// ---------- applicant profile ----------

export interface Profile {
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  phoneCountry?: string;
  city?: string;
  /** Absolute path to a PDF resume to upload when a form asks for one. */
  resumePath?: string;
  /**
   * Answers to screening questions. Key = text (case-insensitive) that appears in the
   * question label, value = the answer to type or the option to pick.
   * e.g. { "years of experience": "3", "sponsorship": "No", "authorized to work": "Yes" }
   */
  answers?: Record<string, string>;
}

export const loadProfile = () => readJson<Profile>(paths.profile, {});

// ---------- saved searches ----------

export interface SavedSearch {
  name: string;
  params: Record<string, unknown>;
  createdAt: string;
}

export const loadSearches = () => readJson<SavedSearch[]>(paths.searches, []);
export const saveSearches = (s: SavedSearch[]) => writeJson(paths.searches, s);

// ---------- seen jobs (for "what's new") ----------

/** job id -> ISO time first seen */
export const loadSeen = () => readJson<Record<string, string>>(paths.seen, {});
export const saveSeen = (s: Record<string, string>) => writeJson(paths.seen, s);

// ---------- application log ----------

export interface ApplicationRecord {
  jobId: string;
  title?: string;
  company?: string;
  url: string;
  status: "submitted" | "external" | "abandoned";
  at: string;
  note?: string;
}

export const loadApplications = () => readJson<ApplicationRecord[]>(paths.applications, []);
export async function logApplication(rec: ApplicationRecord) {
  const all = await loadApplications();
  all.push(rec);
  await writeJson(paths.applications, all);
}
