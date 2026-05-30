import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { parse } from "jsonc-parser";
import type { EvalConfig, ResolvedTask, TaskConfig } from "./types.js";
import { pathExists } from "./fs-utils.js";

export async function loadEvalConfig(configPath: string): Promise<EvalConfig> {
  const raw = await readFile(configPath, "utf8");
  const config = parse(raw) as EvalConfig;

  if (!config.tasksDir) throw new Error("Config must define tasksDir");
  if (!config.outputDir) throw new Error("Config must define outputDir");
  if (!Array.isArray(config.targets) || config.targets.length === 0) {
    throw new Error("Config must define at least one target");
  }
  if (!config.judge?.command) throw new Error("Config must define judge.command");

  return config;
}

export async function loadTasks(tasksDir: string): Promise<ResolvedTask[]> {
  const taskNames = await readdir(tasksDir);
  const tasks: ResolvedTask[] = [];

  for (const taskName of taskNames.sort()) {
    const taskDir = path.join(tasksDir, taskName);
    const taskConfigPath = path.join(taskDir, "task.jsonc");
    if (!(await pathExists(taskConfigPath))) continue;

    const raw = await readFile(taskConfigPath, "utf8");
    const taskConfig = parse(raw) as TaskConfig;
    const id = taskConfig.name ?? taskName;
    const promptFile = path.join(taskDir, taskConfig.prompt ?? "prompt.md");
    const workspaceDir = path.join(taskDir, taskConfig.workspace ?? "workspace");
    const rubricFile = taskConfig.rubric ? path.join(taskDir, taskConfig.rubric) : undefined;

    if (!(await pathExists(promptFile))) throw new Error(`Task ${id} is missing prompt file: ${promptFile}`);
    if (!(await pathExists(workspaceDir))) throw new Error(`Task ${id} is missing workspace dir: ${workspaceDir}`);

    tasks.push({
      id,
      dir: taskDir,
      promptFile,
      workspaceDir,
      rubricFile,
      verify: taskConfig.verify ?? []
    });
  }

  if (tasks.length === 0) throw new Error(`No tasks found in ${tasksDir}`);
  return tasks;
}
