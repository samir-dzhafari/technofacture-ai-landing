import {statistics} from '../../../server/analytics';
import {route} from '../../../server/http';

export async function GET(request: Request) {
	return route(async () => {
		const search = new URL(request.url).searchParams;

		return Response.json(
			await statistics({industry: search.get('industry') ?? undefined, size: search.get('size') ?? undefined}),
			{headers: {'Cache-Control': 'public, max-age=60, s-maxage=300', 'X-Robots-Tag': 'noindex, nofollow'}},
		);
	});
}
