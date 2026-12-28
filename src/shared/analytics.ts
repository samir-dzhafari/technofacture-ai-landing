export function track(event: string, step?: number): void {
	void fetch('/api/events', {
		method: 'POST',
		headers: {'Content-Type': 'application/json'},
		body: JSON.stringify({event, ...(step ? {step} : {})}),
		keepalive: true,
	})
		.then((response) => response.arrayBuffer())
		.catch(() => undefined);
}
