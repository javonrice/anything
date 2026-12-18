import { promises as fs } from "node:fs";
import path from "node:path";
import { chromium, type BrowserContext, type Locator, type Page } from "playwright";
import { loadProfile, logApplication, paths, type Profile } from "./store.js";

/**
 * Applying runs in a real, visible Chromium window logged in as you. The window stays
 * open between tool calls, so you can watch it and fix anything by hand.
 * Nothing is ever submitted unless submitApplication() is called.
 */

let context: BrowserContext | null = null;

export async function getContext(): Promise<BrowserContext> {
  if (context) return context;
  await fs.mkdir(paths.browserProfile, { recursive: true });
  context = await chromium.launchPersistentContext(paths.browserProfile, {
    headless: process.env.LINKEDIN_MCP_HEADLESS === "1",
    channel: process.env.LINKEDIN_MCP_BROWSER_CHANNEL || undefined, // e.g. "chrome"
    executablePath: process.env.LINKEDIN_MCP_BROWSER_PATH || undefined,
    viewport: null,
  });
  context.on("close", () => {
    context = null;
    current = null;
  });
  return context;
}

async function newPage(): Promise<Page> {
  const ctx = await getContext();
  return ctx.pages().find((p) => p.url() === "about:blank") ?? (await ctx.newPage());
}

export async function closeBrowser() {
  await context?.close().catch(() => {});
  context = null;
  current = null;
}

export async function isLoggedIn(): Promise<boolean> {
  const cookies = await (await getContext()).cookies("https://www.linkedin.com");
  return cookies.some((c) => c.name === "li_at");
}

/** Opens the LinkedIn login page and waits (up to 5 min) for you to sign in yourself. */
export async function login(): Promise<string> {
  if (await isLoggedIn()) return "Already logged in to LinkedIn.";
  const page = await newPage();
  await page.goto("https://www.linkedin.com/login");
  await page.bringToFront();
  const deadline = Date.now() + 5 * 60_000;
  while (Date.now() < deadline) {
    if (await isLoggedIn()) return "Logged in. The session is saved, so you won't need to do this again until LinkedIn signs you out.";
    await page.waitForTimeout(2000);
  }
  throw new Error("Timed out after 5 minutes waiting for you to log in. Run linkedin_login again when ready.");
}

// ---------------------------------------------------------------------------

interface CurrentApplication {
  page: Page;
  jobId: string;
  title: string;
  company: string;
  url: string;
}
let current: CurrentApplication | null = null;

export interface Question {
  label: string;
  kind: "text" | "select" | "radio" | "checkbox" | "file";
  options?: string[];
  error?: string;
}

export interface StepResult {
  status: "needs_input" | "ready_to_submit" | "submitted" | "external" | "already_applied" | "stuck";
  message: string;
  job: { id: string; title: string; company: string; url: string };
  questions?: Question[];
  filled?: Record<string, string>;
  externalUrl?: string;
  screenshot?: string;
}

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").replace(/\*/g, "").trim();

function findAnswer(label: string, profile: Profile, extra: Record<string, string>): string | undefined {
  const l = norm(label);
  if (!l) return undefined;
  for (const src of [extra, profile.answers ?? {}]) {
    for (const [k, v] of Object.entries(src)) if (norm(k) === l) return v;
    for (const [k, v] of Object.entries(src)) if (l.includes(norm(k))) return v;
  }
  if (/first name/.test(l)) return profile.firstName;
  if (/last name/.test(l)) return profile.lastName;
  if (/e-?mail/.test(l)) return profile.email;
  if (/country code/.test(l)) return profile.phoneCountry;
  if (/phone/.test(l)) return profile.phone;
  if (/^(city|location)/.test(l)) return profile.city;
  return undefined;
}

