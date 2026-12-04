// postToolUse and postToolUseFailure on Shell: the moment a command fails, the skills this project learned for that
// error (fixes that worked in an earlier chat, each with its steps and how to check it) are handed to the agent
// beside the error, so a problem solved once is not solved again from zero. After a command passes, Geniffy is told
// whether a fix it handed out helped. Quick, and quiet when there is nothing to say: no sign-in, no skill that fits,
// or a Geniffy from before skills.
import { hookInput, projectName, reply } from "./core/lib.mjs";
import { onFailure, onSuccess, readsFailed } from "./core/skills.mjs";

const input = await hookInput();
const event = String(input.hook_event_name || "");
const session = input.conversation_id || input.session_id;
const command = String(input.tool_input?.command ?? "");
const projectDir = input.workspace_roots?.[0] || input.cwd || process.env.CURSOR_PROJECT_DIR || process.cwd();
const project = projectName(projectDir);

// A shell result arrives as the tool's payload in JSON text, such as {"exitCode":1,"stdout":"...","stderr":"..."}.
function shellResult(raw) {
  let v = raw;
  if (typeof raw === "string") {
    try {
      v = JSON.parse(raw);
    } catch {
      return { code: null, text: raw };
    }
  }
  if (!v || typeof v !== "object") return { code: null, text: String(raw ?? "") };
  const code = [v.exitCode, v.exit_code, v.code, v.status].find((c) => Number.isInteger(c));
  const text = [v.stdout, v.stderr, v.output, v.error].filter((t) => typeof t === "string" && t.trim()).join("\n");
  return { code: code ?? null, text };
}

async function handOut(output) {
  const hand = await onFailure({ session, project, command, output, call: input.tool_use_id, cwd: projectDir });
  reply(hand ? { additional_context: hand.text } : {});
}

if (input.tool_name !== "Shell" || input.is_interrupt) {
  reply({});
} else if (event === "postToolUseFailure") {
  if (input.failure_type === "permission_denied") reply({});
  else await handOut(String(input.error_message ?? ""));
} else {
  const { code, text } = shellResult(input.tool_output);
  // a command that ended above zero failed; one piped through tail ends at zero, so its output is read too
  if ((code !== null && code !== 0) || readsFailed(text)) {
    await handOut(text || `exit code ${code}`);
  } else {
    await onSuccess({ session, command });
    reply({});
  }
}
