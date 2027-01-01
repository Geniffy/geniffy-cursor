<p align="center">
  <a href="https://geniffy.com"><img src="https://geniffy.com/brand/geniffy-lockup-ink.png" alt="Geniffy" height="44"></a>
</p>

# Geniffy for Cursor

Cursor that remembers you and your projects. Each chat starts with what Geniffy knows that matters here, and
what you discuss is saved as you go: every fact with the line it came from, and a plain "nothing stored" instead
of a guess.

[![CI](https://github.com/Geniffy/geniffy-cursor/actions/workflows/ci.yml/badge.svg)](https://github.com/Geniffy/geniffy-cursor/actions/workflows/ci.yml)
[![Docs](https://img.shields.io/badge/docs-docs.geniffy.com-1A1814)](https://docs.geniffy.com/mcp/cursor)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

## Install

As a local plugin, from this repository:

```bash
git clone https://github.com/Geniffy/geniffy-cursor "$HOME/.cursor/plugins/local/geniffy"
```

Restart Cursor, then two sign-ins, each one click in the browser, with no key to copy:

1. **The memory tools.** The first time Cursor uses Geniffy it asks you to connect it (Cursor Settings, MCP).
   Sign in to Geniffy and choose **Allow**.
2. **Automatic memory.** Type `geniffy login` in a chat. Your browser opens on Geniffy; choose **Allow**.

The plugin's hooks run with Node.js 18 or later, so `node` needs to be on your `PATH`.

On a server or in CI there is no browser: set `GENIFFY_API_KEY`, with a key from **API keys** in the Geniffy app, and
automatic memory uses it instead of a sign-in. It reaches the memory it was made in: your own, or a team's. Each turn
then waits up to eight seconds for its save, so a machine that is switched off the moment Cursor is done has sent it.

On Windows the plugin works the same with Git Bash and with PowerShell.

### Your own memory and a team's

When you are in a team on Geniffy, the approval screen of `geniffy login` asks where the sign-in saves: **Personal** or
the team. The folder you typed it in saves there from then on, and so do the other repositories of its owner on this
computer (`github.com/acme`) that never had a place chosen. A repository you open for the first time saves where its
owner's others were chosen to go, else into Personal, and Cursor says once where that is. A repository keeps its place,
so a later sign-in never moves it unseen: to move one, type `geniffy login` in it and choose again. `geniffy status`
says where the folder you are in saves, and why.

The memory tools have a sign-in of their own, made in Cursor Settings, MCP, and reach the place chosen then, from every
folder. To point them at another place, sign them in again there and choose it.

This computer keeps one sign-in for each place. When you leave a team, its sign-in ends: Cursor says so once, and the
repositories that saved there save nothing until you choose a place for them again. Nothing goes into Personal instead.

### Updating

A local plugin stays on the version you cloned. To update it, in a terminal:

```bash
git -C "$HOME/.cursor/plugins/local/geniffy" pull
```

Then restart Cursor.

## What it does

| When | What happens |
| --- | --- |
| A chat starts | The agent gets a short summary: what lasts about you, what is going on now, and what was said before about this project |
| You send a message | It is kept on your computer until the turn ends |
| The turn ends | The exchange is saved to Geniffy in the background, who said what kept, so your words become facts about you and the agent's do not. A turn you stop and a chat you close are saved as well. Your Sessions page in the Geniffy app shows each chat: its prompts, every command, file read and edit, what failed, the model, the branch and the commits made, and what it taught |
| A fix works | When a test passes after the change, or you say it works, Geniffy keeps it as a skill: its steps, how to check it, and the line that proved it |
| A fix doesn't work | When a fix is tried and doesn't solve the problem (the command fails, or the same test still fails after it), Geniffy keeps that too: what was tried, why it didn't work and what worked instead. The next chat's summary has it |
| A command fails | The skills this project learned for that error are handed to the agent beside it, with what was tried for it before and didn't work, so a problem solved once is not solved again from zero. A failure hidden behind a pipe (`npm test | tail`) counts too |
| The command passes after it | The skill counts as having helped; the same error coming back counts as not, and a fix that fails three times without helping retires |
| The agent works in a worktree | A chat in a git worktree, made by Cursor or by hand, belongs to the project it was made from: it starts with that project's memory and is saved to it |
| The agent needs more | The memory tools that only read (`search`, `ask`, `fetch`, `profile`, `list_memories`, `briefing`, `skills`, `sessions`, `findings`) run without asking; saving, correcting and forgetting ask first. `sessions` finds what earlier sessions on the project did, and `findings` what Geniffy noticed across them |

In the Geniffy app, **Skills, Review** holds what shows only across sessions: work that repeats, things you keep
correcting, risky actions and costly habits. None of it is handed to the agent until you approve it; with `findings` the
agent can read what waits there, and never decides it. A team that wants a person to approve everything a session
teaches first turns that on there.

Before a chat opens, each skill, and each fix that didn't work, is checked against the code on disk, committed or not.
One is set aside, and not handed out, when none of the files and functions it names is there any more; it comes back
when any of them does (you were on another branch), and retires after two weeks without.

What you see is said in the same words in every agent. Cursor shows nothing an add-on says as a chat starts, so the
agent opens its first reply with Geniffy's lines, word for word: what the chat recalled (`Geniffy: recalled where things
stand, 2 things due and 5 memories`), or `Geniffy: nothing relevant yet` for a project it holds nothing about, or
`Geniffy: could not reach memory, so nothing was recalled`; and once, the line that closes the last chat here:
`Geniffy: your last session here saved 4 memories. Review them:` and its page.

Cursor shows Geniffy's lines only in the first reply of a chat, because Cursor gives hooks no place to show more. The
rest of the chat is still saved, and a fix for an error still goes to the agent, with no line to say so.

Geniffy learns the facts in each exchange and keeps each one with the line it came from and when it was said. A
newer fact replaces an older one, and when nothing supports an answer, the agent is told to say so.

## Commands

Type these in a chat, or pick them from the commands list. The plugin answers them itself: they never reach the
model and are never saved.

| Command | |
| --- | --- |
| `geniffy login` | Sign in for automatic memory (once per computer). In a team, also choose where this folder saves: Personal or the team |
| `geniffy status` | The add-on's version, whether you're signed in, where this folder saves, whether saving is on, and what was saved last |
| `geniffy pause`, `geniffy resume` | Stop or restart saving. Chats still start with what Geniffy remembers |
| `geniffy feedback <text>` | Tell the Geniffy team something. Start with `problem:` or `praise:` to say which; you hear back when it ships |
| `geniffy logout` | Sign out on this computer, from every place |

`/geniffy-remember` saves something on purpose, and `/geniffy-recall` asks your memory, with sources.

## What stays on your computer

- **Secrets.** API keys, tokens, passwords, connection-string passwords and private keys are removed before anything
  is saved, matched by shape (`sk-…`, `ghp_…`, `AKIA…`, `xoxb-…`) and by name (`password: …`, `DB_PASSWORD=…` and
  more). Of a file that holds secrets (`.env`, a key file) only its name and how many of its lines changed are sent,
  and of a command that prints one (`env`, `cat .env`) never what it printed.
- **Code.** A long code block is cut short (about 1,200 characters are kept): your repository holds your code, and
  the memory holds what was decided. Each edit sends the lines it changed, with a few around them and cut to a size, to
  show on your Sessions page: no model reads them and nothing is learned from them. Set `GENIFFY_EDIT_LINES=off` to send
  only which file changed and by how many lines.
- **The chat as it happens.** Cursor tells the plugin of each step as it is taken, so they are written down in
  `~/.geniffy/cursor/sessions/`, with secrets already removed, until the turn ends. A chat's file is deleted an hour
  after the chat was sent whole, after eight days in any case, and when you sign out.
- **Failed commands.** Only the error's first and last lines and the command are sent to find a skill, with secrets
  removed first, and nothing is saved from it.
- **The skill check.** It reads your files and runs `git` on your computer; only which names were missing is sent.
- **The chat's details.** Each save also sends Cursor's version, the model, the branch, the commit the folder is on,
  where the repository lives (with any token in its address removed) and the commits made since the last save, for your
  Sessions page. Nothing else from git is sent. Cursor tells its plugins no token counts, so a chat shows none.
- **Commands.** The Geniffy commands aren't saved.
- **Everything, while paused.** `geniffy pause` stops saving until you resume, and what was said in between is never sent later.
- **The sign-ins themselves**, one for each place, and where each repository saves (its folder, and the owner its
  remote names) live in `~/.geniffy/cursor/`, readable only by you. `geniffy logout` ends them at Geniffy and deletes
  them here.

## One memory, in every app

This is the same memory you can connect to Claude Code, Claude.ai, ChatGPT, VS Code and Codex through the
[Geniffy MCP server](https://github.com/Geniffy/geniffy-mcp). See it, correct it or erase it at
[geniffy.com/app](https://geniffy.com/app).

## Develop

```bash
npm test     # node --test, no dependencies
```

Set `GENIFFY_API_URL` to point the scripts at another Geniffy server, and `GENIFFY_PLUGIN_HOME` to keep their
files somewhere other than `~/.geniffy/cursor`. Which files every Geniffy add-on shares, and how to send a change, is in
[CONTRIBUTING.md](CONTRIBUTING.md).

## Security

Report a vulnerability to ops@geniffy.com, not in a public issue. See the
[security policy](https://github.com/Geniffy/.github/blob/main/SECURITY.md).
