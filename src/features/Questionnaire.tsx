'use client';

import {useEffect, useRef, useState} from 'react';

import {useRouter} from 'next/navigation';

import styles from './diagnostic.module.scss';

import {DATA} from '@/domain/diagnostic/questionnaire';
import type {Answer, Answers} from '@/domain/diagnostic/types';
import {track} from '@/shared/analytics';
import {apiFetch} from '@/shared/api';
import {sitePath} from '@/shared/deployment';
import Select from '@/shared/Select';

const empty = () => ({company: {industry: '', size: ''}}) as Answers;
const storageKey = 'tf-ai-v4-draft';
const navigationStorageKey = `${storageKey}-navigation`;
export default function Questionnaire() {
	const router = useRouter();
	const [answers, setAnswers] = useState<Answers>(empty);
	const [step, setStep] = useState(0);
	const [lastVisitedStep, setLastVisitedStep] = useState(0);
	const [ready, setReady] = useState(false);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState('');
	const [conflict, setConflict] = useState(false);
	const heading = useRef<HTMLHeadingElement>(null);
	const conflictHeading = useRef<HTMLHeadingElement>(null);
	const navigation = useRef<HTMLElement>(null);
	const content = useRef<HTMLDivElement>(null);
	useEffect(() => {
		if (conflict) conflictHeading.current?.focus();
	}, [conflict]);
	useEffect(() => {
		try {
			const draft = sessionStorage.getItem(storageKey);
			const saved = JSON.parse(draft || 'null') as {
				answers: Answers;
				step: number;
			} | null;

			if (saved?.answers.company && Number.isInteger(saved.step) && saved.step >= 0 && saved.step <= 10) {
				setAnswers(saved.answers);
				setStep(new URLSearchParams(window.location.search).has('edit') ? 0 : saved.step);
				const answeredStep = Math.max(0, ...DATA.questions.filter((q) => saved.answers[q.id]).map((q) => q.id));
				let visited = Math.max(saved.step, answeredStep);

				try {
					const savedNavigation = JSON.parse(sessionStorage.getItem(navigationStorageKey) || 'null') as {
						draft: string;
						lastVisitedStep: number;
					} | null;

					if (
						savedNavigation?.draft === draft &&
						Number.isInteger(savedNavigation.lastVisitedStep) &&
						savedNavigation.lastVisitedStep >= 0 &&
						savedNavigation.lastVisitedStep <= 10
					)
						visited = Math.max(visited, savedNavigation.lastVisitedStep);
				} catch {}
				setLastVisitedStep(visited);
			}
		} catch {}
		setReady(true);
		track('start');
	}, []);
	useEffect(() => {
		if (ready) {
			try {
				const draft = JSON.stringify({answers, step});
				sessionStorage.setItem(storageKey, draft);
				sessionStorage.setItem(navigationStorageKey, JSON.stringify({draft, lastVisitedStep}));
			} catch {}
		}
	}, [answers, step, lastVisitedStep, ready]);
	useEffect(() => {
		if (ready) {
			heading.current?.focus({preventScroll: true});
			content.current?.scrollTo({top: 0, behavior: 'instant'});
			const keepCurrentVisible = () => {
				const current = navigation.current?.querySelector<HTMLButtonElement>('[aria-current="step"]');

				if (navigation.current && current) {
					const viewport = navigation.current.getBoundingClientRect();
					const button = current.getBoundingClientRect();

					if (button.left < viewport.left) navigation.current.scrollLeft -= viewport.left - button.left;
					else if (button.right > viewport.right)
						navigation.current.scrollLeft += button.right - viewport.right;
				}
			};
			keepCurrentVisible();
			window.addEventListener('resize', keepCurrentVisible);

			if (step) track('step_view', step);

			return () => window.removeEventListener('resize', keepCurrentVisible);
		}
	}, [step, ready]);
	const question = DATA.questions.find((q) => q.id === step);
	const answer = answers[step] || {ids: []};
	function valid(id: number) {
		const q = DATA.questions.find((item) => item.id === id);
		const a = answers[id];

		if (!q || !a || !Array.isArray(a.ids) || a.ids.length < 1 || a.ids.length > q.max) return false;

		if (a.ids.some((code) => !q.options.some((o) => o.id === code)) || new Set(a.ids).size !== a.ids.length)
			return false;

		if (a.ids.some((code) => q.exclusive.includes(code)) && a.ids.length !== 1) return false;

		return !(
			q.experience?.stages.includes(a.ids[0] || '') &&
			(!q.experience.methods.some((o) => o.id === a.method) ||
				!q.experience.outcomes.some((o) => o.id === a.outcome))
		);
	}
	const completed = DATA.questions.filter((q) => valid(q.id)).length;
	const companyValid = Object.entries(DATA.company).every(([key, field]) =>
		field.options.some((o) => o.id === answers.company[key as keyof typeof answers.company]),
	);
	function goToStep(nextStep: number) {
		setStep(nextStep);
		setLastVisitedStep((previous) => Math.max(previous, nextStep));
		setError('');
		setConflict(false);
	}
	function update(value: Answer) {
		setAnswers((prev) => ({...prev, [step]: value}));
		setConflict(false);
		setError('');
	}
	function select(id: string) {
		if (!question) return;
		let ids: string[];

		if (question.max === 1 || question.exclusive.includes(id)) {
			ids = [id];
		} else {
			ids = answer.ids.filter((code) => !question.exclusive.includes(code));
			ids = ids.includes(id) ? ids.filter((code) => code !== id) : [...ids, id];

			if (ids.length > question.max) {
				setError(`Можно выбрать не более ${question.max} вариантов.`);

				return;
			}
		}
		const next: Answer = {...answer, ids};

		if (step === 1 && !question.experience?.stages.includes(ids[0] || '')) {
			delete next.method;
			delete next.outcome;
		}
		update(next);
	}
	async function finish(confirmConflict = false) {
		const missingStep = !companyValid ? 0 : DATA.questions.find((q) => !valid(q.id))?.id;

		if (missingStep !== undefined) {
			goToStep(missingStep);
			setError('Заполните обязательные поля, чтобы получить результат.');

			return;
		}
		setBusy(true);
		setError('');
		try {
			const response = await apiFetch('/api/diagnostic', {
				method: 'POST',
				headers: {'Content-Type': 'application/json'},
				body: JSON.stringify({answers, confirmConflict}),
			});
			const data = (await response.json()) as {status: string};

			if (data.status === 'requires_confirmation') {
				setConflict(true);

				return;
			}

			if (!response.ok || data.status !== 'ok')
				throw new Error('Проверьте ответы. Если ошибка повторится, попробуйте позже.');
			track('complete');
			router.push('/result');
		} catch (e) {
			setError(
				e instanceof Error ? e.message : 'Не удалось получить результат. Ответы сохранены, попробуйте снова.',
			);
		} finally {
			setBusy(false);
		}
	}
	function next() {
		if (step === 10) {
			if (valid(step)) track('step_answer', step);
			void finish();

			return;
		}

		if (step === 0 ? !companyValid : !valid(step)) {
			setError('Заполните обязательные поля, чтобы продолжить.');

			return;
		}
		setError('');

		if (step === 0) track('company_complete');
		else track('step_answer', step);

		goToStep(step + 1);
	}

	if (!ready)
		return (
			<main
				className={`${styles.shell} ${styles.questionnaire}`}
				id="content"
			>
				<p role="status">Восстанавливаем ответы…</p>
			</main>
		);

	return (
		<main
			className={`${styles.shell} ${styles.questionnaire}`}
			id="content"
		>
			<div className={styles.top}>
				<span>ИИ без иллюзий — 2027</span>
				<span>{step === 0 ? 'О компании' : `Вопрос ${step} из 10`}</span>
			</div>
			<div
				aria-label="Заполнено вопросов"
				aria-valuemax={10}
				aria-valuemin={0}
				aria-valuenow={completed}
				className="srOnly"
				role="progressbar"
			/>
			<nav
				aria-label="Этапы диагностики"
				className={styles.stepNavigation}
				ref={navigation}
			>
				<ol>
					{[{id: 0, title: 'О компании'}, ...DATA.questions].map((item) => {
						const isCompleted = item.id === 0 ? companyValid : valid(item.id);
						const available = item.id <= lastVisitedStep;
						const state =
							item.id === step
								? 'Текущий этап'
								: isCompleted
									? 'Заполнено'
									: available
										? 'Можно вернуться'
										: 'Ещё не открыт';
						const label = `${item.id ? `Вопрос ${item.id}. ` : ''}${item.title}. ${state}`;

						return (
							<li key={item.id}>
								<button
									aria-current={item.id === step ? 'step' : undefined}
									aria-label={label}
									className={styles.stepButton}
									data-completed={isCompleted}
									disabled={!available || busy}
									title={label}
									type="button"
									onClick={() => goToStep(item.id)}
								>
									{item.id ? String(item.id).padStart(2, '0') : 'Компания'}
								</button>
							</li>
						);
					})}
				</ol>
			</nav>
			<div
				className={styles.questionContent}
				ref={content}
			>
				<h1
					className={styles.heading}
					ref={heading}
					tabIndex={-1}
				>
					{question?.title || 'Расскажите о компании'}
				</h1>
				{step === 0 ? (
					<>
						<p className={styles.hint}>Два ответа для исследования. На ваш профиль они не влияют.</p>
						<div className={styles.fields}>
							{Object.entries(DATA.company).map(([key, field]) => (
								<Select
									key={key}
									label={field.label}
									options={field.options}
									value={answers.company[key as keyof typeof answers.company]}
									onChange={(value) => {
										setAnswers((prev) => ({...prev, company: {...prev.company, [key]: value}}));
										setError('');
									}}
								/>
							))}
						</div>
					</>
				) : (
					question && (
						<>
							<p className={styles.hint}>
								{question.max === 1
									? 'Выберите один вариант.'
									: `Выберите от 1 до ${question.max} вариантов.`}
							</p>
							<fieldset key={step}>
								<legend className="srOnly">{question.title}</legend>
								{question.options.map((option) => (
									<label
										className={styles.option}
										key={option.id}
									>
										<input
											checked={answer.ids.includes(option.id)}
											name={`q${step}`}
											type={question.max === 1 ? 'radio' : 'checkbox'}
											onChange={() => select(option.id)}
										/>
										<span>{option.label}</span>
									</label>
								))}
							</fieldset>
							{question.experience?.stages.includes(answer.ids[0] || '') && (
								<div className={styles.fields}>
									{(['method', 'outcome'] as const).map((key) => (
										<Select
											key={key}
											label={key === 'method' ? 'Как внедряли ИИ?' : 'Как оцениваете опыт?'}
											options={
												(key === 'method'
													? question.experience?.methods
													: question.experience?.outcomes) || []
											}
											value={answer[key] || ''}
											onChange={(value) => update({...answer, [key]: value})}
										/>
									))}
								</div>
							)}
							{question.comment && (
								<label className={styles.fields}>
									{question.comment}
									<textarea
										maxLength={500}
										rows={3}
										value={answer.comment || ''}
										onChange={(event) => update({...answer, comment: event.target.value})}
									/>
									<span className={styles.hint}>
										{answer.comment?.length || 0}/500 · необязательно
									</span>
								</label>
							)}
						</>
					)
				)}
				{error && (
					<p
						className={styles.error}
						role="alert"
					>
						{error}
					</p>
				)}
				{conflict && (
					<div
						className={styles.conflict}
						role="alert"
					>
						<h2
							className={styles.heading}
							ref={conflictHeading}
							tabIndex={-1}
						>
							Уточним ответы?
						</h2>
						<p>
							Этап внедрения и описанные практики противоречат друг другу. Можно вернуться к первому
							вопросу или подтвердить ответы. Подтверждённый результат будет предварительным.
						</p>
					</div>
				)}
			</div>
			{conflict && (
				<div className={`${styles.actions} ${styles.questionActions}`}>
					<button
						className="button secondary"
						onClick={() => {
							goToStep(1);
						}}
					>
						К первому вопросу
					</button>
					<button
						className="button"
						disabled={busy}
						onClick={() => void finish(true)}
					>
						Подтверждаю ответы
					</button>
				</div>
			)}
			{!conflict && (
				<div className={`${styles.actions} ${styles.questionActions}`}>
					{step > 0 ? (
						<button
							className="button secondary"
							disabled={busy}
							onClick={() => {
								track('back', step);
								goToStep(step - 1);
							}}
						>
							← Назад
						</button>
					) : (
						<a
							className="button secondary"
							href={sitePath('/')}
						>
							На главную
						</a>
					)}
					<button
						className="button"
						disabled={busy}
						onClick={next}
					>
						{busy ? 'Рассчитываем…' : step === 10 ? 'Получить результат' : 'Далее →'}
					</button>
				</div>
			)}
		</main>
	);
}
