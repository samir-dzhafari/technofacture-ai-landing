import {recordEvent} from '../server/analytics';
import type {Job, Lead} from '../server/contracts';
import {deliverEmail, deliverSubmission} from '../server/delivery';
import {getSnapshot} from '../server/diagnostic';
import {getPdf} from '../server/pdf';
import {transaction} from '../server/store';

// A lost delivery lease is never blindly retried: the provider may already have accepted it.
async function claim(requestId?: string): Promise<Job | undefined> {
	return transaction(async (store) => {
		const jobs = await store.list<Job>('job');
		const now = new Date().toISOString();
		for (const job of jobs) {
			if (job.status === 'processing' && (job.leaseUntil ?? '') < now) {
				const lead = await store.get<Lead>('request', job.requestId);
				const status = job.type === 'pdf' ? 'pending' : 'uncertain';
				await store.put('job', job.id, job.owner, {...job, status});

				if (lead && status === 'uncertain')
					await store.put('request', lead.id, lead.owner, {
						...lead,
						[job.type === 'email' ? 'emailStatus' : 'submissionStatus']: 'uncertain',
					});
			}
		}

		let job: Job | undefined;
		let lead: Lead | undefined;
		for (const candidate of jobs) {
			if (candidate.status !== 'pending' || (requestId && candidate.requestId !== requestId)) continue;
			const candidateLead = await store.get<Lead>('request', candidate.requestId);

			if (!candidateLead || (candidate.type === 'email' && candidateLead.pdfStatus !== 'ready')) continue;
			job = candidate;
			lead = candidateLead;
			break;
		}

		if (!job || !lead) return undefined;
		const claimed = {
			...job,
			status: 'processing' as const,
			attempts: job.attempts + 1,
			leaseUntil: new Date(Date.now() + 60000).toISOString(),
		};
		await store.put('job', job.id, job.owner, claimed);
		await store.put('request', lead.id, lead.owner, {
			...lead,
			[job.type === 'pdf' ? 'pdfStatus' : job.type === 'email' ? 'emailStatus' : 'submissionStatus']:
				'processing',
		});

		return claimed;
	});
}
export async function processJobs(limit = 10, requestId?: string): Promise<number> {
	let count = 0;
	while (count < limit) {
		const job = await claim(requestId);

		if (!job) break;
		const lead = await transaction((store) => store.get<Lead>('request', job.requestId));

		if (!lead) break;
		let status: Lead['pdfStatus'] = 'failed';
		let submissionId: string | undefined;
		try {
			if (job.type === 'pdf') {
				await getPdf(job.owner, lead.snapshotId);
				status = 'ready';
			} else if (job.type === 'email')
				status = await deliverEmail(lead, await getPdf(job.owner, lead.snapshotId));
			else {
				const outcome = await deliverSubmission(lead, await getSnapshot(job.owner, lead.snapshotId));
				status = outcome.status;
				submissionId = outcome.submissionId;
			}
		} catch {
			status = job.type === 'pdf' ? 'failed' : 'uncertain';
		}
		await transaction(async (store) => {
			const current = await store.get<Lead>('request', lead.id);

			if (!current) return;
			await store.put('request', lead.id, lead.owner, {
				...current,
				[job.type === 'pdf' ? 'pdfStatus' : job.type === 'email' ? 'emailStatus' : 'submissionStatus']: status,
				...(submissionId ? {submissionId} : {}),
			});
			await store.put('job', job.id, job.owner, {
				...job,
				status: status === 'blocked' || status === 'uncertain' || status === 'failed' ? status : 'done',
			});
		});

		if (status === 'sent') await recordEvent(job.owner, {event: job.type === 'email' ? 'pdf_sent' : 'crm_sent'});

		if (status === 'failed' || status === 'uncertain') await recordEvent(job.owner, {event: 'technical_error'});
		count += 1;
	}

	return count;
}
