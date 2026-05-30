import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { writeJudgePrompt } from "../src/judge.js";
import type { ProcessResult, ResolvedTask, RunMetadata } from "../src/types.js";

test("writeJudgePrompt blinds target identity and includes workspace evidence", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "agent-eval-judge-"));
  const workspaceDir = path.join(root, "workspace");
  await mkdir(workspaceDir, { recursive: true });
  await writeFile(path.join(workspaceDir, "result.txt"), "done", "utf8");
  const promptFile = path.join(root, "prompt.md");
  const rubricFile = path.join(root, "rubric.md");
  const judgePromptFile = path.join(root, "judge.md");
  await writeFile(promptFile, "Make result.txt", "utf8");
  await writeFile(rubricFile, "Score result.txt", "utf8");

  await writeJudgePrompt({
    task: makeTask(root, promptFile, workspaceDir, rubricFile),
    metadata: makeMetadata(root, workspaceDir, promptFile),
    targetResult: makeProcessResult("agent", 0),
    verifyResults: [makeProcessResult("test -f result.txt", 0)],
    blindJudging: true,
    judgePromptFile
  });

  const prompt = await readFile(judgePromptFile, "utf8");
  assert.match(prompt, /Run ID: run-0001/);
  assert.match(prompt, /Target: HIDDEN/);
  assert.doesNotMatch(prompt, /secret-target/);
  assert.match(prompt, /result.txt/);
  assert.match(prompt, /done/);
});

function makeTask(root: string, promptFile: string, workspaceDir: string, rubricFile: string): ResolvedTask {
  return { id: "task", dir: root, promptFile, workspaceDir, rubricFile, verify: [] };
}

function makeMetadata(root: string, workspaceDir: string, promptFile: string): RunMetadata {
  return {
    runId: "task__secret-target__rep-1",
    anonymousRunId: "run-0001",
    taskId: "task",
    targetName: "secret-target",
    repetition: 1,
    runDir: root,
    workspaceDir,
    promptFile,
    createdAt: new Date().toISOString()
  };
}

function makeProcessResult(command: string, exitCode: number): ProcessResult {
  return {
    command,
    cwd: process.cwd(),
    startedAt: new Date().toISOString(),
    finishedAt: new Date().toISOString(),
    durationMs: 1,
    exitCode,
    signal: null,
    timedOut: false,
    stdout: "",
    stderr: ""
  };
}
