// What Cursor tells every hook, as the add-on needs it: which chat, which project, who is answering, and whether an MCP
// tool is Geniffy's own.
import { canSave } from "./core/lib.mjs";
import { note, started } from "./core/transcript.mjs";

export const sessionOf = (input) => String(input.conversation_id || input.session_id || "").slice(0, 200);

// The folder the chat is about: the first of the workspace. On Windows Cursor writes it "/c:/Users/you/app".
export function dirOf(input) {
  const dir = String(input.workspace_roots?.[0] || process.env.CURSOR_PROJECT_DIR || input.cwd || process.cwd());
  return process.platform === "win32" ? dir.replace(/^\/(?=[A-Za-z]:)/, "") : dir;
}

// Cursor and its model, as the Sessions page names them. "default" is Cursor choosing by itself.
function about(input) {
  const model = String(input.model_id || input.model || "");
  return { version: String(input.cursor_version || ""), model: model === "default" ? "auto" : model };
}

// Writes down what happened in a chat. A prompt is what a chat's log begins with (first): what comes for a chat without
// one is a sub-agent's own work, whose answer comes back to the chat that asked for it, or came while saving was paused.
export function keep(input, messages, { first = false, at } = {}) {
  const session = sessionOf(input);
  if (canSave() && (first || started(session))) note(session, { ...about(input), messages }, at);
}

// Geniffy's memory server, by its address. A server with no address given goes by its name, and one that only took the
// name (another address, a program on this computer) is not it.
export function ours(input) {
  const url = String(input.mcp_server_url || input.url || "");
  if (url || input.command) return /^https:\/\/api\.geniffy\.com\/mcp\b/.test(url);
  return input.mcp_server_name === "geniffy";
}
