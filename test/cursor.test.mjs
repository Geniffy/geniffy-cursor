// The Geniffy commands typed in a chat, and the sign-in behind them, run the way Cursor runs its hooks against a stand-in
// Geniffy: signing in with the browser, pausing, reading only, saying no, and signing out.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fire, pause, script, setup, tidy, turn, until } from "./world.mjs";

// Signs in as a person would: login prints the address, the "browser" follows it, Geniffy answers the
// listener on 127.0.0.1, and login exchanges the code.
async function login(env) {
  let opened = false;
  return script("login.mjs", {
    env,
    onStdout: (out) => {
      const m = out.match(/https?:\/\/\S+\/oauth\/authorize\S+/);
      if (m && !opened) {
        opened = true;
        fetch(m[0]).catch(() => {});
      }
    },
  });
}
const type = (env, prompt) => fire(env, "beforeSubmitPrompt", { prompt });

test("geniffy commands are answered by the add-on, and never reach the model", async () => {
  const world = await setup();
  const { fake, env } = world;
  try {
    for (const typed of ["geniffy status", "/geniffy-status", "Geniffy: status", "geniffy_status."]) {
      const r = await type(env, typed);
      assert.equal(r.continue, false, typed);
      assert.match(r.user_message, /Not signed in to Geniffy: type "geniffy login" in the chat\./);
    }
    assert.deepEqual(await type(env, "how does geniffy status work here?"), { continue: true }, "a question that mentions a command is just a question");

    // "geniffy login" opens the sign-in on its own and lets the chat go on: Geniffy sees Cursor register.
    const started = await type({ ...env, GENIFFY_LOGIN_WAIT_MS: "1500" }, "geniffy login");
    assert.equal(started.continue, false);
    assert.match(started.user_message, /Opening your browser to sign in to Geniffy/);
    assert.ok(await until(() => [...fake.s.clients.values()].some((c) => c.client_name === "Geniffy for Cursor")),
      "the sign-in started, named for Cursor on Geniffy's approval screen");
  } finally {
    await pause(1700); // the sign-in gives up waiting for a browser
    await tidy(world);
  }
});

test("signing in, what a chat starts with, and signing out", async () => {
  const world = await setup();
  const { fake, home, env } = world;
  const creds = () => JSON.parse(fs.readFileSync(path.join(home, "credentials.json"), "utf8"));
  try {
    // Signed out: the chat is told how to sign in, and nothing is kept.
    assert.match((await fire(env, "sessionStart", { session_id: "s1" })).additional_context, /not signed in.*type "geniffy login"/s);
    assert.deepEqual(await turn(env, "We use pnpm here, never npm.", [], "Noted."), { continue: true });
    assert.equal(fake.s.remembered.length, 0);
    assert.ok(!fs.existsSync(path.join(home, "sessions")), "nothing is written down while signed out");

    const signed = await login(env);
    assert.equal(signed.code, 0, signed.out);
    assert.match(signed.out, /Signed in to Geniffy\. New chats in Cursor start with what Geniffy remembers/);
    assert.ok(creds().access_token.startsWith("gnf_at_"));
    if (process.platform !== "win32") assert.equal(fs.statSync(path.join(home, "credentials.json")).mode & 0o777, 0o600);

    // The chat starts knowing the person and this project, and nothing from elsewhere.
    const ctx = (await fire(env, "sessionStart", { session_id: "s2" })).additional_context;
    assert.match(ctx, /Prefers pnpm to npm\./);
    assert.match(ctx, /From earlier work on demo-app:\n- The demo-app API is written in Go\.  \(2026-10-01\)/);
    assert.doesNotMatch(ctx, /Lunch is at one/, "a search hit that is not about this project stays out");

    await turn(env, "We always deploy on Tuesdays.", [], "Noted, Tuesday deploys.\n```js\nconsole.log('deploy')\n```\nDone.");
    assert.equal(fake.s.remembered.length, 1);
    assert.equal(fake.s.remembered[0].messages.at(-1).content, "Noted, Tuesday deploys.\n```js\nconsole.log('deploy')\n```\nDone.", "short code stays");
    if (process.platform !== "win32") assert.equal(fs.statSync(path.join(home, "sessions", "c1.jsonl")).mode & 0o777, 0o600);

    await type(env, "geniffy pause");
    const status = (await type(env, "geniffy status")).user_message;
    assert.match(status, /Signed in to Geniffy since \d{4}-\d{2}-\d{2}, reading and saving\.\nSaving: paused/);
    assert.match(status, /Last saved: .* from demo-app\./);

    // Signing out ends the sign-in at Geniffy and deletes it here.
    const { refresh_token: refreshToken, client_id: clientId } = creds();
    assert.match((await type(env, "geniffy logout")).user_message, /Signed out of Geniffy/);
    assert.deepEqual(fake.s.revoked.at(-1), { token: refreshToken, token_type_hint: "refresh_token", client_id: clientId });
    assert.ok(!fs.existsSync(path.join(home, "credentials.json")));
  } finally {
    await tidy(world);
  }
});

test("reading only, and saying no", async () => {
  const world = await setup({ scope: "memory:read" });
  const { fake, home, env } = world;
  try {
    assert.match((await login(env)).out, /reading only/);
    await turn(env, "Remember that I like tea.", [], "Noted.");
    assert.equal(fake.s.remembered.length, 0, "a read-only sign-in never saves");
    assert.ok(!fs.existsSync(path.join(home, "sessions")), "nor writes anything down");
    fs.rmSync(path.join(home, "credentials.json"));
    fake.s.deny = true;
    const denied = await login(env);
    assert.equal(denied.code, 1);
    assert.match(denied.out, /You chose not to connect/);
  } finally {
    await tidy(world);
  }
});
