import assert from "node:assert/strict";
import { mkdtemp, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { runShellCommand } from "../src/process.js";

test("opencode runs through the process wrapper with stdin ignored", { skip: process.env.RUN_OPENCODE_SMOKE !== "1" }, async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "agent-eval-opencode-smoke-"));
  const promptFile = path.join(dir, "prompt.md");
  await writeFile(promptFile, "Say only ok.", "utf8");

  const command = `${process.env.OPENCODE_BIN ?? "opencode"} run --format json --dangerously-skip-permissions "Read the attached file and say only ok." --file '${promptFile}'`;
  const result = await runShellCommand(command, dir, { label: "opencode-smoke", timeoutMs: 60_000 });

  assert.equal(result.timedOut, false);
  assert.equal(result.exitCode, 0);
  assert.match(result.stdout, /"text":"ok"/);
});
