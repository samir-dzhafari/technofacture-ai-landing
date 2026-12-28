import {spawnSync} from 'node:child_process';
import {mkdir, mkdtemp, readFile, rm} from 'node:fs/promises';
import path from 'node:path';

const files = process.argv.slice(2);

if (!files.length) throw new Error('Pass generated diagnostic report PDF paths');
await mkdir('tmp/pdfs', {recursive: true});
function command(name, args) {
	const result = spawnSync(name, args, {encoding: 'utf8'});

	if (result.error || result.status !== 0)
		throw new Error(`${name} failed; install Poppler to run PDF visual checks`);
}
function pgm(buffer) {
	let cursor = 0;
	function token() {
		while (cursor < buffer.length) {
			if (buffer[cursor] === 35) {
				while (buffer[cursor] !== 10 && cursor < buffer.length) cursor++;
			} else if (buffer[cursor] <= 32) cursor++;
			else break;
		}
		const start = cursor;
		while (cursor < buffer.length && buffer[cursor] > 32) cursor++;

		return buffer.toString('ascii', start, cursor);
	}

	if (token() !== 'P5') throw new Error('Expected grayscale PGM');
	const width = Number(token()),
		height = Number(token()),
		max = Number(token());

	if (max !== 255) throw new Error('Expected 8-bit PGM');

	if (buffer[cursor] === 13 && buffer[cursor + 1] === 10) cursor += 2;
	else cursor++;

	return {width, height, pixels: buffer.subarray(cursor)};
}
let totalPages = 0;
for (const file of files) {
	const temp = await mkdtemp(path.join('tmp/pdfs/', 'visual-'));
	const bbox = path.join(temp, 'text.html');
	command('pdftotext', ['-bbox', file, bbox]);
	const html = await readFile(bbox, 'utf8');
	const pages = [...html.matchAll(/<page width="([\d.]+)" height="([\d.]+)">([\s\S]*?)<\/page>/g)];

	if (!pages.length) throw new Error('PDF has no extractable pages');
	for (const [index, page] of pages.entries()) {
		const prefix = path.join(temp, `page-${index + 1}`);
		command('pdftoppm', [
			'-f',
			String(index + 1),
			'-l',
			String(index + 1),
			'-singlefile',
			'-r',
			'72',
			'-gray',
			file,
			prefix,
		]);
		const image = pgm(await readFile(`${prefix}.pgm`));
		const scaleX = image.width / Number(page[1]),
			scaleY = image.height / Number(page[2]);
		const words = [
			...page[3].matchAll(
				/<word xMin="([\d.-]+)" yMin="([\d.-]+)" xMax="([\d.-]+)" yMax="([\d.-]+)">([\s\S]*?)<\/word>/g,
			),
		];
		let visible = 0,
			total = 0;
		for (const word of words) {
			const [left, top, right, bottom] = word.slice(1, 5).map(Number);

			if (left < -0.5 || top < -0.5 || right > Number(page[1]) + 0.5 || bottom > Number(page[2]) + 0.5)
				throw new Error(`Text crosses page bounds on page ${index + 1}`);

			if (!/[А-Яа-яЁё]{3,}/u.test(word[5])) continue;
			total++;
			let min = 255,
				max = 0;
			for (
				let y = Math.max(0, Math.floor(top * scaleY) - 1);
				y < Math.min(image.height, Math.ceil(bottom * scaleY) + 1);
				y++
			) {
				for (
					let x = Math.max(0, Math.floor(left * scaleX) - 1);
					x < Math.min(image.width, Math.ceil(right * scaleX) + 1);
					x++
				) {
					const value = image.pixels[y * image.width + x];
					min = Math.min(min, value);
					max = Math.max(max, value);
				}
			}

			if (max - min >= 24) visible++;
		}

		if (total < 10 || visible / total < 0.9)
			throw new Error(
				`PDF paint check failed on page ${index + 1}: ${visible}/${total} Cyrillic words visible. Debug artifacts: ${temp}`,
			);
	}
	totalPages += pages.length;
	console.log(`Verified ${path.basename(file)}: ${pages.length} pages`);
	await rm(temp, {recursive: true});
}
console.log(`PDF raster visibility passed: ${files.length} reports, ${totalPages} pages`);
