import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdir, writeFile} from 'node:fs/promises';
import test from 'node:test';

import {evaluate, sample} from '../src/domain/diagnostic/engine';
import fixtures from '../src/domain/diagnostic/reference/test-fixtures.json';
import type {Snapshot} from '../src/server/contracts';
import {complete, getSnapshot} from '../src/server/diagnostic';
import {getPdf, PDF_TEMPLATE_VERSION, renderPdf} from '../src/server/pdf';
import {transaction} from '../src/server/store';

process.env.LOCAL_STORAGE_NAMESPACE = `pdf-tests-${process.pid}`;
process.env.ALLOW_LOCAL_STORAGE = 'true';
const output = 'tmp/pdfs/verification';
const pageCount = (buffer: Buffer) => (buffer.toString('latin1').match(/\/Type \/Page\b/g) ?? []).length;

test('all archetypes, unknown answers and maximal comments produce bounded reports for visual verification', async () => {
	await mkdir(output, {recursive: true});
	const selected = ['OBS', 'PILOT', 'PART', 'VIBE', 'PRAG', 'IND', null].map((id) =>
		fixtures.find((fixture) => fixture.expected.archetype_id === id),
	);
	for (const fixture of selected) {
		assert.ok(fixture);
		const result = evaluate(fixture.answers, 'options' in fixture ? fixture.options : {});
		assert.ok(result.status === 'ok');
		const snapshot: Snapshot = {
			id: randomUUID(),
			owner: 'pdf-test',
			fingerprint: 'test',
			createdAt: '2026-12-24T00:00:00.000Z',
			answers: fixture.answers,
			result,
		};
		const pdf = await renderPdf(snapshot, {demo: true});
		assert.equal(pdf.subarray(0, 4).toString(), '%PDF');
		assert.ok(pageCount(pdf) >= 4 && pageCount(pdf) <= 6, `${result.archetype_id}: ${pageCount(pdf)} pages`);
		await writeFile(`${output}/${result.archetype_id ?? 'unknown'}.pdf`, pdf);
	}
	const answers = sample();
	for (const id of [1, 2, 3, 10]) {
		const value = answers[id];
		assert.ok(value);
		value.comment = 'Проверка длинного комментария. '.repeat(20).slice(0, 500);
	}
	const result = evaluate(answers);
	assert.ok(result.status === 'ok');
	const pdf = await renderPdf(
		{id: 'long', owner: 'pdf-test', fingerprint: 'long', createdAt: '2026-12-24T00:00:00.000Z', answers, result},
		{demo: true},
	);
	assert.ok(pageCount(pdf) >= 4 && pageCount(pdf) <= 7);
	await writeFile(`${output}/long-comments.pdf`, pdf);
	const normal = evaluate(sample());
	assert.ok(normal.status === 'ok');
	const normalPdf = await renderPdf(
		{
			id: 'sample',
			owner: 'pdf-test',
			fingerprint: 'sample',
			createdAt: '2026-12-24T00:00:00.000Z',
			answers: sample(),
			result: normal,
		},
		{demo: true},
	);
	assert.equal(pageCount(normalPdf), 4);
	await writeFile(`${output}/sample.pdf`, normalPdf);
	const partialAnswers = sample();
	partialAnswers[5] = {ids: ['DU'], comment: ''};
	partialAnswers[9] = {ids: ['PU'], comment: ''};
	const partialResult = evaluate(partialAnswers);
	assert.ok(partialResult.status === 'ok');
	assert.equal(partialResult.scores.D, null);
	assert.equal(partialResult.scores.P, null);
	const partialPdf = await renderPdf(
		{
			id: 'partial',
			owner: 'pdf-test',
			fingerprint: 'partial',
			createdAt: '2026-12-24T00:00:00.000Z',
			answers: partialAnswers,
			result: partialResult,
		},
		{demo: true},
	);
	assert.equal(pageCount(partialPdf), 4);
	await writeFile(`${output}/partial.pdf`, partialPdf);
});
test('outdated cached PDF regenerates once without modifying the methodology snapshot', async () => {
	const owner = `pdf-${randomUUID()}`,
		completed = await complete(owner, sample());
	assert.ok(completed.status === 'ok');
	const before = await getSnapshot(owner);
	await transaction((store) =>
		store.put('snapshot', before.id, owner, {
			...before,
			pdf: Buffer.from('stale-font-template').toString('base64'),
			pdfTemplateVersion: 'tf-ai-fontfix-1',
		}),
	);
	const regenerated = await getPdf(owner);
	assert.equal(regenerated.subarray(0, 4).toString(), '%PDF');
	const updated = await getSnapshot(owner);
	assert.equal(updated.pdfTemplateVersion, PDF_TEMPLATE_VERSION);
	assert.deepEqual(updated.result, before.result);
	assert.deepEqual(updated.answers, before.answers);
	assert.equal(updated.id, before.id);
	assert.deepEqual(await getPdf(owner), regenerated);
});
