import baseConfig from '@ssheverev/eslint-config';
import reactConfig from '@ssheverev/eslint-react-config';
import tsConfig from '@ssheverev/eslint-ts-config';

export default [
	{
		ignores: [
			'.next/**',
			'out/**',
			'dist/**',
			'coverage/**',
			'test-results/**',
			'playwright-report/**',
			'.research/**',
			'tmp/**',
			'output/**',
			'next-env.d.ts',
		],
	},
	...baseConfig,
	...tsConfig,
	...reactConfig,
	{settings: {react: {version: '19.0'}}},
];
