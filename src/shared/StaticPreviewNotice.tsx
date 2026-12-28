import styles from './static-preview-notice.module.scss';

export default function StaticPreviewNotice() {
	return (
		<aside
			aria-label="Режим просмотра"
			className={styles.notice}
			data-static-preview="true"
		>
			<strong>Технофактура · демо</strong>
			<span>Статическое превью: доступны главная и пример отчёта. Диагностика и отправка заявок недоступны.</span>
		</aside>
	);
}
