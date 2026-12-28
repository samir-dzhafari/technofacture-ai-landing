import {apiFetch} from './api';

export function track(event: string, step?: number): void {
	void apiFetch('/api/events', {
		method: 'POST',
		headers: {'Content-Type': 'application/json'},
		body: JSON.stringify({event, ...(step ? {step} : {})}),
		keepalive: true,
	})
		.then((response) => response.arrayBuffer())
		.catch(() => undefined);
}
