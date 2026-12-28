import {useId} from 'react';

import styles from './radar.module.scss';

import {axisNames} from '@/domain/diagnostic/questionnaire';
import type {Axis, DiagnosticResult} from '@/domain/diagnostic/types';

const axes: Axis[] = ['M', 'D', 'T', 'O', 'E', 'P'];
const labels: Record<Axis, string> = {
	M: 'Управление',
	D: 'Данные',
	T: 'Технологии',
	O: 'Эксплуатация',
	E: 'Экономика',
	P: 'Процессы',
};
function point(index: number, radius: number) {
	const angle = ((-90 + index * 60) * Math.PI) / 180;

	return {x: 320 + Math.cos(angle) * radius, y: 250 + Math.sin(angle) * radius};
}
function polygon(radius: number) {
	return axes
		.map((_, index) => {
			const p = point(index, radius);

			return `${p.x},${p.y}`;
		})
		.join(' ');
}
export default function Radar({result}: {result: DiagnosticResult}) {
	const titleId = useId();
	const descriptionId = useId();
	const points = axes.map((axis, index) =>
		result.scores[axis] === null ? null : point(index, (result.scores[axis] ?? 0) * 40),
	);
	const contourPoints = points.map((p) => p ?? {x: 320, y: 250});
	const complete = points.every((p) => p !== null);
	const unknownAxes = axes.filter((axis) => result.scores[axis] === null);

	return (
		<div className={styles.layout}>
			<figure className={styles.figure}>
				{!complete && (
					<div className={styles.incomplete}>
						<strong>Профиль пока неполный</strong>
						<span>Нет оценки: {unknownAxes.map((axis) => labels[axis].toLowerCase()).join(', ')}.</span>
					</div>
				)}
				<svg
					aria-labelledby={`${titleId} ${descriptionId}`}
					role="img"
					viewBox="0 0 640 500"
				>
					<title id={titleId}>Карта шести направлений внедрения ИИ</title>
					<desc id={descriptionId}>
						{axes.map((axis) => `${axisNames[axis]}: ${result.status_labels[axis]}`).join('; ')}. Чем дальше
						от центра, тем устойчивее описанные практики. Для направлений без оценки контур проходит через
						центр красным пунктиром. Рядом с ними указано «Нет оценки».
					</desc>
					{[40, 80, 120, 160].map((radius) => (
						<polygon
							className={styles.grid}
							key={radius}
							points={polygon(radius)}
						/>
					))}
					{axes.map((axis, index) => {
						const edge = point(index, 160);

						return (
							<line
								className={styles.spoke}
								key={axis}
								x1={320}
								x2={edge.x}
								y1={250}
								y2={edge.y}
							/>
						);
					})}
					<polygon
						className={complete ? styles.area : styles.incompleteArea}
						points={contourPoints.map((p) => `${p.x},${p.y}`).join(' ')}
					/>
					{!complete &&
						contourPoints.map((p, index) => {
							const nextIndex = (index + 1) % axes.length;
							const next = contourPoints[nextIndex];

							if (!next) return null;

							// An isolated point has two identical center edges; draw only one.
							if (!points[index] && points[nextIndex] && !points[(nextIndex + 1) % axes.length])
								return null;

							if (p.x === next.x && p.y === next.y) return null;
							const unknown = !points[index] || !points[nextIndex];

							return (
								<line
									className={unknown ? styles.gapSegment : styles.segment}
									data-unknown={unknown}
									key={axes[index]}
									x1={p.x}
									x2={next.x}
									y1={p.y}
									y2={next.y}
								/>
							);
						})}
					{!complete && (
						<circle
							className={styles.unknownPoint}
							cx={320}
							cy={250}
							r={4}
						/>
					)}
					{axes.map((axis, index) => {
						const p = points[index];
						const label = point(index, 211);

						return (
							<g key={axis}>
								{p ? (
									<circle
										className={styles.point}
										cx={p.x}
										cy={p.y}
										r={5}
									/>
								) : null}
								<text
									className={styles.label}
									dominantBaseline="middle"
									textAnchor={index === 0 || index === 3 ? 'middle' : index < 3 ? 'start' : 'end'}
									x={label.x}
									y={label.y}
								>
									{labels[axis]}
									{!p && (
										<tspan
											className={styles.unknownLabel}
											dy="23"
											x={label.x}
										>
											Нет оценки
										</tspan>
									)}
								</text>
							</g>
						);
					})}
				</svg>
				<figcaption className={styles.caption}>
					Чем дальше точка от центра, тем устойчивее практика.
					{!complete && ' Красный пунктир проходит через центр там, где оценки нет.'}
				</figcaption>
			</figure>
			<dl className={styles.statuses}>
				{axes.map((axis, index) => (
					<div key={axis}>
						<dt>
							<span className={styles.marker}>{String(index + 1).padStart(2, '0')}</span>
							{axisNames[axis]}
						</dt>
						<dd>{result.status_labels[axis]}</dd>
					</div>
				))}
			</dl>
		</div>
	);
}
