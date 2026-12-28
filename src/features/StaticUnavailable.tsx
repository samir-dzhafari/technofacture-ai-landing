import styles from './static-unavailable.module.scss';

import {sitePath} from '@/shared/deployment';

export default function StaticUnavailable({
	title = 'Диагностика недоступна в превью',
	description = 'Это статическая версия сайта. Для прохождения диагностики, расчёта персонального результата и отправки заявок нужна серверная часть.',
}: {
	title?: string;
	description?: string;
}) {
	return (
		<main
			className={styles.main}
			id="content"
		>
			<p className={styles.kicker}>ИИ без иллюзий · демо</p>
			<h1>{title}</h1>
			<p className={styles.description}>{description}</p>
			<div className={styles.actions}>
				<a
					className="button"
					href={sitePath('/demo/')}
				>
					Посмотреть пример отчёта <span aria-hidden="true">↗</span>
				</a>
				<a
					className="textLink"
					href={sitePath('/')}
				>
					<span className="linkLabel">На главную</span>
				</a>
			</div>
		</main>
	);
}
