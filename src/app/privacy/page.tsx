import type {Metadata} from 'next';

import styles from '@/features/diagnostic.module.scss';
import {sitePath} from '@/shared/deployment';

export const metadata: Metadata = {title: 'Обработка данных | ИИ без иллюзий', robots: {index: false}};
export default function Privacy() {
	return (
		<main
			className={styles.shell}
			id="content"
		>
			<h1 className={styles.heading}>Обработка данных</h1>
			<p>
				Диагностика доступна без контактов. Ответы используются для расчёта персонального результата и
				обезличенного исследования. Контактные данные запрашиваются отдельно для отправки отчёта или
				согласования встречи.
			</p>
			<p>
				Локальная версия работает с тестовыми адаптерами. Перед публичным запуском необходимо утвердить
				оператора, правовое основание, сроки хранения, порядок отзыва согласия и окончательный текст политики.
			</p>
			<p>
				Этот текст описывает текущую реализацию и требует юридического утверждения перед сбором реальных
				персональных данных.
			</p>
			<a href={sitePath('/')}>На главную</a>
		</main>
	);
}
