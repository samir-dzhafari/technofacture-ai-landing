import assert from 'node:assert/strict';
import test from 'node:test';

import {publicAxisMeaning} from '../src/domain/diagnostic/copy';
import {axes, evaluate, sample} from '../src/domain/diagnostic/engine';

test('public explanations omit internal option codes without mutating methodology results', () => {
	for (const [index, axis] of axes.entries()) {
		for (const level of [0, 1, 2, 3, 4, 'U']) {
			const answers = sample();
			answers[index + 4] = {ids: [`${axis}${level}`]};
			const result = evaluate(answers, {confirmConflict: true});
			assert.equal(result.status, 'ok');

			const before = JSON.stringify(result);
			assert.doesNotMatch(publicAxisMeaning(result, axis) ?? '', /\b[MDTOEP][0-4]\b/);
			assert.equal(JSON.stringify(result), before);
		}
	}
});

test('investment decisions are mentioned only when the economic answer confirms them', () => {
	for (const level of [3, 4]) {
		const answers = sample();
		answers[8] = {ids: [`E${level}`]};
		const result = evaluate(answers);
		assert.equal(result.status, 'ok');

		assert.match(result.axis_recommendations.E?.meaning ?? '', /E4/);
		const text = publicAxisMeaning(result, 'E') ?? '';

		if (level === 4) assert.match(text, /вложениях/);
		else assert.doesNotMatch(text, /инвест|вложен/);
	}
});
