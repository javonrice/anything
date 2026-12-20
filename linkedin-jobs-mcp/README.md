# linkedin-jobs-mcp

An MCP server that lets Claude find new LinkedIn jobs and help you apply to them.

- **Find jobs.** Search LinkedIn's public job listings with filters such as date posted, remote/hybrid, experience level and Easy Apply. Searching never logs in, so it doesn't touch your account.
- **Watch for new jobs.** Save a search, then ask "anything new?". The server remembers which jobs you've already seen.
- **Apply.** Claude opens the job in a real Chrome window that's logged in as you and fills out the Easy Apply form from your profile. It asks you about any question it can't answer, then **stops at the review page**. Nothing is sent until you say so. Jobs that apply on the company's own site are opened in the browser for you to finish.

> ⚠️ LinkedIn's User Agreement doesn't allow automated activity on its site, and accounts that apply too fast can be restricted. This server keeps you in the loop: you approve every submission, it uses a visible browser you log into yourself, and searching runs logged out. Still, use it at a human pace (a handful of applications at a time, not hundreds), and use it at your own risk.

## Two ways to run it

| | Cloudflare (`cloudflare/`) | Local (`src/`) |
|---|---|---|
| Works in | Claude on the web, phone and desktop | Claude Desktop / Claude Code on your computer |
| Search, details, saved searches, new jobs | ✅ | ✅ |
| Applying | Gives you the apply link; logs what you applied to | Fills Easy Apply forms in a browser, submits after you OK it |

### Cloudflare (Claude chat connector)

```bash
cd cloudflare && npm install
npx wrangler deploy                      # creates the Worker and its KV storage
npx wrangler secret put MCP_TOKEN        # paste a long random string
```

Then in Claude: **Settings → Connectors → Add custom connector**, and use the URL
`https://linkedin-jobs-mcp.<your-subdomain>.workers.dev/mcp/<MCP_TOKEN>`.
Anyone with that URL can use the connector, so keep it private. To change it, run `wrangler secret put MCP_TOKEN` again.

## Local setup

Requires Node 18+. The quickest way is `npm run setup`, which installs everything, creates your profile file and adds the server to Claude Desktop. Or do it by hand:

```bash
git clone <this repo> && cd linkedin-jobs-mcp
npm install                       # also builds to dist/
npx playwright install chromium   # the browser used for applying
```

### Add it to Claude

**Claude Desktop**: edit `claude_desktop_config.json` (Settings → Developer → Edit Config):

```json
{
  "mcpServers": {
    "linkedin-jobs": {
      "command": "node",
      "args": ["/absolute/path/to/linkedin-jobs-mcp/dist/index.js"]
    }
  }
}
```

**Claude Code**:

```bash
claude mcp add linkedin-jobs -- node /absolute/path/to/linkedin-jobs-mcp/dist/index.js
```

### Fill in your profile

Copy `profile.example.json` to `~/.linkedin-jobs-mcp/profile.json` and edit it:

```bash
mkdir -p ~/.linkedin-jobs-mcp && cp profile.example.json ~/.linkedin-jobs-mcp/profile.json
```

`answers` maps part of a screening question's text to your answer. For example, `"sponsorship": "No"` answers any question containing "sponsorship". For dropdowns and Yes/No questions, the answer has to match one of the options. Anything it can't answer, Claude asks you, and you can add the new answer to the file so it's filled automatically next time.

## Using it

Just talk to Claude:

- "Find remote entry-level data analyst jobs posted in the last 24 hours."
- "Save that as 'remote analyst' and check it for new jobs every morning."
- "Any new jobs on my saved searches?"
- "Tell me more about the second one. Is it Easy Apply?"
- "Apply to it." The first time, a browser window opens: log in to LinkedIn yourself (the session is saved). Claude fills the form, asks about anything it doesn't know, shows you the review screen, and submits only after you say yes.
- "What have I applied to?"

## Tools

| Tool | What it does |
|---|---|
| `search_jobs` | Search listings (keywords, location, posted within, workplace, experience, job type, Easy Apply only) |
| `get_job_details` | Full description, seniority, applicant count, Easy Apply vs. external |
| `save_search` / `list_saved_searches` / `delete_saved_search` | Manage saved searches |
| `check_new_jobs` | Run saved searches and return only jobs you haven't seen |
| `linkedin_login` | Open the browser so you can log in yourself (once) |
| `start_easy_apply` | Open a job and fill its Easy Apply form; stops for questions or at review |
| `continue_application` | Supply answers (or fill them in the browser yourself) and keep going |
| `submit_application` | Send it. Requires `confirm: true` after you approve |
| `cancel_application` | Discard the form in progress |
| `list_applications` | Log of submitted / external / abandoned applications |
| `close_browser`, `get_setup_info` | Housekeeping |

## Options (environment variables)

| Variable | Default | Purpose |
|---|---|---|
| `LINKEDIN_MCP_HOME` | `~/.linkedin-jobs-mcp` | Where profile, saved searches, seen jobs, application log, browser session and screenshots are kept |
| `LINKEDIN_MCP_BROWSER_CHANNEL` | (bundled Chromium) | Set to `chrome` to use your installed Google Chrome |
| `LINKEDIN_MCP_BROWSER_PATH` | | Path to a specific Chrome/Chromium executable |
| `LINKEDIN_MCP_HEADLESS` | `0` | `1` hides the browser (only for testing; keep it visible for real use) |

## Notes and limits

- Search uses LinkedIn's public guest job pages. If LinkedIn sends a "429" or a bot check, the server backs off and retries, then tells you to wait a few minutes. This happens more on cloud/VPN IPs than on a home connection.
- LinkedIn changes its page layout from time to time. If the form filler stops finding buttons, it returns `stuck` with a screenshot and the browser stays open so you can finish by hand.
- Your session cookie stays in `~/.linkedin-jobs-mcp/browser-profile`. Don't share that folder.
