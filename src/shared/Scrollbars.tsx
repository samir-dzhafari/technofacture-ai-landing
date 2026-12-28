'use client';

import {useEffect} from 'react';

export default function Scrollbars() {
	useEffect(() => {
		const root = document.documentElement;
		const timers = new Map<Element, ReturnType<typeof setTimeout>>();
		root.setAttribute('data-scrollbars-auto-hide', 'true');
		function scrolling(event: Event) {
			const target = event.target === document ? document.scrollingElement : event.target;

			if (!(target instanceof Element)) return;
			clearTimeout(timers.get(target));

			if (!target.hasAttribute('data-scrolling')) {
				target.setAttribute('data-scrollbar-host', 'true');
				target.setAttribute('data-scrolling', 'true');
			}
			timers.set(
				target,
				setTimeout(() => {
					target.removeAttribute('data-scrolling');
					timers.delete(target);
				}, 700),
			);
		}
		document.addEventListener('scroll', scrolling, {capture: true, passive: true});

		return () => {
			document.removeEventListener('scroll', scrolling, true);
			for (const [target, timer] of timers) {
				clearTimeout(timer);
				target.removeAttribute('data-scrolling');
			}
			document
				.querySelectorAll('[data-scrollbar-host]')
				.forEach((target) => target.removeAttribute('data-scrollbar-host'));
			root.removeAttribute('data-scrollbars-auto-hide');
		};
	}, []);

	return null;
}
