// Claude Code PreToolUse hook on Bash: refuses a `gh pr` command that would
// publish a signature (CLAUDE.md §4.4). commitlint only sees commit messages.
// Exit code 2 blocks the command and shows stderr to Claude.
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');

const { ATTRIBUTION } = require('./attribution');

// The `gh pr` commands that publish text, up to the end of the command:
// quoted strings may hold separators and line breaks.
const GH_PR =
  /\bgh\b[^\n;|&]*?\bpr\s+(?:create|new|edit|comment|review|merge)\b(?:"(?:[^"\\]|\\[\s\S])*"|'[^']*'|\\[\s\S]|[^\n;|&"'\\])*/g;
const BODY_FILE = /\s(?:--body-file|-F)(?:=|\s+)("[^"]*"|'[^']*'|[^\s"']+)/g;

/** Why the command is refused, or null when it may run. */
function findProblem(command, cwd) {
  const published = command.match(GH_PR);
  if (published === null) return null;
  // The whole command: the text may come from a heredoc or a variable.
  if (ATTRIBUTION.test(command)) return 'the command holds an attribution line.';
  for (const ghCommand of published) {
    for (const [, quoted] of ghCommand.matchAll(BODY_FILE)) {
      const path = quoted.replace(/^["']|["']$/g, '');
      let body;
      try {
        body = readFileSync(resolve(cwd, path), 'utf8');
      } catch {
        // A variable, stdin, or a file this same command writes.
        return `cannot check the body file ${path}: write it in an earlier command and give its literal path.`;
      }
      if (ATTRIBUTION.test(body)) return `${path} holds an attribution line.`;
    }
  }
  return null;
}

if (require.main === module) {
  const { tool_input: input, cwd } = JSON.parse(readFileSync(0, 'utf8'));
  const problem = findProblem(input.command ?? '', cwd ?? process.cwd());
  if (problem !== null) {
    console.error(`PR text rejected (CLAUDE.md §4.4, no signature): ${problem}`);
    process.exit(2);
  }
}

module.exports = { findProblem };
