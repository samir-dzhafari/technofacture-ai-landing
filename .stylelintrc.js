export default {
	extends: ['@ssheverev/stylelint-config'],
	ignoreFiles: ['dist/**/*', 'node_modules/**/*', '.next/**/*', 'out/**/*', '.research/**/*'],
	overrides: [{files: ['**/*.scss'], customSyntax: 'postcss-scss'}],
};
