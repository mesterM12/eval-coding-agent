import { spawn } from "node:child_process";
import { createWriteStream } from "node:fs";
import type { ProcessResult } from "./types.js";

export type RunShellCommandOptions = {
  timeoutMs?: number;
  label?: string;
  stdoutFile?: string;
  stderrFile?: string;
  detachedProcessGroup?: boolean;
};

export async function runShellCommand(command: string, cwd: string, options: RunShellCommandOptions = {}): Promise<ProcessResult> {
  const started = Date.now();
  const startedAt = new Date(started).toISOString();
  const label = options.label ?? command;
  let stdout = "";
  let stderr = "";
  let timedOut = false;
  const stdoutStream = options.stdoutFile ? createWriteStream(options.stdoutFile, { flags: "w" }) : undefined;
  const stderrStream = options.stderrFile ? createWriteStream(options.stderrFile, { flags: "w" }) : undefined;

  return await new Promise((resolve) => {
    console.log(`[start] ${label}`);
    let settled = false;
    let timer: NodeJS.Timeout | undefined;
    let killTimer: NodeJS.Timeout | undefined;
    const child = spawn(command, {
      cwd,
      shell: true,
      env: process.env,
      detached: options.detachedProcessGroup ?? false,
      stdio: ["ignore", "pipe", "pipe"]
    });

    const finish = (exitCode: number | null, signal: NodeJS.Signals | null) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      if (killTimer) clearTimeout(killTimer);
      stdoutStream?.end();
      stderrStream?.end();
      const finished = Date.now();
      console.log(`[finish] ${label} exit=${exitCode} signal=${signal} durationMs=${finished - started}`);
      resolve({
        command,
        cwd,
        startedAt,
        finishedAt: new Date(finished).toISOString(),
        durationMs: finished - started,
        exitCode,
        signal,
        timedOut,
        stdout,
        stderr
      });
    };

    timer = options.timeoutMs
      ? setTimeout(() => {
          timedOut = true;
          console.warn(`[timeout] ${label} exceeded ${options.timeoutMs}ms; terminating process`);
          killChild(child.pid, options.detachedProcessGroup ?? false, "SIGTERM");
          killTimer = setTimeout(() => {
            killChild(child.pid, options.detachedProcessGroup ?? false, "SIGKILL");
            finish(null, "SIGKILL");
          }, 5_000);
          killTimer.unref();
        }, options.timeoutMs)
      : undefined;

    child.stdout.on("data", (chunk: Buffer) => {
      const text = chunk.toString();
      stdout += text;
      stdoutStream?.write(text);
      process.stdout.write(prefixLines(text, `[stdout:${label}] `));
    });

    child.stderr.on("data", (chunk: Buffer) => {
      const text = chunk.toString();
      stderr += text;
      stderrStream?.write(text);
      process.stderr.write(prefixLines(text, `[stderr:${label}] `));
    });

    child.on("error", () => finish(null, null));
    child.on("exit", (exitCode, signal) => finish(exitCode, signal));
  });
}

function killChild(pid: number | undefined, detachedProcessGroup: boolean, signal: NodeJS.Signals): void {
  if (!pid) return;
  try {
    process.kill(detachedProcessGroup ? -pid : pid, signal);
  } catch {
    try {
      process.kill(pid, signal);
    } catch {
      // Process already exited.
    }
  }
}

function prefixLines(text: string, prefix: string): string {
  return text
    .split(/(\r?\n)/)
    .map((part) => (part === "\n" || part === "\r\n" || part.length === 0 ? part : `${prefix}${part}`))
    .join("");
}
