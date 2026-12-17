// sessionStart: each Cursor chat starts where things stand: Geniffy's briefing for this project (or, from an
// older Geniffy, what it remembers about the person and the project). 0.6: from the place this folder saves into, the
// person's own memory or a team's (core/places.mjs).
import {
  aboutPlaces, canSave, hookInput, jobsWaiting, offIn, offLine, projectName, reply, setSessionHead, setState, state, sweepTurns,
  where, workIn,
} from "./core/lib.mjs";
import { recall } from "./core/memory.mjs";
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
const { text } = await recall(dir, session);
// Cursor shows the person nothing a hook says as a chat starts, so what they are to be told goes to the agent to pass on:
// where a folder saves the first time it is used on a computer signed in to more than one place, and a team's sign-in
// that ended, each once; and once a day, that Geniffy is off in this folder (signed in, but not where it saves).
const { once } = aboutPlaces(where());
const today = new Date().toISOString().slice(0, 10);
if (offIn(where()) && state().reminded_on !== today) {
  setState({ reminded_on: today });
  if (!once.length) once.push(offLine(where()));
}
reply({ additional_context: once.length ? `${text}\n\nGeniffy asks you to tell the user this once, in a short line at the ` +
  `start of your first reply:\n${once.map((line) => `- ${line}`).join("\n")}` : text });
process.exit(0);
