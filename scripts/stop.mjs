// stop: the turn is over. It is handed whole (its prompts, the tools that ran and what came back, the final
// answer) to a process of its own to save (core/outbox.mjs), so the chat never waits on the network.
import { hookInput, readJson, removeFile, reply, turnFile, turnMessages } from "./core/lib.mjs";
import { saveLater } from "./core/outbox.mjs";

const input = await hookInput();
const file = turnFile(input.conversation_id);
const turn = readJson(file);
removeFile(file);
if (turn && input.status !== "error") saveLater(turnMessages(turn), turn.cwd, input.conversation_id);
reply({});
