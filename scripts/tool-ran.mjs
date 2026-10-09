// afterShellExecution, afterMCPExecution and afterFileEdit: what the agent ran in this turn and what came back,
// kept with the turn so the turn is saved whole when it ends (stop.mjs). Geniffy's own memory tools are left out:
// what they bring back is the memory itself. Prints nothing, so Cursor goes on as it was.
import { canSave, hookInput, isOwnTool, readJson, reply, toolCall, toolResult, turnFile, writeJson } from "./core/lib.mjs";

const input = await hookInput();
const file = turnFile(input.conversation_id);
const turn = readJson(file);
const event = String(input.hook_event_name || "");
const ours = input.mcp_server_name === "geniffy" || /\/\/api\.geniffy\.com\/mcp\b/.test(String(input.url || ""));
if (turn && canSave()) {
  const events = turn.events || [];
  if (event === "afterShellExecution") {
    events.push(toolCall("Shell", input.command), toolResult("Shell", input.output ?? input.stdout ?? ""));
  } else if (event === "afterMCPExecution" && !ours && !isOwnTool(input.tool_name)) {
    const name = String(input.tool_name || "tool");
    events.push(toolCall(name, input.tool_input ?? input.arguments), toolResult(name, input.result_json ?? input.result ?? ""));
  } else if (event === "afterFileEdit" && input.file_path) {
    events.push(toolCall("Edit", { file: input.file_path, edits: Array.isArray(input.edits) ? input.edits.length : undefined }));
  }
  writeJson(file, { ...turn, events: events.slice(-400) });
}
reply({});
