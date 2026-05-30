import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, readdir, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { loadEvalConfig, loadTasks } from "../src/config.js";
import { runEval } from "../src/runner.js";

test("runEval preserves artifacts for each target and repetition", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "agent-eval-runner-"));
  const tasksDir = path.join(root, "tasks");
  const taskDir = path.join(tasksDir, "task-a");
  await mkdir(path.join(taskDir, "workspace"), { recursive: true });
  await writeFile(path.join(taskDir, "prompt.md"), "Create result.txt", "utf8");
  await writeFile(path.join(taskDir, "task.jsonc"), `{ "verify": ["test -f result.txt"] }`, "utf8");

  const configPath = path.join(root, "eval.config.jsonc");
  await writeFile(
    configPath,
    JSON.stringify({
      tasksDir,
      outputDir: path.join(root, "runs"),
      repetitions: 2,
      concurrency: 2,
      targets: [
        { name: "target a", command: "node -e \"require('fs').writeFileSync('result.txt', 'ok')\"" }
      ],
      judge: {
        name: "judge",
        command: "node -e \"console.log(JSON.stringify({ score: 88, passed: true, confidence: 0.9, criteria: [], strengths: [], weaknesses: [], summary: 'ok' }))\""
      }
    }),
    "utf8"
  );

  const config = await loadEvalConfig(configPath);
  const tasks = await loadTasks(tasksDir);
  await runEval(config, tasks, configPath);

  const runsRoot = path.join(root, "runs");
  const experiment = (await readdir(runsRoot))[0];
  const summaryPath = path.join(runsRoot, experiment, "summary.json");
  const summary = JSON.parse(await readFile(summaryPath, "utf8")) as { summaries: Array<{ score: number; verifyPassed: boolean; runDir: string }> };

  assert.equal(summary.summaries.length, 2);
  assert.equal(summary.summaries[0].score, 88);
  assert.equal(summary.summaries[0].verifyPassed, true);
  assert.match(await readFile(path.join(summary.summaries[0].runDir, "workspace", "result.txt"), "utf8"), /ok/);
  assert.match(await readFile(path.join(summary.summaries[0].runDir, "judge-prompt.md"), "utf8"), /Target: HIDDEN/);
});
