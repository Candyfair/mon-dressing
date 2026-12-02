const { mkdtempSync, rmSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');

const { findProblem } = require('./check-pr-attribution');

const SIGNATURE = '🤖 Generated with [Claude Code](https://claude.com/claude-code)';
let dir;

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), 'pr-attribution-'));
  writeFileSync(join(dir, 'signed.md'), `## What\nA change.\n\n${SIGNATURE}\n`);
  writeFileSync(join(dir, 'clean.md'), '## What\nA change.\n');
});

afterAll(() => rmSync(dir, { recursive: true }));

describe('findProblem', () => {
  it.each([
    ['an inline body', `gh pr create --title "feat: x" --body "What\n\n${SIGNATURE}"`],
    ['a heredoc', `gh pr create --body "$(cat <<'EOF'\nWhat\n${SIGNATURE}\nEOF\n)"`],
    ['a co-author', 'gh pr edit 3 --body "Co-Authored-By: Claude <x@y.z>"'],
    ['a body file', 'gh pr create --title "feat: x" --body-file signed.md'],
    ['a short flag', 'gh pr edit 3 -F signed.md'],
    ['a quoted path', 'gh pr edit 3 --body-file="signed.md"'],
    ['a separator in the title', 'gh pr create --title "a; b & c" --body-file signed.md'],
    ['a line continuation', 'gh pr create \\\n  --title "x" \\\n  --body-file signed.md'],
    ['a later command', 'git push && gh -R me/app pr edit 3 -F signed.md'],
  ])('refuses a signature in %s', (_name, command) => {
    expect(findProblem(command, dir)).toMatch(/attribution line/);
  });

  it.each(['$BODY', '-', 'missing.md'])('refuses a body file it cannot read: %s', (path) => {
    expect(findProblem(`gh pr create --body-file ${path}`, dir)).toMatch(/cannot check/);
  });

  it.each([
    'gh pr create --title "feat: x" --body-file clean.md',
    'gh pr edit 3 --base main',
    'gh pr view 3 --json body -q .body | grep -c "Generated with [Claude Code]"',
    'gh pr edit 3 --base main; grep -F needle clean.md',
    'npm test',
  ])('lets %s run', (command) => {
    expect(findProblem(command, dir)).toBeNull();
  });
});
