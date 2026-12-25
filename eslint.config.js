import ts from 'typescript-eslint'
export default [
  { ignores: ['**/dist/**', '**/node_modules/**'] },
  {
    files: ['**/*.ts', '**/*.tsx'],
    languageOptions: { parser: ts.parser },
    rules: {
      'no-dupe-keys': 'error',
      'no-unreachable': 'error',
      'no-fallthrough': 'error',
      'no-empty-pattern': 'error',
      'no-self-assign': 'error',
      'no-duplicate-case': 'error',
      'no-constant-binary-expression': 'error',
      'no-async-promise-executor': 'error',
    },
  },
]
