import { cp, copyFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { EvalConfig, ProcessResult, ResolvedTask, RunMetadata, TargetConfig } from "./types.js";
import { ensureDir, ensureEmptyDir } from "./fs-utils.js";
import { writeJudgePrompt } from "./judge.js";
import { applyPlaceholders } from "./placeholders.js";
import { runShellCommand } from "./process.js";

type RunJob = {
  task: ResolvedTask;
  target: TargetConfig;
  repetition: number;
};

export async function runEval(config: EvalConfig, tasks: ResolvedTask[], configPath: string): Promise<void> {
  const outputRoot = path.resolve(config.outputDir);
  const configDir = path.dirname(path.resolve(configPath));
  const experimentId = new Date().toISOString().replaceAll(":", "-").replaceAll(".", "-");
  const experimentDir = path.join(outputRoot, experimentId);
  await ensureDir(experimentDir);
  await copyFile(configPath, path.join(experimentDir, "eval.config.jsonc"));

  const repetitions = config.repetitions ?? 1;
  const jobs: RunJob[] = [];
  for (const task of tasks) {
    for (const target of config.targets) {
      for (let repetition = 1; repetition <= repetitions; repetition += 1) {
        jobs.push({ task, target, repetition });
      }
    }
  }

  const summaries = await mapWithConcurrency(jobs, config.concurrency ?? 1, async (job, index) => {
    console.log(`Running ${index + 1}/${jobs.length}: ${job.task.id} / ${job.target.name} / rep ${job.repetition}`);
    return await runJob(config, experimentDir, configDir, job, index + 1);
  });

  await writeFile(path.join(experimentDir, "summary.json"), JSON.stringify({ experimentId, summaries }, null, 2), "utf8");
  console.log(`Wrote experiment artifacts to ${experimentDir}`);
}

async function runJob(config: EvalConfig, experimentDir: string, configDir: string, job: RunJob, ordinal: number): Promise<Record<string, unknown>> {
  const anonymousRunId = `run-${String(ordinal).padStart(4, "0")}`;
  const safeTarget = job.target.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const runId = `${job.task.id}__${safeTarget}__rep-${job.repetition}`;
  const runDir = path.join(experimentDir, runId);
  const workspaceDir = path.join(runDir, "workspace");
  const promptFile = path.join(runDir, "prompt.md");

  await ensureEmptyDir(runDir);
  await cp(job.task.workspaceDir, workspaceDir, { recursive: true });
  await copyFile(job.task.promptFile, promptFile);

  const metadata: RunMetadata = {
    runId,
    anonymousRunId,
    taskId: job.task.id,
    targetName: job.target.name,
    repetition: job.repetition,
    runDir,
    workspaceDir,
    promptFile,
    createdAt: new Date().toISOString()
  };
  await writeFile(path.join(runDir, "metadata.json"), JSON.stringify(metadata, null, 2), "utf8");

  const basePlaceholders = { workspace: workspaceDir, prompt_file: promptFile, run_dir: runDir, config_dir: configDir };
  const targetCommand = applyPlaceholders(job.target.command, basePlaceholders);
  const targetResultPath = path.join(runDir, "target-result.json");
  const targetResult = await runShellCommand(targetCommand, workspaceDir, {
    timeoutMs: job.target.timeoutMs,
    label: `${runId}:target`,
    stdoutFile: targetResultPath.replace(/\.json$/, ".stdout.txt"),
    stderrFile: targetResultPath.replace(/\.json$/, ".stderr.txt")
  });
  await writeProcessResult(targetResultPath, targetResult);

  const verifyResults: ProcessResult[] = [];
  for (const verifyCommandTemplate of job.task.verify) {
    const verifyCommand = applyPlaceholders(verifyCommandTemplate, basePlaceholders);
    verifyResults.push(await runShellCommand(verifyCommand, workspaceDir, { label: `${runId}:verify` }));
  }
  await writeFile(path.join(runDir, "verify-results.json"), JSON.stringify(verifyResults, null, 2), "utf8");

  const judgePromptFile = path.join(runDir, "judge-prompt.md");
  const judgeResultFile = path.join(runDir, "judge-result.json");
  await writeJudgePrompt({
    task: job.task,
    metadata,
    targetResult,
    verifyResults,
    blindJudging: config.blindJudging ?? true,
    judgePromptFile
  });

  const judgeCommand = applyPlaceholders(config.judge.command, {
    workspace: workspaceDir,
    prompt_file: promptFile,
    run_dir: runDir,
    config_dir: configDir,
    judge_prompt_file: judgePromptFile,
    judge_result_file: judgeResultFile
  });
  const judgeCommandResultPath = path.join(runDir, "judge-command-result.json");
  const judgeResult = await runShellCommand(judgeCommand, runDir, {
    timeoutMs: config.judge.timeoutMs,
    label: `${runId}:judge`,
    stdoutFile: judgeCommandResultPath.replace(/\.json$/, ".stdout.txt"),
    stderrFile: judgeCommandResultPath.replace(/\.json$/, ".stderr.txt")
  });
  await writeProcessResult(judgeCommandResultPath, judgeResult);

  const parsedJudge = parseJudgeStdout(judgeResult.stdout);
  if (parsedJudge) await writeFile(judgeResultFile, JSON.stringify(parsedJudge, null, 2), "utf8");

  return {
    runId,
    anonymousRunId,
    taskId: job.task.id,
    targetName: job.target.name,
    repetition: job.repetition,
    targetExitCode: targetResult.exitCode,
    verifyPassed: verifyResults.every((result) => result.exitCode === 0),
    judgeExitCode: judgeResult.exitCode,
    score: parsedJudge?.score ?? null,
    runDir
  };
}

async function writeProcessResult(filePath: string, result: ProcessResult): Promise<void> {
  await writeFile(filePath, JSON.stringify(result, null, 2), "utf8");
  await writeFile(filePath.replace(/\.json$/, ".stdout.txt"), result.stdout, "utf8");
  await writeFile(filePath.replace(/\.json$/, ".stderr.txt"), result.stderr, "utf8");
}

export function parseJudgeStdout(stdout: string): Record<string, unknown> | undefined {
  const eventStreamText = extractTextFromJsonEventStream(stdout);
  if (eventStreamText) return parseJudgeStdout(eventStreamText);

  try {
    return JSON.parse(stdout) as Record<string, unknown>;
  } catch {
    const start = stdout.indexOf("{");
    const end = stdout.lastIndexOf("}");
    if (start === -1 || end === -1 || end <= start) return undefined;
    try {
      return JSON.parse(stdout.slice(start, end + 1)) as Record<string, unknown>;
    } catch {
      return undefined;
    }
  }
}

function extractTextFromJsonEventStream(stdout: string): string | undefined {
  const textParts: string[] = [];
  for (const line of stdout.split(/\r?\n/)) {
    if (!line.trim()) continue;
    try {
      const event = JSON.parse(line) as { type?: string; part?: { type?: string; text?: string } };
      if (event.type === "text" && event.part?.type === "text" && typeof event.part.text === "string") {
        textParts.push(event.part.text);
      }
    } catch {
      return undefined;
    }
  }

  return textParts.length > 0 ? textParts.join("\n") : undefined;
}

async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  mapper: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array(items.length) as R[];
  let nextIndex = 0;
  const workerCount = Math.max(1, Math.min(concurrency, items.length));

  await Promise.all(
    Array.from({ length: workerCount }, async () => {
      while (nextIndex < items.length) {
        const index = nextIndex;
        nextIndex += 1;
        results[index] = await mapper(items[index], index);
      }
    })
  );

  return results;
}
