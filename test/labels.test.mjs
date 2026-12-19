// 0.7: the person sees the same lines as in every agent (core/labels.mjs). Cursor shows nothing a hook says as a chat
// starts, so the agent is asked to open its first reply with them, word for word: what the chat opened with, or that
// nothing is there for the project yet, or that Geniffy could not be reached; and once, what the last chat here saved,
// with its page.
import assert from "node:assert/strict";
import test from "node:test";
import { NOTHING, UNREACHABLE } from "../scripts/core/labels.mjs";
import { fire, signedIn, tidy } from "./world.mjs";

const PAGE = "https://geniffy.com/app/sessions/77";
const ASK = /\n\nGeniffy asks you to start your first reply in this chat with (?:this line|these lines), word for word, each on a line of its own, then go on as usual:\n/;
const asked = (out) => out.additional_context.split(ASK)[1]?.split("\n") || [];

test("a chat opens on what it recalled and, once, on what the last chat here saved, said by the agent word for word", async () => {
  const world = await signedIn();
  const { fake, env } = world;
  try {
    fake.s.briefing = { project: "demo-app", briefing: "Where things stand (demo-app):\n- Focus: labels", now: [{ id: 1 }],
                        due: [], lessons: [{ id: 3 }], episodes: [{ id: 5 }], memories: [{ id: "memory:1" }, { id: "memory:2" }],
                        last_session: { memories: 2, url: PAGE, about: "Labels in every agent", ended_at: "2026-12-18T22:00:00Z" } };
    let out = await fire(env, "sessionStart", { session_id: "c1", conversation_id: "c1" });
    assert.deepEqual(asked(out), ["Geniffy: recalled where things stand, 1 earlier episode, 1 lesson and 2 memories",
                                  `Geniffy: your last session here saved 2 memories. Review them: ${PAGE}`]);
    out = await fire(env, "sessionStart", { session_id: "c2", conversation_id: "c2" });
    assert.deepEqual(asked(out), ["Geniffy: recalled where things stand, 1 earlier episode, 1 lesson and 2 memories"], "once");
    fake.s.briefing = { project: "demo-app", briefing: "", now: [], due: [], lessons: [], episodes: [], memories: [] };
    out = await fire(env, "sessionStart", { session_id: "c3", conversation_id: "c3" });
    assert.deepEqual(asked(out), [NOTHING]);
    assert.match(out.additional_context, /holds nothing yet/);
    fake.s.down = true;
    out = await fire(env, "sessionStart", { session_id: "c4", conversation_id: "c4" });
    assert.deepEqual(asked(out), [UNREACHABLE]);
    assert.match(out.additional_context, /did not answer just now/);
    assert.doesNotMatch(out.additional_context, /holds nothing/, "never said to be empty when it did not answer");
  } finally {
    await tidy(world);
  }
});
