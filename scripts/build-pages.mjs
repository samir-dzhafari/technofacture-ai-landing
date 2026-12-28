import {spawnSync} from 'node:child_process';
import {cp, mkdir, readdir, readFile, rm, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const workspace = path.join(root, 'tmp/pages-build');
const output = path.join(root, 'out');
const diagnosticEnabled = process.env.PAGES_DIAGNOSTIC_ENABLED === 'true';
const diagnosticApi = process.env.NEXT_PUBLIC_DIAGNOSTIC_API_URL || '';

if (diagnosticEnabled) {
	const endpoint = new URL(diagnosticApi);

	if (endpoint.protocol !== 'https:' || endpoint.username || endpoint.password || endpoint.search || endpoint.hash)
		throw new Error('Enabled diagnostics require a clean HTTPS NEXT_PUBLIC_DIAGNOSTIC_API_URL.');
}
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? '/technofacture-ai-landing';

if (basePath && !/^\/[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*$/.test(basePath))
	throw new Error('NEXT_PUBLIC_BASE_PATH must be an empty string or a clean deployment subpath.');
const publicUrl = new URL(process.env.PUBLIC_URL || `https://samir-dzhafari.github.io${basePath}/`);

if (publicUrl.protocol !== 'https:' || publicUrl.username || publicUrl.password || publicUrl.search || publicUrl.hash)
	throw new Error('PUBLIC_URL must be an HTTPS URL without credentials, query or fragment.');

if (publicUrl.pathname.replace(/\/$/, '') !== basePath)
	throw new Error('PUBLIC_URL pathname must match NEXT_PUBLIC_BASE_PATH.');

// Build from a generated route tree so the working full-stack application stays intact.
await rm(workspace, {recursive: true, force: true});
await mkdir(workspace, {recursive: true});
for (const name of ['src', 'public', 'package.json', 'package-lock.json', 'tsconfig.json', 'next.config.ts'])
	await cp(path.join(root, name), path.join(workspace, name), {recursive: true});
await rm(path.join(workspace, 'src/app/api'), {recursive: true, force: true});
for (const route of ['diagnostic', 'result']) {
	const directory = path.join(workspace, 'src/app', route);
	await mkdir(directory, {recursive: true});

	if (diagnosticEnabled && route === 'diagnostic') continue;
	await writeFile(
		path.join(directory, 'page.tsx'),
		diagnosticEnabled
			? `import type {Metadata} from 'next';
import Report from '@/features/Report';
export const metadata: Metadata = {title: 'Результат | Технофактура',robots: {index:false,follow:false},alternates:{canonical:null}};
export default function Page() { return <Report captchaEnabled={process.env.NEXT_PUBLIC_CAPTCHA_ENABLED === 'true'} />; }
`
			: `import type {Metadata} from 'next';
import StaticUnavailable from '@/features/StaticUnavailable';
export const metadata: Metadata = {title: 'Демонстрационная версия | Технофактура', robots: {index: false, follow: false}, alternates: {canonical: null}};
export default function Page() { return <StaticUnavailable />; }
`,
	);
}
for (const name of ['robots.ts', 'sitemap.ts', 'opengraph-image.tsx']) {
	const target = path.join(workspace, 'src/app', name);
	const source = await readFile(target, 'utf8');
	await writeFile(target, `${source}\nexport const dynamic = 'force-static';\n`);
}
await writeFile(
	path.join(workspace, 'src/app/robots.ts'),
	`import type {MetadataRoute} from 'next';
export const dynamic = 'force-static';
export default function robots(): MetadataRoute.Robots { return {rules: {userAgent: '*', disallow: '/'}}; }
`,
);

const environment = {...process.env};
for (const key of Object.keys(environment))
	if (/^(?:DATABASE_URL|REPORT_EMAIL_API_TOKEN|YANDEX_CAPTCHA_SERVER_KEY|SUBMISSIONS_API_URL|SMTP_)/.test(key))
		delete environment[key];
Object.assign(environment, {
	NODE_ENV: 'production',
	NEXT_TELEMETRY_DISABLED: '1',
	NEXT_PUBLIC_STATIC_EXPORT: 'true',
	NEXT_PUBLIC_STATIC_PREVIEW: diagnosticEnabled ? 'false' : 'true',
	NEXT_PUBLIC_DIAGNOSTIC_API_URL: diagnosticEnabled ? diagnosticApi : '',
	NEXT_PUBLIC_BASE_PATH: basePath,
	PAGES_WORKSPACE_ROOT: root,
	PUBLIC_URL: publicUrl.href,
});
const result = spawnSync(process.execPath, [path.join(root, 'node_modules/next/dist/bin/next'), 'build', workspace], {
	cwd: root,
	env: environment,
	stdio: 'inherit',
});

if (result.status !== 0) process.exit(result.status ?? 1);
await rm(output, {recursive: true, force: true});
await cp(path.join(workspace, 'out'), output, {recursive: true});
await cp(path.join(output, 'opengraph-image'), path.join(output, 'images/opengraph-image.png'));
await writeFile(path.join(output, '.nojekyll'), '');

const files = [];
async function collect(directory) {
	for (const entry of await readdir(directory, {withFileTypes: true})) {
		const target = path.join(directory, entry.name);

		if (entry.isDirectory()) await collect(target);
		else files.push(target);
	}
}
await collect(output);

if (files.some((file) => path.relative(output, file).startsWith('api/')))
	throw new Error('Static export unexpectedly contains API routes.');
const index = await readFile(path.join(output, 'index.html'), 'utf8');

if (!diagnosticEnabled && !index.includes('data-static-preview="true"'))
	throw new Error('Static preview notice is missing.');
console.log(
	`Static preview exported to out/ (${files.length} files), basePath=${basePath || '/'}. No server runtime is included.`,
);
