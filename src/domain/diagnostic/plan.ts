import type {DiagnosticResult} from './types';

export function plan(result: DiagnosticResult) {
	const first = result.priorities[0];

	return [
		{
			period: '0–30 дней',
			action: first
				? (result.axis_recommendations[first]?.action ?? result.profile.action)
				: result.profile.action,
		},
		{
			period: '31–60 дней',
			action: 'Проведите одно улучшение, назначьте ответственного и зафиксируйте метрики до и после.',
		},
		{
			period: '61–90 дней',
			action: 'Сравните результаты с исходными показателями, оцените риски и примите решение о развитии.',
		},
	];
}
