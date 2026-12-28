import {createHash, randomUUID} from 'node:crypto';

import {evaluate} from '../domain/diagnostic/engine';
import type {Answers} from '../domain/diagnostic/types';
import {recordEvent} from './analytics';
import type {Session, Snapshot} from './contracts';
import {HttpError} from './http';
import {transaction} from './store';

export async function complete(owner: string, value: unknown, confirmConflict = false) {
	const result = evaluate(value, {confirmConflict});

	if (result.status !== 'ok') return result;
	const input = value as Answers;
	const answers = {
		company: {industry: input.company.industry, size: input.company.size},
		...Object.fromEntries(
			Array.from({length: 10}, (_, index) => {
				const answer = input[index + 1];

				return [
					index + 1,
					{
						ids: answer?.ids,
						...(answer?.method ? {method: answer.method} : {}),
						...(answer?.outcome ? {outcome: answer.outcome} : {}),
						...(answer?.comment ? {comment: answer.comment} : {}),
					},
				];
			}),
		),
	} as Answers;
	const fingerprint = createHash('sha256').update(JSON.stringify({answers, confirmConflict})).digest('hex');

	const saved = await transaction(async (store) => {
		const session = (await store.get<Session>('session', owner)) ?? {owner, startedAt: new Date().toISOString()};
		const previous = session.latest ? await store.get<Snapshot>('snapshot', session.latest) : undefined;

		if (previous?.fingerprint === fingerprint) {
			await store.put('snapshot', previous.id, owner, {
				...previous,
				pdfExpiresAt: new Date(Date.now() + 86400000).toISOString(),
			});

			return {status: 'ok' as const, result: previous.result, snapshotId: previous.id, answers: previous.answers};
		}
		const snapshot: Snapshot = {
			id: randomUUID(),
			owner,
			createdAt: new Date().toISOString(),
			fingerprint,
			pdfExpiresAt: new Date(Date.now() + 86400000).toISOString(),
			answers,
			result,
		};
		await store.put('snapshot', snapshot.id, owner, snapshot);
		await store.put('session', owner, owner, {...session, latest: snapshot.id});

		return {status: 'ok' as const, result, snapshotId: snapshot.id, answers: snapshot.answers};
	});
	await recordEvent(owner, {event: 'complete'});

	return saved;
}
export async function getSnapshot(owner: string, id?: string): Promise<Snapshot> {
	return transaction(async (store) => {
		const session = await store.get<Session>('session', owner);
		const snapshotId = id ?? session?.latest;
		const snapshot = snapshotId ? await store.get<Snapshot>('snapshot', snapshotId) : undefined;

		if (!snapshot || snapshot.owner !== owner) throw new HttpError(404, 'Результат не найден.');

		return snapshot;
	});
}
