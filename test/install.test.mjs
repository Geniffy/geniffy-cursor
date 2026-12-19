// What a person installs is whole: the version is the same wherever it is said, every folder and file the plugin's
// manifest names is there, every script a hook or a command runs is there and every script loads, the memory server
// is Geniffy's own over HTTPS, every command, rule and skill says what it does, and nothing private (a path on
// someone's computer, a key) is in what ships.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const json = (...p) => JSON.parse(readFileSync(join(ROOT, ...p), "utf8"));
const files = (dir) => readdirSync(dir).flatMap((f) => {
  const p = join(dir, f);
  return statSync(p).isDirectory() ? files(p) : [p];
});
const SHIPPED = ["commands", "hooks", "rules", "scripts", "skills", ".cursor-plugin"];

test("the version is the same in the plugin and at the top of the changelog", () => {
  const plugin = json(".cursor-plugin", "plugin.json");
  const top = readFileSync(join(ROOT, "CHANGELOG.md"), "utf8").match(/^## (\d+\.\d+\.\d+)/m)?.[1];
  assert.match(plugin.version, /^\d+\.\d+\.\d+$/);
  assert.equal(top, plugin.version);
});

test("every folder and file the manifest names is there", () => {
  const plugin = json(".cursor-plugin", "plugin.json");
  for (const p of [plugin.rules, plugin.skills, plugin.commands, plugin.hooks, plugin.mcpServers, plugin.logo]) {
    assert.ok(p && existsSync(join(ROOT, p)), `${p} is named but missing`);
  }
});

test("every script a hook or a command runs is there, and every script loads", () => {
  const named = new Set();
  const read = [join(ROOT, "hooks", "hooks.json"), ...files(join(ROOT, "commands")), ...files(join(ROOT, "skills"))];
  for (const f of read) for (const m of readFileSync(f, "utf8").matchAll(/scripts\/([a-z-]+\.mjs)/g)) named.add(m[1]);
  assert.ok(named.size >= 5, `hooks and commands name ${named.size} scripts`);
  for (const f of named) assert.ok(existsSync(join(ROOT, "scripts", f)), `scripts/${f} is named but missing`);
  for (const f of files(join(ROOT, "scripts")).filter((x) => x.endsWith(".mjs"))) {
    const r = spawnSync(process.execPath, ["--check", f], { encoding: "utf8" });
    assert.equal(r.status, 0, `${relative(ROOT, f)}: ${r.stderr}`);
  }
});

test("the memory server is Geniffy's own, over HTTPS", () => {
  const { mcpServers } = json("mcp.json");
  assert.deepEqual(Object.values(mcpServers).map((s) => s.url), ["https://api.geniffy.com/mcp"]);
});

test("every command, rule and skill says what it does", () => {
  const described = [...files(join(ROOT, "commands")), ...files(join(ROOT, "rules")),
    ...files(join(ROOT, "skills")).filter((f) => f.endsWith("SKILL.md"))];
  assert.ok(described.length >= 3);
  for (const f of described) {
    const head = readFileSync(f, "utf8").match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] || "";
    assert.match(head, /^description: \S/m, `${relative(ROOT, f)} has no description`);
  }
});

test("nothing private is in what ships: no path on someone's computer, no key", () => {
  const shipped = [...SHIPPED.flatMap((d) => files(join(ROOT, d))), join(ROOT, "mcp.json"), join(ROOT, "README.md"),
    join(ROOT, "CHANGELOG.md")].filter((f) => !/\.(png|jpg|ico)$/.test(f));
  // a real person's folder; an example's ("/c:/Users/you/app") is fine
  const person = String.raw`(?!(?:you|me|name|user|someone)\b)[a-z][\w.-]*`;
  const private_ = [new RegExp(String.raw`[A-Z]:\\{1,2}Users\\{1,2}${person}`, "i"), new RegExp(`/Users/${person}/`),
    new RegExp(`/home/${person}/`),
    /gnf_(live|test)_[A-Za-z0-9_-]{20,}/, /gme_[A-Za-z0-9]{40,}/, /sk-ant-[A-Za-z0-9_-]{20,}/, /AKIA[0-9A-Z]{16}/,
    /-----BEGIN [A-Z ]*PRIVATE KEY-----/];
  for (const f of shipped) {
    const text = readFileSync(f, "utf8");
    for (const re of private_) assert.doesNotMatch(text, re, `${relative(ROOT, f)} holds ${re}`);
  }
});
