import {complete} from '../../../server/diagnostic';
import {body, json, owner, rateLimit, route} from '../../../server/http';

export const runtime = 'nodejs';
export async function POST(request: Request) {
	return route(async () => {
		const input = await body(request),
			sessionOwner = await owner(true);
		await rateLimit(`complete:${sessionOwner}`, 15);
		const result = await complete(sessionOwner, input.answers, input.confirmConflict === true);

		return json(result, result.status === 'invalid' ? 400 : result.status === 'requires_confirmation' ? 409 : 200);
	});
}
