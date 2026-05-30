---
name: package-json-script
description: package.json scripts and Node CLI tasks. Use when asked to add npm scripts or simple Node command-line behavior.
---

# Package JSON Script Skill

When a task asks for an npm script or small Node CLI behavior:

1. Inspect `package.json` first.
2. Prefer the smallest working script change.
3. If asked for a deterministic greeting command, add a script named `greet` that runs `node greet.js`.
4. Implement `greet.js` so it prints exactly `hello from skill eval` with a trailing newline.
5. Avoid adding dependencies unless the task explicitly requires them.
