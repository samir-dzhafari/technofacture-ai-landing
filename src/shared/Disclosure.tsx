'use client';

import {useEffect, useRef} from 'react';

import type {MouseEvent, ReactNode} from 'react';

interface DisclosureProps {
	summary: ReactNode;
	children: ReactNode;
	className?: string;
}

interface DisclosureAnimation {
	animation: Animation;
	targetOpen: boolean;
	overflow: string;
	complete: () => void;
}

export default function Disclosure({summary, children, className}: DisclosureProps) {
	const root = useRef<HTMLDetailsElement>(null);
	const transition = useRef<DisclosureAnimation | null>(null);

	function toggle(event: MouseEvent<HTMLElement>) {
		event.preventDefault();
		const details = root.current;
		const trigger = event.currentTarget;

		if (!details) return;
		const previous = transition.current;
		const targetOpen = !(previous?.targetOpen ?? details.open);
		const startHeight = details.getBoundingClientRect().height;
		const overflow = previous?.overflow ?? details.style.overflow;

		if (previous) {
			transition.current = null;
			previous.animation.onfinish = null;
			previous.animation.cancel();
		}

		if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
			details.open = targetOpen;
			details.style.overflow = overflow;

			return;
		}
		details.open = true;
		const style = getComputedStyle(details);
		const inset =
			parseFloat(style.paddingTop) +
			parseFloat(style.paddingBottom) +
			parseFloat(style.borderTopWidth) +
			parseFloat(style.borderBottomWidth);
		const endHeight = targetOpen
			? details.getBoundingClientRect().height
			: trigger.getBoundingClientRect().height + inset;
		const adjustment = style.boxSizing === 'border-box' ? 0 : inset;
		details.style.overflow = 'hidden';
		const animation = details.animate(
			[{height: `${startHeight - adjustment}px`}, {height: `${endHeight - adjustment}px`}],
			{duration: 240, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)', fill: 'forwards'},
		);
		const current: DisclosureAnimation = {
			animation,
			targetOpen,
			overflow,
			complete() {
				if (transition.current !== current) return;
				transition.current = null;
				animation.onfinish = null;
				details.open = targetOpen;
				details.style.overflow = overflow;
				animation.cancel();
			},
		};
		transition.current = current;
		animation.onfinish = current.complete;
	}

	useEffect(() => {
		const preference = window.matchMedia('(prefers-reduced-motion: reduce)');

		function updatePreference() {
			if (preference.matches) transition.current?.complete();
		}
		preference.addEventListener('change', updatePreference);

		return () => {
			preference.removeEventListener('change', updatePreference);
			transition.current?.complete();
		};
	}, []);

	return (
		<details
			className={className}
			ref={root}
		>
			<summary onClick={toggle}>{summary}</summary>
			<div className="disclosureContent">{children}</div>
		</details>
	);
}
