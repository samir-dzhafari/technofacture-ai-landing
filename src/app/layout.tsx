import type {Metadata} from 'next';
import localFont from 'next/font/local';
import type {ReactNode} from 'react';

import './globals.scss';
import {isStaticPreview, sitePath} from '@/shared/deployment';
import Footer from '@/shared/Footer';
import Header from '@/shared/Header';
import Motion from '@/shared/Motion';
import Scrollbars from '@/shared/Scrollbars';
import StaticPreviewNotice from '@/shared/StaticPreviewNotice';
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
const staticExport = process.env.NEXT_PUBLIC_STATIC_EXPORT === 'true';
const previewImage = new URL(
	isStaticPreview || staticExport ? sitePath('/images/opengraph-image.png') : '/opengraph-image',
	new URL(url).origin,
).href;
export const metadata: Metadata = {
	metadataBase: new URL(url),
	title: isStaticPreview
		? 'ИИ без иллюзий — 2027: демонстрационное превью'
		: 'ИИ без иллюзий — 2027: диагностика готовности бизнеса',
	description: isStaticPreview
		? 'Статическое превью проекта Технофактуры: главная и демонстрационный отчёт. Диагностика и отправка заявок недоступны.'
		: '10 вопросов о работе компании с ИИ. Получите профиль, рекомендации и план на 90 дней. Отчёт можно читать и скачать бесплатно, без регистрации.',
	alternates: {canonical: isStaticPreview ? null : staticExport ? url : '/'},
	...(isStaticPreview ? {robots: {index: false, follow: false}} : {}),
	openGraph: {
		title: 'ИИ без иллюзий — 2027',
		description: 'Как на самом деле устроен ИИ в вашей компании?',
		locale: 'ru_RU',
		type: 'website',
		images: [previewImage],
	},
	twitter: {card: 'summary_large_image', images: [previewImage]},
};
export default function RootLayout({children}: {children: ReactNode}) {
	return (
		<html
			className={suisse.className}
			lang="ru"
		>
			<body>
				{!isStaticPreview && <Tracking />}
				<Motion />
				<Scrollbars />
				<a
					className="skip"
					href="#content"
				>
					К содержанию
				</a>
				<Header />
				{isStaticPreview && <StaticPreviewNotice />}
				{children}
				<Footer />
			</body>
		</html>
	);
}
