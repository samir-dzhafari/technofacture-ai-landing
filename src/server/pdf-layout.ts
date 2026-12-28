import path from 'node:path';

export const ink = '#111111';
export const red = '#D51212';
export const muted = '#626262';
export const margin = 44;
export const width = 507.28;
export const bottom = 758;

export class ReportLayout {
	constructor(
		public doc: PDFKit.PDFDocument,
		private demo: boolean,
	) {
		doc.registerFont('Regular', path.join(process.cwd(), 'public/fonts/SuisseIntl-Regular-pdf.ttf'));
		doc.registerFont('SemiBold', path.join(process.cwd(), 'public/fonts/SuisseIntl-SemiBold-pdf.ttf'));
	}

	measure(value: string, w = width, size = 10, bold = false): number {
		return this.doc
			.font(bold ? 'SemiBold' : 'Regular')
			.fontSize(size)
			.heightOfString(value, {width: w, lineGap: 3});
	}

	text(
		value: string,
		x: number,
		y: number,
		w = width,
		size = 10,
		color = ink,
		bold = false,
		align: 'left' | 'center' | 'right' = 'left',
	): number {
		this.doc
			.font(bold ? 'SemiBold' : 'Regular')
			.fontSize(size)
			.fillColor(color)
			.text(value, x, y, {width: w, lineGap: 3, align});

		return y + this.measure(value, w, size, bold);
	}

	rule(y: number, x = margin, w = width) {
		this.doc
			.save()
			.strokeColor('#DDDDDD')
			.lineWidth(0.6)
			.moveTo(x, y)
			.lineTo(x + w, y)
			.stroke()
			.restore();
	}

	page(kicker: string, title: string) {
		this.doc.addPage();
		this.text('ТЕХНОФАКТУРА', margin, 28, 220, 10, ink, true);
		this.text('ИИ БЕЗ ИЛЛЮЗИЙ — 2027', 335, 29, 216, 8, muted);
		this.rule(52);
		this.text(kicker, margin, 76, width, 9, red, true);
		const end = this.text(title, margin, 99, width, 27, ink, true);

		return end + 22;
	}

	footers(version: string) {
		const range = this.doc.bufferedPageRange();
		for (let i = 0; i < range.count; i += 1) {
			this.doc.switchToPage(range.start + i);
			const previousBottom = this.doc.page.margins.bottom;
			this.doc.page.margins.bottom = 0;
			this.rule(787);
			this.text(
				this.demo ? 'Пример отчёта. Тестовые ответы.' : `Персональный отчёт · ${version}`,
				margin,
				799,
				440,
				8,
				muted,
			);
			this.text(`${i + 1} / ${range.count}`, 505, 799, 46, 8, muted);
			this.doc.page.margins.bottom = previousBottom;
		}
	}
}
