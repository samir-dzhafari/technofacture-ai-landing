'use client';

import {useEffect, useId, useRef, useState} from 'react';

import type {CSSProperties, KeyboardEvent} from 'react';
import {createPortal} from 'react-dom';

import styles from './select.module.scss';

interface SelectProps {
	label: string;
	value: string;
	options: readonly {id: string; label: string}[];
	onChange: (value: string) => void;
	disabled?: boolean;
	placeholder?: string;
	invalid?: boolean;
	describedBy?: string;
	required?: boolean;
	onBlur?: () => void;
}

export default function Select({
	label,
	value,
	options,
	onChange,
	disabled = false,
	placeholder = 'Выберите вариант',
	invalid,
	describedBy,
	required,
	onBlur,
}: SelectProps) {
	const id = useId();
	const root = useRef<HTMLDivElement>(null);
	const trigger = useRef<HTMLButtonElement>(null);
	const menuElement = useRef<HTMLUListElement>(null);
	const anchor = useRef({top: 0, left: 0});
	const optionElements = useRef<(HTMLLIElement | null)[]>([]);
	const search = useRef({text: '', at: 0});
	const [open, setOpen] = useState(false);
	const [active, setActive] = useState(0);
	const [above, setAbove] = useState(false);
	const [height, setHeight] = useState(320);
	const [position, setPosition] = useState<CSSProperties>({});
	const selected = options.find((option) => option.id === value);

	function show(
		index = Math.max(
			0,
			options.findIndex((option) => option.id === value),
		),
	) {
		const rect = trigger.current?.getBoundingClientRect();

		if (rect) {
			anchor.current = {top: rect.top, left: rect.left};
			const headerBottom = Math.max(0, document.querySelector('header')?.getBoundingClientRect().bottom || 0);
			const below = window.innerHeight - rect.bottom - 16;
			const aboveSpace = rect.top - headerBottom - 16;
			const upward = below < Math.min(240, options.length * 48) && aboveSpace > below;
			const width = Math.min(rect.width, window.innerWidth - 32);
			setAbove(upward);
			setHeight(Math.max(48, Math.min(320, upward ? aboveSpace : below)));
			setPosition({
				left: Math.max(16, Math.min(rect.left, window.innerWidth - width - 16)),
				width,
				top: upward ? 'auto' : rect.bottom + 6,
				bottom: upward ? window.innerHeight - rect.top + 6 : 'auto',
			});
		}
		setActive(index);
		setOpen(true);
	}

	function choose(index: number) {
		const option = options[index];

		if (option) onChange(option.id);
		setOpen(false);
		trigger.current?.focus();
	}

	function keyboard(event: KeyboardEvent<HTMLButtonElement>) {
		if (event.key === 'Tab') {
			setOpen(false);

			return;
		}

		if (event.key === 'Escape' && open) {
			event.preventDefault();
			setOpen(false);

			return;
		}

		if (event.key === 'Enter' || event.key === ' ') {
			event.preventDefault();

			if (open) choose(active);
			else show();

			return;
		}

		if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
			event.preventDefault();

			if (event.key === 'Home') show(0);
			else if (event.key === 'End') show(options.length - 1);
			else if (!open)
				show(
					value
						? Math.max(
								0,
								options.findIndex((option) => option.id === value),
							)
						: event.key === 'ArrowUp'
							? options.length - 1
							: 0,
				);
			else setActive((index) => (index + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length);

			return;
		}

		if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
			event.preventDefault();
			const now = Date.now();
			const text = `${now - search.current.at < 700 ? search.current.text : ''}${event.key}`.toLocaleLowerCase(
				'ru',
			);
			search.current = {text, at: now};
			const index = options.findIndex((option) => option.label.toLocaleLowerCase('ru').startsWith(text));

			if (index >= 0) show(index);
		}
	}

	useEffect(() => {
		if (!open) return;
		function outside(event: PointerEvent) {
			if (
				event.target instanceof Node &&
				!root.current?.contains(event.target) &&
				!menuElement.current?.contains(event.target)
			)
				setOpen(false);
		}
		function resize() {
			setOpen(false);
		}
		function scroll(event: Event) {
			if (
				event.target instanceof Node &&
				(root.current?.contains(event.target) || menuElement.current?.contains(event.target))
			)
				return;
			const rect = trigger.current?.getBoundingClientRect();

			if (rect && Math.abs(rect.top - anchor.current.top) < 1 && Math.abs(rect.left - anchor.current.left) < 1)
				return;
			setOpen(false);
		}
		document.addEventListener('pointerdown', outside);
		window.addEventListener('resize', resize);
		window.addEventListener('scroll', scroll, {capture: true, passive: true});

		return () => {
			document.removeEventListener('pointerdown', outside);
			window.removeEventListener('resize', resize);
			window.removeEventListener('scroll', scroll, true);
		};
	}, [open]);
	useEffect(() => {
		const option = optionElements.current[active];
		const menu = option?.parentElement;

		if (!open || !option || !menu) return;
		const item = option.getBoundingClientRect();
		const bounds = menu.getBoundingClientRect();

		if (item.top < bounds.top + 6) menu.scrollTop -= bounds.top + 6 - item.top;
		else if (item.bottom > bounds.bottom - 6) menu.scrollTop += item.bottom - bounds.bottom + 6;
	}, [active, open]);

	return (
		<div
			className={styles.root}
			ref={root}
			onBlur={(event) => {
				if (
					!event.currentTarget.contains(event.relatedTarget) &&
					!menuElement.current?.contains(event.relatedTarget)
				)
					onBlur?.();
			}}
		>
			<label
				className={styles.label}
				htmlFor={`${id}-trigger`}
				id={`${id}-label`}
			>
				{label}
			</label>
			<button
				aria-activedescendant={open ? `${id}-option-${active}` : undefined}
				aria-controls={open ? `${id}-list` : undefined}
				aria-describedby={describedBy}
				aria-expanded={open}
				aria-haspopup="listbox"
				aria-invalid={invalid || undefined}
				aria-labelledby={`${id}-label`}
				aria-required={required || undefined}
				className={`${styles.trigger} ${open ? styles.open : ''}`}
				disabled={disabled}
				id={`${id}-trigger`}
				ref={trigger}
				role="combobox"
				type="button"
				onClick={() => (open ? setOpen(false) : show())}
				onKeyDown={keyboard}
			>
				<span className={selected ? styles.value : styles.placeholder}>{selected?.label || placeholder}</span>
				<svg
					aria-hidden="true"
					className={styles.chevron}
					fill="none"
					height="20"
					viewBox="0 0 20 20"
					width="20"
				>
					<path
						d="m5 7.5 5 5 5-5"
						stroke="currentColor"
						strokeWidth="1.5"
					/>
				</svg>
			</button>
			{open &&
				createPortal(
					<ul
						aria-labelledby={`${id}-label`}
						className={`${styles.menu} ${above ? styles.above : ''}`}
						id={`${id}-list`}
						ref={menuElement}
						role="listbox"
						style={{...position, maxHeight: height}}
					>
						{options.map((option, index) => (
							<li
								aria-selected={value === option.id}
								className={`${styles.option} ${index === active ? styles.active : ''} ${value === option.id ? styles.selected : ''}`}
								id={`${id}-option-${index}`}
								key={option.id}
								ref={(element) => {
									optionElements.current[index] = element;
								}}
								role="option"
								tabIndex={-1}
								onClick={() => choose(index)}
								onKeyDown={(event) => {
									if (event.key === 'Enter' || event.key === ' ') {
										event.preventDefault();
										choose(index);
									}
								}}
								onMouseDown={(event) => event.preventDefault()}
								onPointerMove={() => setActive(index)}
							>
								<span>{option.label}</span>
								{value === option.id && (
									<svg
										aria-hidden="true"
										fill="none"
										height="18"
										viewBox="0 0 18 18"
										width="18"
									>
										<path
											d="m3.5 9 3.5 3.5 7.5-8"
											stroke="currentColor"
											strokeWidth="1.5"
										/>
									</svg>
								)}
							</li>
						))}
					</ul>,
					document.body,
				)}
		</div>
	);
}
