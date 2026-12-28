import {setTimeout} from 'node:timers/promises';

import {processJobs} from './process';

import {closeStore} from '@/server/store';

if (!process.env.DATABASE_URL)
	throw new Error('Worker requires PostgreSQL; local web requests process their own safe test jobs.');
const shutdown = new AbortController();
process.on('SIGINT', () => {
	shutdown.abort();
});
process.on('SIGTERM', () => {
	shutdown.abort();
});
while (!shutdown.signal.aborted) {
	try {
		await processJobs();
	} catch {
		console.error('Job processing failed; no contact data logged.');
	}
	await setTimeout(1000);
}
await closeStore();
