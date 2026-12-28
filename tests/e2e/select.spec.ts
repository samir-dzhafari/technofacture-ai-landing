import {expect, test} from '@playwright/test';

test('custom dropdown supports keyboard, cancellation and outside clicks', async ({page}) => {
	await page.goto('/diagnostic');
	const industry = page.getByRole('combobox', {name: 'В какой отрасли работает ваша компания?', exact: true});
	const size = page.getByRole('combobox', {name: 'Сколько сотрудников работает в компании?', exact: true});
	await industry.focus();
	await industry.press('ArrowDown');
	await expect(industry).toHaveAttribute('aria-expanded', 'true');
	await industry.press('End');
	await industry.press('Enter');
	await expect(industry).toContainText('Затрудняюсь ответить');
	await expect(industry).toHaveAttribute('aria-expanded', 'false');
	await industry.press('Tab');
	await expect(size).toBeFocused();
	await size.press('Home');
	await size.press('ArrowDown');
	await size.press('Enter');
	await expect(size).toContainText('100–249');
	await size.press('ArrowDown');
	await size.press('ArrowDown');
	await size.press('Escape');
	await expect(size).toContainText('100–249');
	await expect(size).toHaveAttribute('aria-expanded', 'false');
	await industry.click();
	await page.locator('header').click({position: {x: 1, y: 1}});
	await expect(industry).toHaveAttribute('aria-expanded', 'false');
	await industry.focus();
	await industry.dispatchEvent('keydown', {key: 'п'});
	await industry.press('Enter');
	await expect(industry).toContainText('Промышленность и производство');
	await page.reload();
	await expect(industry).toContainText('Промышленность и производство');
	await expect(size).toContainText('100–249');
});
test('custom dropdown stays inside a 320px viewport', async ({page}) => {
	await page.setViewportSize({width: 320, height: 640});
	await page.goto('/diagnostic');
	await page.getByRole('combobox', {name: 'В какой отрасли работает ваша компания?', exact: true}).click();
	const list = page.getByRole('listbox');
	await expect(list).toBeVisible();
	const box = await list.boundingBox();
	expect(box).not.toBeNull();

	if (box) {
		expect(box.x).toBeGreaterThanOrEqual(0);
		expect(box.x + box.width).toBeLessThanOrEqual(320);
		expect(box.y).toBeGreaterThanOrEqual(0);
		expect(box.y + box.height).toBeLessThanOrEqual(640);
	}
	await list.screenshot({path: '.research/screenshots/select-320.png'});
	await page.getByRole('option', {name: 'Затрудняюсь ответить', exact: true}).click();
	await expect(list).toHaveCount(0);
});
