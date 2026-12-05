// Group stage outcome matrix for a 4 team round robin.
// Port of the "Tables", "Calculations_4" and "Matrix_4" tabs of the 4CC matrix spreadsheet.
// Teams are referred to by pot index throughout: 0 = pot 1 ... 3 = pot 4.

/** [home, away] pot indices, in the order the matches are played */
export const FIXTURES = [
	[0, 2],
	[1, 3],
	[0, 1],
	[2, 3],
	[1, 2],
	[3, 0]
] as const;

export type Score = [home: number, away: number];

export interface Row {
	team: number;
	pld: number;
	w: number;
	d: number;
	l: number;
	gf: number;
	ga: number;
	gd: number;
	pts: number;
}

export interface Outcome {
	/** the spreadsheet's result code, used to look up colours */
	code: string;
	first: number[];
	second: number[];
	type: 'decided' | 'playoffForSeed' | 'playoffForSecond';
}

/** scores[i] is the result of FIXTURES[i] */
function tally(scores: Score[]): Row[] {
	const rows: Row[] = [0, 1, 2, 3].map((team) => ({
		team,
		pld: 0,
		w: 0,
		d: 0,
		l: 0,
		gf: 0,
		ga: 0,
		gd: 0,
		pts: 0
	}));
	scores.forEach(([homeGoals, awayGoals], i) => {
		const [home, away] = FIXTURES[i];
		for (const [team, gf, ga] of [
			[home, homeGoals, awayGoals],
			[away, awayGoals, homeGoals]
		]) {
			const row = rows[team];
			row.pld++;
			row.gf += gf;
			row.ga += ga;
			row.gd = row.gf - row.ga;
			if (gf > ga) row.w++;
			else if (gf === ga) row.d++;
			else row.l++;
			row.pts = 3 * row.w + row.d;
		}
	});
	return rows;
}

const compareRecords = (a: Row, b: Row) => b.pts - a.pts || b.gd - a.gd || b.gf - a.gf;

/** true if `team` lost its played match against `other` */
function lostTo(scores: Score[], team: number, other: number): boolean {
	return scores.some(([h, a], i) => {
		const [home, away] = FIXTURES[i];
		return (home === team && away === other && h < a) || (home === other && away === team && a < h);
	});
}

/**
 * Position of each team (index = pot) by points, goal difference, goals scored,
 * then head to head. Level teams share a position.
 * `unresolved` is set when 3 or more teams are level on points, GD and GF,
 * which the spreadsheet does not attempt to separate.
 */
function rank(rows: Row[], scores: Score[]) {
	let unresolved = false;
	const positions = rows.map((row) => {
		const position = 1 + rows.filter((other) => compareRecords(other, row) < 0).length;
		const level = rows.filter((other) => compareRecords(other, row) === 0);
		if (level.length === 1) return position;
		if (level.length > 2) {
			unresolved = true;
			return position;
		}
		const other = level.find((o) => o !== row) as Row;
		return lostTo(scores, row.team, other.team) ? position + 1 : position;
	});
	return { positions, unresolved };
}

// The spreadsheet numbers the teams 1-4 in this order: match 5 home, match 5 away,
// match 6 home, match 6 away. Tied teams are listed in the same order.
const TIE_ORDER = [1, 2, 3, 0];
const digits = (teams: number[]) => teams.map((t) => TIE_ORDER.indexOf(t) + 1).join('');

/** Final outcome once all six results are known, or null if it can't be determined */
export function outcome(scores: Score[]): Outcome | null {
	const { positions, unresolved } = rank(tally(scores), scores);
	if (unresolved) return null;
	const first = TIE_ORDER.filter((t) => positions[t] === 1);
	const second = TIE_ORDER.filter((t) => positions[t] === 2);
	if (first.length === 2) {
		return { code: digits(first) + '0', first, second: [], type: 'playoffForSeed' };
	}
	if (first.length !== 1 || second.length === 0) return null;
	return {
		code: digits(first) + digits(second),
		first,
		second,
		type: second.length === 1 ? 'decided' : 'playoffForSecond'
	};
}

