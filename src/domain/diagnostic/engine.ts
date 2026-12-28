import data from './data.json';
import profiles from './profiles.json';
import type {Answers, Archetype, Axis, DiagnosticResult, Evaluation, Profile, Question} from './types';

export const RULE_VERSION = 'tf-ai-v4';
export const axes: Axis[] = ['M', 'D', 'T', 'O', 'E', 'P'];
const axisQ: Record<Axis, number> = {M: 4, D: 5, T: 6, O: 7, E: 8, P: 9};
const axisBarriers: Record<Axis, string[]> = {
	M: ['SCEN', 'CHANGE', 'SKILL', 'PART'],
	D: ['DATA'],
	T: ['INT'],
	O: ['SEC', 'PILOT'],
	E: ['ROI', 'BUD'],
	P: ['SCEN', 'PILOT'],
};

export function valid(q: Question, value: unknown): boolean {
	if (!value || typeof value !== 'object') return false;
	const v = value as {ids?: unknown; method?: unknown; outcome?: unknown};

	if (!Array.isArray(v.ids) || v.ids.length === 0 || v.ids.length > q.max) return false;

	if (new Set(v.ids).size !== v.ids.length || v.ids.some((x) => !q.options.some((o) => o.id === x))) return false;

	if (v.ids.some((x) => q.exclusive.includes(String(x))) && v.ids.length !== 1) return false;

	if (
		q.id === 1 &&
		q.experience?.stages.includes(v.ids[0]) &&
		(!q.experience.methods.some((o) => o.id === v.method) || !q.experience.outcomes.some((o) => o.id === v.outcome))
	)
		return false;

	return true;
}
export function validate(value: unknown): string[] {
	if (!value || typeof value !== 'object' || Array.isArray(value)) return ['answers must be an object'];
	const a = value as Partial<Answers>;
	const errors: string[] = [];
	for (const [key, field] of Object.entries(data.company)) {
		if (!field.options.some((o) => o.id === a.company?.[key as keyof Answers['company']]))
			errors.push(`company.${key}`);
	}
	for (const q of data.questions) {
		const v = a[q.id];

		if (!valid(q, v)) {
			errors.push(`Q${q.id}`);
			continue;
		}

		if (
			v?.comment !== undefined &&
			(typeof v.comment !== 'string' || v.comment.length > 500 || (!q.comment && v.comment.length))
		)
			errors.push(`Q${q.id}.comment`);

		if (q.id === 1 && !q.experience?.stages.includes(v?.ids[0] ?? '') && (v?.method != null || v?.outcome != null))
			errors.push('Q1.hidden_experience');
	}

	return errors;
}
export function evaluate(value: unknown, {confirmConflict = false}: {confirmConflict?: boolean} = {}): Evaluation {
	const errors = validate(value);

	if (errors.length) return {status: 'invalid', errors};
	const a = value as Answers;
	const get = (k: number) => a[k]?.ids[0] ?? null;
	const set = (k: number) => a[k]?.ids ?? [];
	const scores = Object.fromEntries(
		axes.map((k) => {
			const opt = data.questions.find((q) => q.id === axisQ[k])?.options.find((o) => o.id === get(axisQ[k]));

			return [k, opt && 'score' in opt && typeof opt.score === 'number' ? opt.score : null];
		}),
	) as Record<Axis, number | null>;
	const {M, D, T, O, E, P} = scores;
	const S = get(1),
		B = set(10),
		outcome = a[1]?.outcome ?? null,
		model = a[1]?.method ?? null;
	const gte = (x: number | null, y: number) => x !== null && x >= y;
	const lte = (x: number | null, y: number) => x !== null && x <= y;
	const isActive = ['S2', 'S3', 'S4'].includes(S ?? '');
	const active = S === 'SU' ? gte(P, 1) : isActive;
	const intent =
		S === 'S1' || gte(M, 2) || (['S6', 'SU'].includes(S ?? '') && set(3).some((v) => !['NONE', 'U'].includes(v)));
	const lowO = lte(O, 1),
		running = ['S3', 'S4'].includes(S ?? ''),
		early = ['S0', 'S1', 'S6'].includes(S ?? '');
	const conflict = (early && gte(P, 2)) || (running && (T === 0 || get(7) === 'ON'));

	if (conflict && !confirmConflict) return {status: 'requires_confirmation', conflict: true};
	let id: Archetype | null, rule: number;

	if (S === 'SU' && P === null && M === null && !intent) {
		id = null;
		rule = 0;
	} else if (!active) {
		id = 'OBS';
		rule = 1;
	} else if (
		S === 'S4' &&
		gte(M, 3) &&
		gte(D, 2) &&
		gte(T, 3) &&
		gte(O, 3) &&
		gte(E, 2) &&
		gte(P, 3) &&
		!B.includes('PILOT') &&
		!B.includes('SEC')
	) {
		id = 'IND';
		rule = 2;
	} else if (model === 'OWN' && lowO && (running || gte(P, 2))) {
		id = 'VIBE';
		rule = 3;
	} else if (lte(M, 1) && (isActive || gte(P, 1))) {
		id = 'PART';
		rule = 4;
	} else if (S === 'S2' || (B.includes('PILOT') && (lowO || lte(P, 1)))) {
		id = 'PILOT';
		rule = 5;
	} else if ((running || gte(P, 2)) && gte(E, 2)) {
		id = 'PRAG';
		rule = 6;
	} else if (B.includes('PILOT') || lowO || lte(P, 1)) {
		id = 'PILOT';
		rule = 7;
	} else {
		id = 'PRAG';
		rule = 8;
	}
	const known = axes.filter((k) => scores[k] !== null);
	const confidence =
		rule === 8 ||
		S === 'SU' ||
		conflict ||
		known.length < 4 ||
		(id === 'PILOT' && S === 'S2' && !B.includes('PILOT'))
			? 'preliminary'
			: 'standard';
	const barrier = (k: Axis) => axisBarriers[k].some((x) => B.includes(x));
	let priorities = known
		.filter((k) => (scores[k] ?? 9) <= 2 || barrier(k))
		.sort(
			(x, y) =>
				Number(barrier(y)) - Number(barrier(x)) ||
				(scores[x] ?? 0) - (scores[y] ?? 0) ||
				axes.indexOf(x) - axes.indexOf(y),
		)
		.slice(0, 3);

	if (priorities.length < 2)
		priorities = priorities.concat(
			known
				.filter((k) => !priorities.includes(k) && (scores[k] ?? 0) >= 3)
				.sort((x, y) => (scores[x] ?? 0) - (scores[y] ?? 0) || axes.indexOf(x) - axes.indexOf(y))
				.slice(0, 2 - priorities.length),
		);
	const strengths = known
		.filter((k) => (scores[k] ?? 0) >= 3)
		.sort((x, y) => (scores[y] ?? 0) - (scores[x] ?? 0) || axes.indexOf(x) - axes.indexOf(y))
		.slice(0, 2);
	const profile: Profile = id
		? {...profiles[id]}
		: {
				name: 'Требуется уточнение',
				description: 'Для определения архетипа уточните этап внедрения или глубину изменений процессов.',
				slogan: '',
				action: 'Вернитесь к вопросам и уточните текущий этап.',
				tag: 'Недостаточно информации',
				art: '?',
			};

	if (id === 'OBS' && intent)
		profile.action =
			'Определите владельца процесса, сценарий, критерии успеха и условия запуска или возобновления пилота.';

	if (confidence === 'preliminary' && id === 'IND')
		profile.description =
			'Предварительно ваш профиль близок к промышленному внедрению. Подтвержденные ответы приведены в карте профиля; остальные направления требуют уточнения.';

	if (id === 'PRAG' && !gte(E, 2))
		profile.description =
			'Предварительно ваш профиль близок к внедрению в рабочие процессы. Экономическое обоснование пока требует уточнения.';

	if (id === 'PILOT' && S === 'S2' && !B.includes('PILOT'))
		profile.description =
			'Вы на этапе пилотных проектов. По ответам нельзя утверждать, что пилоты затянулись; важно определить условия перехода в эксплуатацию.';
	const stage = data.questions[0]?.options.find((o) => o.id === S)?.label;
	const st = S === 'SU' ? '' : stage;
	const reasons: Record<number, string> = {
		0: 'Для выбора архетипа необходимо уточнить этап или глубину внедрения.',
		1: st
			? intent
				? `Указан этап «${st}» и есть намерение развивать ИИ.`
				: `Указан этап «${st}»; активное внедрение не подтверждено.`
			: intent
				? 'Есть намерение развивать ИИ, этап требует уточнения.'
				: 'Не хватает подтверждения активного внедрения.',
		2: 'Вы заявили масштабирование и подтвердили устойчивые практики управления, работы с данными, интеграции, эксплуатации и оценки эффекта.',
		3: 'Выбран собственный способ разработки, а эксплуатационный контроль ограничен.',
		4: 'Инициативы уже развиваются, но централизованное управление ограничено.',
		5: st
			? `Указан этап «${st}» или отмечены сложности перехода в эксплуатацию.`
			: 'По вашим ответам переход к рабочей эксплуатации требует внимания.',
		6: 'ИИ используется в процессах, а оценка эффекта опирается на метрики.',
		7: 'По ответам остаются ограничения перехода к устойчивым рабочим процессам.',
		8: 'Это ближайший профиль по известным ответам; уточнение недостающих сведений может изменить результат.',
	};

	return {
		status: 'ok',
		rule_version: RULE_VERSION,
		archetype_id: id,
		matched_rule: rule,
		confidence,
		conflict,
		conflict_confirmed: conflict && confirmConflict,
		profile,
		reason: reasons[rule] ?? '',
		scores,
		known_count: known.length,
		profile_index:
			known.length >= 4
				? Math.round((100 * known.reduce((n, k) => n + (scores[k] ?? 0), 0)) / (4 * known.length))
				: null,
		status_labels: Object.fromEntries(
			axes.map((k) => [
				k,
				scores[k] === null
					? get(axisQ[k])?.endsWith('N')
						? 'Не применимо'
						: 'Недостаточно информации'
					: data.axes[k].statuses[scores[k]],
			]),
		) as Record<Axis, string>,
		strengths,
		priorities,
		unknown_barriers: axes.filter((k) => scores[k] === null && barrier(k)),
		data_focus: lte(D, 1) || B.includes('DATA'),
		axis_recommendations: Object.fromEntries(
			axes.map((k) => [
				k,
				scores[k] === null ? null : data.axes[k].rec[scores[k] <= 1 ? 0 : scores[k] === 2 ? 1 : 2],
			]),
		) as DiagnosticResult['axis_recommendations'],
		research_segment: a.company,
		experience: {method: model, outcome},
	};
}
export function sample(): Answers {
	const raw: Record<number, string | string[]> = {
		1: 'S2',
		2: ['DOC', 'CS'],
		3: ['SPEED', 'QUAL'],
		4: 'M3',
		5: 'D2',
		6: 'T2',
		7: 'O1',
		8: 'E1',
		9: 'P1',
		10: ['PILOT', 'ROI'],
	};

	return {
		...Object.fromEntries(
			Object.entries(raw).map(([k, v]) => [
				k,
				{ids: Array.isArray(v) ? v : [v], ...(k === '1' ? {method: 'HYB', outcome: 'MIX'} : {}), comment: ''},
			]),
		),
		company: {industry: 'MAN', size: 'N2'},
	} as Answers;
}
