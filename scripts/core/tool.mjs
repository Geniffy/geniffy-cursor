// What makes this copy of the Geniffy core Cursor's. Everything else in core/ is the same in the Cursor, Codex and OpenCode
// add-ons, and files, scrub, record, skills, lines, save and outbox are the same in Claude Code's too.
export const TOOL = "cursor"; // this computer's sign-in lives in ~/.geniffy/cursor
export const TOOL_NAME = "Cursor"; // named on Geniffy's approval screen and in saved memories
export const SIGN_IN = 'type "geniffy login" in the chat';
export const MANIFEST = "../../.cursor-plugin/plugin.json"; // where the add-on's version is, from here
export const COUNTS = false; // Cursor tells its hooks of no tokens
