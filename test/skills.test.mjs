// Skills in Cursor, run the way Cursor runs its hooks (a child process, the hook's JSON on stdin, JSON back on stdout)
// against a stand-in Geniffy: a failed shell command gets the fix this project learned for that error beside it
// (secrets removed before the error leaves the computer), a failure hidden behind a pipe too, nothing is said when
// there is nothing to hand over, a fix that was followed by the command passing is counted as helped, and at the
// start of a chat each skill is checked against the code on disk.
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { startFake } from "./fake-geniffy.mjs";

const SCRIPTS = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "scripts");

function run(script, { input = {}, env } = {}) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [path.join(SCRIPTS, script)], { env, stdio: ["pipe", "pipe", "pipe"] });
    let out = "", err = "";
    child.stdout.on("data", (d) => { out += d; });
    child.stderr.on("data", (d) => { err += d; });
    child.on("close", (code) => resolve({ code, out, err, json: () => JSON.parse(out || "{}") }));
    child.stdin.end(JSON.stringify(input));
  });
}

async function signedIn() {
  const fake = await startFake();
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "geniffy-cursor-k-"));
  const env = { ...process.env, GENIFFY_API_URL: fake.base, GENIFFY_PLUGIN_HOME: home, GENIFFY_NO_BROWSER: "1" };
  const access = "gnf_at_test";
  fake.s.access.set(access, { exp: Date.now() + 3600_000, family: "f" });
  fs.writeFileSync(path.join(home, "credentials.json"), JSON.stringify({
    access_token: access, refresh_token: "gnf_rt_test", client_id: "c", expires_at: Date.now() + 3600_000,
    scope: "memory:read memory:write" }));
  return { fake, home, env };
}

const CARD = "Skill: Date tests that fail only on CI in the evening: use the project's clock helper\n" +
  "Use it when: date tests pass on a laptop but fail on CI after 18:30 IST\nSteps:\n" +
  "1. Replace new Date() with clock.today() in src/dates.ts\n2. Run TZ=UTC npm test -- dates\n" +
  "How to check: the date tests pass with TZ=UTC";
const DATES = { id: 9, only: "dates.test", card: CARD, review: "live",
                mentions: { files: ["src/dates.ts"], commands: ["TZ=UTC npm test -- dates"], symbols: ["clock.today()"] } };
const ERROR = "FAIL src/dates.test.ts\n  expected 2026-11-30 received 2026-12-01\n" +
              "  at Object.<anonymous> (src/dates.test.ts:12:5)\nkey sk-" + "ant-abcdefghijklmnop1234 in env";

const shop = path.join(os.tmpdir(), "shop");
const ran = (fields) => ({ conversation_id: "c1", generation_id: "g1", hook_event_name: "postToolUse", workspace_roots: [shop],
                           tool_name: "Shell", tool_use_id: "t1", tool_input: { command: "npm test -- dates" }, ...fields });
const failedRun = (extra = {}) => ran({ tool_output: JSON.stringify({ exitCode: 1, stdout: "", stderr: ERROR }), ...extra });

test("a failed shell command gets the fix this project learned for that error, beside it", async () => {
  const { fake, env } = await signedIn();
  fake.s.skills = [DATES];
  try {
    const r = await run("tool-ran.mjs", { input: failedRun(), env });
    assert.equal(r.code, 0, r.err);
    const out = r.json();
    assert.match(out.additional_context, /^Geniffy: this project has a proven fix for an error like this one/);
    assert.match(out.additional_context, /clock\.today\(\)/);
    assert.equal(fake.s.matched.length, 1);
    assert.equal(fake.s.matched[0].project, "shop");
    assert.match(fake.s.matched[0].error, /\$ npm test -- dates$/);
    assert.ok(!fake.s.matched[0].error.includes(`sk-${"ant"}-abcdefghijklmnop1234`), "the secret never leaves the computer");
  } finally { fake.close(); }
});

test("a tool failure Cursor reports on its own hook gets the same fix, once", async () => {
  const { fake, env } = await signedIn();
  fake.s.skills = [DATES];
  try {
    const failure = ran({ hook_event_name: "postToolUseFailure", failure_type: "error", error_message: ERROR, is_interrupt: false });
    delete failure.tool_output;
    const first = await run("tool-ran.mjs", { input: failure, env });
    assert.match(first.json().additional_context, /proven fix/);
    // the same call reported again (both hooks fired for it): handed out once
    const second = await run("tool-ran.mjs", { input: failedRun(), env });
    assert.deepEqual(second.json(), {});
  } finally { fake.close(); }
});