async function labelOf(el: Locator): Promise<string> {
  return el.evaluate((node: Element) => {
    const id = (node as HTMLElement).id;
    const byFor = id ? document.querySelector(`label[for="${CSS.escape(id)}"]`) : null;
    const text =
      (byFor as HTMLElement | null)?.innerText ||
      node.getAttribute("aria-label") ||
      (node.closest("fieldset")?.querySelector("legend") as HTMLElement | null)?.innerText ||
      "";
    return text.replace(/\s+/g, " ").trim();
  });
}

async function errorNear(el: Locator): Promise<string | undefined> {
  const msg = await el.evaluate((node: Element) => {
    const box = node.closest("[data-test-form-element], .fb-dash-form-element, fieldset, .jobs-easy-apply-form-element");
    const err = box?.querySelector(".artdeco-inline-feedback--error, [data-test-form-element-error-messages]");
    return (err as HTMLElement | null)?.innerText?.trim() || "";
  });
  return msg || undefined;
}

const dialog = (page: Page) => page.locator('[role="dialog"]').filter({ has: page.locator("form, button") }).first();

/** Fills what it can on the visible Easy Apply step; returns the questions it could not answer. */
async function fillStep(page: Page, extra: Record<string, string>) {
  const profile = await loadProfile();
  const box = dialog(page);
  const open: Question[] = [];
  const filled: Record<string, string> = {};

  // Text-like inputs and textareas
  for (const el of await box.locator('input[type="text"], input[type="tel"], input[type="email"], input[type="number"], input:not([type]), textarea').all()) {
    if (!(await el.isVisible())) continue;
    const label = await labelOf(el);
    if ((await el.inputValue()).trim()) continue;
    const ans = findAnswer(label, profile, extra);
    if (ans !== undefined && ans !== "") {
      await el.fill(ans);
      filled[label] = ans;
      // Location typeaheads need an option picked from the dropdown.
      if ((await el.getAttribute("role")) === "combobox") {
        const opt = page.locator('[role="listbox"] [role="option"]').first();
        if (await opt.isVisible({ timeout: 2500 }).catch(() => false)) await opt.click();
      }
    } else {
      open.push({ label, kind: "text", error: await errorNear(el) });
    }
  }

  // Dropdowns
  for (const el of await box.locator("select").all()) {
    if (!(await el.isVisible())) continue;
    const label = await labelOf(el);
    const options = (await el.locator("option").allInnerTexts()).map((o) => o.trim()).filter((o) => o && !/^select an option$/i.test(o));
    const chosen = await el.evaluate((s: HTMLSelectElement) => s.selectedIndex > 0 || (s.value !== "" && !/select an option/i.test(s.value)));
    if (chosen) continue;
    const ans = findAnswer(label, profile, extra);
    const match = ans && (options.find((o) => norm(o) === norm(ans)) ?? options.find((o) => norm(o).includes(norm(ans))));
    if (match) {
      await el.selectOption({ label: match });
      filled[label] = match;
    } else {
      open.push({ label, kind: "select", options, error: await errorNear(el) });
    }
  }

  // Radio groups
  for (const fs_ of await box.locator("fieldset").all()) {
    const radios = fs_.locator('input[type="radio"]');
    if ((await radios.count()) === 0 || !(await fs_.isVisible())) continue;
    if ((await fs_.locator('input[type="radio"]:checked').count()) > 0) continue;
    const label = ((await fs_.locator("legend").first().innerText().catch(() => "")) || "").replace(/\s+/g, " ").trim();
    const optionLabels = fs_.locator('label[for]');
    const options = (await optionLabels.allInnerTexts()).map((o) => o.trim());
    const ans = findAnswer(label, profile, extra);
    const idx = ans ? options.findIndex((o) => norm(o) === norm(ans)) : -1;
    if (idx >= 0) {
      await optionLabels.nth(idx).click();
      filled[label] = options[idx];
    } else {
      open.push({ label, kind: "radio", options, error: await errorNear(fs_) });
    }
  }

  // Required checkboxes (e.g. "I agree to...") — only ticked if you provided an answer.
  for (const el of await box.locator('input[type="checkbox"][required], input[type="checkbox"][aria-required="true"]').all()) {
    if (await el.isChecked()) continue;
    const label = await labelOf(el);
    const ans = findAnswer(label, profile, extra);
    if (ans && /^(y|yes|true|agree|checked)$/i.test(ans)) {
      await el.check({ force: true });
      filled[label] = "checked";
    } else open.push({ label, kind: "checkbox" });
  }

  // Resume upload: only when the step asks for a resume and none is selected yet.
  const fileInput = box.locator('input[type="file"]').first();
  if ((await fileInput.count()) > 0) {
    const stepText = norm(await box.innerText());
    const hasSelected = (await box.locator('[aria-label*="Selected" i], .jobs-document-upload-redesign-card__container--selected, input[type="radio"]:checked').count()) > 0;
    if (/resume|cv/.test(stepText) && !hasSelected) {
      if (profile.resumePath) {
        await fileInput.setInputFiles(profile.resumePath);
        filled["Resume"] = path.basename(profile.resumePath);
      } else open.push({ label: "Resume upload (set resumePath in profile.json)", kind: "file" });
    }
  }

  return { open, filled };
}

