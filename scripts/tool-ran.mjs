// What the agent ran in this chat and what came back, written down as it happens (core/transcript.mjs) and saved when
// the turn ends (stop.mjs).
//   postToolUse, postToolUseFailure   any tool: a command, a search, a file read, one that failed or was declined
//   afterFileEdit                     a changed file, with the lines themselves; the same edit's postToolUse has none,
//                                     so hooks.json leaves it out
//   afterMCPExecution                 an MCP tool, with its server's name and what it answered; hooks.json leaves out
//                                     its postToolUse too. Geniffy's own are not written down: what they bring back is
//                                     the memory itself
// And the moment a shell command fails, the skills this project learned for that error (fixes that worked in an earlier
// chat, each with its steps and how to check it) are handed to the agent beside it, so a problem solved once is not
// solved again from zero. After a command passes, Geniffy is told whether a fix it handed out helped. Quick, and quiet
// when there is nothing to say: no sign-in, no skill that fits, or a Geniffy from before skills.
import { randomUUID } from "node:crypto";
import { hookInput, inFolder, projectName, reply } from "./core/lib.mjs";
import { isEdit, placeOf, toolCall, toolResult } from "./core/record.mjs";
import { onFailure, onSuccess, readsFailed } from "./core/skills.mjs";
import { dirOf, keep, ours, sessionOf } from "./event.mjs";

const input = await hookInput();
const event = String(input.hook_event_name || "");
const dir = dirOf(input);
inFolder(dir);   // written down, and asked, with the sign-in of the place this folder saves into

// ── what Cursor hands over, read ────────────────────────────────────────────────────────────────────────
// A call's input and its result come as JSON, or as JSON text: {"exitCode":1,"stdout":"…","stderr":"…"} from a command,
// {"content":[{"type":"text","text":"…"}]} from an MCP tool, and a tool's own shape from the rest.
function read(raw) {
  if (typeof raw !== "string") return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

const WORDS = ["stdout", "stderr", "output", "content", "contents", "text", "result", "error", "message"];
function wordsOf(v) {
  if (v === null || v === undefined) return "";
  if (typeof v !== "object") return String(v);
  const said = (Array.isArray(v) ? v.map((b) => (typeof b === "string" ? b : b?.text)) : WORDS.map((k) => v[k]).map((x) => (Array.isArray(x) ? wordsOf(x) : x)))
    .filter((t) => typeof t === "string" && t.trim());
  return said.length ? said.join("\n") : JSON.stringify(v);
}

// ── written down ────────────────────────────────────────────────────────────────────────────────────────
// The call began when it ended less the time it took.
function ran({ id, name, given, output, failed = false }) {
  const ended = Date.now(), took = Number(input.duration) > 0 ? Number(input.duration) : 0;
  const one = { id: id || randomUUID(), name, input: given };
  keep(input, [{ ...toolCall({ ...one, dir }), time: new Date(ended - took).toISOString() },
               toolResult({ ...one, output, failed })], { at: ended });
}

function editRan() {
  const path = input.file_path, edits = (Array.isArray(input.edits) ? input.edits : [])
    .map((e) => ({ old_string: String(e?.old_string ?? ""), new_string: String(e?.new_string ?? "") }));
  if (!path) return;
  ran({ name: "Edit", given: { file_path: path, ...(edits.length === 1 ? edits[0] : { edits }) }, output: "Edited." });
}

function mcpRan() {
  if (ours(input)) return;
  const server = String(input.mcp_server_name || "").replace(/[^A-Za-z0-9-]+/g, "_");
  const answer = read(input.result_json ?? input.result ?? "");
  ran({ name: `${server ? `mcp__${server}__` : ""}${input.tool_name || "tool"}`, given: read(input.tool_input),
        output: wordsOf(answer), failed: answer?.isError === true });
}

// What a tool was asked, as its project reads it: the folder a command ran in is named from the project's own, and not at
// all when it is that one.
function asked() {
  const given = read(input.tool_input);
  if (!given?.working_directory) return given;
  const { working_directory: where, ...rest } = given, at = placeOf(`${where}/.`, dir).slice(0, -2);
  return at ? { ...rest, working_directory: at } : rest;
}

// Resolves to how the tool came out: { failed, text }, text being what a failed command said.
function toolRan() {
  const name = String(input.tool_name || "tool"), one = { id: input.tool_use_id, name, given: asked() };
  if (event === "postToolUseFailure") {
    const why = String(input.error_message || "").trim();
    const stopped = input.is_interrupt === true, declined = input.failure_type === "permission_denied";
    ran({ ...one, output: stopped ? "Stopped before it ended." : declined ? `The user declined it.${why ? ` ${why}` : ""}` : why || "It failed.",
          failed: !stopped && !declined });
    return { failed: !stopped && !declined, text: why };
  }
  const answer = read(input.tool_output), text = wordsOf(answer);
  const code = name === "Shell" && [answer?.exitCode, answer?.exit_code, answer?.code, answer?.status].find(Number.isInteger);
  const failed = Boolean(code);
  ran({ ...one, output: failed ? `Exit code ${code}\n${text}` : text, failed });
  // a command that ended above zero failed; one piped through tail ends at zero, so what it printed is read too
  return { failed: failed || (name === "Shell" && readsFailed(text)), text: text || `exit code ${code}` };
}

// ── the event ───────────────────────────────────────────────────────────────────────────────────────────
let said = null;
if (event === "afterFileEdit") editRan();
else if (event === "afterMCPExecution") mcpRan();
else if (String(input.tool_name).startsWith("MCP:") || (event === "postToolUse" && isEdit(input.tool_name) && !/^delete/i.test(input.tool_name))) {
  // told of by the two hooks above
} else {
  const { failed, text } = toolRan();
  if (input.tool_name === "Shell" && !input.is_interrupt && input.failure_type !== "permission_denied") {
    const session = sessionOf(input), command = String(read(input.tool_input)?.command ?? "");
    if (failed) said = await onFailure({ session, project: projectName(dir), command, output: text, call: input.tool_use_id, cwd: dir });
    else await onSuccess({ session, command });
  }
}
reply(said ? { additional_context: said.text } : {});
process.exit(0);   // not kept open by the connection to Geniffy
