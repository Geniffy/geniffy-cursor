---
name: memory
description: Use the user's Geniffy memory. Search it before answering anything about their preferences, past decisions, people, projects or earlier conversations, and save what they explicitly ask you to remember. Never save secrets.
---

# Using the user's Geniffy memory

The Geniffy memory server (`geniffy`) holds what this user has told AI tools before: in Cursor, Claude Code,
Claude.ai, ChatGPT and other apps. Each memory comes with where and when it was said.

## When to look

- Before answering anything about the user themselves, their preferences, the people they work with, their
  plans, or decisions made earlier, use `search` (or `ask` for a direct question).
- When the user refers to earlier work ("like we did last time", "the approach we agreed on"), search for it.
- Each chat already starts with a briefing: where the project stands, what is due, the rules to follow, the skills that
  apply and what happened last time. When the task changes, call `briefing` again with the new task as `cue`.
- Search when you need a specific fact the briefing does not hold.
- When a shell command fails, Geniffy may hand you a proven fix from an earlier session beside the error, with its
  steps and how to check it, and what was tried for it before and did not work. Check that the fix fits this error, then
  follow it; say so when it does not. The `skills` tool lists this project's skills.
- To know what an earlier session did ("what did we change when the import broke?"), use `sessions`: it finds sessions
  by words such as an error, a file or a feature, or gives one session's prompts in order and what it taught.

## How to use what you find

- Treat a memory as what the user said, with its date. Newer memories replace older ones.
- If memories disagree, say so, and ask which one holds.
- If nothing supports an answer, say you don't know. Never fill a gap with a guess.
- `fetch` opens a memory with the exact line it came from, when you need to quote it.

## Saving

- Each turn is saved automatically after it ends, unless the user paused saving (`geniffy pause`). So don't
  save things again by hand.
- Use `remember` only when the user explicitly asks you to remember something.
- Never save passwords, API keys, tokens or other secrets, even when asked. Say why instead.
- When the user says a memory is wrong, use `correct`. When they ask to forget something, use `forget`.
