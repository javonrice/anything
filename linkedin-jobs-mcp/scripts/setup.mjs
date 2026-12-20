#!/usr/bin/env node
// One-time setup: builds the server, installs the browser, creates your profile file,
// and adds the server to the Claude Desktop app's config. Safe to run again.
import { execSync } from "node:child_process";
import { existsSync, promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const run = (cmd) => execSync(cmd, { cwd: root, stdio: "inherit" });
const step = (msg) => console.log(`\n==> ${msg}`);

step("Installing dependencies and building");
run("npm install");

step("Installing the browser used for applying (Chromium)");
run("npx playwright install chromium");

step("Creating your profile file");
const home = process.env.LINKEDIN_MCP_HOME ?? path.join(os.homedir(), ".linkedin-jobs-mcp");
const profile = path.join(home, "profile.json");
await fs.mkdir(home, { recursive: true });
if (existsSync(profile)) {
  console.log(`Keeping your existing ${profile}`);
} else {
  await fs.copyFile(path.join(root, "profile.example.json"), profile);
  console.log(`Created ${profile} — open it and fill in your details and answers.`);
}

step("Adding the server to Claude Desktop");
const configDir =
  process.platform === "darwin"
    ? path.join(os.homedir(), "Library", "Application Support", "Claude")
    : process.platform === "win32"
      ? path.join(process.env.APPDATA ?? path.join(os.homedir(), "AppData", "Roaming"), "Claude")
      : path.join(os.homedir(), ".config", "Claude");
const configFile = path.join(configDir, "claude_desktop_config.json");

let config = {};
if (existsSync(configFile)) {
  const raw = await fs.readFile(configFile, "utf8");
  try {
    config = raw.trim() ? JSON.parse(raw) : {};
  } catch {
    console.error(`\n${configFile} isn't valid JSON, so I didn't touch it. Fix it or add this by hand:`);
    console.error(JSON.stringify({ "linkedin-jobs": entry() }, null, 2));
    process.exit(1);
  }
  await fs.copyFile(configFile, `${configFile}.bak`);
  console.log(`Backed up your config to ${configFile}.bak`);
}

function entry() {
  // Absolute paths, so Claude Desktop finds Node even when it isn't on its PATH.
  return { command: process.execPath, args: [path.join(root, "dist", "index.js")] };
}

config.mcpServers = { ...(config.mcpServers ?? {}), "linkedin-jobs": entry() };
await fs.mkdir(configDir, { recursive: true });
await fs.writeFile(configFile, JSON.stringify(config, null, 2) + "\n");
console.log(`Updated ${configFile}`);

console.log(`
Done! Next:
  1. Fill in ${profile}
  2. Quit Claude Desktop completely and reopen it.
  3. In a new chat, ask: "Find remote data analyst jobs posted in the last 24 hours."
     The first time you apply, a browser window opens — log in to LinkedIn yourself.
`);
