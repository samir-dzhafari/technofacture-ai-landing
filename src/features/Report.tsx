'use client';

import {useEffect, useState} from 'react';

import Link from 'next/link';
import {useRouter} from 'next/navigation';

import Radar from './Radar';
import styles from './report.module.scss';
import RequestForms from './RequestForms';

import {publicAxisMeaning} from '@/domain/diagnostic/copy';
import {plan} from '@/domain/diagnostic/plan';
import {DATA} from '@/domain/diagnostic/questionnaire';
import {axisNames} from '@/domain/diagnostic/questionnaire';
import type {Answers} from '@/domain/diagnostic/types';
import type {Axis, DiagnosticResult} from '@/domain/diagnostic/types';
import {apiFetch} from '@/shared/api';
import {sitePath} from '@/shared/deployment';
import Disclosure from '@/shared/Disclosure';
import {downloadPdf} from '@/shared/download';

const reportIcon = (
	<svg
		aria-hidden="true"
		className={styles.linkIcon}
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
const transparentReportIcon = (
	<svg
		aria-hidden="true"
		className={styles.linkIcon}
		viewBox="0 0 35 35"
	>
		<circle
			cx="17.5"
			cy="17.5"
			fill="none"
			r="17"
			stroke="currentColor"
		/>
		<path
			d="M14.15 12.3656L22.6929 12.1714M22.6929 12.1714L22.4987 20.7143M22.6929 12.1714L12.4343 22.43"
			fill="none"
			stroke="currentColor"
			strokeLinecap="square"
			strokeWidth="1.6"
		/>
	</svg>
);

export default function Report({demo = false, captchaEnabled = false}: {demo?: boolean; captchaEnabled?: boolean}) {
	const router = useRouter();
	const [result, setResult] = useState<DiagnosticResult | null>(null);
	const [answers, setAnswers] = useState<Answers | null>(null);
	const [snapshotId, setSnapshotId] = useState('');
	const [error, setError] = useState('');
	const [downloadError, setDownloadError] = useState('');
	const [reset, setReset] = useState(false);
	useEffect(() => {
		const controller = new AbortController();
		void apiFetch(demo ? '/api/demo' : '/api/result', {signal: controller.signal})
			.then(async (response) => {
				if (!response.ok) throw new Error('Результат недоступен. Пройдите диагностику в этой вкладке.');

				return response.json() as Promise<{result: DiagnosticResult; snapshotId?: string; answers?: Answers}>;
			})
			.then((data) => {
				setResult(data.result);
				setAnswers(data.answers || null);
				setSnapshotId(data.snapshotId || '');
			})
			.catch((e: unknown) => {
				if (e instanceof Error && e.name !== 'AbortError') setError(e.message);
			});

		return () => controller.abort();
	}, [demo]);

	if (error)
		return (
			<main
				className={styles.shell}
				id="content"
			>
				<h1 className={styles.heading}>Не удалось открыть отчёт</h1>
				<p role="alert">{error}</p>
				<Link
					className="button"
					href="/diagnostic"
				>
					К диагностике {reportIcon}
				</Link>
			</main>
		);

	if (!result)
		return (
			<main
				className={styles.shell}
				id="content"
			>
				<p role="status">Готовим отчёт…</p>
			</main>
		);
	const keys = Object.keys(result.scores) as Axis[];

	return (
		<main
			className={styles.shell}
			id="content"
		>
			<div className={styles.meta}>
				<span>{demo ? 'Пример отчёта' : 'Персональный отчёт'} / ИИ без иллюзий</span>
				<span>Методика {result.rule_version}</span>
			</div>
			{demo && (
				<p className={styles.demo}>
					Пример отчёта. Для него взяты тестовые ответы. В исследование они не попадают.
				</p>
			)}
			<section className={`${styles.hero} brandSurface`}>
				<div className={styles.heroCopy}>
					<span className={styles.eyebrow}>
						{result.confidence === 'preliminary' ? 'Предварительный результат' : 'Ваш профиль внедрения'}
					</span>
					<h1>{result.profile.name}</h1>
					<p className={styles.slogan}>{result.profile.slogan}</p>
					<div className={styles.heroLinks}>
						<a
							className={styles.primaryLink}
							href="#roadmap"
						>
							План на 90 дней {reportIcon}
						</a>
						<a
							className={styles.heroLink}
							href="#report-actions"
						>
							{demo ? 'Получить свой результат' : 'Сохранить отчёт'} {transparentReportIcon}
						</a>
					</div>
				</div>
				<div
					aria-hidden="true"
					className={styles.heroArt}
				>
					<div className={styles.target}>
						<span className={styles.targetCore} />
						<span className={styles.targetLine} />
					</div>
					<span className={styles.artCaption}>{result.profile.tag}</span>
				</div>
			</section>
			<nav
				aria-label="Разделы отчёта"
				className={styles.nav}
			>
				<a href="#portrait">Портрет компании</a>
				<a href="#profile">Шесть направлений</a>
				<a href="#findings">Выводы</a>
				<a href="#roadmap">План на 90 дней</a>
			</nav>
			<section
				className={styles.section}
				data-reveal
				id="portrait"
			>
				<div className={styles.sectionHead}>
					<span className={styles.sectionNumber}>01 / Портрет</span>
					<h2 className={styles.heading}>Почему такой результат</h2>
				</div>
				<div className={styles.portraitGrid}>
					<div className={styles.panel}>
						<p className={styles.description}>{result.profile.description}</p>
						<p>{result.reason}</p>
						{result.confidence === 'preliminary' && (
							<p className={styles.error}>Профиль может измениться, если уточнить ответы.</p>
						)}
					</div>
					<aside className={`${styles.panel} ${styles.context}`}>
						<span className={styles.eyebrow}>Следующий шаг</span>
						<h3>{result.profile.tag}</h3>
						<p>{result.profile.action}</p>
						<p className={styles.note}>
							Сравнение с другими компаниями появится, когда соберём достаточно анкет.
						</p>
					</aside>
				</div>
			</section>
			<section
				className={styles.section}
				data-reveal
				id="profile"
			>
				<div className={styles.sectionHead}>
					<span className={styles.sectionNumber}>02 / Карта профиля</span>
					<h2 className={styles.heading}>Шесть направлений</h2>
					<p className={styles.hint}>
						Диаграмма построена по вашим ответам. Если оценки нет, рядом указано почему.
					</p>
				</div>
				<div className={`${styles.panel} ${styles.radarPanel}`}>
					<Radar result={result} />
				</div>
			</section>
			<section
				className={styles.section}
				data-reveal
				id="findings"
			>
				<div className={styles.sectionHead}>
					<span className={styles.sectionNumber}>03 / Выводы</span>
					<h2 className={styles.heading}>Точки опоры и роста</h2>
				</div>
				<div className={styles.findings}>
					<div className={styles.panel}>
						<h3 className={styles.cardHeading}>
							<svg
								aria-hidden="true"
								className={styles.plusIcon}
								viewBox="0 0 20 20"
							>
								<path
									d="M10 0V20M0 10H20"
									fill="none"
									stroke="#FD1F1F"
									strokeWidth="2"
								/>
							</svg>
							На что опереться
						</h3>
						{result.strengths.length ? (
							result.strengths.map((key) => (
								<article
									className={styles.recommendation}
									key={key}
								>
									<h4>{axisNames[key]}</h4>
									<p>{publicAxisMeaning(result, key)}</p>
								</article>
							))
						) : (
							<p>В ответах пока недостаточно оснований, чтобы выделить сильные стороны.</p>
						)}
					</div>
					<div className={styles.panel}>
						<h3 className={styles.cardHeading}>
							{reportIcon}
							Что сделать сначала
						</h3>
						{result.priorities.length ? (
							result.priorities.map((key, i) => (
								<article
									className={styles.recommendation}
									key={key}
								>
									<span className={styles.priority}>Приоритет {i + 1}</span>
									<h4>{axisNames[key]}</h4>
									<p>{result.axis_recommendations[key]?.action}</p>
									<p className={styles.note}>{result.axis_recommendations[key]?.watch}</p>
								</article>
							))
						) : (
							<p>Уточните ответы по направлениям без оценки. После этого сможем предложить приоритеты.</p>
						)}
						{result.data_focus && (
							<p className={styles.error}>
								Данным нужно внимание. Проверьте их качество, доступность и права на использование.
							</p>
						)}
						{result.unknown_barriers.length > 0 && (
							<p className={styles.note}>
								Нужно уточнить: {result.unknown_barriers.map((key) => axisNames[key]).join(', ')}.
							</p>
						)}
					</div>
				</div>
			</section>
			<section
				className={styles.section}
				data-reveal
				id="roadmap"
			>
				<div className={styles.sectionHead}>
					<span className={styles.sectionNumber}>04 / Дорожная карта</span>
					<h2 className={styles.heading}>План на 90 дней</h2>
				</div>
				<div className={styles.plan}>
					{plan(result).map((phase, index) => (
						<article
							className={styles.step}
							key={phase.period}
						>
							<div className={styles.stepHead}>
								<span>Этап {String(index + 1).padStart(2, '0')}</span>
								<h3>{phase.period}</h3>
							</div>
							<p>{phase.action}</p>
						</article>
					))}
				</div>
			</section>
			{answers && (
				<Disclosure
					className={styles.disclosure}
					summary="Ваши ответы"
				>
					<dl className={styles.answerList}>
						{Object.entries(DATA.company).map(([key, field]) => (
							<div key={key}>
								<dt>{field.label}</dt>
								<dd>
									{
										field.options.find(
											(o) => o.id === answers.company[key as keyof Answers['company']],
										)?.label
									}
								</dd>
							</div>
						))}
					</dl>
					{DATA.questions
						.filter((q) => [1, 2, 3, 10].includes(q.id))
						.map((q) => (
							<article
								className={styles.recommendation}
								key={q.id}
							>
								<h3>{q.title}</h3>
								<p>
									{q.options
										.filter((o) => answers[q.id]?.ids.includes(o.id))
										.map((o) => o.label)
										.join('; ')}
								</p>
								{q.experience && (
									<p>
										{q.experience.methods.find((o) => o.id === answers[q.id]?.method)?.label} ·{' '}
										{q.experience.outcomes.find((o) => o.id === answers[q.id]?.outcome)?.label}
									</p>
								)}
							</article>
						))}
				</Disclosure>
			)}
			<Disclosure
				className={styles.disclosure}
				summary="Расшифровка направлений"
			>
				{keys.map((key) => (
					<article
						className={styles.recommendation}
						key={key}
					>
						<h3>{axisNames[key]}</h3>
						<p>{publicAxisMeaning(result, key) || result.status_labels[key]}</p>
						<p>{result.axis_recommendations[key]?.action}</p>
					</article>
				))}
			</Disclosure>
			<div
				className={`${styles.closing} brandSurface`}
				id={demo ? 'report-actions' : undefined}
			>
				<div>
					<span className={styles.eyebrow}>От диагноза к действию</span>
					<h2>
						Профиль определён.
						<br />
						Теперь — следующий шаг.
					</h2>
				</div>
				<a
					className={styles.primaryLink}
					href={demo ? sitePath('/diagnostic') : '#report-actions'}
				>
					{demo ? 'Пройти диагностику' : 'Сохранить результат'} {reportIcon}
				</a>
			</div>
			{!demo && (
				<section
					aria-label="Действия с отчётом"
					className={styles.actionSection}
					id="report-actions"
				>
					<div className={styles.actions}>
						<button
							className="button"
							onClick={() =>
								void downloadPdf(snapshotId).catch((e: unknown) =>
									setDownloadError(e instanceof Error ? e.message : 'Ошибка скачивания'),
								)
							}
						>
							Скачать PDF {reportIcon}
						</button>
						<Link
							className="button secondary"
							href="/diagnostic?edit=1"
						>
							Изменить ответы
						</Link>
						<button
							className="button secondary"
							onClick={() => setReset(true)}
						>
							Пройти заново
						</button>
					</div>
					{reset && (
						<div
							className={styles.conflict}
							role="alert"
						>
							<p>
								Удалить ответы из этой вкладки и начать заново? Запросы, которые вы уже отправили,
								останутся.
							</p>
							<div className={styles.actions}>
								<button
									className="button secondary"
									onClick={() => setReset(false)}
								>
									Отмена
								</button>
								<button
									className="button"
									onClick={() => {
										try {
											sessionStorage.removeItem('tf-ai-v4-draft');
										} catch {}
										router.push('/diagnostic');
									}}
								>
									Начать заново
								</button>
							</div>
						</div>
					)}
					{downloadError && (
						<p
							className={styles.error}
							role="alert"
						>
							{downloadError}
						</p>
					)}
					<RequestForms
						captchaEnabled={captchaEnabled}
						priority={result.priorities[0] ? axisNames[result.priorities[0]] : undefined}
						snapshotId={snapshotId}
					/>
				</section>
			)}
		</main>
	);
}