async function screenshot(page: Page, name: string) {
  await fs.mkdir(paths.screenshots, { recursive: true });
  const file = path.join(paths.screenshots, `${name}-${Date.now()}.png`);
  await dialog(page).screenshot({ path: file }).catch(() => page.screenshot({ path: file }));
  return file;
}

const btn = (page: Page, re: RegExp) => dialog(page).getByRole("button", { name: re }).first();

/** Walks the Easy Apply steps, stopping when input is needed or at the final review page. */
async function advance(extra: Record<string, string>): Promise<StepResult> {
  if (!current) throw new Error("No application in progress. Use start_easy_apply first.");
  const { page } = current;
  const job = { id: current.jobId, title: current.title, company: current.company, url: current.url };
  const allFilled: Record<string, string> = {};

  for (let step = 0; step < 15; step++) {
    await page.waitForTimeout(700);
    const { open, filled } = await fillStep(page, extra);
    Object.assign(allFilled, filled);

    const submit = btn(page, /submit application/i);
    if (await submit.isVisible().catch(() => false)) {
      return {
        status: "ready_to_submit",
        message: "Everything is filled in and the application is on its final review page. Check the screenshot / the browser window, then call submit_application with confirm=true to send it.",
        job,
        filled: allFilled,
        screenshot: await screenshot(page, `review-${job.id}`),
      };
    }

    const errors = open.filter((q) => q.error);
    if (errors.length) {
      return {
        status: "needs_input",
        message: "LinkedIn needs answers to these questions. Call continue_application with answers keyed by question label (you can also fill them in the browser window yourself, then call continue_application with no answers).",
        job,
        questions: errors,
        filled: allFilled,
        screenshot: await screenshot(page, `questions-${job.id}`),
      };
    }

    const next = (await btn(page, /review/i).isVisible().catch(() => false)) ? btn(page, /review/i) : btn(page, /continue|next/i);
    if (!(await next.isVisible().catch(() => false))) {
      return { status: "stuck", message: "Could not find a Next/Review/Submit button. Take a look at the browser window.", job, screenshot: await screenshot(page, `stuck-${job.id}`) };
    }
    await next.click();
    await page.waitForTimeout(900);

    // If clicking Next left us with validation errors, report the unanswered questions.
    const inlineErrors = await dialog(page).locator(".artdeco-inline-feedback--error").count();
    if (inlineErrors > 0) {
      const again = await fillStep(page, extra);
      Object.assign(allFilled, again.filled);
      if (again.open.length) {
        return {
          status: "needs_input",
          message: "LinkedIn needs answers to these questions. Call continue_application with answers keyed by question label (or fill them in the browser and call continue_application with no answers).",
          job,
          questions: again.open.some((q) => q.error) ? again.open.filter((q) => q.error) : again.open,
          filled: allFilled,
          screenshot: await screenshot(page, `questions-${job.id}`),
        };
      }
    }
  }
  return { status: "stuck", message: "Gave up after 15 steps. Check the browser window.", job, screenshot: await screenshot(page, `stuck-${job.id}`) };
}

