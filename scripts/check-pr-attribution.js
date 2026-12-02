// Claude Code PreToolUse hook on Bash: refuses a `gh pr` command that would
// publish a signature (CLAUDE.md §4.4). commitlint only sees commit messages.
// A guard against forgetting, not a sandbox: `gh api` is not read.
// Exit code 2 blocks the command and shows stderr to Claude.
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');

const { ATTRIBUTION } = require('./attribution');

// The `gh pr` commands that publish text, where a command can start, up to
// their end: quoted strings may hold separators, and `2>&1` is not one.
const GH_PR =
  /(?:^|[\n;|&(])[ \t]*(?:(?:\w+=\S*|do|then|else|if|!)[ \t]+)*gh\s(?:[^\n;|&]*?\s)?pr\s+(?:create|new|edit|comment|review|merge|close|reopen|revert)\b(?:"(?:[^"\\]|\\[\s\S])*"|'[^']*'|\\[\s\S]|[<>]&|&>|[^\n;|&"'\\])*/g;
// A body file (first group), or a quoted string to step over.
const BODY_FILE =
  /\s(?:--body-file(?:=|\s+)|-F=?\s*)("[^"]*"|'[^']*'|[^\s"'()<>;|&]*)|"(?:[^"\\]|\\[\s\S])*"|'[^']*'/g;
// `$(cat file)` or `$(<file)`; a heredoc, `$(cat <<`, is in the command itself.
const FILE_SUBSTITUTION = /\$\(\s*(?:<(?!<)|cat\b(?!\s*<<))/;
const ADVICE = 'write it in an earlier command and give its literal path to --body-file.';

function readBody(path, cwd) {
  // This process would read its own stdin, not the command's.
  if (path === '' || path.startsWith('/dev/')) return null;
  try {
    return readFileSync(resolve(cwd, path), 'utf8');
  } catch {
    // A variable, `-`, or a file this same command writes.
    return null;
  }
}

/** Why the command is refused, or null when it may run. */
function findProblem(command, cwd) {
  const published = command.match(GH_PR);
  if (published === null) return null;
  // The whole command: the text may come from a heredoc or a variable.
  if (ATTRIBUTION.test(command)) return 'the command holds an attribution line.';
  if (FILE_SUBSTITUTION.test(command)) return `cannot check a text read by $(…): ${ADVICE}`;
  for (const ghCommand of published) {
    for (const [, quoted] of ghCommand.matchAll(BODY_FILE)) {
      if (quoted === undefined) continue;
      const path = quoted.replace(/^["']|["']$/g, '');
      const body = readBody(path, cwd);
      if (body === null) return `cannot check the body file ${path}: ${ADVICE}`;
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
