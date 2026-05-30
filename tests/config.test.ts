import assert from "node:assert/strict";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { loadEvalConfig, loadTasks } from "../src/config.js";

test("loadEvalConfig parses JSONC and validates required fields", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "agent-eval-config-"));
  const configPath = path.join(dir, "eval.config.jsonc");
  await writeFile(
    configPath,
    `{
      // comments are allowed
      "tasksDir": "tasks",
      "outputDir": "runs",
      "targets": [{ "name": "mock", "command": "true" }],
      "judge": { "name": "judge", "command": "true" }
    }`,
    "utf8"
  );

  const config = await loadEvalConfig(configPath);

  assert.equal(config.tasksDir, "tasks");
  assert.equal(config.targets[0].name, "mock");
});

test("loadTasks resolves task folders with optional rubric and verify commands", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "agent-eval-tasks-"));
  const taskDir = path.join(root, "task-a");
  await mkdir(path.join(taskDir, "workspace"), { recursive: true });
  await writeFile(path.join(taskDir, "prompt.md"), "Do it", "utf8");
  await writeFile(path.join(taskDir, "rubric.md"), "Score it", "utf8");
  await writeFile(path.join(taskDir, "task.jsonc"), `{ "rubric": "rubric.md", "verify": ["test -f result.txt"] }`, "utf8");

  const tasks = await loadTasks(root);

  assert.equal(tasks.length, 1);
  assert.equal(tasks[0].id, "task-a");
  assert.deepEqual(tasks[0].verify, ["test -f result.txt"]);
  assert.equal(tasks[0].rubricFile, path.join(taskDir, "rubric.md"));
});
