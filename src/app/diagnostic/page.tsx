import type {Metadata} from 'next';

import Questionnaire from '@/features/Questionnaire';

export const metadata: Metadata = {
	title: 'Диагностика | ИИ без иллюзий',
	robots: {index: false, follow: false},
	alternates: {canonical: null},
};
export default function Page() {
	return <Questionnaire />;
}
