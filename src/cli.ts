#!/usr/bin/env node
import path from "node:path";
import { loadEvalConfig, loadTasks } from "./config.js";
import { runEval } from "./runner.js";

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const command = args[0];

  if (command !== "run") {
    printUsage();
    process.exit(command ? 1 : 0);
  }

  const configFlagIndex = args.indexOf("--config");
  const configPath = path.resolve(configFlagIndex === -1 ? "eval.config.jsonc" : args[configFlagIndex + 1]);
  const config = await loadEvalConfig(configPath);
  const configDir = path.dirname(configPath);
  config.tasksDir = path.resolve(configDir, config.tasksDir);
  config.outputDir = path.resolve(configDir, config.outputDir);

  const tasks = await loadTasks(config.tasksDir);
  await runEval(config, tasks, configPath);
}

function printUsage(): void {
  console.log("Usage: agent-eval run [--config eval.config.jsonc]");
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
