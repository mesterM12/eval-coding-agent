# Coding Agent Eval Runner

Local CLI for running coding-agent evals against named target commands, preserving every run workspace and using a blinded LLM-as-judge pass for scoring.

## Quick Start

```sh
npm install
npm run build
npm run start -- run --config eval.config.jsonc
```

To smoke-test without calling an LLM CLI:

```sh
npm run start -- run --config eval.mock.config.jsonc
```

To verify the process wrapper against a real local opencode installation:

```sh
npm run test:opencode
```

To run the included baseline-vs-skill opencode experiment:

```sh
npm run start -- run --config eval.opencode-skill.config.jsonc
```

## Model

- Tasks live in folders under `tasks/`.
- Each task has a prompt file, optional starter workspace, optional rubric, and optional verify commands.
- Targets are named shell commands, so baseline and skill/plugin variants are just different commands.
- Every target/task/repetition gets a fresh run folder.
- The final workspace, logs, metadata, verification output, judge prompt, and judge result are preserved.
- The judge sees anonymized run IDs by default, not target names.

## Task Layout

```text
tasks/add-feature/
  prompt.md
  rubric.md
  workspace/
    package.json
    src/...
```

## Command Placeholders

Target and judge commands may use these placeholders:

- `{workspace}`: absolute path to the run workspace
- `{prompt_file}`: absolute path to the prepared prompt file
- `{run_dir}`: absolute path to the run artifact directory
- `{config_dir}`: absolute path to the directory containing the eval config
- `{judge_prompt_file}`: absolute path to the generated judge prompt file
- `{judge_result_file}`: absolute path where the command should write judge JSON if it supports file output

The runner executes commands with `cwd` set to `{workspace}` for target and verify commands, and `{run_dir}` for judge commands.

## Example Target Commands

```jsonc
{
  "targets": [
    {
      "name": "opencode-baseline",
      "command": "opencode run --dangerously-skip-permissions \"Complete the attached task.\" --file {prompt_file}"
    },
    {
      "name": "opencode-with-skill",
      "command": "opencode run --dangerously-skip-permissions \"Complete the attached task. Use the relevant available skill if one applies.\" --file {prompt_file}"
    },
    {
      "name": "claude-baseline",
      "command": "claude -p \"$(cat {prompt_file})\""
    }
  ]
}
```

Adjust commands to match the exact CLI syntax available on your machine.
