// stop and sessionEnd: a turn is over, or the chat is. What the chat gained since its last save is saved whole, by a
// process of its own (core/outbox.mjs, core/save.mjs), so the chat never waits on the network. What was going on while
// saving was paused or the person was signed out is never sent, not even later.
import { apiKey, canSave, cursorOf, hookInput, keepCursor, placeName, reply, workIn } from "./core/lib.mjs";
import { sizeOf } from "./core/lines.mjs";
import { handOver, underWay } from "./core/outbox.mjs";
import { logOf, started } from "./core/transcript.mjs";
import { dirOf, sessionOf } from "./event.mjs";

const input = await hookInput();
const session = sessionOf(input), dir = dirOf(input);
const at = workIn(dir, { pin: true });
if (started(session)) {
  const log = logOf(session);
  if (canSave()) {
    const event = input.hook_event_name === "sessionEnd" ? "SessionEnd" : input.status === "completed" ? "Stop" : "StopFailure";
    // wait: the hook that writes down the agent's last words may still be at it, beside this one
    // place: where the chat saves now, so a save sent later, from wherever, goes there too
    const job = await handOver({ session, transcript: log, dir, cwd: dir, event, wait: 400,
                                 ...(apiKey() ? {} : { place: { id: at.id || null, name: placeName(at) } }) });
    // A server or CI may switch the machine off as soon as Cursor is done, so there the turn's end waits for the save
    if (apiKey()) for (const until = Date.now() + 8000; Date.now() < until && underWay(job);) await new Promise((ok) => setTimeout(ok, 50));
  } else {
    keepCursor(session, { bytes: Math.max(sizeOf(log), cursorOf(session)?.bytes || 0), after: new Date().toISOString() });
  }
}
reply({});
process.exit(0);
