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
    ['an attached flag', 'gh pr edit 3 -Fsigned.md'],
    ['a flag after a redirection', 'gh pr create --title x 2>&1 --body-file signed.md'],
    ['a closing comment', `gh pr close 3 --comment "${SIGNATURE}"`],
    ['a subshell', 'url=$(gh pr create -F signed.md)'],
    ['a loop', 'for n in 1 2; do gh pr edit $n -F signed.md; done'],
    ['a later command', 'git push && gh -R me/app pr edit 3 -F signed.md'],
  ])('refuses a signature in %s', (_name, command) => {
    expect(findProblem(command, dir)).toMatch(/attribution line/);
  });

  it.each([
    'gh pr create --body-file $BODY',
    'gh pr create --body-file -',
    'gh pr create --body-file missing.md',
    'cat signed.md | gh pr create -F /dev/stdin',
    'gh pr create -F <(cat signed.md)',
    'gh pr create --title x --body "$(cat signed.md)"',
    'gh pr create -b "$(<signed.md)"',
    'BODY=$(cat signed.md); gh pr create --body "$BODY"',
  ])('refuses a text it cannot read: %s', (command) => {
    expect(findProblem(command, dir)).toMatch(/cannot check/);
  });

  it.each([
    'gh pr create --title "feat: x" --body-file clean.md',
    'gh pr edit 3 --base main',
    'gh pr view 3 --json body -q .body | grep -c "Generated with [Claude Code]"',
    'gh pr edit 3 --base main; grep -F needle clean.md',
    'url=$(gh pr create -F clean.md)',
    'gh pr create -F clean.md>/dev/null',
    'gh pr create --title x --body "$(cat <<\'EOF\'\nWhat\nEOF\n)"',
    'gh pr comment 3 --body "run grep -F foo first"',
    'git commit -m "docs: explain gh pr create --body-file usage"',
    'grep -rn "gh pr create -F body.md" docs',
    'npm test',
  ])('lets %s run', (command) => {
    expect(findProblem(command, dir)).toBeNull();
  });
});
