// sessionStart: each Cursor chat starts where things stand: Geniffy's briefing for this project (or, from an
// older Geniffy, what it remembers about the person and the project). 0.6: from the place this folder saves into, the
// person's own memory or a team's (core/places.mjs). 0.7: the person is told, in the same words as in every agent
// (core/labels.mjs), what the briefing recalled, or that nothing is there for the project yet, or that Geniffy could not
// be reached; and once, what the last chat here saved, with its page.
import {
  aboutPlaces, canSave, hookInput, jobsWaiting, offIn, offLine, projectName, reply, setSessionHead, setState, state, sweepTurns,
  where, workIn,
} from "./core/lib.mjs";
import { opening, recall } from "./core/memory.mjs";
import { sendWaiting } from "./core/outbox.mjs";
import { gitInfo } from "./core/record.mjs";
import { checkSkills } from "./core/skills.mjs";
import { dirOf, sessionOf } from "./event.mjs";

const input = await hookInput();
const session = sessionOf(input), dir = dirOf(input);
sweepTurns();
workIn(dir, { pin: true });   // the place this folder saves into, kept from its first chat on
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
const told = await recall(dir, session);
// Cursor shows the person nothing a hook says as a chat starts, so what they are to be told goes to the agent to pass on,
// word for word: where a folder saves the first time it is used on a computer signed in to more than one place, and a
// team's sign-in that ended, each once; once a day, that Geniffy is off in this folder (signed in, but not where it
// saves); and what the chat opens with (core/labels.mjs).
const { once } = aboutPlaces(where());
const today = new Date().toISOString().slice(0, 10);
if (offIn(where()) && state().reminded_on !== today) {
  setState({ reminded_on: today });
  if (!once.length) once.push(offLine(where()));
}
const lines = [...once, ...opening(told)];
reply({ additional_context: lines.length ? `${told.text}\n\nGeniffy asks you to start your first reply in this chat with ` +
  `${lines.length === 1 ? "this line" : "these lines"}, word for word, each on a line of its own, then go on as usual:\n` +
  lines.join("\n") : told.text });
process.exit(0);
