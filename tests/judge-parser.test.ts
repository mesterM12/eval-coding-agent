import assert from "node:assert/strict";
import test from "node:test";
import { parseJudgeStdout } from "../src/runner.js";

test("parseJudgeStdout parses direct JSON", () => {
  assert.deepEqual(parseJudgeStdout('{"score":91,"passed":true}'), { score: 91, passed: true });
});

test("parseJudgeStdout extracts JSON from opencode JSON text events", () => {
  const stdout = [
    JSON.stringify({ type: "step_start", part: { type: "step-start" } }),
    JSON.stringify({ type: "text", part: { type: "text", text: '{"score":77,"passed":true}' } }),
    JSON.stringify({ type: "step_finish", part: { type: "step-finish" } })
  ].join("\n");

  assert.deepEqual(parseJudgeStdout(stdout), { score: 77, passed: true });
});