export async function startEasyApply(jobId: string, answers: Record<string, string> = {}): Promise<StepResult> {
  if (!/^\d+$/.test(jobId)) throw new Error("job_id must be the numeric LinkedIn job id");
  if (!(await isLoggedIn())) throw new Error("Not logged in to LinkedIn. Run linkedin_login first.");
  if (current) await current.page.close().catch(() => {});

  const page = await newPage();
  const url = `https://www.linkedin.com/jobs/view/${jobId}/`;
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.bringToFront();
  await page.waitForTimeout(2500);

  const title = ((await page.locator("h1").first().innerText().catch(() => "")) || "").trim();
  const company = ((await page.locator(".job-details-jobs-unified-top-card__company-name, .jobs-unified-top-card__company-name").first().innerText().catch(() => "")) || "").trim();
  current = { page, jobId, title, company, url };
  const job = { id: jobId, title, company, url };

  if (await page.getByText(/applied \d+ \w+ ago|application submitted/i).first().isVisible().catch(() => false)) {
    return { status: "already_applied", message: "You've already applied to this job.", job };
  }

  const easy = page.locator("button.jobs-apply-button, button").filter({ hasText: /easy apply/i }).first();
  if (!(await easy.isVisible({ timeout: 5000 }).catch(() => false))) {
    const applyBtn = page.locator("button.jobs-apply-button, a.jobs-apply-button").first();
    let externalUrl: string | undefined;
    if (await applyBtn.isVisible().catch(() => false)) {
      const popup = page.context().waitForEvent("page", { timeout: 8000 }).catch(() => null);
      await applyBtn.click().catch(() => {});
      const p = await popup;
      if (p) {
        await p.waitForLoadState("domcontentloaded").catch(() => {});
        externalUrl = p.url();
      }
    }
    await logApplication({ jobId, title, company, url, status: "external", at: new Date().toISOString(), note: externalUrl });
    return {
      status: "external",
      message: "This job doesn't use Easy Apply; it applies on the company's own site. That page is open in the browser for you to finish.",
      job,
      externalUrl,
    };
  }

  await easy.click();
  await dialog(page).waitFor({ timeout: 10_000 });
  return advance(answers);
}

export async function continueApplication(answers: Record<string, string> = {}): Promise<StepResult> {
  return advance(answers);
}

export async function submitApplication(): Promise<StepResult> {
  if (!current) throw new Error("No application in progress.");
  const { page, jobId, title, company, url } = current;
  const job = { id: jobId, title, company, url };
  const submit = btn(page, /submit application/i);
  if (!(await submit.isVisible().catch(() => false))) {
    return { status: "stuck", message: "The Submit button isn't showing. Run continue_application to finish the remaining steps first.", job };
  }
  await submit.click();
  const sent = await page
    .getByText(/application was sent|application sent|your application was submitted/i)
    .first()
    .waitFor({ timeout: 15_000 })
    .then(() => true)
    .catch(() => false);
  await logApplication({ jobId, title, company, url, status: "submitted", at: new Date().toISOString(), note: sent ? undefined : "confirmation not detected" });
  await page.keyboard.press("Escape").catch(() => {});
  current = null;
  return {
    status: "submitted",
    message: sent ? `Application sent to ${company || "the company"} for "${title}".` : "Clicked Submit, but didn't see LinkedIn's confirmation. Check the browser window.",
    job,
  };
}

export async function cancelApplication(): Promise<string> {
  if (!current) return "No application in progress.";
  const { page, jobId, title, company, url } = current;
  await page.keyboard.press("Escape").catch(() => {});
  const discard = page.getByRole("button", { name: /discard/i }).first();
  if (await discard.isVisible({ timeout: 2000 }).catch(() => false)) await discard.click();
  await logApplication({ jobId, title, company, url, status: "abandoned", at: new Date().toISOString() });
  current = null;
  return "Application discarded.";
}
