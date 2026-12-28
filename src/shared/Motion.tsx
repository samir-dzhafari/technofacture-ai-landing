'use client';

import {useEffect} from 'react';

export default function Motion() {
	useEffect(() => {
		const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
		const seen = new WeakSet<HTMLElement>();
		const pending = new Set<HTMLElement>();
		const selector = '[data-reveal], details';
		const observer = new IntersectionObserver(
			(entries) => {
				for (const entry of entries) {
					if (entry.isIntersecting) {
						entry.target.classList.remove('revealPending');
						pending.delete(entry.target as HTMLElement);
						observer.unobserve(entry.target);
					}
				}
			},
			{threshold: 0.06, rootMargin: '0px 0px -16px 0px'},
		);
		function register(element: HTMLElement) {
			if (seen.has(element)) return;
			seen.add(element);

			if (
				!preference.matches &&
				element.getBoundingClientRect().top > window.innerHeight &&
				!element.contains(document.activeElement)
			) {
				element.classList.add('revealPending');
				pending.add(element);
				observer.observe(element);
			}
		}
		function scan(root: ParentNode) {
			if (root instanceof HTMLElement && root.matches(selector)) register(root);
			root.querySelectorAll<HTMLElement>(selector).forEach(register);
		}
		scan(document);
		const mutations = new MutationObserver((records) => {
			for (const record of records)
				for (const node of record.addedNodes) if (node instanceof HTMLElement) scan(node);
			for (const element of pending) {
				if (!element.isConnected) {
					observer.unobserve(element);
					pending.delete(element);
				}
			}
		});
		mutations.observe(document.body, {childList: true, subtree: true});
		function reset() {
			if (preference.matches) {
				observer.disconnect();
				for (const element of pending) element.classList.remove('revealPending');
				pending.clear();
			}
		}
		preference.addEventListener('change', reset);

		return () => {
			observer.disconnect();
			mutations.disconnect();
			preference.removeEventListener('change', reset);
			for (const element of pending) element.classList.remove('revealPending');
		};
	}, []);

	return null;
}
