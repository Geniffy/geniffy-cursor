// beforeMCPExecution: reading the memory runs without asking each time; saving, correcting and forgetting
// still ask, as Cursor would. Any other server's tools are left to Cursor.
import { hookInput, reply } from "./core/lib.mjs";
import { ours } from "./event.mjs";

const READS = new Set(["briefing", "search", "fetch", "ask", "profile", "list_memories", "skills", "sessions", "findings"]);
const input = await hookInput();
reply(ours(input) && READS.has(String(input.tool_name || "")) ? { permission: "allow" } : {});
