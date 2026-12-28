import type {Page} from '@playwright/test';
import {expect, test} from '@playwright/test';
import {readFileSync} from 'node:fs';

import type {Answers} from '../../src/domain/diagnostic/types';

const DATA = JSON.parse(
	readFileSync(new URL('../../src/domain/diagnostic/questionnaire.json', import.meta.url), 'utf8'),
) as typeof import('../../src/domain/diagnostic/questionnaire.json');

const storageKey = 'tf-ai-v4-draft';
const navigationKey = `${storageKey}-navigation`;
const navigation = (page: Page) => page.getByRole('navigation', {name: 'Этапы диагностики'});
const stage = (page: Page, id: number) =>
	navigation(page).getByRole('button', {name: id ? new RegExp(`^Вопрос ${id}\\. `) : /^О компании\./});

function option(id: number, code: string) {
	const label = DATA.questions.find((q) => q.id === id)?.options.find((item) => item.id === code)?.label;

	if (!label) throw new Error('Missing questionnaire option');

	return label;
}

async function dropdown(page: Page, label: string, value: string) {
	await page.getByRole('combobox', {name: label, exact: true}).click();
	await page.getByRole('option', {name: value, exact: true}).click();
}

async function company(page: Page) {
	for (const field of Object.values(DATA.company)) {
		const first = field.options[0];

		if (!first) throw new Error('Missing company option');
		await dropdown(page, field.label, first.label);
	}
}

function completeAnswers() {
	const answers = {company: {industry: 'MAN', size: 'N2'}} as Answers;

	for (const question of DATA.questions) {
		const first = question.options[0];

		if (!first) throw new Error('Missing question option');
		answers[question.id] = {ids: [first.id]};
	}

	return answers;
}

async function restore(page: Page, answers: Answers, step: number) {
	await page.goto('/diagnostic');
	await expect(navigation(page)).toBeVisible();
	await page.evaluate(({key, draft}) => sessionStorage.setItem(key, JSON.stringify(draft)), {
		key: storageKey,
		draft: {answers, step},
	});
	await page.reload();
	await expect(stage(page, step)).toHaveAttribute('aria-current', 'step');
}

test('visited stages preserve answers, conditional fields and empty visits after reload', async ({page}) => {
	await page.goto('/diagnostic');
	await expect(navigation(page).getByRole('button')).toHaveCount(11);
	await expect(stage(page, 0)).toHaveAttribute('aria-current', 'step');
	await expect(stage(page, 1)).toBeDisabled();
	await company(page);
	await page.getByRole('button', {name: 'Далее'}).click();
	await page.getByLabel(option(1, 'S2'), {exact: true}).check();
	await dropdown(page, 'Как внедряли ИИ?', 'Своими силами');
	await dropdown(page, 'Как оцениваете опыт?', 'Смешанный');
	await page.getByRole('textbox').fill('Сохранённый комментарий');
	await expect(stage(page, 2)).toBeDisabled();
	await page.getByRole('button', {name: 'Далее'}).click();
	await page.getByLabel(option(2, 'CS'), {exact: true}).check();
	await page.getByRole('button', {name: 'Далее'}).click();
	await expect(stage(page, 3)).toHaveAttribute('aria-current', 'step');
	await expect(stage(page, 4)).toBeDisabled();
	await stage(page, 1).focus();
	await stage(page, 1).press('Enter');
	await expect(page.getByRole('heading', {level: 1})).toBeFocused();
	await expect(page.getByLabel(option(1, 'S2'), {exact: true})).toBeChecked();
	await expect(page.getByRole('combobox', {name: 'Как внедряли ИИ?', exact: true})).toContainText('Своими силами');
	await expect(page.getByRole('combobox', {name: 'Как оцениваете опыт?', exact: true})).toContainText('Смешанный');
	await expect(page.getByRole('textbox')).toHaveValue('Сохранённый комментарий');
	await stage(page, 2).click();
	await expect(page.getByLabel(option(2, 'CS'), {exact: true})).toBeChecked();
	await stage(page, 0).click();
	await expect(page.getByRole('combobox', {name: DATA.company.industry.label, exact: true})).toContainText(
		DATA.company.industry.options[0]?.label || '',
	);
	await stage(page, 1).click();
	await page.reload();
	await expect(stage(page, 1)).toHaveAttribute('aria-current', 'step');
	await expect(stage(page, 2)).toHaveAttribute('data-completed', 'true');
	await expect(stage(page, 3)).toBeEnabled();
	await stage(page, 3).click();
	await expect(page.getByRole('checkbox', {checked: true})).toHaveCount(0);
	await expect(stage(page, 4)).toBeDisabled();
	const draft = await page.evaluate((key) => JSON.parse(sessionStorage.getItem(key) || '{}'), storageKey);
	expect(Object.keys(draft).sort()).toEqual(['answers', 'step']);
});

