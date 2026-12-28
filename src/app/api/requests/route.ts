import {processJobs} from '../../../jobs/process';
import {body, json, owner, rateLimit, route} from '../../../server/http';
import {acceptLead, getLead, publicStatus} from '../../../server/requests';

export const runtime = 'nodejs';
export async function POST(request: Request) {
	return route(async () => {
		const input = await body(request),
			sessionOwner = await owner();
		await rateLimit(`request:${sessionOwner}`, 10);
		const lead = await acceptLead(sessionOwner, input);

		// Disk-backed development processes only this request; production uses the durable worker.
		if (
			process.env.DELIVERY_MODE !== 'live' ||
			(process.env.NODE_ENV !== 'production' && !process.env.DATABASE_URL)
		)
			await processJobs(3, lead.id);

		return json(publicStatus(await getLead(sessionOwner, lead.id)), 202);
	});
}
export async function GET(request: Request) {
	return route(async () => {
		const sessionOwner = await owner();
		await rateLimit(`status:${sessionOwner}`, 90);

		return json(publicStatus(await getLead(sessionOwner, new URL(request.url).searchParams.get('id') ?? '')));
	});
}
