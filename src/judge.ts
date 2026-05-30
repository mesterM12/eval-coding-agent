import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { ProcessResult, ResolvedTask, RunMetadata } from "./types.js";
import { listFilesRecursive, pathExists } from "./fs-utils.js";

export async function writeJudgePrompt(input: {
  task: ResolvedTask;
  metadata: RunMetadata;
  targetResult: ProcessResult;
  verifyResults: ProcessResult[];
  blindJudging: boolean;
  judgePromptFile: string;
}): Promise<void> {
  const prompt = await readFile(input.task.promptFile, "utf8");
  const rubric = input.task.rubricFile && (await pathExists(input.task.rubricFile))
    ? await readFile(input.task.rubricFile, "utf8")
    : "No task-specific rubric was provided.";
  const files = await listFilesRecursive(input.metadata.workspaceDir);
  const sampledFiles = await readSampledFiles(input.metadata.workspaceDir, files);
  const visibleRunId = input.blindJudging ? input.metadata.anonymousRunId : input.metadata.runId;
  const targetName = input.blindJudging ? "HIDDEN" : input.metadata.targetName;

  await writeFile(
    input.judgePromptFile,
    `You are evaluating a coding-agent run. Return only strict JSON, with no markdown fences or commentary.\n\n` +
      `Required JSON shape:\n` +
      `{\n` +
      `  "score": 0,\n` +
      `  "passed": false,\n` +
      `  "confidence": 0.0,\n` +
      `  "criteria": [{ "name": "", "score": 0, "reason": "" }],\n` +
      `  "strengths": [""],\n` +
      `  "weaknesses": [""],\n` +
      `  "summary": ""\n` +
      `}\n\n` +
      `Score must be an integer from 0 to 100. Confidence must be between 0 and 1.\n\n` +
      `Run ID: ${visibleRunId}\n` +
      `Target: ${targetName}\n` +
      `Task ID: ${input.task.id}\n\n` +
      `# Task Prompt\n${prompt}\n\n` +
      `# Rubric\n${rubric}\n\n` +
      `# Final Workspace File Tree\n${files.map((file) => `- ${file}`).join("\n") || "(empty)"}\n\n` +
      `# Sampled File Contents\n${sampledFiles}\n\n` +
      `# Agent Command Result\n${formatProcessResult(input.targetResult)}\n\n` +
      `# Verification Results\n${input.verifyResults.map(formatProcessResult).join("\n\n") || "No verification commands were run."}\n`,
    "utf8"
  );
}

function formatProcessResult(result: ProcessResult): string {
  return `Command: ${result.command}\nExit code: ${result.exitCode}\nTimed out: ${result.timedOut}\nDuration ms: ${result.durationMs}\nSTDOUT:\n${result.stdout}\nSTDERR:\n${result.stderr}`;
}

async function readSampledFiles(workspaceDir: string, files: string[]): Promise<string> {
  const maxFiles = 30;
  const maxBytesPerFile = 20_000;
  const chunks: string[] = [];

  for (const file of files.slice(0, maxFiles)) {
    const fullPath = path.join(workspaceDir, file);
    const raw = await readFile(fullPath);
    const content = raw.subarray(0, maxBytesPerFile).toString("utf8");
    chunks.push(`## ${file}\n\n\`\`\`\n${content}\n\`\`\``);
  }

  if (files.length > maxFiles) chunks.push(`Skipped ${files.length - maxFiles} additional files.`);
  return chunks.join("\n\n") || "No files were produced.";
}
