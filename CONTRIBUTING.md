# Contributing to Geniffy for Cursor

Thank you for helping. This repository is the Cursor add-on: the hooks, rule, commands and skill that give Cursor its
memory. The Geniffy service itself is not developed here.

## Report a bug

Open an issue here with:

- what you did, what you expected, and what happened instead;
- what Geniffy said: its lines start with `Geniffy:`;
- the add-on's version (`geniffy status` in a chat says it) and Cursor's (its About window), and your system;
- the request id from the error, if there was one. It lets us find that exact call.

Never paste an API key, or anything from a session you would not share. If you did, revoke the key in the Geniffy app
under **API keys**. For a security problem, email ops@geniffy.com instead: see the
[security policy](https://github.com/Geniffy/.github/blob/main/SECURITY.md).

## Try a change

```bash
npm test     # node --test, no dependencies, Node.js 18 or later
```

To try your copy in Cursor, clone your fork where the add-on installs, `~/.cursor/plugins/local/geniffy`, and
restart Cursor.

Set `GENIFFY_API_URL` to point the scripts at another Geniffy server, and `GENIFFY_PLUGIN_HOME` to keep their files
somewhere other than `~/.geniffy/cursor`.

`files.mjs`, `scrub.mjs`, `lines.mjs`, `places.mjs` and `labels.mjs` in `scripts/core` are the same files in every
Geniffy add-on (Claude Code, Codex, Cursor and OpenCode), and `record.mjs`, `save.mjs`, `outbox.mjs` and `skills.mjs`
in Claude Code, Codex and Cursor: OpenCode runs inside OpenCode, so it has its own. A change to a shared file goes to
every add-on that has it, in the same words.

## Send a pull request

For anything bigger than a small fix, open an issue first, so we can agree on the approach before you spend time on
it.

1. Fork the repository and make a branch.
2. Make the change, with a test when it changes what the add-on does.
3. Run `npm test`.
4. Open the pull request, and say what changed and why.

By sending a pull request, you agree that your contribution is licensed under the repository's license (MIT).
