// afterAgentResponse: something the agent said, written down as it is said: its last words answer the prompt, and the
// ones along the way say why it did what it did next.
import { hookInput } from "./core/lib.mjs";
import { saidText } from "./core/record.mjs";
import { keep } from "./event.mjs";

const input = await hookInput();
const said = saidText(String(input.text || ""));
if (said) keep(input, [{ role: "assistant", content: said }]);
