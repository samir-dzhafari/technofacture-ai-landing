'use client';

import {usePathname} from 'next/navigation';

export default function Footer() {
	if (usePathname() === '/demo')
		return (
			<footer>
				<span>Технофактура · ИИ без иллюзий</span>
			</footer>
		);

	return (
		<footer>
			<a
				className="textLink"
				href="https://technofacture.ru"
			>
				<span className="linkLabel">Технофактура</span>
				<span aria-hidden="true">↗</span>
			</a>
			<a
				className="textLink footerAbout"
				href="/#method"
			>
				<span className="linkLabel">О диагностике</span>
			</a>
			<span>ИИ без иллюзий — 2027</span>
			<a
				className="textLink"
				href="/privacy"
			>
				<span className="linkLabel">Обработка данных</span>
			</a>
		</footer>
	);
}
