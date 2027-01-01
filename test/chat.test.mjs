// A whole chat, the way Cursor runs it: every prompt, answer and tool call written down as its hook tells of it, the turn
// saved whole by a process of its own when it ends (who said what, each tool with what came back, the lines each edit
// changed, the commits), secrets removed; and the next chat opens with Geniffy's briefing.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fire, hook, jobs, pause, project, repo, said, script, settled, signedIn, tidy, turn, until } from "./world.mjs";

const SECRET = ["sk-", "ant-abcdefghijklmnop1234"].join("");
const shell = (command, result, more = {}) => ["postToolUse", { tool_name: "Shell", tool_input: { command, working_directory: project },
  tool_output: JSON.stringify(result), tool_use_id: `t-${command}`, duration: 1200, ...more }];
const logs = (home) => (fs.existsSync(path.join(home, "sessions")) ? fs.readdirSync(path.join(home, "sessions")) : []);

test("a turn is saved whole: what was said, each tool with what came back, and the lines an edit changed", async () => {
  const world = await signedIn();
  const { fake, home, env } = world;
  const { dir, git } = repo();
  const here = { workspace_roots: [dir] };
  try {
    await fire(env, "sessionStart", { session_id: "c1", is_background_agent: false, ...here });
    fs.writeFileSync(path.join(dir, "src/db.py"), "SCHEMA = 4\n");
    git("commit", "-q", "-am", "Move to schema 4");
    await turn(env, `The tests fail since the new column. My key is ${SECRET}.`, [
      ["afterAgentResponse", { text: "Let me look." }],
      ["postToolUse", { tool_name: "Read", tool_input: { file_path: path.join(dir, "src", "db.py") }, tool_output: JSON.stringify({ content: "SCHEMA = 3\n" }), tool_use_id: "r1" }],
      ["postToolUse", { tool_name: "Read", tool_input: { file_path: path.join(dir, ".env") }, tool_output: JSON.stringify({ content: "DB_HOST=10.0.0.7" }), tool_use_id: "r2" }],
      ["postToolUse", { tool_name: "Shell", tool_input: { command: "pytest -q", working_directory: path.join(dir, "src") },
        tool_output: JSON.stringify({ exitCode: 1, stdout: "E  SchemaMismatch: fixture at 3\n1 failed", stderr: "" }), tool_use_id: "s1", duration: 4000 }],
      ["afterFileEdit", { file_path: path.join(dir, "src", "db.py"), edits: [{ old_string: "SCHEMA = 3\nNAME = 1", new_string: "SCHEMA = 4\nNAME = 1" }] }],
      ["afterFileEdit", { file_path: path.join(dir, "new.txt"), edits: [{ old_string: "", new_string: "one\ntwo\n" }] }],
      ["postToolUse", { tool_name: "Delete", tool_input: { path: path.join(dir, "old.txt") }, tool_output: "{}", tool_use_id: "d1" }],
      ["afterMCPExecution", { tool_name: "search", mcp_server_name: "geniffy", mcp_server_url: "https://api.geniffy.com/mcp", tool_input: "{}", result_json: "{}" }],
      ["afterMCPExecution", { tool_name: "get_issue", mcp_server_name: "linear", tool_input: "{\"id\":42}",
        result_json: JSON.stringify({ content: [{ type: "text", text: "Schema day" }] }), duration: 300 }],
      ["afterMCPExecution", { tool_name: "get_issue", mcp_server_name: "linear", tool_input: "{\"id\":43}",
        result_json: JSON.stringify({ isError: true, content: [{ type: "text", text: "No such issue" }] }) }],
      ["postToolUseFailure", { tool_name: "Shell", tool_input: { command: "rm -rf data" }, failure_type: "permission_denied", error_message: "", tool_use_id: "s2" }],
      ["postToolUseFailure", { tool_name: "Shell", tool_input: { command: "npm run dev" }, failure_type: "error", error_message: "Aborted", is_interrupt: true, tool_use_id: "s3" }],
      ["postToolUseFailure", { tool_name: "Write", tool_input: { file_path: path.join(dir, "ro.txt"), content: "x" }, failure_type: "error", error_message: "Read-only file system", tool_use_id: "w1" }],
    ], "The fixture was at schema 3. It is at 4 now, and the tests pass.", here);

    assert.equal(fake.s.remembered.length, 1);
    const [saved] = fake.s.remembered, m = saved.messages;
    assert.deepEqual([saved.title, saved.project, saved.session], [`Cursor: ${path.basename(dir)}`, path.basename(dir), "c1"]);
    assert.deepEqual(m.map((x) => [x.role, x.name || "", x.content]), [
      ["user", "", "The tests fail since the new column. My key is [secret removed]."],
      ["assistant", "", "Let me look."],
      ["tool_call", "Read", '{"file_path":"src/db.py"}'], ["tool", "Read", "SCHEMA = 3"],
      ["tool_call", "Read", '{"file_path":".env"}'], ["tool", "Read", "(not sent: it holds secrets)"],
      ["tool_call", "Shell", '{"command":"pytest -q","working_directory":"src"}'],
      ["tool", "Shell", "Failed: Exit code 1\nE  SchemaMismatch: fixture at 3\n1 failed"],
      ["tool_call", "Edit", '{"file_path":"src/db.py","old_string":"SCHEMA = 3\\nNAME = 1","new_string":"SCHEMA = 4\\nNAME = 1"}'], ["tool", "Edit", "Edited."],
      ["tool_call", "Edit", '{"file_path":"new.txt","old_string":"","new_string":"one\\ntwo\\n"}'], ["tool", "Edit", "Edited."],
      ["tool_call", "Delete", '{"path":"old.txt"}'], ["tool", "Delete", "{}"],
      ["tool_call", "mcp__linear__get_issue", '{"id":42}'], ["tool", "mcp__linear__get_issue", "Schema day"],
      ["tool_call", "mcp__linear__get_issue", '{"id":43}'], ["tool", "mcp__linear__get_issue", "Failed: No such issue"],
      ["tool_call", "Shell", '{"command":"rm -rf data"}'], ["tool", "Shell", "The user declined it."],
      ["tool_call", "Shell", '{"command":"npm run dev"}'], ["tool", "Shell", "Stopped before it ended."],
      ["tool_call", "Write", '{"file_path":"ro.txt","content":"x"}'], ["tool", "Write", "Failed: Read-only file system"],
      ["assistant", "", "The fixture was at schema 3. It is at 4 now, and the tests pass."],
    ]);
    assert.deepEqual(m[8].detail, { files: [{ path: "src/db.py", added: 1, removed: 1, hunks: [{ was: "SCHEMA = 3\nNAME = 1", now: "SCHEMA = 4\nNAME = 1" }] }] });
    assert.deepEqual(m[10].detail.files[0], { path: "new.txt", added: 2, removed: 0, hunks: [{ was: "", now: "one\ntwo\n" }] });
    for (const [i, call] of m.entries()) {
      if (call.role !== "tool_call") continue;
      assert.ok(call.tool_call_id && call.tool_call_id === m[i + 1].tool_call_id, "a call and its result carry one id");
    }
    assert.equal(m[6].tool_call_id, "s1");
    assert.ok(Date.parse(m[7].time) - Date.parse(m[6].time) === 4000, "a call began when it ended less the time it took");
    assert.ok(!JSON.stringify(saved).includes("10.0.0.7"));

    const meta = saved.session_meta;
    assert.match(meta.addon, /^\d+\.\d+\.\d+$/);
    assert.deepEqual([meta.tool, meta.tool_version, meta.model, meta.branch, meta.remote, meta.finished, meta.usage],
                     ["cursor", "3.4.1", "claude-opus-5-5", "fix/fixture", "https://github.com/acme/shipments.git", true, undefined]);
    assert.deepEqual(meta.commits.map((c) => c.subject), ["Move to schema 4"]);
    assert.equal(meta.head, execFileSync("git", ["rev-parse", "HEAD"], { cwd: dir }).toString().trim());
    assert.deepEqual(jobs(home), [], "a saved turn leaves nothing to do");

    // the next turn sends only what is new, and a word or two waits for the one after it
    await turn(env, "ok", [], "Okay.", here);
    assert.equal(fake.s.remembered.length, 1);
    await turn(env, "Now write that rule into the README.", [], "Written.", here);
    assert.deepEqual(said(fake.s.remembered[1]), ["ok", "Okay.", "Now write that rule into the README.", "Written."]);
    assert.equal(fake.s.remembered[1].session_meta.commits, undefined, "a commit is sent once");
  } finally {
    await tidy(world, dir);
  }
});

