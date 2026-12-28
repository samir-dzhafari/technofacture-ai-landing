import source from './questionnaire.json';
import type {Question} from './types';

// Only questionnaire copy is exported to browser code; scoring stays on the server.
export const questions: Question[] = source.questions;
export const company = source.company;
export const axisNames = {
	M: 'Управление внедрением',
	D: 'Готовность данных',
	T: 'Технологическая готовность',
	O: 'Эксплуатационная готовность',
	E: 'Экономическая эффективность',
	P: 'Глубина внедрения в процессы',
} as const;
export const DATA = {questions, company};