/** text for the "1st place" and "2nd place" columns of the colour key */
export function places(o: Outcome, names: string[]): [string, string] {
	const first = o.first.map((t) => names[t]);
	const second = o.second.map((t) => names[t]);
	if (o.type === 'playoffForSeed') return [first.join(' & '), '<playoff'];
	if (o.type === 'playoffForSecond') return [`${first[0]} & playoff>`, second.join(' & ')];
	return [first[0], second[0]];
}

export interface StandingRow extends Row {
	status: 'advancement' | 'elimination' | '';
}

/** Table after the first four matches. Remaining ties are listed alphabetically. */
export function standings(results: Score[], names: string[]): StandingRow[] {
	const rows = tally(results);
	const { positions } = rank(rows, results);
	const sorted = [...rows].sort(
		(a, b) =>
			positions[a.team] - positions[b.team] || names[a.team].localeCompare(names[b.team], 'en')
	);
	const maxPoints = (r: Row) => r.pts + (3 - r.pld) * 3;
	return sorted.map((row, i) => {
		let status: StandingRow['status'] = '';
		if (i < 2 && row.pts > maxPoints(sorted[2]) && row.pts > maxPoints(sorted[3])) {
			status = 'advancement';
		} else if (i >= 2 && maxPoints(row) < sorted[1].pts) {
			status = 'elimination';
		}
		return { ...row, status };
	});
}

export type Section = 'homeWin' | 'draw' | 'awayWin';

/** All scorelines from 0-0 to 5-5, grouped and ordered as on the spreadsheet axes */
function scorelines() {
	const all: Score[] = [];
	for (let h = 0; h <= 5; h++) for (let a = 0; a <= 5; a++) all.push([h, a]);
	return {
		home: all.filter(([h, a]) => h > a),
		draw: all.filter(([h, a]) => h === a),
		away: all.filter(([h, a]) => h < a)
	};
}

const margin = ([h, a]: Score) => Math.abs(h - a);
const lines = scorelines();

/** Columns: match 6 (pot 4 v pot 1) */
export const COLUMNS: { score: Score; section: Section }[] = [
	...[...lines.home]
		.sort((x, y) => margin(x) - margin(y) || x[0] - y[0])
		.map((score) => ({ score, section: 'homeWin' as const })),
	...lines.draw.map((score) => ({ score, section: 'draw' as const })),
	...[...lines.away]
		.sort((x, y) => margin(x) - margin(y) || x[0] - y[0])
		.map((score) => ({ score, section: 'awayWin' as const }))
];

/** Rows: match 5 (pot 2 v pot 3), pot 3 wins at the top */
export const ROWS: { score: Score; section: Section }[] = [
	...[...lines.away]
		.sort((x, y) => margin(y) - margin(x) || y[1] - x[1])
		.map((score) => ({ score, section: 'awayWin' as const })),
	...[...lines.draw].reverse().map((score) => ({ score, section: 'draw' as const })),
	...[...lines.home]
		.sort((x, y) => margin(y) - margin(x) || y[0] - x[0])
		.map((score) => ({ score, section: 'homeWin' as const }))
];

/** results = the first four matches. grid[row][column] follows ROWS and COLUMNS. */
export function matrix(results: Score[]) {
	const grid = ROWS.map((row) =>
		COLUMNS.map((column) => outcome([...results, row.score, column.score]))
	);
	// distinct outcomes in order of first appearance, reading row by row
	const found = new Map<string, Outcome>();
	for (const cell of grid.flat()) {
		if (cell && !found.has(cell.code)) found.set(cell.code, cell);
	}
	return {
		grid,
		legend: Array.from(found.values()),
		hasUnresolved: grid.some((row) => row.includes(null))
	};
}
