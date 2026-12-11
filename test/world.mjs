// What the tests share: every hook run the way Cursor runs it (a process of its own, the hook's JSON on stdin, JSON back
// on stdout), a signed-in add-on against a stand-in Geniffy, and a small repository.
import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { startFake } from "./fake-geniffy.mjs";

export const SCRIPTS = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "scripts");
export const project = path.join(os.tmpdir(), "demo-app");
export const pause = (ms) => new Promise((ok) => setTimeout(ok, ms));

// The saves this computer still has to do, one that failed among them.
export function jobs(home) {
  const turns = path.join(home, "turns");
  return (fs.existsSync(turns) ? fs.readdirSync(turns) : []).filter((f) => f.endsWith(".job.json")).flatMap((name) => {
    try {
      return [{ name, job: JSON.parse(fs.readFileSync(path.join(turns, name), "utf8")) }];
    } catch {
      return [];     // done, or being written, this very moment
    }
  });
}

// The save goes on after its hook is done: wait until every job of this computer's is finished, or has failed.
export async function settled(home, ms = 20_000) {
  for (const until = Date.now() + ms; Date.now() < until; await pause(25)) {
    if (jobs(home).every((j) => j.job.failed)) return;
  }
  throw new Error("a save did not finish");
}

export async function until(check, ms = 8000) {
  for (const end = Date.now() + ms; Date.now() < end; await pause(50)) if (check()) return true;
  return check();
}

// What Cursor sends every hook, plus the event's own fields.
export const hook = (event, fields = {}) => ({
  conversation_id: "c1", generation_id: "g1", hook_event_name: event, workspace_roots: [project], cursor_version: "3.4.1",
  model: "claude-opus-5-5-thinking-max", model_id: "claude-opus-5-5", user_email: null, transcript_path: null, ...fields });

// The script hooks.json runs for an event, with the hook's input. wait: false leaves the save running behind it.
const FOR = { sessionStart: "session-start", beforeSubmitPrompt: "prompt", afterAgentResponse: "reply", stop: "stop", sessionEnd: "stop",
              beforeMCPExecution: "allow-reads", afterMCPExecution: "tool-ran", afterFileEdit: "tool-ran", postToolUse: "tool-ran",
              postToolUseFailure: "tool-ran" };

export function script(name, { input = {}, args = [], env, onStdout } = {}) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [path.join(SCRIPTS, name), ...args], { env, stdio: ["pipe", "pipe", "pipe"] });
    let out = "", err = "";
    child.stdout.on("data", (d) => { out += d; onStdout?.(out); });
    child.stderr.on("data", (d) => { err += d; });
    child.on("close", (code) => resolve({ code, out, err, json: () => JSON.parse(out || "{}") }));
    child.stdin.end(JSON.stringify(input));
  });
}

export async function fire(env, event, fields, { wait = true } = {}) {
  const r = await script(`${FOR[event]}.mjs`, { env, input: hook(event, fields) });
  if (r.code || r.err) throw new Error(`${event}: exit ${r.code} ${r.err}`);
  if (wait && FOR[event] === "stop") await settled(env.GENIFFY_PLUGIN_HOME);
  return r.json();
}

// A turn as Cursor tells of it: the prompt, what the agent did, what it said, and its end.
export async function turn(env, prompt, events = [], answer, about = {}) {
  const sent = await fire(env, "beforeSubmitPrompt", { prompt, ...about });
  for (const [event, fields] of events) await fire(env, event, { ...about, ...fields });
  if (answer !== undefined) await fire(env, "afterAgentResponse", { text: answer, ...about });
  await fire(env, "stop", { status: "completed", loop_count: 0, ...about });
  return sent;
}

export async function setup(opts) {
  const fake = await startFake(opts);
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "geniffy-cursor-"));
  const env = { ...process.env, GENIFFY_API_URL: fake.base, GENIFFY_PLUGIN_HOME: home, GENIFFY_NO_BROWSER: "1", GENIFFY_API_KEY: "",
                GENIFFY_EDIT_LINES: "", CURSOR_PROJECT_DIR: "" };
  return { fake, home, env };
}

// Signed in without the browser: the fake's tokens are issued as its sign-in would.
export function signIn(fake, home) {
  fake.s.access.set("gnf_at_test", { exp: Date.now() + 3600_000, family: "f" });
  fs.writeFileSync(path.join(home, "credentials.json"), JSON.stringify({
    access_token: "gnf_at_test", refresh_token: "gnf_rt_test", client_id: "c", expires_at: Date.now() + 3600_000,
    scope: "memory:read memory:write" }));
}
export async function signedIn(opts) {
  const world = await setup(opts);
  signIn(world.fake, world.home);
  return world;
}

export async function tidy({ fake, home }, ...dirs) {
  await fake.close();
  for (const d of [home, ...dirs]) fs.rmSync(d, { recursive: true, force: true, maxRetries: 5 });
}

export function repo(files = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "shipments-"));
  const git = (...args) => execFileSync("git", args, { cwd: dir, stdio: "ignore" });
  git("init", "-q", "-b", "fix/fixture");
  git("config", "user.email", "test@example.com");
  git("config", "user.name", "Test");
  git("remote", "add", "origin", "https://x-access-token:s3cr3t@github.com/acme/shipments.git");
  for (const [f, text] of Object.entries({ "src/db.py": "SCHEMA = 3\n", ...files })) {
    fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
    fs.writeFileSync(path.join(dir, f), text);
  }
  git("add", ".");
  git("commit", "-q", "-m", "first");
  return { dir, git };
}

export const said = (save) => save.messages.map((m) => m.content);