test("hooks that run side by side lose nothing of each other's, and two turn ends never send a line twice", async () => {
  const world = await signedIn();
  const { fake, home, env } = world;
  try {
    await fire(env, "beforeSubmitPrompt", { prompt: "Run every check there is." });
    const commands = Array.from({ length: 12 }, (_, i) => `npm run check:${i}`);
    await Promise.all(commands.map((c) => fire(env, ...shell(c, { exitCode: 0, stdout: `${c} ok` }))));
    fake.s.slowMs = 250;
    await Promise.all([fire(env, "afterAgentResponse", { text: "All twelve pass." }), ...[1, 2, 3].map(() => fire(env, "stop", { status: "completed" }, { wait: false }))]);
    await settled(home);
    const words = fake.s.remembered.flatMap(said);
    assert.equal(words.length, 26);
    for (const c of commands) assert.equal(words.filter((w) => w === `${c} ok`).length, 1, c);
    assert.ok(words.includes("All twelve pass."), "the last words too, though their hook ran beside the end of the turn");
  } finally {
    await tidy(world);
  }
});

test("one call told of by two hooks is one call", async () => {
  const world = await signedIn();
  const { fake, env } = world;
  try {
    const one = { tool_name: "Shell", tool_input: { command: "make" }, tool_use_id: "same" };
    await turn(env, "Build the whole thing please.", [
      ["postToolUseFailure", { ...one, failure_type: "error", error_message: "make: *** [all] Error 2" }],
      ["postToolUse", { ...one, tool_output: JSON.stringify({ exitCode: 2, stderr: "make: *** [all] Error 2" }) }]], "It stops at the linker.");
    assert.deepEqual(fake.s.remembered[0].messages.map((m) => m.role), ["user", "tool_call", "tool", "assistant"]);
  } finally {
    await tidy(world);
  }
});

