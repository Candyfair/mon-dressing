// What a signature looks like (CLAUDE.md §4.4: none in commits or PRs).
// Read by commitlint.config.js and scripts/check-pr-attribution.js.
const ATTRIBUTION =
  /co-authored-by:|claude-session:|generated with \[?claude|claude\.com\/claude-code/i;

module.exports = { ATTRIBUTION };
