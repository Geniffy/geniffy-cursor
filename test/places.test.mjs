// 0.6: where chats are saved when the person is in a team. One sign-in for each place (Personal, a team), chosen on
// Geniffy's approval screen; each repository saves into one place, chosen there, or worked out the first time it is
// used and kept; a team's sign-in that ends is said once and saves nothing more; and a save goes where its session went.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { ownerFrom, repoOf } from "../scripts/core/places.mjs";
import { fire, jobs, script, setup, signIn, turn as chat, until } from "./world.mjs";

const PERSONAL = { id: null, name: "Personal" };
const ACME = { id: "t_acme00000000000001", name: "Acme" };
const GLOBEX = { id: "t_globex000000000001", name: "Globex" };
const AGAIN = 'sign in from this folder: type "geniffy login" in the chat.';
// what the agent is asked to say first, word for word: the lines about places, then what the chat opened with (labels)
const TELL = /\n\nGeniffy asks you to start your first reply in this chat with (?:this line|these lines), word for word, each on a line of its own, then go on as usual:\n/;

// Signs in from a folder as "geniffy login" typed there does, choosing `place` on the approval screen. page: what the
// browser shows once it is done.
async function login(world, dir, place) {
  world.fake.s.place = place;
  let opened = null;
  const done = await script("login.mjs", {
    env: world.env, args: [dir],
    onStdout: (out) => {
      const m = out.match(/https?:\/\/\S+\/oauth\/authorize\S+/);
      if (m && !opened) opened = fetch(m[0]).then((r) => r.text()).catch(() => "");
    },
  });
  return { ...done, page: (await opened)?.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() };
}

let sessions = 0;
const at = (dir) => ({ workspace_roots: [dir], conversation_id: `c${++sessions}` });
// what a chat opened in a folder starts with: { context, told, labels } (told: the lines about places the agent is asked
// to pass on, once; labels: what the chat opened with, in the words of every agent)
async function start(world, dir) {
  const { additional_context: context = "" } = await fire(world.env, "sessionStart", at(dir));
  const [said, asked] = context.split(TELL), lines = asked === undefined ? [] : asked.split("\n");
  const told = lines.filter((l) => !l.startsWith("Geniffy: ")), labels = lines.filter((l) => l.startsWith("Geniffy: "));
  return { context: said, told: told.length ? told.join("\n") : undefined, labels };
}
const type = async (world, dir, prompt) => (await fire(world.env, "beforeSubmitPrompt", { ...at(dir), prompt })).user_message;
// a turn in a folder: a prompt, then the agent's answer, saved when the turn ends
const turn = (world, dir, words) => chat(world.env, words, [], "Noted, and done.", at(dir));

// where each call of a tool went: [project, place]
const went = (fake, name) => fake.s.into.filter((c) => c.name === name).map((c) => [c.project, c.place]);

function gitRepo(prefix, origin) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  const git = (...args) => execFileSync("git", args, { cwd: dir, stdio: "ignore" });
  git("init", "-q");
  git("remote", "add", "origin", origin);
  fs.mkdirSync(path.join(dir, "src"));
  fs.writeFileSync(path.join(dir, "src", "app.py"), "print('hi')\n");
  return dir;
}

function folders() {
  return {
    notes: gitRepo("notes-", "git@github.com:mira/notes.git"),
    shipments: gitRepo("shipments-", "https://x-access-token:s3cr3t@github.com/acme/shipments.git"),
    billing: gitRepo("billing-", "https://github.com/acme/billing.git"),
    api: gitRepo("api-", "ssh://git@github.com:22/Acme/api.git"),
    loose: fs.mkdtempSync(path.join(os.tmpdir(), "loose-")),
  };
}

async function done({ fake, home }, f) {
  await fake.close();
  for (const d of [home, ...Object.values(f)]) fs.rmSync(d, { recursive: true, force: true, maxRetries: 5 });
}

