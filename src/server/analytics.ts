import {randomUUID} from 'node:crypto';

import data from '../domain/diagnostic/data.json';
import {axes} from '../domain/diagnostic/engine';
import type {Session, Snapshot} from './contracts';
import {transaction} from './store';

const eventNames = [
	'landing_view',
	'start',
	'company_complete',
	'step_view',
	'step_answer',
	'back',
	'complete',
	'result_view',
	'pdf_request',
	'pdf_ready',
	'pdf_download',
	'pdf_sent',
	'meeting_date',
	'meeting_request',
	'crm_sent',
	'technical_error',
];
export const clientEvents = [
	'landing_view',
	'start',
	'company_complete',
	'step_view',
	'step_answer',
	'back',
	'result_view',
	'meeting_date',
	'technical_error',
];
interface AnalyticsEvent {
	id: string;
	event: string;
	at: string;
	session: string;
	step?: number;
}
export async function recordEvent(owner: string, value: Record<string, unknown>): Promise<void> {
	if (typeof value.event !== 'string' || !eventNames.includes(value.event)) return;
	const id = randomUUID();
	const event: AnalyticsEvent = {
		id,
		event: value.event,
		at: new Date().toISOString(),
		session: owner,
		...(typeof value.step === 'number' && Number.isInteger(value.step) && value.step >= 1 && value.step <= 10
			? {step: value.step}
			: {}),
	};
	await transaction(async (store) => {
		await store.put('event', id, owner, event);

		if (event.event === 'start' && !(await store.get<Session>('session', owner)))
			await store.put('session', owner, owner, {owner, startedAt: event.at});
	});
}
// Operations-only function: no HTTP endpoint exposes session-level research or funnel data.
export async function internalFunnel(from: string, to: string) {
	return transaction(async (store) => {
		const events = await store.list<AnalyticsEvent>('event');
		const starts = events.filter((event) => event.event === 'start' && event.at >= from && event.at <= to);
		const owners = new Set(starts.map((event) => event.session));
		const durations: number[] = [];
		let completed = 0;
		for (const owner of owners) {
			const start = starts.filter((event) => event.session === owner).sort((a, b) => a.at.localeCompare(b.at))[0];
			const complete = events
				.filter(
					(event) =>
						event.session === owner &&
						event.event === 'complete' &&
						event.at >= (start?.at ?? '') &&
						event.at <= to,
				)
				.sort((a, b) => a.at.localeCompare(b.at))[0];

			if (start && complete) {
				completed += 1;
				durations.push(Date.parse(complete.at) - Date.parse(start.at));
			}
		}
		durations.sort((a, b) => a - b);
		const middle = Math.floor(durations.length / 2);
		const medianMs = durations.length
			? durations.length % 2
				? (durations[middle] ?? 0)
				: ((durations[middle - 1] ?? 0) + (durations[middle] ?? 0)) / 2
			: null;
		const steps = Array.from({length: 10}, (_, i) => {
			const step = i + 1;
			const viewed = new Set(
				events
					.filter(
						(event) =>
							owners.has(event.session) &&
							event.at >= from &&
							event.at <= to &&
							event.event === 'step_view' &&
							event.step === step,
					)
					.map((event) => event.session),
			);
			const answered = new Set(
				events
					.filter(
						(event) =>
							owners.has(event.session) &&
							event.at >= from &&
							event.at <= to &&
							event.event === 'step_answer' &&
							event.step === step,
					)
					.map((event) => event.session),
			);

			return {
				step,
				viewed: viewed.size,
				answered: answered.size,
				dropped: [...viewed].filter((owner) => !answered.has(owner)).length,
			};
		});

		return {
			from,
			to,
			started: owners.size,
			completed,
			completionRate: owners.size ? completed / owners.size : null,
			medianMs,
			steps,
		};
	});
}
export function aggregateSnapshots(snapshots: Snapshot[], segment?: {industry?: string; size?: string}) {
	const eligible = snapshots.filter(
		(snapshot) => !snapshot.result.conflict && snapshot.result.rule_version === 'tf-ai-v4',
	);
	const candidates = [
		...(segment?.industry && segment.size
			? [
					{
						name: 'Отрасль и размер',
						rows: eligible.filter(
							(row) =>
								row.answers.company.industry === segment.industry &&
								row.answers.company.size === segment.size,
						),
					},
				]
			: []),
		...(segment?.industry
			? [{name: 'Отрасль', rows: eligible.filter((row) => row.answers.company.industry === segment.industry)}]
			: []),
		{name: 'Общая выборка', rows: eligible},
	];
	const selected = candidates.find(
		(group) =>
			group.rows.filter((row) => row.result.confidence === 'standard' && row.result.archetype_id).length >= 30,
	);

	if (!selected) return {published: false, message: 'Недостаточно проверенных анкет для публикации сравнения.'};
	const standard = selected.rows.filter((row) => row.result.confidence === 'standard' && row.result.archetype_id);
	const archetypes = Object.fromEntries(
		['OBS', 'PILOT', 'PART', 'VIBE', 'PRAG', 'IND'].flatMap((id) => {
			const numerator = standard.filter((row) => row.result.archetype_id === id).length;

			return numerator >= 5
				? [[id, {numerator, denominator: standard.length, share: numerator / standard.length}]]
				: [];
		}),
	);
	const directions = Object.fromEntries(
		axes.flatMap((axis) => {
			const known = selected.rows.filter((row) => row.result.scores[axis] !== null);

			return known.length >= 30
				? [
						[
							axis,
							{
								denominator: known.length,
								average:
									known.reduce((sum, row) => sum + (row.result.scores[axis] ?? 0), 0) / known.length,
							},
						],
					]
				: [];
		}),
	);
	const answers = Object.fromEntries(
		data.questions.flatMap((question) => {
			const unknown = new Set(
				question.options
					.filter(
						(option) =>
							option.id === 'U' || option.id === 'SU' || ('score' in option && option.score === null),
					)
					.map((option) => option.id),
			);
			const known = selected.rows.filter((row) => row.answers[question.id]?.ids.some((id) => !unknown.has(id)));

			if (known.length < 30) return [];
			const options = Object.fromEntries(
				question.options
					.filter((option) => !unknown.has(option.id))
					.flatMap((option) => {
						const numerator = known.filter((row) =>
							row.answers[question.id]?.ids.includes(option.id),
						).length;

						return numerator >= 5
							? [[option.id, {numerator, denominator: known.length, share: numerator / known.length}]]
							: [];
					}),
			);

			return [[question.id, options]];
		}),
	);

	return {
		published: true,
		ruleVersion: 'tf-ai-v4',
		group: selected.name,
		asOf: new Date().toISOString().slice(0, 10),
		archetypes,
		directions,
		answers,
	};
}
export async function statistics(segment?: {industry?: string; size?: string}) {
	if (process.env.PUBLISH_AGGREGATES !== 'true')
		return {published: false, message: 'Отраслевое сравнение появится после накопления и проверки ответов.'};

	return transaction(async (store) => {
		const sessions = await store.list<Session>('session'),
			snapshots = await store.list<Snapshot>('snapshot');
		const latest = new Set(sessions.map((session) => session.latest));

		return aggregateSnapshots(
			snapshots.filter((snapshot) => latest.has(snapshot.id)),
			segment,
		);
	});
}
