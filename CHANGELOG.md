# Changelog

## 0.7.4

- **What is said while saving is paused is never saved.** `geniffy pause` promised that, but words typed in a pause could still
  be saved after it: when you resumed from another window, or when nothing had run in between. Now nothing said or done
  between `geniffy pause` and `geniffy resume` is ever sent, and a chat that was open goes on with the next thing you say.
- **A pause made in the Geniffy app holds here too.** With saving paused under Settings, Data and privacy, what Geniffy
  refused was kept and sent once saving was on again. It is now dropped.

## 0.7.3

- **A skill stays while its code is there.** Before a chat opens, each skill is checked against the code on disk, and one
  name missing was enough to set it aside: a file renamed or not committed yet, the name of a library's error, a call the
  fix itself took out. Good skills were lost that way. Now a skill is set aside only when none of the files and functions
  it names is there any more, code you haven't committed counts as there, and it waits two weeks instead of a day before
  it retires.

## 0.7.2

- **What `env` prints is never sent.** Like `cat .env`, a command that prints every variable (`env`, `printenv`, `export -p`,
  `Get-ChildItem Env:`, `docker exec web env`) is saved without what it printed. Until now it was sent with the secrets in
  it removed.

## 0.7.1

- **Reading what Geniffy noticed runs without asking.** The memory tool `findings` only reads: what Geniffy noticed across
  your chats and left for your review. It now runs without asking, like `sessions` and the other tools that read.
  Saving, correcting and forgetting still ask first.
- **A project that is new to Geniffy is said as it is.** In a project it holds nothing about, the agent was told that the
  memory knew nothing about you either. It is now told to look: what your other work taught is a search away.
- **The install and update lines work in every Windows PowerShell.** They are written with `$HOME`, since an older
  PowerShell takes `~` as the name of a folder.

## 0.7.0

