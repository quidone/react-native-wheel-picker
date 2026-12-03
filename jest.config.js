const path = require('path');
const localPkgs = require('./local-namespace-config');

// Run the tests in a time zone west of UTC, where date bugs show (CI runs in UTC).
process.env.TZ = 'America/New_York';

module.exports = {
  preset: '@react-native/jest-preset',
  modulePathIgnorePatterns: [
    '<rootDir>/example/node_modules',
    '<rootDir>/dest/',
  ],
  moduleNameMapper: Object.entries(localPkgs).reduce((r, [name, ph]) => {
    r[name] = path.resolve(__dirname, ph);
    return r;
  }, {}),
};