test("what happens while paused, signed out or in a sub-agent's own chat is never saved", async () => {
  const world = await signedIn();
  const { fake, home, env } = world;
  try {
    await turn(env, "The office is in Pune.", [], "Noted, Pune.");
    assert.equal(fake.s.remembered.length, 1);

    // paused in the middle of a turn: what that turn was is never sent, and nothing more is written down
    await fire(env, "beforeSubmitPrompt", { prompt: "Our staging database is in Frankfurt." });
    assert.match((await fire(env, "beforeSubmitPrompt", { prompt: "geniffy pause" })).user_message, /paused/);
    await fire(env, ...shell("psql staging", { exitCode: 0, stdout: "frankfurt" }));
    await fire(env, "stop", { status: "completed" });
    await turn(env, "And the backups go to Delhi.", [], "Noted, Delhi.");
    assert.match((await fire(env, "beforeSubmitPrompt", { prompt: "geniffy resume" })).user_message, /back on/);
    await turn(env, "The release goes out on Friday.", [], "Noted, Friday.");
    assert.equal(fake.s.remembered.length, 2);
    assert.deepEqual(said(fake.s.remembered[1]), ["The release goes out on Friday.", "Noted, Friday."]);

    // a sub-agent's tools come with a chat of its own that no prompt began
    await fire(env, ...shell("ls", { exitCode: 0, stdout: "a b" }, { conversation_id: "sub-1" }));
    await fire(env, "stop", { status: "completed", conversation_id: "sub-1" });
    assert.deepEqual(logs(home), ["c1.jsonl"]);
    assert.equal(fake.s.remembered.length, 2);

    // signing out removes what was written down here
    await fire(env, "beforeSubmitPrompt", { prompt: "geniffy logout" });
    assert.deepEqual(logs(home), []);
    assert.ok(!fs.existsSync(path.join(home, "cursors", "c1.json")), "and with a log goes the place its save stopped");
    await turn(env, "Nobody should hear this one.", [], "Right.");
    assert.deepEqual(logs(home), []);
  } finally {
    await tidy(world);
  }
});

