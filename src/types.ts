export type TargetConfig = {
  name: string;
  command: string;
  timeoutMs?: number;
};

export type JudgeConfig = {
  name: string;
  command: string;
  timeoutMs?: number;
  scoreScale?: string;
};

export type EvalConfig = {
  tasksDir: string;
  outputDir: string;
  repetitions?: number;
  concurrency?: number;
  blindJudging?: boolean;
  targets: TargetConfig[];
  judge: JudgeConfig;
};

export type TaskConfig = {
  name?: string;
  prompt?: string;
  workspace?: string;
  rubric?: string;
  verify?: string[];
};

export type ResolvedTask = {
  id: string;
  dir: string;
  promptFile: string;
  workspaceDir: string;
  rubricFile?: string;
  verify: string[];
};

export type ProcessResult = {
  command: string;
  cwd: string;
  startedAt: string;
  finishedAt: string;
  durationMs: number;
  exitCode: number | null;
  signal: NodeJS.Signals | null;
  timedOut: boolean;
  stdout: string;
  stderr: string;
};

export type RunMetadata = {
  runId: string;
  anonymousRunId: string;
  taskId: string;
  targetName: string;
  repetition: number;
  runDir: string;
  workspaceDir: string;
  promptFile: string;
  createdAt: string;
};
