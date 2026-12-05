// Draws the result matrix, colour key and standings onto a canvas and downloads it as a PNG.
// The image always uses the light theme so that it reads the same wherever it is shared.
import { UNRESOLVED_COLOUR } from './colours';
import { COLUMNS, ROWS, places, type Section, type StandingRow, matrix } from './engine';

export interface ImageContent {
	group: string;
	names: string[];
	data: ReturnType<typeof matrix>;
	colours: Record<string, string>;
	table: StandingRow[];
}

const CELL = 15;
const PAD = 16;
const GAP = 28;
const SCALE = 2;
const font = (size: number, bold = false) =>
	`${bold ? 'bold ' : ''}${size}px Helvetica, Arial, sans-serif`;

type Axis = { section: Section }[];

/** first index and length of each section along an axis */
function sections(axis: Axis) {
	const found: { section: Section; start: number; length: number }[] = [];
	axis.forEach(({ section }, i) => {
		const last = found[found.length - 1];
		if (last?.section === section) last.length++;
		else found.push({ section, start: i, length: 1 });
	});
	return found;
}

export function drawImage({ group, names, data, colours, table }: ImageContent): HTMLCanvasElement {
	const canvas = document.createElement('canvas');
	const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;

	const widest = (texts: string[], size: number, bold = false) => {
		ctx.font = font(size, bold);
		return Math.ceil(Math.max(...texts.map((t) => ctx.measureText(t).width)));
	};
	const text = (
		value: string | number,
		x: number,
		y: number,
		{ size = 14, bold = false, align = 'left' as CanvasTextAlign, maxWidth = undefined as number | undefined } = {}
	) => {
		ctx.font = font(size, bold);
		ctx.textAlign = align;
		ctx.textBaseline = 'middle';
		ctx.fillStyle = 'black';
		ctx.fillText(String(value), x, y, maxWidth);
	};
	const fill = (colour: string, x: number, y: number, w: number, h: number) => {
		ctx.fillStyle = colour;
		ctx.fillRect(x, y, w, h);
	};

	// ---- measure ----
	const title = group.trim() ? `Group ${group.trim()}` : '';
	const top = PAD + (title ? 32 : 0);

	const sideWidth = 24;
	const goalA = Math.max(20, widest([names[1]], 11) + 8);
	const goalB = Math.max(20, widest([`${names[2]} || ${names[0]}`, names[3]], 11) + 8);
	const gridX = PAD + sideWidth + goalA + goalB;
	const gridY = top + 24 + 22 + 2 * 14;
	const gridWidth = COLUMNS.length * CELL;
	const gridBottom = gridY + ROWS.length * CELL;

	const legend = data.legend.map((o) => ({ colour: colours[o.code], places: places(o, names) }));
	const errorLabel = 'Error (3 or more teams level)';
	const swatch = 24;
	const firstWidth = widest(['1st place', ...legend.map((l) => l.places[0])], 14, true) + 16;
	const secondWidth = widest(['2nd place', ...legend.map((l) => l.places[1])], 14, true) + 16;
	const legendWidth = Math.max(
		swatch + firstWidth + secondWidth,
		data.hasUnresolved ? swatch + widest([errorLabel], 14) + 16 : 0
	);

	const headings = ['Position', 'Team', 'Pld', 'W', 'D', 'L', 'GF', 'GA', 'GD', 'Pts'];
	const rows = table.map((r, i) => [
		i + 1,
		names[r.team],
		r.pld,
		r.w,
		r.d,
		r.l,
		r.gf,
		r.ga,
		r.gd,
		r.pts
	]);
	const columnWidths = headings.map(
		(h, c) => Math.max(widest([h], 14, true), widest(rows.map((r) => String(r[c])), 14)) + 14
	);
	const tableWidth = columnWidths.reduce((a, b) => a + b, 0);

	const sideX = gridX + gridWidth + GAP;
	const legendRows = legend.length + (data.hasUnresolved ? 1 : 0);
	const legendBottom = top + 24 + 22 + legendRows * 20;
	const tableTop = legendBottom + 24;
	const tableBottom = tableTop + 24 + 22 + rows.length * 20;

	const width = sideX + Math.max(legendWidth, tableWidth) + PAD;
	const height = Math.max(gridBottom, tableBottom) + PAD;

	// resizing resets the context, so this has to happen before any drawing
	canvas.width = width * SCALE;
	canvas.height = height * SCALE;
	ctx.scale(SCALE, SCALE);
	fill('white', 0, 0, width, height);

	if (title) text(title, PAD, PAD + 12, { size: 22, bold: true });

	// ---- matrix ----
	text('Result matrix', PAD, top + 10, { size: 15, bold: true });

	const axisY1 = gridY - 21;
	const axisY2 = gridY - 7;
	text(names[3], gridX - 4, axisY1, { size: 11, align: 'right' });
	text(names[1], PAD + sideWidth + goalA - 4, axisY2, { size: 11, align: 'right' });
	text(`${names[2]} || ${names[0]}`, gridX - 4, axisY2, { size: 11, align: 'right' });

	const columnTitle = { homeWin: `${names[3]} Win`, draw: 'Draw', awayWin: `${names[0]} Win` };
	for (const { section, start, length } of sections(COLUMNS)) {
		text(columnTitle[section], gridX + (start + length / 2) * CELL, gridY - 39, {
			size: 15,
			align: 'center',
			maxWidth: length * CELL - 4
		});
	}
	COLUMNS.forEach(({ score }, c) => {
		const x = gridX + (c + 0.5) * CELL;
		text(score[0], x, axisY1, { size: 11, align: 'center' });
		text(score[1], x, axisY2, { size: 11, align: 'center' });
	});

	const rowTitle = { homeWin: `${names[1]} Win`, draw: 'Draw', awayWin: `${names[2]} Win` };
	for (const { section, start, length } of sections(ROWS)) {
		ctx.save();
		ctx.translate(PAD + sideWidth / 2, gridY + (start + length / 2) * CELL);
		ctx.rotate(-Math.PI / 2);
		text(rowTitle[section], 0, 0, { size: 15, align: 'center', maxWidth: length * CELL - 4 });
		ctx.restore();
	}

	ctx.lineWidth = 1;
	ctx.strokeStyle = '#00000060';
	ROWS.forEach(({ score }, r) => {
		const y = gridY + r * CELL;
		text(score[0], PAD + sideWidth + goalA / 2, y + CELL / 2, { size: 11, align: 'center' });
		text(score[1], gridX - goalB / 2, y + CELL / 2, { size: 11, align: 'center' });
		data.grid[r].forEach((cell, c) => {
			const x = gridX + c * CELL;
			fill(cell ? colours[cell.code] : UNRESOLVED_COLOUR, x, y, CELL, CELL);
			ctx.strokeRect(x + 0.5, y + 0.5, CELL - 1, CELL - 1);
		});
	});

	// thick lines between the win / draw / win sections
	for (const { start } of sections(COLUMNS)) {
		fill('black', gridX + start * CELL - 1.5, gridY - 28, 3, gridBottom - gridY + 28);
	}
	for (const { start } of sections(ROWS).slice(1)) {
		fill('black', PAD, gridY + start * CELL - 1.5, gridX + gridWidth - PAD, 3);
	}

	// ---- colour key ----
	text('Outcome colours', sideX, top + 10, { size: 15, bold: true });
	let y = top + 24;
	text('1st place', sideX + swatch + 8, y + 11, { bold: true });
	text('2nd place', sideX + swatch + firstWidth + 8, y + 11, { bold: true });
	y += 22;
	const swatchBox = (colour: string) => {
		fill(colour, sideX, y, swatch, 20);
		ctx.strokeStyle = 'black';
		ctx.strokeRect(sideX + 0.5, y + 0.5, swatch - 1, 19);
	};
	for (const entry of legend) {
		swatchBox(entry.colour);
		text(entry.places[0], sideX + swatch + 8, y + 10);
		text(entry.places[1], sideX + swatch + firstWidth + 8, y + 10);
		y += 20;
	}
	if (data.hasUnresolved) {
		swatchBox(UNRESOLVED_COLOUR);
		text(errorLabel, sideX + swatch + 8, y + 10);
	}

	// ---- standings ----
	text('Current group standings', sideX, tableTop + 10, { size: 15, bold: true });
	const headerY = tableTop + 24;
	fill('#dde2e7', sideX, headerY, tableWidth, 22);
	const tableRow = (values: (string | number)[], rowY: number, bold: boolean) => {
		let x = sideX;
		values.forEach((value, c) => {
			// team names are left aligned, everything else right aligned
			if (c === 1) text(value, x + 7, rowY, { bold });
			else text(value, x + columnWidths[c] - 7, rowY, { bold, align: 'right' });
			x += columnWidths[c];
		});
	};
	tableRow(headings, headerY + 11, true);
	rows.forEach((row, i) => {
		const rowY = headerY + 22 + i * 20;
		const { status } = table[i];
		if (status) fill(status === 'advancement' ? '#ccffcc' : '#ffcccc', sideX, rowY, tableWidth, 20);
		tableRow(row, rowY + 10, false);
	});
	fill('black', sideX, headerY + 22, tableWidth, 1);
	fill('#00a933', sideX, headerY + 22 + 2 * 20 - 1, tableWidth, 2);
	ctx.strokeStyle = 'black';
	ctx.strokeRect(sideX + 0.5, headerY + 0.5, tableWidth - 1, 22 + rows.length * 20 - 1);

	return canvas;
}

export function saveAsPng(content: ImageContent) {
	const group = content.group.trim().replace(/[^\p{L}\p{N} _-]/gu, '');
	const filename = group ? `Group ${group} matrix.png` : 'Group matrix.png';
	drawImage(content).toBlob((blob) => {
		if (!blob) {
			alert('Could not create the image');
			return;
		}
		const url = URL.createObjectURL(blob);
		const link = document.createElement('a');
		link.href = url;
		link.download = filename;
		document.body.appendChild(link);
		link.click();
		link.remove();
		// give the browser time to start the download before releasing the blob
		setTimeout(() => URL.revokeObjectURL(url), 10000);
	}, 'image/png');
}
