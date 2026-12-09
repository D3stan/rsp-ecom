import react from '@eslint-react/eslint-plugin';
import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import i18next from 'eslint-plugin-i18next';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import typescript from 'typescript-eslint';

/** @type {import('eslint').Linter.Config[]} */
export default [
    js.configs.recommended,
    ...typescript.configs.recommended,
    {
        files: ['**/*.{ts,tsx}'],
        ...react.configs['recommended-typescript'],
        rules: {
            ...react.configs['recommended-typescript'].rules,
            // False positive here: groupIcon() looks up an existing lucide component, it does not create one.
            '@eslint-react/static-components': 'off',
            // eslint-plugin-react-hooks runs these two; the copies here ignore its existing disable comments.
            '@eslint-react/exhaustive-deps': 'off',
            '@eslint-react/rules-of-hooks': 'off',
            // React Compiler rules: they only pay off once the compiler is adopted (it is not), and SSR is not served.
            '@eslint-react/purity': 'off',
            '@eslint-react/set-state-in-effect': 'off',
            // React 19 API modernisation (mostly shadcn ui/ files): the older forms still work.
            '@eslint-react/no-forward-ref': 'off',
            '@eslint-react/no-context-provider': 'off',
            '@eslint-react/no-use-context': 'off',
            // Style only.
            '@eslint-react/naming-convention-ref-name': 'off',
            '@eslint-react/naming-convention-id-name': 'off',
            '@eslint-react/use-state': 'off',
            // Index keys here are static lists or rows of controlled inputs.
            '@eslint-react/no-array-index-key': 'off',
            // RichText prints MarkdownRenderer output (raw HTML stripped, tested); the rest are Laravel pagination labels.
            '@eslint-react/dom-no-dangerously-set-innerhtml': 'off',
        },
    },
    {
        languageOptions: {
            globals: {
                ...globals.browser,
            },
        },
    },
    {
        plugins: {
            'react-hooks': reactHooks,
        },
        rules: {
            'react-hooks/rules-of-hooks': 'error',
            'react-hooks/exhaustive-deps': 'warn',
        },
    },
    // i18n guard for the storefront: no hardcoded user-visible strings in customer-facing
    // pages and components. Admin screens are intentionally excluded (WS-I scope); every
    // flagged string must go through t()/useTranslation() with keys in all 5 locales.
    {
        files: ['resources/js/pages/**/*.tsx', 'resources/js/components/**/*.tsx'],
        ignores: [
            // Admin screens are out of WS-I scope (see the overview); admin-sidebar lives in the
            // components root but is admin-only chrome.
            'resources/js/pages/Admin/**',
            'resources/js/components/admin/**',
            'resources/js/components/admin-sidebar.tsx',
            // Dead dev-only pages/demos: not routed and not imported anywhere (storefront never
            // renders them). welcome.tsx is the unused Laravel starter page ('/' renders 'home').
            'resources/js/pages/ring-masked-image-test.tsx',
            'resources/js/pages/welcome.tsx',
            'resources/js/components/RingMaskedImageDemo.tsx',
        ],
        plugins: {
            i18next,
        },
        rules: {
            'i18next/no-literal-string': [
                'error',
                {
                    mode: 'jsx-only',
                    // Only check user-visible JSX text and the accessibility/label attributes;
                    // technical attributes (className, type, etc.) stay excluded by default.
                    'jsx-attributes': {
                        include: ['alt', 'title', 'placeholder', 'aria-label'],
                    },
                    // Preserve the plugin defaults and add project helpers whose string arguments
                    // are technical field keys / class names, not user-visible copy.
                    callees: {
                        exclude: [
                            'i18n(ext)?',
                            't',
                            'require',
                            'addEventListener',
                            'removeEventListener',
                            'postMessage',
                            'getElementById',
                            'field',
                            'dispatch',
                            'commit',
                            'includes',
                            'indexOf',
                            'endsWith',
                            'startsWith',
                            'invalidProps',
                            'stars',
                        ],
                    },
                },
            ],
        },
    },
    {
        ignores: ['vendor', 'node_modules', 'public', 'bootstrap/ssr', 'tailwind.config.js', '.worktrees', '.claude', 'storage'],
    },
    prettier, // Turn off all rules that might conflict with Prettier
];