test("a failure piped through tail, which ends at exit code 0, still gets the fix", async () => {
  const { fake, env } = await signedIn();
  fake.s.skills = [DATES];
  try {
    const piped = ran({ tool_use_id: "t2", tool_input: { command: "npm test -- dates 2>&1 | tail -20" },
                        tool_output: JSON.stringify({ exitCode: 0, stdout: `${ERROR}\nTests: 1 failed, 4 passed` }) });
    const r = await run("tool-ran.mjs", { input: piped, env });
    assert.match(r.json().additional_context, /proven fix/);
    // as Cursor's terminal shows it: the word that opens the line is behind its colours, and they go nowhere
    const coloured = ran({ tool_use_id: "t3", tool_input: { command: "npm run dates | cat" },
                           tool_output: JSON.stringify({ exitCode: 0, stdout: "\u001b[31mError:\u001b[39m dates.test: \u001b[1moff by a day\u001b[22m" }) });
    assert.match((await run("tool-ran.mjs", { input: coloured, env })).json().additional_context, /proven fix/);
    assert.match(fake.s.matched.at(-1).error, /^Error: dates\.test: off by a day\n/);
  } finally { fake.close(); }
});

test("nothing is said for an unrelated error, an older Geniffy, a permission refusal or a signed-out Cursor", async () => {
  const { fake, home, env } = await signedIn();
  fake.s.skills = [DATES];
  try {
    const other = await run("tool-ran.mjs", { input: failedRun({ tool_output: JSON.stringify({ exitCode: 1, stderr: "docker: permission denied" }) }), env });
    assert.deepEqual(other.json(), {});
    const refused = await run("tool-ran.mjs", { input: ran({ hook_event_name: "postToolUseFailure", failure_type: "permission_denied", error_message: "denied" }), env });
    assert.deepEqual(refused.json(), {});
    fake.s.skills = null;   // a Geniffy from before skills
    const older = await run("tool-ran.mjs", { input: failedRun({ tool_use_id: "t3" }), env });
    assert.deepEqual(older.json(), {});
    fake.s.skills = [DATES];
    fs.rmSync(path.join(home, "credentials.json"));
    const out = await run("tool-ran.mjs", { input: failedRun({ tool_use_id: "t4" }), env });
    assert.deepEqual(out.json(), {});
  } finally { fake.close(); }
});

test("the command passing after a fix was handed out is counted as helped; the same error again as not", async () => {
  const { fake, env } = await signedIn();
  fake.s.skills = [DATES];
  try {
    await run("tool-ran.mjs", { input: failedRun(), env });
    const passed = ran({ tool_use_id: "t5", tool_input: { command: "TZ=UTC npm test -- dates" },
                         tool_output: JSON.stringify({ exitCode: 0, stdout: "Tests: 5 passed" }) });
    await run("tool-ran.mjs", { input: passed, env });
    assert.deepEqual(fake.s.outcomes, [{ id: 9, helped: true }]);
    await run("tool-ran.mjs", { input: failedRun({ tool_use_id: "t6" }), env });
    await run("tool-ran.mjs", { input: failedRun({ tool_use_id: "t7", tool_output: JSON.stringify({ exitCode: 1, stderr: ERROR.replace(":12:5", ":14:5") }) }), env });
    assert.deepEqual(fake.s.outcomes, [{ id: 9, helped: true }, { id: 9, helped: false }]);
  } finally { fake.close(); }
});

test("at the start of a chat, a skill whose file is gone is set aside before the briefing", async () => {
  const { fake, env } = await signedIn();
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), "shop-"));
  execFileSync("git", ["init", "-q"], { cwd: repo });
  fs.writeFileSync(path.join(repo, "README.md"), "shop\n");
  fake.s.skills = [DATES];
  try {
    // a computer too busy to look at the code within the hook's few seconds leaves it for the next chat's start
    let r;
    for (let i = 0; i < 3 && !fake.s.checked.length; i++) {
      r = await run("session-start.mjs", { input: { conversation_id: "c1", hook_event_name: "sessionStart", workspace_roots: [repo] }, env });
    }
    assert.equal(r.code, 0, r.err);
    assert.equal(fake.s.checked.length, 1);
    assert.equal(fake.s.checked[0].id, 9);
    assert.equal(fake.s.checked[0].ok, false);
    assert.deepEqual(fake.s.checked[0].missing.sort(), ["clock.today()", "src/dates.ts"]);
    assert.ok("additional_context" in r.json());
  } finally { fake.close(); fs.rmSync(repo, { recursive: true, force: true }); }
});
