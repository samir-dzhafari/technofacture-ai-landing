import {evaluate, sample} from '../../../domain/diagnostic/engine';
import {json} from '../../../server/http';

export const runtime = 'nodejs';
export function GET() {
	return json({result: evaluate(sample()), answers: sample()});
}
