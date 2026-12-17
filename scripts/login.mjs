// Signs this computer in to Geniffy (core/signin.mjs). Run by "geniffy login" in the chat, which names the folder it was
// typed in, or by hand, in the folder to sign in from:
//   node scripts/login.mjs [folder]
import { signIn } from "./core/signin.mjs";

const result = await signIn({
  dir: process.argv[2] || process.cwd(),
  onUrl: (url) => console.log(`Opening your browser to sign in to Geniffy.\nIf it doesn't open, go to:\n${url}\n`),
});
console.log(result.message);
process.exit(result.ok ? 0 : 1);
