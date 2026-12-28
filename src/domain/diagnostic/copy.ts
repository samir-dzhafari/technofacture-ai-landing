import type {Axis, DiagnosticResult} from './types';

const meanings: Partial<Record<Axis, Record<number, string>>> = {
	M: {
		0: 'Инициативы по внедрению ИИ пока не координируются.',
		1: 'Сотрудники и отделы сами запускают ИИ-проекты. Общей координации пока нет.',
	},
	T: {
		0: 'ИИ пока не используется.',
		1: 'Отдельные ИИ-инструменты используются без связи с системами компании.',
		3: 'ИИ-решения связаны с частью систем компании.',
		4: 'Есть общая среда, в которой можно запускать новые ИИ-решения.',
	},
	O: {
		3: 'Настроен контроль работы ИИ: мониторинг, доступы и реакция на сбои.',
		4: 'Компания управляет качеством, безопасностью и рисками ИИ на всех этапах.',
	},
	E: {
		3: 'Компания сравнивает затраты на ИИ с полученным результатом.',
		4: 'Компания сравнивает затраты на ИИ с полученным результатом и учитывает его при решениях о дальнейших вложениях.',
	},
	P: {
		3: 'ИИ выполняет часть операций, сотрудники контролируют результат.',
		4: 'Отдельные бизнес-процессы перестроены с применением ИИ.',
	},
};

// Presentation copy only; reference recommendations and stored snapshots stay unchanged.
export function publicAxisMeaning(result: DiagnosticResult, axis: Axis): string | undefined {
	const meaning = result.axis_recommendations[axis]?.meaning;
	const score = result.scores[axis];

	if (!meaning || score === null || !/\b[MDTOEP][0-4]\b/.test(meaning)) return meaning;

	return meanings[axis]?.[score] ?? meaning;
}
