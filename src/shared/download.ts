import {apiFetch} from './api';

export async function downloadPdf(snapshotId: string): Promise<void> {
	const response = await apiFetch('/api/pdf', {headers: {'X-Result-Version': snapshotId}});

	if (!response.ok) throw new Error('Не удалось скачать PDF. Возможно, срок доступа истёк. Обновите диагностику.');
	const blob = await response.blob();
	const url = URL.createObjectURL(blob);
	const link = document.createElement('a');
	link.href = url;
	link.download = 'ai-diagnostic.pdf';
	link.click();
	setTimeout(() => URL.revokeObjectURL(url), 1000);
}
