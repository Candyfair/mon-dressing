const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Drizzle migrations are imported as .sql files.
config.resolver.sourceExts.push('sql');

// The animated mascot is a Rive file, bundled as an asset like the PNGs.
config.resolver.assetExts.push('riv');

module.exports = config;
