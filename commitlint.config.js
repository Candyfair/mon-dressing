const { ATTRIBUTION } = require('./scripts/attribution');

module.exports = {
  extends: ['@commitlint/config-conventional'],
  plugins: [
    {
      rules: {
        'no-attribution': ({ raw }) => [
          !ATTRIBUTION.test(raw ?? ''),
          'commit messages must not carry an attribution trailer',
        ],
      },
    },
  ],
  rules: { 'no-attribution': [2, 'always'] },
};
