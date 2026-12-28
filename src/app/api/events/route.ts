import {clientEvents, recordEvent} from '../../../server/analytics';
import {body, owner, privateHeaders, rateLimit, route} from '../../../server/http';

export async function POST(request: Request) {
	return route(async () => {
		const input = await body(request),
			sessionOwner = await owner(true);
		await rateLimit(`event:${sessionOwner}`, 90);

		if (typeof input.event === 'string' && clientEvents.includes(input.event))
			await recordEvent(sessionOwner, input);

		return new Response(null, {status: 204, headers: privateHeaders});
	});
}
