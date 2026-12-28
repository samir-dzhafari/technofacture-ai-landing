import {getSnapshot} from '../../../server/diagnostic';
import {json, owner, route} from '../../../server/http';

export const runtime = 'nodejs';
export async function GET() {
	return route(async () => {
		const snapshot = await getSnapshot(await owner());

		return json({result: snapshot.result, snapshotId: snapshot.id, answers: snapshot.answers});
	});
}
