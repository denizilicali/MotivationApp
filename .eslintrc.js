// https://docs.expo.dev/guides/using-eslint/
module.exports = {
  extends: 'expo',
  ignorePatterns: ['/dist/*', '/supabase/functions/*'],
  overrides: [
    {
      files: ['jest.setup.js', '__tests__/**/*'],
      env: { jest: true },
    },
  ],
};
