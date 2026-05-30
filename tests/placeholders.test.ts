import assert from "node:assert/strict";
import test from "node:test";
import { applyPlaceholders } from "../src/placeholders.js";

test("applyPlaceholders shell-quotes values", () => {
  const command = applyPlaceholders("tool --file {prompt_file} --dir {workspace}", {
    prompt_file: "/tmp/a path/it's.md",
    workspace: "/tmp/workspace"
  });

  assert.equal(command, "tool --file '/tmp/a path/it'\\''s.md' --dir '/tmp/workspace'");
});

test("applyPlaceholders leaves unknown placeholders untouched", () => {
  assert.equal(applyPlaceholders("run {missing}", {}), "run {missing}");
});
