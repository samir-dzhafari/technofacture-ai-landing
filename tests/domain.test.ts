import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

import data from '../src/domain/diagnostic/data.json';
import {evaluate, sample, validate} from '../src/domain/diagnostic/engine';
import fixtures from '../src/domain/diagnostic/reference/test-fixtures.json';
import type {Answers} from '../src/domain/diagnostic/types';

for (const fixture of fixtures)
	test(`v4 fixture: ${fixture.name}`, () => {
		assert.deepEqual(evaluate(fixture.answers, 'options' in fixture ? fixture.options : {}), fixture.expected);
	});
test('differential comparison against original v4 for 2000 deterministic valid questionnaires', () => {
	const context = vm.createContext({DATA: data});
	vm.runInContext(readFileSync('src/domain/diagnostic/reference/model.reference', 'utf8'), context);
	const referenceModule = {exports: {} as {evaluate: typeof evaluate}};
	const sandbox = vm.createContext({
		module: referenceModule,
		globalThis: context,
		require: (name: string) => (name === './data.json' ? data : {}),
	});
	vm.runInContext(readFileSync('src/domain/diagnostic/reference/engine.reference', 'utf8'), sandbox);
	let seed = 937;
	const random = (length: number) => {
		seed = (seed * 1664525 + 1013904223) >>> 0;

		return seed % length;
	};
	for (let iteration = 0; iteration < 2000; iteration += 1) {
		const answers = sample();
		for (const q of data.questions) {
			const first = q.options[random(q.options.length)];
			assert.ok(first);
			const answer = {
				ids: [first.id],
				comment: '',
				method: undefined as string | undefined,
				outcome: undefined as string | undefined,
			};
			answers[q.id] = answer;

			if (q.id === 1 && q.experience?.stages.includes(first.id)) {
				answer.method = q.experience.methods[random(q.experience.methods.length)]?.id;
				answer.outcome = q.experience.outcomes[random(q.experience.outcomes.length)]?.id;
			}
		}
		const options = {confirmConflict: iteration % 2 === 0};
		assert.deepEqual(
			JSON.parse(JSON.stringify(evaluate(answers, options))),
			JSON.parse(JSON.stringify(referenceModule.exports.evaluate(answers, options))),
		);
	}
});
test('validates missing fields, duplicates, exclusive options, hidden experience and comments', () => {
	const mutate = (callback: (answers: Answers) => void) => {
		const a = sample();
		callback(a);

		return validate(a);
	};
	assert.ok(validate(null).length);
	assert.ok(
		mutate((a) => {
			a.company.industry = 'INVALID';
		}).length,
	);
	assert.ok(
		mutate((a) => {
			a[2] = {ids: ['DOC', 'DOC']};
		}).length,
	);
	assert.ok(
		mutate((a) => {
			a[2] = {ids: ['NONE', 'DOC']};
		}).length,
	);
	assert.ok(
		mutate((a) => {
			a[3] = {ids: ['COST', 'REV', 'NEW']};
		}).length,
	);
	assert.ok(
		mutate((a) => {
			a[1] = {ids: ['S0'], method: 'OWN'};
		}).length,
	);
	assert.ok(
		mutate((a) => {
			a[1] = {ids: ['S2']};
		}).length,
	);
	assert.ok(
		mutate((a) => {
			a[1] = {ids: ['S2'], method: 'HYB', outcome: 'MIX', comment: 'x'.repeat(501)};
		}).length,
	);
});
test('comments and company segment never change scoring', () => {
	const a = sample(),
		before = evaluate(a);
	a.company = {industry: 'FIN', size: 'N4'};
	a[1] = {ids: ['S2'], method: 'HYB', outcome: 'MIX', comment: 'Any text'};
	const after = evaluate(a);
	assert.ok(before.status === 'ok' && after.status === 'ok');
	assert.deepEqual(before.scores, after.scores);
	assert.equal(before.archetype_id, after.archetype_id);
});
test('explicit conflict confirmation yields preliminary result', () => {
	const a = sample();
	a[1] = {ids: ['S0']};
	a[9] = {ids: ['P2']};
	assert.equal(evaluate(a).status, 'requires_confirmation');
	const result = evaluate(a, {confirmConflict: true});
	assert.ok(result.status === 'ok');
	assert.equal(result.conflict_confirmed, true);
	assert.equal(result.confidence, 'preliminary');
});