test("each repository saves where it was chosen, its owner's others follow, and a new one is told where it saves", async () => {
  const world = await setup();
  const { fake, home } = world;
  const f = folders();
  const name = (dir) => path.basename(dir);
  try {
    // Signed in to Personal from a side project: nothing about places, there is only the one.
    const own = await login(world, f.notes, PERSONAL);
    assert.equal(own.code, 0, own.out);
    assert.doesNotMatch(own.out, /This folder saves into/);
    assert.match(own.page, /Connected Your Geniffy memory is connected to Cursor\. You can close this tab\./);
    assert.ok(fs.existsSync(path.join(home, "credentials.json")), "Personal's sign-in is where it always was");
    assert.equal((await start(world, f.billing)).told, undefined, "one place: nothing new is said");

    // Signed in to Acme from a work repository: it saves there, and so does the other one of github.com/acme.
    const team = await login(world, f.shipments, ACME);
    assert.equal(team.code, 0, team.out);
    assert.match(team.out, new RegExp(`This folder saves into Acme\\. So do your other github\\.com/acme repositories on ` +
      `this computer: ${name(f.billing)}\\.\\nSigned in on this computer to Personal and Acme\\.`));
    assert.ok(fs.existsSync(path.join(home, "places", `${ACME.id}.json`)));
    assert.match(team.page, new RegExp(`Connected Cursor is connected to Acme's Geniffy memory: chats in ${name(f.shipments)} save ` +
      `there\\. So do your other github\\.com/acme repositories on this computer: ${name(f.billing)}\\. You can close this tab\\.`));

    const billing = await start(world, f.billing);
    assert.equal(billing.told, undefined);
    assert.match(billing.context, /^You have the Geniffy memory of Acme, a team this user is in/);
    assert.deepEqual(went(fake, "profile").at(-1), [undefined, ACME.id], "the briefing came from Acme");

    // A repository of the same owner, never used: Acme, said once. One outside git: Personal, said once too.
    assert.equal((await start(world, f.api)).told,
      `Geniffy saves this folder into Acme, like your other github.com/acme repositories. To choose another place, ${AGAIN}`);
    assert.equal((await start(world, f.api)).told, undefined);
    assert.equal((await start(world, f.loose)).told, "Geniffy saves this folder into Personal. To save it into Acme " +
      'instead, choose it when you sign in from this folder: type "geniffy login" in the chat.');
    assert.match((await start(world, f.notes)).context, /^You have this user's Geniffy memory/);

    // Each turn is saved where its folder saves.
    await turn(world, f.shipments, "We ship on Tuesdays from the Acme repo.");
    await turn(world, f.notes, "My notes app syncs every night at two.");
    await turn(world, path.join(f.billing, "src"), "Invoices go out on the first of the month.");   // a folder inside
    assert.deepEqual(went(fake, "remember"), [[name(f.shipments), ACME.id], [name(f.notes), null], ["src", ACME.id]]);
    // and a command that fails asks the folder's place for the fixes it learned
    await fire(world.env, "postToolUse", { ...at(f.shipments), tool_name: "Shell", tool_use_id: "c1", tool_input: { command: "npm test" },
                                           tool_output: JSON.stringify({ exitCode: 1, stdout: "", stderr: "Error: connect ECONNREFUSED 127.0.0.1:5432" }) });
    assert.deepEqual(went(fake, "skills").at(-1), [name(f.shipments), ACME.id]);

    // Status says where this folder saves, and why there.
    const status = (await type(world, f.shipments, "geniffy status"));
    assert.match(status, /reading and saving\.\nThis folder saves into Acme: you chose it here\. To choose another place, sign in from this folder: type "geniffy login" in the chat\.\nSigned in on this computer to Personal and Acme\.\nSaving: on/);
    assert.match((await type(world, f.api, "geniffy status")), /\nThis folder saves into Acme\. To choose another place/);

    // Signing in to Acme again keeps one sign-in for it: the one before is ended at Geniffy.
    const was = JSON.parse(fs.readFileSync(path.join(home, "places", `${ACME.id}.json`), "utf8"));
    assert.equal((await login(world, f.shipments, ACME)).code, 0);
    assert.deepEqual(fake.s.revoked.at(-1), { token: was.refresh_token, token_type_hint: "refresh_token", client_id: was.client_id });
    assert.deepEqual(fs.readdirSync(path.join(home, "places")), [`${ACME.id}.json`]);

    // Choosing Personal in a work repository moves only that one: the others keep Acme, which was chosen.
    const moved = await login(world, f.billing, PERSONAL);
    assert.match(moved.out, /This folder saves into Personal\.\n/);
    assert.match(moved.page, new RegExp(`Cursor is connected to Personal, your own Geniffy memory: chats in ${name(f.billing)} save there\\. You`));
    assert.doesNotMatch(moved.out, /So do your other/);
    await turn(world, f.billing, "Billing is my own experiment now.");
    await turn(world, f.shipments, "Shipments still go out on Tuesdays.");
    assert.deepEqual(went(fake, "remember").slice(-2), [[name(f.billing), null], [name(f.shipments), ACME.id]]);

    // Signing out ends every sign-in and forgets where each repository saves.
    const out = (await type(world, f.notes, "geniffy logout"));
    assert.match(out, /^Signed out of Geniffy on this computer, from Personal and Acme, and nothing more is saved from here\./);
    assert.equal(fake.s.revoked.length, 4, "the two replaced along the way, and the two kept");
    for (const left of ["credentials.json", "places", "projects.json"]) assert.ok(!fs.existsSync(path.join(home, left)), left);
    assert.match((await type(world, f.shipments, "geniffy status")), /^Geniffy for Cursor \d+\.\d+\.\d+\.\nNot signed in to Geniffy/);
  } finally {
    await done(world, f);
  }
});

test("a team's sign-in that ends is said once, and its repositories save nothing until a place is chosen", async () => {
  const world = await setup();
  const { fake, home } = world;
  const f = folders();
  try {
    await login(world, f.notes, PERSONAL);
    await login(world, f.shipments, ACME);
    fake.s.left.add(ACME.id);                                // she left Acme: its sign-ins are refused, with why

    // Refused mid-chat: its save is refused, and the next chat is told why, once. The turn is saved nowhere.
    await turn(world, f.shipments, "Is the release still on Tuesday this week?");
    assert.ok(!fs.existsSync(path.join(home, "places", `${ACME.id}.json`)), "the sign-in is gone from this computer");
    const s1 = await start(world, f.shipments);
    assert.equal(s1.told, 'You\'re no longer in Acme. Sign in again to choose where your agent saves: type "geniffy login" in the chat.');
    assert.match(s1.context, /^Geniffy memory is off in this folder: it saves into Acme, and this computer is no longer signed in to that team\. .*type "geniffy login" in the chat from this folder/);
    const s2 = await start(world, f.shipments);
    assert.equal(s2.told, undefined, "said once");
    assert.match(s2.context, /off in this folder/);
    await turn(world, f.shipments, "Ship the hotfix tonight, then tell Priya.");
    assert.equal(went(fake, "remember").length, 0, "nothing more goes into Acme, and nothing into Personal instead");

    // Personal goes on as before, and the folder saves into Personal once that is chosen in it.
    assert.match((await start(world, f.notes)).context, /^You have this user's Geniffy memory/);
    assert.match((await login(world, f.shipments, PERSONAL)).out, /Signed in to Geniffy\./);
    await turn(world, f.shipments, "From now on this repository is my own fork.");
    assert.deepEqual(went(fake, "remember"), [[path.basename(f.shipments), null]]);
  } finally {
    await done(world, f);
  }
});

test("a refresh refused because its person left the team is said where it happens, once", async () => {
  const world = await setup();
  const { fake, home } = world;
  const f = folders();
  try {
    await login(world, f.shipments, ACME);
    const file = path.join(home, "places", `${ACME.id}.json`);
    fs.writeFileSync(file, JSON.stringify({ ...JSON.parse(fs.readFileSync(file, "utf8")), expires_at: Date.now() - 1000 }));
    fake.s.left.add(ACME.id);
    const s = await start(world, f.shipments);
    assert.equal(s.told, 'You\'re no longer in Acme. Sign in again to choose where your agent saves: type "geniffy login" in the chat.');
    assert.ok(!fs.existsSync(file));
    assert.equal((await start(world, f.shipments)).told, undefined, "said once");
    assert.match((await type(world, f.shipments, "geniffy status")), /^Geniffy for Cursor \d+\.\d+\.\d+\.\nNot signed in/, "no other place on this computer");
  } finally {
    await done(world, f);
  }
});

test("a save goes where its session went, whichever folder sends it later", async () => {
  const world = await setup();
  const { fake, home } = world;
  const f = folders();
  try {
    await login(world, f.notes, PERSONAL);
    await login(world, f.shipments, ACME);
    fake.s.refuseAfter = 0;                                  // the network goes as the turn ends
    await turn(world, f.shipments, "The customs form changed this week, use v2.");
    const waiting = jobs(home);
    assert.equal(waiting.length, 1);
    assert.deepEqual(waiting[0].job.place, ACME);
    fake.s.refuseAfter = null;
    assert.equal((await login(world, f.shipments, PERSONAL)).code, 0);   // the folder saves into Personal from now on
    await start(world, f.notes);                             // a Personal folder sends what was left
    assert.ok(await until(() => fake.s.remembered.length === 1 && !jobs(home).length), "sent once it could be");
    assert.deepEqual([...new Set(went(fake, "remember").map(([project, place]) => `${project} ${place}`))],
                     [`${path.basename(f.shipments)} ${ACME.id}`], "tried twice, both times into Acme");
  } finally {
    await done(world, f);
  }
});

test("signed in to two teams and not to Personal, a folder no one chose for waits", async () => {
  const world = await setup();
  const { fake } = world;
  const f = folders();
  const globex = gitRepo("globex-", "git@gitlab.com:globex/site.git");
  try {
    await login(world, f.shipments, ACME);
    await login(world, globex, GLOBEX);
    assert.equal((await start(world, f.loose)).told, "Geniffy is off in this folder: this computer is signed in to " +
      `Acme and Globex, and no place was chosen for this folder. To choose where it saves, ${AGAIN}`);
    await turn(world, f.loose, "Nothing here should go to either company.");
    assert.equal(went(fake, "remember").length, 0);
    assert.match((await type(world, f.loose, "geniffy status")), /^Geniffy for Cursor \d+\.\d+\.\d+\.\nGeniffy is off in this folder: .*\nSigned in on this computer to Acme and Globex\.$/);
    await turn(world, f.billing, "Billing runs on the first.");   // github.com/acme, never used: Acme's
    assert.deepEqual(went(fake, "remember"), [[path.basename(f.billing), ACME.id]]);
    assert.deepEqual(fake.s.remembered[0].messages.map((m) => [m.role, String(m.content)]),
                     [["user", "Billing runs on the first."], ["assistant", "Noted, and done."]], "what the agent said, written down in its folder");
  } finally {
    await done(world, { ...f, globex });
  }
});

test("a sign-in from an add-on before teams counts as Personal until Geniffy says where it saves", async () => {
  const world = await setup();
  const { fake, home } = world;
  const f = folders();
  try {
    signIn(fake, home);                                      // credentials.json, with no place in it
    fake.s.refresh.set("gnf_rt_test", { family: "old", used: false });
    fake.s.placeOf.set("old", ACME);                         // signed in to Acme with 0.6, after Geniffy had teams
    await start(world, f.notes);
    assert.ok(!fs.existsSync(path.join(home, "projects.json")), "not placed until it is known where it saves");
    const creds = JSON.parse(fs.readFileSync(path.join(home, "credentials.json"), "utf8"));
    fs.writeFileSync(path.join(home, "credentials.json"), JSON.stringify({ ...creds, expires_at: Date.now() - 1000 }));
    const status = (await type(world, f.notes, "geniffy status"));
    assert.match(status, /\nThis folder saves into Acme\.\nSigned in on this computer to Acme\.\n/, "it was Acme's all along");
    assert.ok(!fs.existsSync(path.join(home, "credentials.json")));
    assert.equal(JSON.parse(fs.readFileSync(path.join(home, "places", `${ACME.id}.json`), "utf8")).place.name, "Acme");
    assert.match((await start(world, f.notes)).context, /^You have the Geniffy memory of Acme/);

    // and one refreshed by a Geniffy from before teams is Personal
    const old = await setup();
    try {
      signIn(old.fake, old.home);
      old.fake.s.refresh.set("gnf_rt_test", { family: "f", used: false });
      const c = JSON.parse(fs.readFileSync(path.join(old.home, "credentials.json"), "utf8"));
      fs.writeFileSync(path.join(old.home, "credentials.json"), JSON.stringify({ ...c, expires_at: Date.now() - 1000 }));
      await type(old, f.notes, "geniffy status");
      assert.deepEqual(JSON.parse(fs.readFileSync(path.join(old.home, "credentials.json"), "utf8")).place, PERSONAL);
    } finally {
      await old.fake.close();
      fs.rmSync(old.home, { recursive: true, force: true });
    }
  } finally {
    await done(world, f);
  }
});

test("who a repository belongs to, and which repository a folder is in", () => {
  for (const [url, owner] of [
    ["https://x-access-token:s3cr3t@github.com/Acme/shipments.git", "github.com/acme"],
    ["git@github.com:acme/app.git", "github.com/acme"],
    ["ssh://git@ghe.acme.io:2222/platform/app.git", "ghe.acme.io/platform"],
    ["https://gitlab.com/acme/team/sub/app.git", "gitlab.com/acme"],
    ["https://dev.azure.com/acme/Project/_git/app", "dev.azure.com/acme"],
    ["git@ssh.dev.azure.com:v3/acme/Project/app", "ssh.dev.azure.com/acme"],
    ["https://github.com/acme", null],
    ["/srv/git/app.git", null],
    ["C:\\code\\app", null],
    ["file:///srv/git/app.git", null],
    ["", null],
  ]) assert.equal(ownerFrom(url), owner, url);

  const r = gitRepo("rooted-", "https://github.com/acme/rooted.git");
  const git = (...args) => execFileSync("git", args, { cwd: r, stdio: "ignore" });
  git("-c", "user.email=t@example.com", "-c", "user.name=T", "add", ".");
  git("-c", "user.email=t@example.com", "-c", "user.name=T", "commit", "-q", "-m", "first");
  const real = (p) => fs.realpathSync.native(p);
  const tree = path.join(os.tmpdir(), `tree-${process.pid}-${Date.now()}`);
  const loose = fs.mkdtempSync(path.join(os.tmpdir(), "loose-"));
  try {
    assert.equal(real(repoOf(path.join(r, "src", "deep"))), real(r), "a folder inside is its repository");
    git("worktree", "add", "-q", tree);
    assert.equal(real(repoOf(tree)), real(r), "a worktree is the repository it was made from");
    assert.equal(repoOf(loose), path.resolve(loose), "a folder outside git is its own");
  } finally {
    for (const d of [r, tree, loose]) fs.rmSync(d, { recursive: true, force: true, maxRetries: 5 });
  }
});