test('legacy drafts restore answered stages and stale navigation cannot unlock future stages', async ({page}) => {
	const answers = completeAnswers();
	for (const question of DATA.questions) if (question.id > 2) delete answers[question.id];
	await restore(page, answers, 1);
	await expect(stage(page, 2)).toBeEnabled();
	await expect(stage(page, 3)).toBeDisabled();
	await stage(page, 2).click();
	await expect(page.getByLabel(option(2, answers[2]?.ids[0] || ''), {exact: true})).toBeChecked();
	await page.evaluate((key) => sessionStorage.removeItem(key), storageKey);
	await page.reload();
	await expect(stage(page, 0)).toHaveAttribute('aria-current', 'step');
	await expect(stage(page, 1)).toBeDisabled();
	await page.evaluate(
		({key, navigationKey}) => {
			sessionStorage.setItem(key, JSON.stringify({answers: {company: {industry: '', size: ''}}, step: 0}));
			sessionStorage.setItem(navigationKey, JSON.stringify({draft: 'stale draft', lastVisitedStep: 10}));
		},
		{key: storageKey, navigationKey},
	);
	await page.reload();
	await expect(stage(page, 1)).toBeDisabled();
	await expect(stage(page, 10)).toBeDisabled();
});

test('final validation returns to missing company and earliest question without sending incomplete answers', async ({
	page,
}) => {
	let submissions = 0;
	await page.route('**/api/diagnostic', (route) => {
		submissions++;

		return route.fulfill({json: {status: 'requires_confirmation'}});
	});
	const answers = completeAnswers();
	answers.company.size = '';
	answers[2] = {ids: []};
	await restore(page, answers, 10);
	await page.getByRole('button', {name: 'Получить результат'}).click();
	await expect(stage(page, 0)).toHaveAttribute('aria-current', 'step');
	await expect(page.getByRole('main').getByRole('alert')).toContainText('Заполните обязательные поля');
	expect(submissions).toBe(0);
	await company(page);
	await stage(page, 10).click();
	await page.getByRole('button', {name: 'Получить результат'}).click();
	await expect(stage(page, 2)).toHaveAttribute('aria-current', 'step');
	expect(submissions).toBe(0);
	await page.getByLabel(option(2, 'CS'), {exact: true}).check();
	await stage(page, 1).click();
	await page.getByLabel(option(1, 'S2'), {exact: true}).check();
	await stage(page, 10).click();
	await page.getByRole('button', {name: 'Получить результат'}).click();
	await expect(stage(page, 1)).toHaveAttribute('aria-current', 'step');
	expect(submissions).toBe(0);
	await dropdown(page, 'Как внедряли ИИ?', 'Своими силами');
	await dropdown(page, 'Как оцениваете опыт?', 'Смешанный');
	await page.getByLabel(option(1, 'S0'), {exact: true}).check();
	await stage(page, 10).click();
	await page.getByRole('button', {name: 'Получить результат'}).click();
	await expect(page.getByRole('heading', {name: 'Уточним ответы?'})).toBeVisible();
	expect(submissions).toBe(1);
	const draft = await page.evaluate((key) => JSON.parse(sessionStorage.getItem(key) || '{}'), storageKey);
	expect(draft.answers[1]).toEqual({ids: ['S0']});
	await stage(page, 1).click();
	await expect(page.getByRole('heading', {name: 'Уточним ответы?'})).toHaveCount(0);
});

test('stage navigation fits narrow screens and keeps the active item visible', async ({page}) => {
	await page.setViewportSize({width: 320, height: 740});
	await restore(page, completeAnswers(), 10);
	for (const width of [320, 390, 768, 1440]) {
		await page.setViewportSize({width, height: 900});
		for (const id of [0, 10]) {
			await stage(page, id).click();
			await expect(stage(page, id)).toHaveAttribute('aria-current', 'step');
			expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
			const viewport = await navigation(page).boundingBox();
			const button = await stage(page, id).boundingBox();
			expect(viewport).not.toBeNull();
			expect(button).not.toBeNull();

			if (viewport && button) {
				expect(button.width).toBeGreaterThanOrEqual(44);
				expect(button.height).toBeGreaterThanOrEqual(44);
				expect(button.x).toBeGreaterThanOrEqual(viewport.x - 1);
				expect(button.x + button.width).toBeLessThanOrEqual(viewport.x + viewport.width + 1);
			}
		}
	}
});
