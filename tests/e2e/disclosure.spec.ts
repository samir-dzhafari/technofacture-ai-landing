import type {Locator} from '@playwright/test';
import {expect, test} from '@playwright/test';

async function expectSettled(disclosure: Locator, open: boolean) {
	await expect
		.poll(() =>
			disclosure.evaluate((element) => ({
				open: (element as HTMLDetailsElement).open,
				height: (element as HTMLElement).style.height,
				overflow: (element as HTMLElement).style.overflow,
				animating: element.getAnimations().some((animation) => animation.playState === 'running'),
			})),
		)
		.toEqual({open, height: '', overflow: '', animating: false});

	if (open) {
		const content = disclosure.locator('.disclosureContent');
		await expect(content).toBeVisible();
		expect(
			await content.evaluate((element) => {
				const details = element.closest('details');

				return (
					details !== null &&
					element.getBoundingClientRect().bottom <= details.getBoundingClientRect().bottom + 1
				);
			}),
		).toBe(true);
	} else await expect(disclosure.locator('.disclosureContent')).not.toBeVisible();
}

test.beforeEach(async ({page}) => {
	const response = await page.request.get('/api/demo');
	const payload: unknown = await response.json();
	await page.route('**/api/result', (route) => route.fulfill({json: payload}));
});

for (const {path, summary} of [
	{path: '/', summary: 'Что проверяет диагностика?'},
	{path: '/result', summary: 'Расшифровка направлений'},
]) {
	test(`disclosure on ${path} supports Enter and Space without losing focus`, async ({page}) => {
		await page.goto(path);
		const trigger = page.getByText(summary, {exact: true});
		const disclosure = page.locator('details').filter({has: trigger});
		await trigger.focus();
		await trigger.press('Enter');
		await expectSettled(disclosure, true);
		await expect(trigger).toBeFocused();
		await trigger.press('Space');
		await expectSettled(disclosure, false);
		await expect(trigger).toBeFocused();
		await trigger.press('Space');
		await expectSettled(disclosure, true);
		await trigger.press('Enter');
		await expectSettled(disclosure, false);
	});

	test(`disclosure on ${path} reverses rapid toggles from its displayed height`, async ({page}) => {
		await page.emulateMedia({reducedMotion: 'no-preference'});
		await page.goto(path);
		const trigger = page.getByText(summary, {exact: true});
		const disclosure = page.locator('details').filter({has: trigger});
		await trigger.click();
		await expectSettled(disclosure, true);
		const openHeight = await disclosure.evaluate((element) => element.getBoundingClientRect().height);
		await trigger.click();
		await expectSettled(disclosure, false);
		const closedHeight = await disclosure.evaluate((element) => element.getBoundingClientRect().height);
		const heights = await disclosure.evaluate(async (element) => {
			const trigger = element.querySelector('summary');

			if (!trigger) throw new Error('Missing native summary');
			const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
			async function waitForMovement(from: number) {
				let height = from;

				while (
					height === from &&
					element.getAnimations().some((animation) => animation.playState === 'running')
				) {
					await nextFrame();
					height = element.getBoundingClientRect().height;
				}

				return height;
			}
			const closed = element.getBoundingClientRect().height;
			trigger.click();
			const opening = await waitForMovement(closed);
			trigger.click();
			const closingStart = element.getBoundingClientRect().height;
			const closing = await waitForMovement(closingStart);
			trigger.click();
			const reopeningStart = element.getBoundingClientRect().height;

			return {opening, closingStart, closing, reopeningStart};
		});
		expect(heights.opening).toBeGreaterThan(closedHeight);
		expect(heights.opening).toBeLessThan(openHeight);
		expect(Math.abs(heights.closingStart - heights.opening)).toBeLessThan(2);
		expect(heights.closing).toBeLessThan(heights.closingStart);
		expect(Math.abs(heights.reopeningStart - heights.closing)).toBeLessThan(2);
		await expectSettled(disclosure, true);
		await trigger.click();
		await expectSettled(disclosure, false);
	});

	test(`disclosure on ${path} respects reduced motion and preference changes`, async ({page}) => {
		await page.emulateMedia({reducedMotion: 'reduce'});
		await page.goto(path);
		const trigger = page.getByText(summary, {exact: true});
		const disclosure = page.locator('details').filter({has: trigger});
		await trigger.click();
		expect(
			await disclosure.evaluate((element) =>
				element.getAnimations().some((animation) => animation.playState === 'running'),
			),
		).toBe(false);
		await expectSettled(disclosure, true);
		await trigger.click();
		await expectSettled(disclosure, false);
		await page.emulateMedia({reducedMotion: 'no-preference'});
		await trigger.evaluate((element: HTMLElement) => element.click());
		expect(
			await disclosure.evaluate((element) =>
				element.getAnimations().some((animation) => animation.playState === 'running'),
			),
		).toBe(true);
		await page.emulateMedia({reducedMotion: 'reduce'});
		await expectSettled(disclosure, true);
		await page.emulateMedia({reducedMotion: 'no-preference'});
		await trigger.evaluate((element: HTMLElement) => element.click());
		await page.emulateMedia({reducedMotion: 'reduce'});
		await expectSettled(disclosure, false);
	});
}

test('landing disclosure retains native interaction without JavaScript', async ({browser, baseURL}) => {
	const context = await browser.newContext({baseURL, javaScriptEnabled: false});
	const page = await context.newPage();
	await page.goto('/');
	const trigger = page.getByText('Что проверяет диагностика?', {exact: true});
	const disclosure = page.locator('details').filter({has: trigger});
	await trigger.focus();
	await trigger.press('Enter');
	await expectSettled(disclosure, true);
	await expect(disclosure).toContainText('Языковые модели в расчёте не участвуют.');
	await trigger.press('Space');
	await expectSettled(disclosure, false);
	await context.close();
});
