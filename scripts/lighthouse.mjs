import {spawn} from 'node:child_process';
import {mkdir, readFile, writeFile} from 'node:fs/promises';

const profiles = ['mobile', 'desktop'];
await mkdir('.research/lighthouse', {recursive: true});

if (!process.argv.includes('--summarize-only')) {
	for (const profile of profiles) {
		for (let run = 1; run <= 3; run++) {
			const file = `.research/lighthouse/${profile}-release-${run}.json`;
			const args = [
				'node_modules/lighthouse/cli/index.js',
				process.env.AUDIT_URL || 'http://127.0.0.1:3001',
				'--chrome-flags=--headless --no-sandbox',
				'--output=json',
				`--output-path=${file}`,
				'--quiet',
			];

			if (profile === 'desktop') args.push('--preset=desktop');
			const code = await new Promise((resolve, reject) => {
				const child = spawn(process.execPath, args, {
					env: {
						...process.env,
						CHROME_PATH:
							process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
					},
					stdio: 'inherit',
				});
				child.on('error', reject);
				child.on('exit', resolve);
			});

			if (code !== 0) throw new Error(`${profile} ${run} failed: ${code}`);
			const report = JSON.parse(await readFile(file, 'utf8'));

			if (report.runtimeError || report.runWarnings.length)
				throw new Error(
					`${profile} ${run} is incomplete: ${JSON.stringify(report.runtimeError || report.runWarnings)}`,
				);
			console.log(
				profile,
				run,
				JSON.stringify(
					Object.fromEntries(
						Object.entries(report.categories).map(([key, value]) => [key, value.score * 100]),
					),
				),
			);
		}
	}
}
const median = (values) => values.toSorted((a, b) => a - b)[1];
const summary = {};
for (const profile of profiles) {
	const reports = await Promise.all(
		[1, 2, 3].map(async (run) =>
			JSON.parse(await readFile(`.research/lighthouse/${profile}-release-${run}.json`, 'utf8')),
		),
	);

	if (reports.some((report) => report.runtimeError || report.runWarnings.length))
		throw new Error('Incomplete reports cannot pass the quality gate');
	const categories = Object.fromEntries(
		['performance', 'accessibility', 'best-practices', 'seo'].map((key) => [
			key,
			median(reports.map((report) => report.categories[key].score * 100)),
		]),
	);
	const metrics = Object.fromEntries(
		['first-contentful-paint', 'largest-contentful-paint', 'total-blocking-time', 'cumulative-layout-shift'].map(
			(key) => [key, median(reports.map((report) => report.audits[key].numericValue))],
		),
	);
	const jsBytes = median(
		reports.map((report) =>
			report.audits['network-requests'].details.items
				.filter((item) => item.resourceType === 'Script')
				.reduce((sum, item) => sum + item.transferSize, 0),
		),
	);
	summary[profile] = {
		categories,
		metrics,
		jsBytes,
		lighthouseVersion: reports[0].lighthouseVersion,
		measuredAt: reports[0].fetchTime,
	};

	if (
		categories.performance < 95 ||
		['accessibility', 'best-practices', 'seo'].some((key) => categories[key] !== 100) ||
		metrics['largest-contentful-paint'] > 2500 ||
		metrics['cumulative-layout-shift'] > 0.1 ||
		jsBytes > 180 * 1024
	)
		throw new Error(`${profile} exceeds architecture release budgets: ${JSON.stringify(summary[profile])}`);
}
await writeFile('.research/lighthouse/summary.json', JSON.stringify(summary, null, 2) + '\n');
console.log('Release budgets passed', JSON.stringify(summary));
