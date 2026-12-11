// sessionStart: each Cursor chat starts where things stand: Geniffy's briefing for this project (or, from an
// older Geniffy, what it remembers about the person and the project).
import { canSave, hookInput, jobsWaiting, projectName, reply, setSessionHead, sweepTurns } from "./core/lib.mjs";
import { recall } from "./core/memory.mjs";
import { sendWaiting } from "./core/outbox.mjs";
import { gitInfo } from "./core/record.mjs";
import { checkSkills } from "./core/skills.mjs";
import { dirOf, sessionOf } from "./event.mjs";

const input = await hookInput();
const session = sessionOf(input), dir = dirOf(input);
sweepTurns();
if (canSave()) {
  sendWaiting();   // what could not be sent when an earlier turn ended
  // the commit the folder is on, so the first save can say which ones the chat made
  try {
    const head = session && !jobsWaiting(session) ? gitInfo(dir)?.head : null;
    if (head) setSessionHead(session, head);
  } catch {}
}
// 0.4: before the briefing, this project's skills are checked against the code on disk, so a skill for code that
// has gone is never handed out (core/skills.mjs). Nothing here holds the briefing up for more than a few seconds.
await checkSkills(projectName(dir), dir, { session }).catch(() => null);
const { text } = await recall(dir, session);
reply({ additional_context: text });
process.exit(0);
