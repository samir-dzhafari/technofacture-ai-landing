import {chromium, expect} from '@playwright/test';
import {mkdir, writeFile} from 'node:fs/promises';

import {axes, evaluate, sample} from '../src/domain/diagnostic/engine';

const output = '.research/screenshots/radar-examples';
const variants = [
	{id: '01-low', title: 'Начальный уровень', values: [1, 1, 1, 1, 1, 1]},
	{id: '02-mixed', title: 'Разный уровень по направлениям', values: [3, 2, 2, 1, 1, 1]},
	{id: '03-high', title: 'Высокая готовность по всем направлениям', values: [4, 4, 4, 4, 4, 4]},
	{id: '04-one-unknown', title: 'Нет оценки по данным', values: [3, null, 2, 1, 1, 1]},
	{id: '05-two-unknown', title: 'Нет оценки по данным и процессам', values: [3, null, 1, 2, 4, null]},
	{id: '06-all-unknown', title: 'Оценок пока нет', values: [null, null, null, null, null, null]},
];

await mkdir(output, {recursive: true});
const browser = await chromium.launch({
	headless: true,
	executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
});
try {
	for (const variant of variants) {
		const answers = sample();
		for (const [index, axis] of axes.entries())
			answers[index + 4] = {ids: [`${axis}${variant.values[index] ?? 'U'}`]};
		const result = evaluate(answers, {confirmConflict: true});

		if (result.status !== 'ok') throw new Error(`Invalid screenshot fixture: ${variant.id}`);
		const context = await browser.newContext({viewport: {width: 1440, height: 1100}, deviceScaleFactor: 2});
		try {
			const page = await context.newPage();
			await page.route('**/api/result', (route) => route.fulfill({json: {answers, result}}));
			await page.route('**/api/events', (route) => route.fulfill({status: 204}));
			await page.goto('http://127.0.0.1:3000/result');
			const chart = page.getByRole('img', {name: 'Карта шести направлений внедрения ИИ'});
			await expect(chart).toBeVisible();
			expect((await page.locator('p').allTextContents()).join('\n')).not.toMatch(/\b[MDTOEP][0-4]\b/);
			await page.evaluate(() => document.fonts.ready);
			await chart.screenshot({path: `${output}/${variant.id}.png`, animations: 'disabled'});
			console.log(variant.id);
		} finally {
			await context.close();
		}
	}
} finally {
	await browser.close();
}
await writeFile(
	`${output}/index.json`,
	JSON.stringify(
		variants.map(({id, title}) => ({id, title})),
		null,
		2,
	),
);