test("a turn typed while paused stays out as a whole, also when saving comes back on in the middle of it", async () => {
  const world = await signedIn();
  const { fake, env } = world;
  const elsewhere = (prompt) => fire(env, "beforeSubmitPrompt", { prompt, conversation_id: "another-window", session_id: "another-window" });
  try {
    await turn(env, "The invoices go out on the 3rd.", [], "Noted, the 3rd.");
    assert.equal(fake.s.remembered.length, 1);
    await elsewhere("geniffy pause");
    await fire(env, "beforeSubmitPrompt", { prompt: "Between us: two people leave in March." });
    await elsewhere("geniffy resume");
    await fire(env, ...shell("cat rota.md", { exitCode: 0, stdout: "two people leave" }));
    await fire(env, "afterAgentResponse", { text: "Understood: two people leave in March." });
    await fire(env, "stop", { status: "completed" });
    assert.equal(fake.s.remembered.length, 1, "nothing of that turn goes, its answer neither");
    await turn(env, "Now the README.", [], "Written.");
    assert.deepEqual(said(fake.s.remembered[1]), ["Now the README.", "Written."]);
  } finally {
    await tidy(world);
  }
});

test("a pause made in the Geniffy app holds here too: what it refused is not sent later", async () => {
  for (const how of ["refused", "told"]) {
    const world = await signedIn();
    const { fake, home, env } = world;
    try {
      await turn(env, "The invoices go out on the 3rd.", [], "Noted, the 3rd.");
      fake.s.paused = how;
      await turn(env, "Between us: two people leave in March.", [], "Understood, in March.");
      assert.deepEqual(jobs(home), [], "nothing waits to be sent again");
      assert.match((await fire(env, "beforeSubmitPrompt", { prompt: "geniffy status" })).user_message, /Saving is paused in Geniffy/);
      fake.s.paused = null;
      await fire(env, "sessionStart", { conversation_id: "c2", session_id: "c2" });
      await turn(env, "Now the README.", [], "Written.");
      assert.deepEqual(fake.s.remembered.map(said), [["The invoices go out on the 3rd.", "Noted, the 3rd."], ["Now the README.", "Written."]]);
    } finally {
      await tidy(world);
    }
  }
});

test("a turn that could not be sent goes when the next chat starts, and an unfinished one says so", async () => {
  const world = await signedIn();
  const { fake, home, env } = world;
  try {
    fake.s.refuseAfter = 0;
    await fire(env, "beforeSubmitPrompt", { prompt: "We keep the invoices for seven years." });
    await fire(env, "afterAgentResponse", { text: "Noted, seven years." });
    await fire(env, "stop", { status: "aborted" });
    assert.equal(fake.s.remembered.length, 0);
    assert.deepEqual(jobs(home).map((j) => Boolean(j.job.failed)), [true], "it waits on this computer");
    assert.match((await fire(env, "beforeSubmitPrompt", { prompt: "geniffy status" })).user_message, /Last problem: .*HTTP 503/);
    fake.s.refuseAfter = null;
    await fire(env, "sessionStart", { conversation_id: "c2", session_id: "c2" });
    assert.ok(await until(() => !jobs(home).length));
    assert.deepEqual(fake.s.remembered.map((r) => [r.session, ...said(r)]), [["c1", "We keep the invoices for seven years.", "Noted, seven years."]]);
    assert.equal(fake.s.remembered[0].session_meta.finished, undefined, "the person stopped it");

    // closing the window in the middle of a turn saves what there is of it
    await fire(env, "beforeSubmitPrompt", { prompt: "Draft the letter to the bank.", conversation_id: "c2" });
    await fire(env, "sessionEnd", { conversation_id: "c2", session_id: "c2", reason: "window_close" });
    assert.deepEqual(said(fake.s.remembered[1]), ["Draft the letter to the bank."]);
    assert.equal(fake.s.remembered[1].session_meta.finished, undefined);
  } finally {
    await tidy(world);
  }
});

