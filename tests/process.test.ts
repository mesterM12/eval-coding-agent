import assert from "node:assert/strict";
import { mkdtemp, readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { runShellCommand } from "../src/process.js";

test("runShellCommand streams output to artifact files", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "agent-eval-process-"));
  const stdoutFile = path.join(dir, "stdout.txt");
  const stderrFile = path.join(dir, "stderr.txt");

  const result = await runShellCommand(
    "node -e \"console.log('out'); console.error('err')\"",
    dir,
    { label: "stream-test", stdoutFile, stderrFile }
  );

  assert.equal(result.exitCode, 0);
  assert.equal(await readFile(stdoutFile, "utf8"), "out\n");
  assert.equal(await readFile(stderrFile, "utf8"), "err\n");
});

test("runShellCommand times out commands", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "agent-eval-timeout-"));
  const result = await runShellCommand("node -e \"setTimeout(() => {}, 10000)\"", dir, {
    label: "timeout-test",
    timeoutMs: 100
  });

  assert.equal(result.timedOut, true);
  assert.equal(result.signal, "SIGTERM");
});
