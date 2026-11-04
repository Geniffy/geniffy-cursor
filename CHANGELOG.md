# Changelog

## 0.3.0

- `GENIFFY_API_KEY` works instead of a sign-in, for a server or CI with no browser, and is used first.

## 0.2.0

- Every turn is saved whole: what you and Cursor said, and every tool it ran with what came back, read from the
  chat, through Cursor's hooks for the shell, MCP tools and file edits. Secrets are removed and long code and output are cut to their start and end before anything leaves
  your computer. Geniffy learns facts only from what was said; the tool turns tell it what happened. Geniffy's own
  memory tools are left out, so the memory is never saved back into itself.
- Only what is new since the last save is sent; what happens while saving is paused is never sent, not even later.
- Each session is saved under its project, and opens with Geniffy's briefing for it: where things stand (goal,
  focus, open items, decisions, next steps), what is due, the rules and lessons that apply, what happened last time,
  then the memories. With an older Geniffy, it opens with your profile and this project's memories, as before.

## 0.1.1

- Every turn of a chat now goes into one note for the whole chat, instead of a new note for each turn. Your memory reads the same; a long chat counts by what it says, not as one memory per turn.

## 0.1.0

The first release.

- The Geniffy memory tools in Cursor, signed in with Cursor's own MCP sign-in.
- Type `geniffy login` once, and each chat starts with what Geniffy remembers about you and the project.
- Each turn is saved in the background when it ends, who said what kept, with secrets and code blocks left out.
- The memory tools that only read run without asking; saving, correcting and forgetting ask first.
- `geniffy status`, `geniffy pause`, `geniffy resume` and `geniffy logout`, typed in the chat or as commands.
