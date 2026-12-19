// beforeSubmitPrompt: "geniffy login" and the other Geniffy commands are answered here and never reach the
// model; any other prompt is written down (core/transcript.mjs), so the turn can be saved whole when it ends. No
// network for an ordinary prompt, so it goes on exactly as typed.
import { command, run } from "./core/commands.mjs";
import { hookInput, reply, workIn } from "./core/lib.mjs";
import { saidText } from "./core/record.mjs";
import { dirOf, keep } from "./event.mjs";

const input = await hookInput();
const prompt = String(input.prompt || "").trim();
const name = command(prompt), dir = dirOf(input);
if (name) {
  reply({ continue: false, user_message: await run(name, { dir, prompt }) });
} else {
  workIn(dir, { pin: true });   // written down only where this folder saves somewhere
  const said = saidText(prompt);
  if (said) keep(input, [{ role: "user", content: said }], { first: true });
  reply({ continue: true });
}
process.exit(0);
