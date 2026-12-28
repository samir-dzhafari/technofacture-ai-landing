import type {Metadata} from 'next';
import localFont from 'next/font/local';
import type {ReactNode} from 'react';

import './globals.scss';
import Footer from '@/shared/Footer';
import Header from '@/shared/Header';
import Motion from '@/shared/Motion';
import Scrollbars from '@/shared/Scrollbars';
import Tracking from '@/shared/Tracking';

const suisse = localFont({
	src: [
		{path: '../../public/fonts/SuisseIntl-Regular-ui.woff2', weight: '400'},
		{path: '../../public/fonts/SuisseIntl-Medium.woff2', weight: '500'},
		{path: '../../public/fonts/SuisseIntl-SemiBold-ui.woff2', weight: '600'},
	],
	display: 'swap',
});
const url = process.env.PUBLIC_URL || 'http://localhost:3000';
export const metadata: Metadata = {
	metadataBase: new URL(url),
	title: 'ИИ без иллюзий — 2027: диагностика готовности бизнеса',
	description:
		'10 вопросов о работе компании с ИИ. Получите профиль, рекомендации и план на 90 дней. Отчёт можно читать и скачать бесплатно, без регистрации.',
	alternates: {canonical: '/'},
	openGraph: {
		title: 'ИИ без иллюзий — 2027',
		description: 'Как на самом деле устроен ИИ в вашей компании?',
		locale: 'ru_RU',
		type: 'website',
		images: ['/opengraph-image'],
	},
	twitter: {card: 'summary_large_image'},
};
export default function RootLayout({children}: {children: ReactNode}) {
	return (
		<html
			className={suisse.className}
			lang="ru"
		>
			<body>
				<Tracking />
				<Motion />
				<Scrollbars />
				<a
					className="skip"
					href="#content"
				>
					К содержанию
				</a>
				<Header />
				{children}
				<Footer />
			</body>
		</html>
	);
}
