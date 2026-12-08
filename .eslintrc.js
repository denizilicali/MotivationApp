// https://docs.expo.dev/guides/using-eslint/
module.exports = {
  extends: 'expo',
  rules: {
    // React Compiler advisory rules from newer eslint-plugin-react-hooks; patterns are intentional here.
    'react-hooks/refs': 'warn',
    'react-hooks/set-state-in-effect': 'warn',
    'import/namespace': 'off',
  },
  ignorePatterns: ['/dist/*', '/supabase/functions/*'],
  overrides: [
    {
      files: ['jest.setup.js', '__tests__/**/*'],
      env: { jest: true },
    },
  ],
};
