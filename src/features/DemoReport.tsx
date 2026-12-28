'use client';

import styles from './demo-report.module.scss';
import MeetingSection from './MeetingSection';

const arrow = (
	<svg
		aria-hidden="true"
		className={styles.icon}
		viewBox="0 0 35 35"
	>
		<circle
			cx="17.5"
			cy="17.5"
			fill="#FD1F1F"
			r="17.5"
		/>
		<path
			d="M15.4995 12.9995L21.4725 13.3905M21.4725 13.3905L21.8635 19.3635M21.4725 13.3905L13.6527 21.2103"
			fill="none"
			stroke="white"
			strokeLinecap="square"
			strokeWidth="1.6"
		/>
	</svg>
);
const plus = (
	<svg
		aria-hidden="true"
		className={styles.plus}
		viewBox="0 0 20 20"
	>
		<path
			d="M10 0V20M0 10H20"
			fill="none"
			stroke="#FD1F1F"
			strokeWidth="2"
		/>
	</svg>
);
const scores = [
	{title: 'Бизнес и экономическая эффективность', value: 3.5, label: '3,5/4', status: 'Развитый уровень'},
	{title: 'Данные и корпоративные знания', value: 2.5, label: '2,5/4', status: 'Формирующийся уровень'},
	{title: 'Технологическая зрелость', value: 2.5, label: '2,5/4', status: 'Формирующийся уровень'},
	{title: 'Эксплуатация и безопасность', value: 3, label: '3/4', status: 'Высокий уровень'},
	{title: 'Организационная зрелость', value: 2.5, label: '2,5/4', status: 'Формирующийся уровень'},
];
const strengths = [
	{
		title: 'Экономика ИИ под контролем',
		text: 'Эффект учитывается в финансовом планировании. Это позволяет сравнивать инициативы по их реальной ценности.',
		evidence: 'Основание: вопрос 4 · 4 балла',
	},
	{
		title: 'ИИ встроен в реальные операции',
		text: 'Часть операций автоматизирована, а сотрудники контролируют результаты.',
		evidence: 'Основание: вопрос 3 · 3 балла',
	},
	{
		title: 'Контроль качества',
		text: 'Тестовые наборы, мониторинг и журналирование дают основу для стабильной эксплуатации.',
		evidence: 'Основание: вопрос 10 · 3 балла',
	},
];
const growth = [
	{
		title: 'Повторное использование интеграций',
		text: 'Интеграции существуют, но применимость готовых компонентов к новым сценариям стоит оценивать отдельно.',
		evidence: 'Основание: вопрос 9 · 2 балла',
	},
	{
		title: 'Передача практического опыта',
		text: 'Отдельные обучения можно дополнить программами для разных ролей, если это нужно для расширения применения ИИ.',
		evidence: 'Основание: вопрос 12 · 2 балла',
	},
	{
		title: 'Корпоративные знания',
		text: 'Уже структурированные базы знаний могут стать основой для новых ИИ-сценариев при наличии подходящих задач.',
		evidence: 'Основание: вопрос 6 · 2 балла',
	},
];
const phases = [
	{
		period: 'Дни 1–30',
		title: 'Найти то, что стоит повторить',
		text: 'Выберите существующие решения, эффект которых можно воспроизвести в других процессах.',
		actions: [
			'Систематизировать работающие решения и их результаты.',
			'Оценить полную стоимость эксплуатации.',
			'Выявить схожие процессы в других подразделениях.',
			'Оценить ограничения и стоимость переноса.',
		],
		result: 'Приоритизированный список проверенных сценариев для повторного применения.',
	},
	{
		period: 'Дни 31–60',
		title: 'Сделать успех воспроизводимым',
		text: 'Устраните выявленные ограничения перед расширением использования.',
		actions: [
			'Выделить повторно используемые интеграционные компоненты.',
			'Сформировать единые критерии качества и оценки эффекта.',
			'Документировать опыт и подготовить обучение по ролям.',
			'Назначить владельцев решений в новых подразделениях.',
		],
		result: 'План повторного внедрения с требованиями, затратами и владельцами.',
	},
	{
		period: 'Дни 61–90',
		title: 'Масштабировать эффект',
		text: 'Перенесите проверенный сценарий, если это экономически и организационно оправданно.',
		actions: [
			'Адаптировать решение под новый процесс.',
			'Проверить интеграции и готовность пользователей.',
			'Сравнить фактические затраты с прогнозом.',
			'Оценить стабильность и сохранение бизнес-эффекта.',
		],
		result: 'Подтверждённая или опровергнутая возможность масштабирования.',
	},
];

