import HeroPreview from './HeroPreview';
import styles from './page.module.scss';

import BrandBackground from '@/shared/BrandBackground';
import Disclosure from '@/shared/Disclosure';

export default function Home() {
	const url = process.env.PUBLIC_URL || 'http://localhost:3000';

	return (
		<main
			className={styles.wrap}
			id="content"
		>
			<script
				dangerouslySetInnerHTML={{
					__html: JSON.stringify({
						'@context': 'https://schema.org',
						'@type': 'WebPage',
						name: 'ИИ без иллюзий — 2027',
						url,
						description: 'Диагностика готовности бизнеса к внедрению ИИ',
						publisher: {'@type': 'Organization', name: 'Технофактура', url: 'https://technofacture.ru'},
					}).replace(/</g, '\\u003c'),
				}}
				type="application/ld+json"
			/>
			<section className={styles.hero}>
				<div className={styles.heroGrid}>
					<div className={styles.heroCopy}>
						<p className={styles.kicker}>
							<span className={styles.dot} />
							ИИ без иллюзий — 2027
						</p>
						<h1 className={styles.title}>
							<span className={styles.titleLine}>Как на самом деле</span>{' '}
							<span className={styles.titleLine}>
								устроен <span className={styles.red}>ИИ</span>
							</span>{' '}
							<span className={styles.titleLine}>в вашей компании?</span>
						</h1>
						<p className={styles.intro}>
							Ответьте на 10 вопросов о работе компании с ИИ. В конце получите профиль и план на ближайшие
							90 дней.
						</p>
						<div className={styles.actions}>
							<a
								className="button"
								href="/diagnostic"
							>
								Пройти диагностику <span aria-hidden="true">↗</span>
							</a>
							<a
								className={`${styles.textAction} textLink`}
								href="/demo"
							>
								<span className="linkLabel">Как выглядит результат</span>
								<span aria-hidden="true">↗</span>
							</a>
						</div>
						<p className={styles.note}>
							Бесплатно, без регистрации.
							<br />
							Контакты оставлять необязательно.
						</p>
					</div>
					<HeroPreview />
				</div>
			</section>
			<section
				className={`${styles.section} ${styles.split}`}
				id="method"
			>
				<div data-reveal>
					<p className={styles.kicker}>В отчёте</p>
					<h2>
						Что покажут
						<br />
						ваши ответы
					</h2>
					<p className={styles.muted}>
						Отвечайте о текущей работе компании. Если чего-то не знаете, укажите это. В отчёте будет видно,
						что нужно уточнить.
					</p>
				</div>
				<div className={styles.rows}>
					{[
						['Карта внедрения', 'Управление, данные, технологии, контроль, польза и процессы.'],
						[
							'Профиль компании',
							'Объясним, к какому из шести профилей ближе ваши ответы. Если сведений мало, скажем об этом.',
						],
						[
							'План на 90 дней',
							'Покажем, за какие задачи взяться сначала и что сделать в ближайшие три месяца.',
						],
					].map(([title, text], i) => (
						<div
							className={styles.row}
							data-reveal
							key={title}
						>
							<span className={styles.muted}>0{i + 1}</span>
							<div>
								<h3>{title}</h3>
								<p>{text}</p>
							</div>
						</div>
					))}
				</div>
			</section>
			<section
				className={`${styles.dark} brandSurface`}
				data-reveal
			>
				<BrandBackground />
				<p className={styles.kicker}>После последнего вопроса</p>
				<h2>
					Отчёт откроется
					<br />
					сразу на сайте
				</h2>
				<p>
					Читайте отчёт онлайн или скачайте PDF. Если удобнее получить его на почту, оставьте email. Здесь же
					можно запросить встречу с экспертом.
				</p>
				<a
					className="button"
					href="/diagnostic"
				>
					Начать диагностику <span aria-hidden="true">↗</span>
				</a>
			</section>
			<section
				className={styles.method}
				data-reveal
			>
				<div className={styles.methodIntro}>
					<h2>Как это работает</h2>
					<p className={styles.muted}>
						Диагностика готовности бизнеса к ИИ пригодится, когда выбираете первый сценарий, запускаете
						пилоты или уже используете ИИ в работе.
					</p>
				</div>
				<div className={styles.methodQuestions}>
					{[
						[
							'Что проверяет диагностика?',
							'Вы оцениваете работу компании по шести направлениям. Результат считается по правилам v4. Языковые модели в расчёте не участвуют.',
						],
						[
							'Нужно ли оставлять контакты?',
							'Отчёт можно прочитать и скачать без контактов. Email нужен для отправки PDF, а остальные данные мы спросим, если вы захотите встретиться с экспертом.',
						],
						[
							'Будет ли сравнение с другими компаниями?',
							'Сравнение появится, когда соберём достаточно анкет. Рядом укажем размер выборки и дату, на которую собраны данные.',
						],
						[
							'Кто подготовил спецпроект?',
							'Спецпроект подготовила Технофактура. Мы разрабатываем цифровые продукты и внедряем ИИ в рабочие процессы компаний.',
						],
					].map(([question, answer]) => (
						<Disclosure
							key={question}
							summary={
								<>
									<span>{question}</span>
									<span
										aria-hidden="true"
										className={styles.faqIcon}
									/>
								</>
							}
						>
							<p>{answer}</p>
						</Disclosure>
					))}
				</div>
			</section>
		</main>
	);
}
