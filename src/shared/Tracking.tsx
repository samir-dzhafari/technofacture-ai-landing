'use client';
import {useEffect} from 'react';

import {usePathname} from 'next/navigation';

import {track} from './analytics';
import {normalizePathname} from './deployment';

export default function Tracking() {
	const path = normalizePathname(usePathname());

	useEffect(() => {
		if (path === '/') track('landing_view');

		if (path === '/result') track('result_view');
	}, [path]);

	useEffect(() => {
		try {
			const params = new URLSearchParams(window.location.search);
			const current = Object.fromEntries(
				['source', 'medium', 'campaign', 'content', 'term'].flatMap((key) => {
					const value = params.get(`utm_${key}`);

					return value ? [[key, value.slice(0, 200)]] : [];
				}),
			);

			if (Object.keys(current).length) {
				const previous = JSON.parse(sessionStorage.getItem('tf-ai-tracking') || '{}') as Record<string, string>;
				const next = {...previous};
				for (const [key, value] of Object.entries(current)) {
					next[`first_utm_${key}`] ??= value;
					next[`last_utm_${key}`] = value;
				}
				sessionStorage.setItem('tf-ai-tracking', JSON.stringify(next));
			}
		} catch {}
	}, []);

	return null;
}