- **What Geniffy did, in the same words in every agent.** Cursor shows nothing a hook says as a chat starts, so the
  agent opens its first reply with Geniffy's lines, word for word: what the chat recalled (`Geniffy: recalled where
  things stand, 2 things due and 5 memories`), or `Geniffy: nothing relevant yet` for a project Geniffy holds nothing
  about, or `Geniffy: could not reach memory, so nothing was recalled`, never an empty memory when it did not answer;
  and once, the line that closes the last chat here: `Geniffy: your last session here saved 4 memories. Review them:`
  and its page. Claude Code, Codex and OpenCode say the same. Cursor gives hooks no place to show more, so a fix for an
  error goes to the agent with no line to say so.

- **Feedback from Cursor.** `geniffy feedback` and what you'd like the Geniffy team to know, in one message, or
  `/geniffy-feedback`. Start with `problem:` or `praise:` to say which it is; anything else goes as an idea. The add-on
  sends your words as you typed them, a secret taken out first, and the model never sees them. The team reads every
  message, and you hear from them when what you asked for ships. Nothing of it is saved to your memory.
- **`geniffy status` opens with the add-on and its version** (`Geniffy for Cursor 0.7.0.`), as Claude
  Code's does, so a bug report can say which one it was.
- **Open for contributions.** A contributing guide, issue forms and a pull request template, and a test that what
  an install holds is whole: the version is the same wherever it is said, every script a hook runs is there and loads,
  the memory server is Geniffy's own, and nothing private is in what ships.

## 0.6.0

- **Your own memory and a team's.** In a team on Geniffy, `geniffy login` asks where the sign-in saves, Personal or the
  team, and the folder you typed it in saves there from then on. So do the other repositories of its owner on this
  computer (`github.com/acme`) that never had a place chosen, and a repository opened for the first time goes where its
  owner's others were chosen to go, else into Personal, and says so once. A repository keeps its place: a later sign-in
  never moves it unseen. This computer keeps one sign-in for each place; signing in to a place again ends the one
  before. `geniffy status` says where the folder saves and why, and a chat's briefing says when it is a team's.
- **Leaving a team.** When you leave a team, or its Admins remove you, the next call is refused and Cursor says "You're
  no longer in Acme" once. The repositories that saved there save nothing until you choose a place for them again;
  nothing goes into Personal instead.
- **A save goes where its chat went.** One sent later, from another folder, still goes to the place its chat saved
  into.

## 0.5.0

- **Every chat, on your Sessions page.** Each save now says what only Cursor sees of the chat: its version, the model,
  the branch, the commit the folder is on, where the repository lives (any token in its address removed) and the commits
  made since the last save. The Geniffy app's Sessions page shows each chat with its prompts, every command, file read
  and edit beside what came back, what failed, and what it taught.
- **Every step is kept.** File reads, searches, MCP tools, what you declined and what was stopped are now saved beside
  the commands and the edits, in the order they happened, and so is everything the agent said along the way, not only
  its last answer.
- **The lines an edit changed.** Each save carries them, for your Sessions page. No model reads them and nothing is
  learned from them. `GENIFFY_EDIT_LINES=off` sends only which file changed and by how many lines.
- **A turn you stop is saved too,** and so is a chat you close. A save runs in a process of its own, so it finishes
  after Cursor has closed, and one that fails is sent with the next one, or when the next chat starts, never twice.
- **More secrets are caught on your computer.** A secret is now also known by its name in any form (`DB_PASSWORD=…`,
  `"client_secret": "…"`), where before some were removed only once they reached Geniffy. Of a file that holds secrets
  only its name and its line counts are sent, and never what a command that prints one printed.
- **No odd character stops a save.** Output with a zero byte or half an emoji in it, as some Windows tools print, kept a
  chat from being saved from then on. Both are taken out, and so are a terminal's colours and progress bars.
- **Windows.** When two of the plugin's hooks use one of its files in the same moment, neither loses what the other
  wrote: not your sign-in, not how far a chat was saved, not a pause.
- **Worktrees.** A chat in a git worktree, made by Cursor or by hand, belongs to the project it was made from: it
  starts with that project's memory and is saved to it.
- **A fuller briefing.** A chat opens with up to 7,000 characters of it, so a project that learned a lot still opens
  with every one of its rules.
- **Who a rule is for.** Each request says it comes from Cursor, so a rule or a skill kept to other tools is not handed
  to it, and the Geniffy app can say how many sessions used one. A rule now arrives in one shape: what to do, when, what
  not to do, and why.
- **`sessions`,** a memory tool that only reads, runs without asking: what earlier sessions on the project did. A server
  that only took Geniffy's name, at another address, still asks.

## 0.4.2

- The shared skills code, as in the Claude Code add-on 0.5.1: every command a line runs is read, on each of its
  lines and after `&&`, `||` or `;`.

## 0.4.1

- **What did not work, beside what did.** When a command fails, Geniffy now also hands the agent what an earlier
  session tried for an error like it that did not work, with why and what worked instead (Geniffy 3.10). Attempts are
  checked against the code like skills: one whose file is gone is set aside.

## 0.4.0

- **Skills.** A fix that worked in a session (a test passed after the change) is kept with its steps, how to check it
  and its proof, and handed to the agent the moment the same error appears: through Cursor's postToolUse and postToolUseFailure hooks on a shell command, the error's first and last lines
  and the command are sent, secrets removed, and nothing is said when no skill fits. A failure hidden behind a pipe
  (`npm test | tail`), which ends at exit code 0, is read from its output and counts too.
- **Skills keep score.** After a fix is handed out, the command (or one the fix names) passing counts as helped, and
  the same error coming back counts as not. A fix that fails three times without ever helping retires. What is kept
  on your computer meanwhile holds no line of the error, only a hash of it, and no secret from the command.
- **Checked against the code.** Before each session, every skill is checked against the code on disk: a file or
  function that is gone sets it aside, found again brings it back, and still gone a day later retires it.
- The `skills` memory tool reads without asking, like the other tools that only read.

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
