import type {Metadata} from 'next';

import Report from '@/features/Report';

export const metadata: Metadata = {
	title: 'Результат | ИИ без иллюзий',
	robots: {index: false, follow: false},
	alternates: {canonical: null},
};
export const dynamic = 'force-dynamic';

export default function Page() {
	return (
		<Report
			captchaEnabled={process.env.CAPTCHA_ENABLED === 'true'}
			demo={false}
		/>
	);
}
