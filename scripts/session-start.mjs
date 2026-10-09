// sessionStart: each Cursor chat starts where things stand: Geniffy's briefing for this project (or, from an
// older Geniffy, what it remembers about the person and the project).
import { hookInput, reply, sweepTurns } from "./core/lib.mjs";
import { recall } from "./core/memory.mjs";

const input = await hookInput();
sweepTurns();
const { text } = await recall(input.workspace_roots?.[0] || process.env.CURSOR_PROJECT_DIR || process.cwd());
reply({ additional_context: text });
