import globals from 'globals';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';

export default tseslint.config(
 { ignores:['node_modules/**','dist/**','.tools/**','artifacts/**','assets/**','public/**','要求/**','ch1-9/**','生图api/**','playwright-report/**','test-results/**'] },
 ...tseslint.configs.recommended,
 {
  files:['**/*.{ts,tsx}'],
  languageOptions:{globals:{...globals.browser,...globals.node}},
  plugins:{'react-hooks':reactHooks},
  rules:{...reactHooks.configs.recommended.rules},
 },
 {
  files:['tests/**/*.ts','**/*.test.ts'],
  rules:{'@typescript-eslint/no-explicit-any':'off'},
 },
);