export default function DemoReport() {
	return (
		<main
			className={styles.shell}
			id="content"
		>
			<div className={styles.meta}>
				<span>
					<strong>Персональный отчёт</strong> / AI-зрелость
				</span>
				<span>Демонстрационные ответы · не оценка реальной компании</span>
			</div>
			<section className={styles.hero}>
				<div className={styles.heroCopy}>
					<div className={styles.eyebrow}>AI-архетип вашей компании</div>
					<h1>Прагматик</h1>
					<p className={styles.tagline}>
						Не внедрять ради внедрения.
						<br />
						Использовать там, где это работает.
					</p>
					<div className={styles.heroLinks}>
						<a
							className={styles.btn}
							href="#roadmap"
						>
							Дорожная карта на 90 дней {arrow}
						</a>
						<a
							className={`${styles.btn} ${styles.alt}`}
							href="#profile"
						>
							Посмотреть профиль
						</a>
					</div>
				</div>
				<div
					aria-hidden="true"
					className={styles.heroArt}
				>
					<div className={styles.target}>
						<div className={styles.targetCore} />
						<div className={styles.targetLine} />
					</div>
					<span className={styles.artCaption}>Точность вместо избыточности.</span>
				</div>
			</section>
			<nav
				aria-label="Разделы отчёта"
				className={styles.nav}
			>
				<a href="#portrait">Портрет</a>
				<a href="#profile">Карта зрелости</a>
				<a href="#findings">Выводы</a>
				<a href="#experience">Опыт и барьеры</a>
				<a href="#roadmap">Дорожная карта</a>
				<a href="#meeting">Обсудить с экспертом</a>
			</nav>
			<section id="portrait">
				<div className={styles.sectionHead}>
					<h2>Портрет вашей компании</h2>
				</div>
				<div className={styles.portraitGrid}>
					<div className={`${styles.panel} ${styles.portrait}`}>
						<p>
							Искусственный интеллект в вашей компании уже вышел за пределы экспериментов и стал
							инструментом решения конкретных бизнес-задач. Вы оцениваете его применение через
							операционные показатели и практические результаты.
						</p>
						<p className={styles.quote}>
							ИИ не обязательно должен производить впечатление. Иногда достаточно, чтобы он производил
							результат.
						</p>
						<p>
							Компания уже накопила практический опыт, на который можно опираться при дальнейшем развитии.
							Следующий вызов — определить, какие успешные практики способны выйти за пределы отдельных
							подразделений и создать дополнительную ценность в масштабе всего бизнеса.
						</p>
					</div>
					<aside className={`${styles.panel} ${styles.market}`}>
						<h3>Вы не одиноки</h3>
						<div className={styles.stats}>
							<div className={styles.stat}>
								<strong>31%</strong>
								<p>опрошенных компаний уже используют генеративный ИИ в регулярной эксплуатации.</p>
							</div>
							<div className={styles.stat}>
								<strong>80%</strong>
								<p>планируют расширять применение этой технологии.</p>
							</div>
						</div>
						<p className={styles.source}>
							Российский рынок · СберПро и TAdviser, 2026 г.
							<br />
							<a
								className={styles.sourceLink}
								href="https://www.tadviser.ru/index.php/Статья:СберПро_и_TAdviser:_80_российских_компаний_планируют_расширять_применение_генеративного_ИИ"
								rel="noopener noreferrer"
								target="_blank"
							>
								Первоисточник {arrow}
							</a>
						</p>
						<p className={styles.source}>
							Статистика отражает результаты отдельного исследования, а не долю нашего архетипа.
						</p>
					</aside>
				</div>
			</section>
			<section
				className={styles.section}
				id="profile"
			>
				<div className={styles.sectionHead}>
					<h2>Карта ИИ-зрелости</h2>
					<p className={styles.sub}>Пять измерений. Оценка по вашей анкете, а не рейтинг среди компаний.</p>
				</div>
				<div className={styles.scoreGrid}>
					<div className={styles.panel}>
						{scores.map((score) => (
							<div
								className={styles.score}
								key={score.title}
							>
								<div className={styles.scoreTop}>
									<span>{score.title}</span>
									<b>{score.label}</b>
								</div>
								<div
									aria-label={score.title}
									aria-valuemax={4}
									aria-valuemin={0}
									aria-valuenow={score.value}
									aria-valuetext={`${score.label} · ${score.status}`}
									className={`${styles.track} ${score.value === 2.5 ? styles.light : ''}`}
									role="meter"
								>
									<span style={{width: `${(score.value / 4) * 100}%`}} />
								</div>
								<div className={styles.scoreNote}>{score.status}</div>
							</div>
						))}
					</div>
					<aside className={`${styles.panel} ${styles.insight}`}>
						<span className={styles.mini}>Что показывает профиль</span>
						<h3>Эффект есть. Теперь важно его воспроизвести.</h3>
						<p>
							Бизнес-практики сформированы сильнее, чем подходы к повторному использованию технологических
							компонентов. Это не требует автоматического усложнения инфраструктуры: сначала стоит
							оценить, какие сценарии действительно оправданно переносить в другие подразделения.
						</p>
						<div className={styles.because}>
							Основание: регулярное применение ИИ, высокая зрелость экономической оценки, отдельные
							интеграции с корпоративными системами.
						</div>
					</aside>
				</div>
			</section>
			<section
				className={styles.section}
				id="findings"
			>
				<div className={styles.sectionHead}>
					<h2>Что уже работает и что развивать</h2>
					<p className={styles.sub}>Персональные выводы, подтверждённые выбранными ответами.</p>
				</div>
				<div className={styles.findings}>
					<div className={styles.panel}>
						<h3>{plus} Сильные стороны</h3>
						{strengths.map((finding) => (
							<div
								className={styles.finding}
								key={finding.title}
							>
								<b>{finding.title}</b>
								<p>{finding.text}</p>
								<span className={styles.evidence}>{finding.evidence}</span>
							</div>
						))}
					</div>
					<div className={styles.panel}>
						<h3>{arrow} Зоны развития</h3>
						{growth.map((finding) => (
							<div
								className={styles.finding}
								key={finding.title}
							>
								<b>{finding.title}</b>
								<p>{finding.text}</p>
								<span className={styles.evidence}>{finding.evidence}</span>
							</div>
						))}
					</div>
				</div>
			</section>
			<section
				className={styles.section}
				id="experience"
			>
				<div className={styles.sectionHead}>
					<h2>Опыт и ограничения</h2>
				</div>
				<div className={styles.experience}>
					<div className={styles.panel}>
						<h3>Подходы к внедрению</h3>
						<div className={styles.status}>
							<span>Готовые решения</span>
							<span className={styles.pill}>Положительный</span>
						</div>
						<div className={styles.status}>
							<span>Собственная разработка</span>
							<span className={`${styles.pill} ${styles.mixed}`}>Смешанный</span>
						</div>
					</div>
					<div className={styles.panel}>
						<h3>Указанные барьеры</h3>
						<ul className={styles.barriers}>
							<li>Сложность интеграции с существующими системами</li>
							<li>Недостаток внутренних компетенций</li>
						</ul>
					</div>
				</div>
			</section>
			<section
				className={styles.section}
				id="roadmap"
			>
				<div className={styles.sectionHead}>
					<h2>Дорожная карта на 90 дней</h2>
					<p className={styles.sub}>От локальной эффективности к системной ценности.</p>
				</div>
				<div className={styles.roadmap}>
					{phases.map((phase) => (
						<article
							className={styles.step}
							key={phase.period}
						>
							<div className={styles.stepTop}>
								<span>{phase.period}</span>
								<h3>{phase.title}</h3>
							</div>
							<div className={styles.stepBody}>
								<p>{phase.text}</p>
								<ul>
									{phase.actions.map((action) => (
										<li key={action}>{action}</li>
									))}
								</ul>
								<div className={styles.result}>
									<strong>Результат этапа</strong>
									<p>{phase.result}</p>
								</div>
							</div>
						</article>
					))}
				</div>
				<p className={styles.note}>
					Сроки ориентировочные. Действия подбираются по ответам; переход к следующему этапу зависит от
					результата предыдущего.
				</p>
			</section>
			<MeetingSection priority="повторное использование интеграций" />
			<div className={styles.closing}>
				<div>
					<small>Главный ориентир</small>
					<h2>Масштабировать стоит не сам искусственный интеллект, а эффект, который он приносит.</h2>
				</div>
				<button
					className={styles.btn}
					onClick={() => window.print()}
				>
					Сохранить отчёт в PDF {arrow}
				</button>
			</div>
			<p className={styles.note}>
				Демонстрационный прототип. Все показатели компании, выбранные ответы и персональные выводы — условные.
				Диагностика основана на самооценке и не заменяет технический аудит.
			</p>
		</main>
	);
}
