// sessionStart: each Cursor chat starts where things stand: Geniffy's briefing for this project (or, from an
// older Geniffy, what it remembers about the person and the project).
import { hookInput, projectName, reply, sweepTurns } from "./core/lib.mjs";
import { recall } from "./core/memory.mjs";
import { checkSkills } from "./core/skills.mjs";

const input = await hookInput();
sweepTurns();
const cwd = input.workspace_roots?.[0] || process.env.CURSOR_PROJECT_DIR || process.cwd();
// 0.4: before the briefing, this project's skills are checked against the code on disk, so a skill for code that
// has gone is never handed out (core/skills.mjs). Nothing here holds the briefing up for more than a few seconds.
await checkSkills(projectName(cwd), cwd).catch(() => null);
const { text } = await recall(cwd);
reply({ additional_context: text });
