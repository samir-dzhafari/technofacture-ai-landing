import {recordEvent} from '../../../server/analytics';
import {getSnapshot} from '../../../server/diagnostic';
import {owner, privateHeaders, rateLimit, route} from '../../../server/http';
import {getPdf} from '../../../server/pdf';

export const runtime = 'nodejs';
export async function GET(request: Request) {
	return route(async () => {
		const sessionOwner = await owner();
		await rateLimit(`pdf:${sessionOwner}`, 15);
		const requested = request.headers.get('X-Result-Version') || undefined;
		const snapshot = await getSnapshot(sessionOwner, requested);

		// Download access is tied to the owner cookie and expires independently of storage retention.
		if (
			Date.now() >
			(snapshot.pdfExpiresAt ? Date.parse(snapshot.pdfExpiresAt) : Date.parse(snapshot.createdAt) + 86400000)
		)
			return Response.json(
				{error: 'Срок скачивания истёк. Обновите диагностику.'},
				{status: 410, headers: privateHeaders},
			);

		const pdf = await getPdf(sessionOwner, snapshot.id);
		await recordEvent(sessionOwner, {event: 'pdf_download'});

		return new Response(new Uint8Array(pdf), {
			headers: {
				...privateHeaders,
				'Content-Type': 'application/pdf',
				'Content-Disposition': 'attachment; filename="ai-diagnostic.pdf"',
			},
		});
	});
}
