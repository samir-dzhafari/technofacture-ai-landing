import PDFDocument from 'pdfkit';

import {publicAxisMeaning} from '../domain/diagnostic/copy';
import {axes} from '../domain/diagnostic/engine';
import {plan} from '../domain/diagnostic/plan';
import {axisNames, company, questions} from '../domain/diagnostic/questionnaire';
import type {DiagnosticResult} from '../domain/diagnostic/types';
import {recordEvent} from './analytics';
import type {Snapshot} from './contracts';
import {getSnapshot} from './diagnostic';
import {bottom, ink, margin, muted, red, ReportLayout, width} from './pdf-layout';
import {transaction} from './store';

export {plan} from '../domain/diagnostic/plan';
export const PDF_TEMPLATE_VERSION = 'tf-ai-report-v7';

function radar(layout: ReportLayout, result: DiagnosticResult, cy: number) {
	const {doc} = layout,
		cx = 181,
		radius = 96;
	const point = (index: number, scale: number) => {
		const angle = -Math.PI / 2 + (index * Math.PI) / 3;

		return {x: cx + Math.cos(angle) * radius * scale, y: cy + Math.sin(angle) * radius * scale};
	};
	doc.save().lineWidth(0.6).strokeColor('#D6D6D6');
	for (let ring = 1; ring <= 4; ring += 1) {
		axes.forEach((axis, index) => {
			const p = point(index, ring / 4);

			if (index === 0) doc.moveTo(p.x, p.y);
			else doc.lineTo(p.x, p.y);
		});
		doc.closePath().stroke();
	}
	axes.forEach((axis, index) => {
		const p = point(index, 1);
		doc.moveTo(cx, cy).lineTo(p.x, p.y).stroke();
	});
	const allKnown = axes.every((axis) => result.scores[axis] !== null);

	// Unknown values use the center as a visual anchor; stored scores remain null.
	axes.forEach((axis, index) => {
		const p = point(index, (result.scores[axis] ?? 0) / 4);

		if (index === 0) doc.moveTo(p.x, p.y);
		else doc.lineTo(p.x, p.y);
	});
	doc.closePath().fillOpacity(0.1).fill(red).fillOpacity(1);
	axes.forEach((axis, index) => {
		const nextIndex = (index + 1) % axes.length;
		const next = axes[nextIndex];
		const following = axes[(nextIndex + 1) % axes.length];

		if (!next || !following) return;
		const score = result.scores[axis];

		if (score === null && result.scores[next] !== null && result.scores[following] === null) return;
		const p = point(index, (score ?? 0) / 4);
		const q = point(nextIndex, (result.scores[next] ?? 0) / 4);

		if (p.x === q.x && p.y === q.y) return;
		doc.save().strokeColor(red).lineWidth(1.7);

		if (score === null || result.scores[next] === null) doc.dash(2.5, {space: 2});
		doc.moveTo(p.x, p.y).lineTo(q.x, q.y).stroke().restore();
	});

	if (!allKnown) doc.circle(cx, cy, 2.5).fillAndStroke('#FFFFFF', red);
	axes.forEach((axis, index) => {
		if (result.scores[axis] === null) return;
		const p = point(index, (result.scores[axis] ?? 0) / 4);
		doc.circle(p.x, p.y, 2.7).fill(red);
	});
	doc.restore();
	const labels = ['Управление', 'Данные', 'Технологии', 'Эксплуатация', 'Экономика', 'Процессы'];
	labels.forEach((label, index) => {
		const axis = axes[index];

		if (!axis) return;
		const p = point(index, index === 0 || index === 3 ? 1.25 : 1.16);
		const align = index === 0 || index === 3 ? 'center' : index < 3 ? 'left' : 'right';
		const x = align === 'center' ? p.x - 45 : align === 'left' ? p.x : p.x - 90;
		layout.text(label, x, p.y - 5, 90, 8, muted, false, align);

		if (result.scores[axis] === null) layout.text('Нет оценки', x, p.y + 6, 90, 7, muted, false, align);
	});
	layout.text(
		allKnown
			? 'Чем дальше точка от центра, тем устойчивее практика.'
			: 'Красный пунктир проходит через центр там, где оценки нет.',
		margin,
		cy + 151,
		277,
		8,
		muted,
	);
	let y = cy - 122;
	for (const axis of axes) {
		layout.text(axisNames[axis], 336, y, 215, 9, ink, true);
		y = layout.text(result.status_labels[axis], 336, y + 15, 215, 9, muted) + 14;
	}
}
function intro(layout: ReportLayout, snapshot: Snapshot) {
	const {result} = snapshot;
	let y = layout.page(
		result.confidence === 'preliminary' ? 'ПРЕДВАРИТЕЛЬНЫЙ РЕЗУЛЬТАТ' : 'ВАШ ПРОФИЛЬ',
		result.profile.name,
	);
	y = layout.text(result.profile.slogan, margin, y, width, 16, ink, true) + 14;
	y = layout.text(result.profile.description, margin, y, width, 11) + 12;
	y = layout.text(result.reason, margin, y, width, 10, muted) + 20;
	layout.rule(y);
	y += 20;
	layout.text('Карта готовности к ИИ', margin, y, width, 18, ink, true);
	radar(layout, result, Math.max(y + 175, 490));
	layout.text(`Методика ${result.rule_version} · ${snapshot.createdAt.slice(0, 10)}`, margin, 749, width, 8, muted);
}
function actions(layout: ReportLayout, result: DiagnosticResult) {
	let y = layout.page('ПРИОРИТЕТЫ', 'Что сделать сначала');
	y = layout.text('Сильные стороны', margin, y, width, 15, ink, true) + 8;
	y =
		layout.text(
			result.strengths.length
				? result.strengths.map((axis) => `${axisNames[axis]}: ${result.status_labels[axis]}`).join('\n')
				: 'В ответах пока недостаточно оснований, чтобы выделить сильные стороны.',
			margin,
			y,
			width,
			10,
		) + 16;
	y = layout.text('Ваши приоритеты', margin, y, width, 15, ink, true) + 8;
	for (const [index, axis] of result.priorities.entries()) {
		y =
			layout.text(`${String(index + 1).padStart(2, '0')}  ${axisNames[axis]}`, margin, y, width, 11, ink, true) +
			4;
		y = layout.text(result.axis_recommendations[axis]?.action ?? 'Уточните информацию.', margin, y, width, 10) + 12;
	}

	if (result.unknown_barriers.length)
		y =
			layout.text(
				`Требуют уточнения: ${result.unknown_barriers.map((axis) => axisNames[axis]).join(', ')}.`,
				margin,
				y,
				width,
				10,
				muted,
			) + 10;

	if (result.data_focus)
		y =
			layout.text(
				'Данным нужно внимание. Проверьте их качество, доступность и права на использование.',
				margin,
				y,
				width,
				10,
				red,
			) + 16;

	if (y + 220 > bottom) y = layout.page('ПЛАН ДЕЙСТВИЙ', 'Следующие 90 дней');
	else {
		layout.rule(y);
		y += 20;
		y = layout.text('План на 90 дней', margin, y, width, 19, ink, true) + 14;
	}
	for (const phase of plan(result)) {
		layout.text(phase.period, margin, y, 110, 11, red, true);
		const h = layout.measure(phase.action, width - 130, 10);
		layout.text(phase.action, margin + 130, y, width - 130, 10);
		y += Math.max(h, 18) + 18;
	}
}
function directions(layout: ReportLayout, result: DiagnosticResult) {
	let y = layout.page('РАСШИФРОВКА', 'Шесть направлений');
	const gap = 26,
		column = (width - gap) / 2;
	for (let index = 0; index < axes.length; index += 2) {
		const pair = axes.slice(index, index + 2);
		const heights = pair.map((axis) => {
			const rec = result.axis_recommendations[axis];

			return (
				layout.measure(axisNames[axis], column, 13, true) +
				layout.measure(result.status_labels[axis], column, 9) +
				20 +
				(rec
					? [publicAxisMeaning(result, axis) ?? rec.meaning, rec.action, rec.watch].reduce(
							(sum, text) => sum + layout.measure(text, column, 9.5) + 5,
							0,
						)
					: layout.measure('Уточните ответ, чтобы получить рекомендацию по этому направлению.', column, 9.5) +
						5)
			);
		});
		const rowHeight = Math.max(...heights) + 16;

		if (y + rowHeight > bottom) y = layout.page('РАСШИФРОВКА · ПРОДОЛЖЕНИЕ', 'Шесть направлений');
		pair.forEach((axis, col) => {
			const x = margin + col * (column + gap);
			let pos = y;
			layout.rule(pos, x, column);
			pos += 12;
			pos = layout.text(axisNames[axis], x, pos, column, 13, ink, true) + 5;
			pos = layout.text(result.status_labels[axis], x, pos, column, 9, red) + 12;
			const rec = result.axis_recommendations[axis];
			for (const text of rec
				? [publicAxisMeaning(result, axis) ?? rec.meaning, rec.action, rec.watch]
				: ['Уточните ответ, чтобы получить рекомендацию по этому направлению.'])
				pos = layout.text(text, x, pos, column, 9.5) + 5;
		});
		y += rowHeight;
	}
}
function context(layout: ReportLayout, snapshot: Snapshot) {
	let y = layout.page('АНКЕТА', 'Ваши ответы');
	const block = (title: string, value: string, comment = false) => {
		const text = comment ? value.replace(/\s+/g, ' ').trim() : value;
		const need = layout.measure(title, width, 11, true) + layout.measure(text, width, 10) + 22;

		if (y + need > bottom) y = layout.page('ВАШИ ОТВЕТЫ · ПРОДОЛЖЕНИЕ', 'Контекст диагностики');
		y = layout.text(title, margin, y, width, 11, comment ? muted : ink, true) + 5;
		y = layout.text(text, margin, y, width, 10, comment ? muted : ink) + 17;
	};
	for (const key of ['industry', 'size'] as const)
		block(
			company[key].label,
			company[key].options.find((option) => option.id === snapshot.answers.company[key])?.label ?? 'Не указано',
		);
	for (const question of questions.filter((item) => [1, 2, 3, 10].includes(item.id))) {
		const answer = snapshot.answers[question.id];
		let value = question.options
			.filter((option) => answer?.ids.includes(option.id))
			.map((option) => option.label)
			.join('; ');

		if (question.experience && answer?.method)
			value += `\nСпособ: ${question.experience.methods.find((option) => option.id === answer.method)?.label ?? ''}. Опыт: ${question.experience.outcomes.find((option) => option.id === answer.outcome)?.label ?? ''}.`;
		block(question.title, value);

		if (answer?.comment) block(`Ваш комментарий · вопрос ${question.id}`, answer.comment, true);
	}
	block('Следующий шаг', snapshot.result.profile.action);
	block(
		'Как читать этот отчёт',
		'Мы опираемся на ваши ответы. Сравнение с другими компаниями добавим, когда соберём достаточно анкет.',
	);
}
export function renderPdf(snapshot: Snapshot, {demo = false}: {demo?: boolean} = {}): Promise<Buffer> {
	return new Promise((resolve, reject) => {
		const doc = new PDFDocument({
			size: 'A4',
			margin,
			bufferPages: true,
			autoFirstPage: false,
			info: {Title: 'ИИ без иллюзий — персональный отчёт', Author: 'Технофактура'},
		});
		const chunks: Buffer[] = [];
		doc.on('data', (chunk: Buffer) => chunks.push(chunk));
		doc.on('end', () => resolve(Buffer.concat(chunks)));
		doc.on('error', reject);
		const layout = new ReportLayout(doc, demo);
		intro(layout, snapshot);
		actions(layout, snapshot.result);
		directions(layout, snapshot.result);
		context(layout, snapshot);
		layout.footers(snapshot.result.rule_version);
		doc.end();
	});
}
export async function getPdf(owner: string, snapshotId?: string): Promise<Buffer> {
	const snapshot = await getSnapshot(owner, snapshotId);
	const result = await transaction(async (store) => {
		const current = await store.get<Snapshot>('snapshot', snapshot.id);

		if (!current || current.owner !== owner) throw new Error('Snapshot not found');

		if (current.pdf && current.pdfTemplateVersion === PDF_TEMPLATE_VERSION)
			return {pdf: Buffer.from(current.pdf, 'base64'), created: false};
		const pdf = await renderPdf(current);
		await store.put('snapshot', current.id, owner, {
			...current,
			pdf: pdf.toString('base64'),
			pdfTemplateVersion: PDF_TEMPLATE_VERSION,
		});

		return {pdf, created: true};
	});

	if (result.created) await recordEvent(owner, {event: 'pdf_ready'});

	return result.pdf;
}
