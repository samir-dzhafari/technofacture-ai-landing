import type {Metadata} from 'next';

import DemoReport from '@/features/DemoReport';

export const metadata: Metadata = {
	title: 'ИИ без иллюзий — Прагматик | Технофактура',
	robots: {index: false, follow: false},
	alternates: {canonical: null},
};
export default function Page() {
	return <DemoReport />;
}