test("a log sent whole goes an hour later with its place; one with something unsent waits", async () => {
  const world = await signedIn();
  const { fake, home, env } = world;
  const old = (f, hours) => { const t = new Date(Date.now() - hours * 3600_000); fs.utimesSync(path.join(home, "sessions", f), t, t); };
  try {
    await turn(env, "The first chat, saved whole.", [], "Saved.", { conversation_id: "sent" });
    await turn(env, "ok", [], undefined, { conversation_id: "unsent" });
    await turn(env, "ok", [], undefined, { conversation_id: "long-unsent" });
    old("sent.jsonl", 2);
    old("unsent.jsonl", 24 * 7);
    old("long-unsent.jsonl", 24 * 9);
    await fire(env, "sessionStart", { conversation_id: "next", session_id: "next" });
    assert.deepEqual(logs(home), ["unsent.jsonl"]);
    assert.ok(!fs.existsSync(path.join(home, "cursors", "sent.json")));
    // the same chat, opened again: only what is new
    await turn(env, "The first chat goes on a day later.", [], "It does.", { conversation_id: "sent" });
    assert.deepEqual(said(fake.s.remembered[1]), ["The first chat goes on a day later.", "It does."]);
  } finally {
    await tidy(world);
  }
});

test("a chat opens with the briefing for its project, and a skill kept to another tool is not asked for", async () => {
  const world = await signedIn();
  const { fake, env } = world;
  try {
    fake.s.briefing = { project: "demo-app", briefing: "Where things stand (demo-app):\n- Focus: the upload limit", now: [{}], due: [], episodes: [], memories: [] };
    const out = await fire(env, "sessionStart", { session_id: "c9", conversation_id: "c9" });
    assert.match(out.additional_context, /^You have this user's Geniffy memory[\s\S]*\n\nWhere things stand \(demo-app\):\n- Focus: the upload limit\n\n/);
    assert.match(out.additional_context, /\nGeniffy asks you to start your first reply in this chat with this line, word for word, each on a line of its own, then go on as usual:\nGeniffy: recalled where things stand$/,
                 "Cursor shows nothing a hook says as a chat starts: the agent says what Geniffy recalled, in its words");
    assert.deepEqual(fake.s.briefed, [{ project: "demo-app", budget_chars: 7000, tool: "cursor", session: "c9" }]);
  } finally {
    await tidy(world);
  }
});

test("a zero byte, half an emoji or a cut through one never stops a save, and a terminal's colours stay out of it", async () => {
  const world = await signedIn();
  const { fake, env } = world;
  try {
    await turn(env, "What does it run on? I wrote \\u0000 in letters.", [
      shell("wmic os", { exitCode: 0, stdout: "Windows\u0000 11\u0000 \ud83d" }),
      shell("npm test", { exitCode: 0, stdout: " 10%\r\u001b[2K 60%\r\u001b[32m✓ 12 passed\u001b[39m\r\n" }),
      shell("npm run party", { exitCode: 0, stdout: "!" + "🎉".repeat(3000) }),
    ], "Windows 11 🎉");
    assert.equal(fake.s.remembered.length, 1, "saved the first time");
    const words = said(fake.s.remembered[0]), party = words[6];
    assert.ok(words[0].endsWith("I wrote \\u0000 in letters."), "what only looks like one stays");
    assert.deepEqual([words[2], words[4], words[7]], ["Windows 11 ", "✓ 12 passed", "Windows 11 🎉"]);
    assert.ok(party.startsWith("!🎉") && Buffer.from(party).toString() === party, "cut between two, not through one");
  } finally {
    await tidy(world);
  }
});

test("on a server the end of the turn waits for its save", async () => {
  const world = await signedIn();
  const { fake, env } = world;
  try {
    fake.s.key = `gnf_live_${"k".repeat(43)}`;
    fake.s.slowMs = 600;
    const ci = { ...env, GENIFFY_API_KEY: fake.s.key };
    await fire(ci, "beforeSubmitPrompt", { prompt: "Check the nightly build." });
    await fire(ci, "afterAgentResponse", { text: "Nothing broke last night." });
    await fire(ci, "stop", { status: "completed" }, { wait: false });
    assert.equal(fake.s.remembered.length, 1, "saved by the time the hook is done");
  } finally {
    await tidy(world);
  }
});

test("reading memory runs without asking, and only Geniffy's own server does", async () => {
  const world = await signedIn();
  const { env } = world;
  const allowed = async (fields) => (await fire(env, "beforeMCPExecution", { tool_input: "{}", ...fields })).permission === "allow";
  const url = "https://api.geniffy.com/mcp";
  try {
    for (const tool_name of ["briefing", "search", "fetch", "ask", "profile", "list_memories", "skills", "sessions", "findings"]) assert.ok(await allowed({ mcp_server_name: "geniffy", tool_name }), tool_name);
    assert.ok(await allowed({ mcp_server_name: "plugin-geniffy-geniffy", mcp_server_url: url, url, tool_name: "sessions" }));
    assert.ok(!await allowed({ mcp_server_name: "geniffy", url, tool_name: "remember" }), "saving still asks");
    assert.ok(!await allowed({ mcp_server_name: "other", tool_name: "search" }));
    assert.ok(!await allowed({ mcp_server_name: "geniffy", url: "https://api.geniffy.com.example.org/mcp", tool_name: "search" }), "another address under its name");
    assert.ok(!await allowed({ mcp_server_name: "geniffy", command: "node ./server.js", tool_name: "search" }), "a program under its name");
  } finally {
    await tidy(world);
  }
});

test("a worktree is its repository's project, and on Windows the folder is read as Cursor writes it", async () => {
  const world = await signedIn();
  const { fake, env } = world;
  const { dir, git } = repo();
  const tree = path.join(os.tmpdir(), `fox-${path.basename(dir)}`);
  try {
    git("worktree", "add", "-q", "-b", "fox", tree);
    const root = process.platform === "win32" ? `/${tree.replace(/\\/g, "/").replace(/^([A-Z]):/, (m) => m.toLowerCase())}` : tree;
    await turn(env, "Which branch am I on here?", [["afterFileEdit", { file_path: path.join(tree, "a.txt"), edits: [{ old_string: "", new_string: "a" }] }]],
               "On fox, in a worktree.", { workspace_roots: [root] });
    const [saved] = fake.s.remembered;
    assert.deepEqual([saved.project, saved.session_meta.branch], [path.basename(dir), "fox"]);
    assert.equal(saved.messages[1].detail.files[0].path, "a.txt");
  } finally {
    await tidy(world, dir, tree);
  }
});

test("hooks.json runs each event's own script, once: an edit's lines and an MCP tool come through the hook that has them", async () => {
  const { hooks } = JSON.parse(fs.readFileSync(new URL("../hooks/hooks.json", import.meta.url), "utf8"));
  for (const [event, [one, ...more]] of Object.entries(hooks)) {
    assert.equal(more.length, 0, event);
    const file = /^node "\$\{CURSOR_PLUGIN_ROOT\}\/(scripts\/[\w-]+\.mjs)"$/.exec(one.command)?.[1];
    assert.ok(file && fs.existsSync(new URL(`../${file}`, import.meta.url)), event);
  }
  const told = new RegExp(hooks.postToolUse[0].matcher);
  for (const tool of ["Shell", "Read", "Grep", "Glob", "Delete", "Task", "WebSearch", "TodoWrite"]) assert.ok(told.test(tool), tool);
  for (const tool of ["Write", "MCP:search"]) assert.ok(!told.test(tool), tool);
  const world = await signedIn();
  try {
    const r = await script("tool-ran.mjs", { env: world.env, input: hook("postToolUse", { tool_name: "Write", tool_input: {}, tool_output: "{}" }) });
    assert.deepEqual(r.json(), {}, "and where a version of Cursor runs it all the same, nothing is said twice");
    await pause(0);
  } finally {
    await tidy(world);
  }
});
