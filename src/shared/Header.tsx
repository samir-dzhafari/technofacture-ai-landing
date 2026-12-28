'use client';

import {useEffect, useState} from 'react';

import {usePathname} from 'next/navigation';

import {isStaticPreview, normalizePathname, sitePath} from './deployment';
import styles from './header-demo.module.scss';

export default function Header() {
	const demo = normalizePathname(usePathname()) === '/demo';
	const [scrolled, setScrolled] = useState(false);

	useEffect(() => {
		const update = () => setScrolled(window.scrollY > 24);
		update();
		window.addEventListener('scroll', update, {passive: true});

		return () => window.removeEventListener('scroll', update);
	}, []);

	return (
		<header className={demo ? styles.demo : scrolled ? 'headerScrolled' : undefined}>
			<a
				aria-label="Технофактура — главная"
				className="logoLink"
				href={sitePath('/')}
			>
				<img
					alt="Технофактура"
					height="32"
					src={sitePath('/images/logo.png')}
					width="188"
				/>
			</a>
			{demo ? (
				<div className={styles.actions}>
					<span className={styles.label}>ИИ без иллюзий · диагностика бизнеса</span>
					<button
						className={styles.print}
						type="button"
						onClick={() => window.print()}
					>
						Сохранить PDF
						<svg
							aria-hidden="true"
							className={styles.icon}
							fill="none"
							viewBox="0 0 35 35"
						>
							<circle
								cx="17.5"
								cy="17.5"
								fill="#FD1F1F"
								r="17.5"
							/>
							<path
								d="M15.4995 12.9995L21.4725 13.3905M21.4725 13.3905L21.8635 19.3635M21.4725 13.3905L13.6527 21.2103"
								stroke="white"
								strokeLinecap="square"
								strokeWidth="1.6"
							/>
						</svg>
					</button>
				</div>
			) : (
				<nav
					aria-label="Основная навигация"
					className="headerActions"
				>
					<a
						className="textLink headerAbout"
						href={sitePath('/#method')}
					>
						<span className="linkLabel">О диагностике</span>
					</a>
					<a
						className="headerPrimary"
						href={sitePath(isStaticPreview ? '/demo/' : '/diagnostic')}
					>
						<span className="headerLabelFull">
							{isStaticPreview ? 'Посмотреть демо' : 'Пройти диагностику'}
						</span>
						<span className="headerLabelCompact">
							{isStaticPreview ? (
								'Демо'
							) : (
								<>
									Начать<span className="srOnly"> диагностику</span>
								</>
							)}
						</span>
						<span
							aria-hidden="true"
							className="headerArrow"
						>
							<svg
								fill="none"
								height="16"
								viewBox="0 0 24 24"
								width="16"
							>
								<path
									d="M6 18 18 6M6 6h12v12"
									stroke="currentColor"
									strokeLinecap="round"
									strokeLinejoin="round"
									strokeWidth="2.5"
								/>
							</svg>
						</span>
					</a>
				</nav>
			)}
		</header>
	);
}
