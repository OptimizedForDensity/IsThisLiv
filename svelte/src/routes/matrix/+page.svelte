<script lang="ts">
	import { colourMap, UNRESOLVED_COLOUR } from '$lib/matrix4/colours';
	import {
		COLUMNS,
		FIXTURES,
		matrix,
		places,
		ROWS,
		standings,
		type Outcome,
		type Score,
		type Section
	} from '$lib/matrix4/engine';
	import { saveAsPng } from '$lib/matrix4/png';
	import { onMount } from 'svelte';

	type Goals = number | null | undefined;

	const STORAGE_KEY = 'matrix4';

	let group = '';
	let teams = ['', '', '', ''];
	let goals: [Goals, Goals][] = [
		[null, null],
		[null, null],
		[null, null],
		[null, null]
	];
	let loaded = false;
	let hovered: { row: number; column: number } | null = null;

	// keep what was typed if the user navigates away and back
	onMount(() => {
		try {
			const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
			if (saved?.teams?.length === 4 && saved?.goals?.length === 4) {
				group = saved.group ?? '';
				teams = saved.teams;
				goals = saved.goals;
			}
		} catch {
			// storage unavailable or corrupt, start empty
		}
		loaded = true;
	});

	$: if (loaded) save(group, teams, goals);

	function save(group: string, teams: string[], goals: [Goals, Goals][]) {
		try {
			localStorage.setItem(STORAGE_KEY, JSON.stringify({ group, teams, goals }));
		} catch {
			// not essential
		}
	}

	function clear() {
		group = '';
		teams = ['', '', '', ''];
		goals = goals.map(() => [null, null]);
		hovered = null;
	}

	// accepts "a" or "/a/"
	function teamName(input: string, pot: number) {
		const bare = input.trim().replace(/^\/+|\/+$/g, '');
		return bare ? `/${bare}/` : `Pot ${pot + 1}`;
	}

	const validGoals = (g: Goals) => typeof g === 'number' && Number.isInteger(g) && g >= 0;

	$: names = teams.map(teamName);
	$: ready = goals.every((match) => match.every(validGoals));
	$: results = ready ? (goals as Score[]) : null;
	$: data = results ? matrix(results) : null;
	$: table = results ? standings(results, names) : [];
	$: colours = colourMap(data ? data.legend.map((o) => o.code) : []);

	// every function below takes what it reads as arguments so the markup stays reactive
	function colourOf(cell: Outcome | null, colours: Record<string, string>) {
		return cell ? colours[cell.code] : UNRESOLVED_COLOUR;
	}

	function describe(row: number, column: number, cell: Outcome | null, names: string[]) {
		const [a, b] = ROWS[row].score;
		const [c, d] = COLUMNS[column].score;
		const scores = `${names[1]} ${a}-${b} ${names[2]}, ${names[3]} ${c}-${d} ${names[0]}`;
		if (!cell) return `${scores}: error, 3 or more teams tied`;
		const [first, second] = places(cell, names);
		return `${scores}: 1st ${first}, 2nd ${second}`;
	}

	// number of cells in each section, for the headings along the axes
	const span = (axis: { section: Section }[], section: Section) =>
		axis.filter((x) => x.section === section).length;

	const startsSection = (axis: { section: Section }[], i: number) =>
		i > 0 && axis[i].section !== axis[i - 1].section;
</script>

<svelte:head>
	<title>Group Matrix - IsThisLiv</title>
</svelte:head>

<div id="matrixPage">
	<section id="inputs">
		<div>
			<h3>Teams</h3>
			{#each teams as _, pot}
				<label>
					<span>Pot {pot + 1}</span>
					<input class="team" bind:value={teams[pot]} placeholder="/team/" />
				</label>
			{/each}
			<label>
				<span>Group</span>
				<input class="team" bind:value={group} placeholder="optional" />
			</label>
		</div>
		<div>
			<h3>Results</h3>
			<table class="results">
				<tbody>
					{#each goals as match, i}
						<tr>
							<td>{names[FIXTURES[i][0]]}</td>
							<td>
								<input
									type="number"
									min="0"
									step="1"
									aria-label="Match {i + 1}, {names[FIXTURES[i][0]]} goals"
									bind:value={match[0]}
								/>
							</td>
							<td>
								<input
									type="number"
									min="0"
									step="1"
									aria-label="Match {i + 1}, {names[FIXTURES[i][1]]} goals"
									bind:value={match[1]}
								/>
							</td>
							<td class="away">{names[FIXTURES[i][1]]}</td>
						</tr>
					{/each}
				</tbody>
			</table>
			<button on:click={clear}>Clear</button>
		</div>
	</section>

	{#if !data}
		<p>Enter all four results to generate the matrix.</p>
	{:else}
		<button
			class="save"
			on:click={() => data && saveAsPng({ group, names, data, colours, table })}
		>
			Save matrix as .png
		</button>
		{#if group.trim()}
			<h2>Group {group.trim()}</h2>
		{/if}
		<div id="output">
			<div id="matrixColumn">
				<h3>Result matrix</h3>
				<div class="scroll">
					<table class="matrix" on:mouseleave={() => (hovered = null)}>
						<thead>
							<tr>
								<th colspan="3"></th>
								<th colspan={span(COLUMNS, 'homeWin')}>{names[3]} Win</th>
								<th colspan={span(COLUMNS, 'draw')}>Draw</th>
								<th colspan={span(COLUMNS, 'awayWin')}>{names[0]} Win</th>
							</tr>
							<tr class="axis">
								<th></th>
								<th></th>
								<th>{names[3]}</th>
								{#each COLUMNS as column, c}
									<th class="goal" class:edgeLeft={startsSection(COLUMNS, c)}>{column.score[0]}</th>
								{/each}
							</tr>
							<tr class="axis">
								<th></th>
								<th>{names[1]}</th>
								<th>{names[2]} || {names[0]}</th>
								{#each COLUMNS as column, c}
									<th class="goal" class:edgeLeft={startsSection(COLUMNS, c)}>{column.score[1]}</th>
								{/each}
							</tr>
						</thead>
						<tbody>
							{#each ROWS as row, r}
								<tr>
									{#if r === 0 || startsSection(ROWS, r)}
										<th class="side" class:edgeTop={r > 0} rowspan={span(ROWS, row.section)}>
											<div>
												{#if row.section === 'draw'}
													Draw
												{:else}
													{names[row.section === 'homeWin' ? 1 : 2]} Win
												{/if}
											</div>
										</th>
									{/if}
									<th class="goal left" class:edgeTop={startsSection(ROWS, r)}>{row.score[0]}</th>
									<th class="goal right" class:edgeTop={startsSection(ROWS, r)}>{row.score[1]}</th>
									{#each data.grid[r] as cell, c}
										<td
											class="cell"
											class:edgeTop={startsSection(ROWS, r)}
											class:edgeLeft={c === 0 || startsSection(COLUMNS, c)}
											class:hovered={hovered?.row === r && hovered?.column === c}
											style:background={colourOf(cell, colours)}
											title={describe(r, c, cell, names)}
											on:mouseenter={() => (hovered = { row: r, column: c })}
											on:click={() => (hovered = { row: r, column: c })}
										></td>
									{/each}
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
				<p class="readout">
					{hovered
						? describe(hovered.row, hovered.column, data.grid[hovered.row][hovered.column], names)
						: 'Hover over or tap a square to see its scorelines and outcome.'}
				</p>
				<p class="note">Scorelines are shown up to 5 goals per team.</p>
			</div>

			<div id="legendColumn">
				<h3>Outcome colours</h3>
				<table class="legend">
					<thead>
						<tr>
							<th></th>
							<th>1st place</th>
							<th>2nd place</th>
						</tr>
					</thead>
					<tbody>
						{#each data.legend as o (o.code)}
							{@const [first, second] = places(o, names)}
							<tr>
								<td class="swatch" style:background={colours[o.code]}></td>
								<td>{first}</td>
								<td>{second}</td>
							</tr>
						{/each}
						{#if data.hasUnresolved}
							<tr>
								<td class="swatch" style:background={UNRESOLVED_COLOUR}></td>
								<td colspan="2">Error (3 or more teams level)</td>
							</tr>
						{/if}
					</tbody>
				</table>

				<h3>Current group standings</h3>
				<table class="standings">
					<thead>
						<tr>
							{#each ['Position', 'Team', 'Pld', 'W', 'D', 'L', 'GF', 'GA', 'GD', 'Pts'] as heading}
								<th>{heading}</th>
							{/each}
						</tr>
					</thead>
					<tbody>
						{#each table as row, i}
							<tr class={row.status}>
								<td>{i + 1}</td>
								<td class="name">{names[row.team]}</td>
								<td>{row.pld}</td>
								<td>{row.w}</td>
								<td>{row.d}</td>
								<td>{row.l}</td>
								<td>{row.gf}</td>
								<td>{row.ga}</td>
								<td>{row.gd}</td>
								<td>{row.pts}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</div>
	{/if}
</div>

<style>
	#matrixPage {
		box-sizing: border-box;
		height: 100%;
		overflow: auto;
		padding: 1rem;
	}
	.save {
		margin-bottom: 0.5rem;
	}
	h3 {
		margin: 0 0 0.5rem;
		font-size: 1rem;
	}
	#inputs,
	#output {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-start;
		gap: 2rem;
	}
	#inputs {
		margin-bottom: 1rem;
	}
	label {
		display: flex;
		gap: 0.5rem;
		margin-bottom: 0.25rem;
	}
	label span {
		width: 3.5rem;
	}
	.team {
		width: 8rem;
	}
	.results input {
		width: 3rem;
	}
	.results td {
		padding: 0 0.25rem 0.25rem;
	}
	.results .away {
		text-align: left;
	}
	#matrixColumn {
		max-width: 100%;
	}
	.scroll {
		overflow-x: auto;
	}
	.matrix {
		border-collapse: collapse;
		font-size: 12px;
	}
	.matrix th {
		font-weight: normal;
		padding: 0 0.25rem;
		white-space: nowrap;
	}
	.matrix thead tr:first-child th {
		font-size: 16px;
		padding-bottom: 0.25rem;
	}
	.matrix .axis th {
		text-align: right;
	}
	.matrix .goal {
		min-width: 14px;
		padding: 0;
		text-align: center;
	}
	.matrix .goal.left,
	.matrix .goal.right {
		height: 14px;
		line-height: 14px;
	}
	.matrix .side {
		font-size: 16px;
	}
	.side div {
		writing-mode: vertical-rl;
		transform: rotate(180deg);
		margin: 0 auto;
	}
	.matrix .cell {
		width: 14px;
		min-width: 14px;
		height: 14px;
		padding: 0;
		border: 1px solid #00000060;
		cursor: crosshair;
	}
	.matrix .cell.hovered {
		box-shadow: inset 0 0 0 2px white, inset 0 0 0 3px black;
	}
	.matrix .edgeTop {
		border-top: 3px solid var(--fg-color);
	}
	.matrix .edgeLeft {
		border-left: 3px solid var(--fg-color);
	}
	.readout {
		min-height: 2.5em;
		max-width: 40rem;
		margin: 0.5rem 0 0;
	}
	.note {
		font-size: 0.8rem;
		margin: 0;
		opacity: 0.7;
	}
	.legend,
	.standings {
		border-collapse: collapse;
		margin-bottom: 1.5rem;
	}
	.legend th,
	.legend td {
		text-align: left;
		padding: 0.1rem 0.5rem;
		white-space: nowrap;
	}
	.legend .swatch {
		width: 1.5rem;
		padding: 0;
		border: 1px solid var(--fg-color);
	}
	.standings {
		border: 1px solid var(--fg-color);
	}
	.standings th {
		background: var(--bg-c1);
		border-bottom: 1px solid var(--fg-color);
		padding: 0 0.5rem;
	}
	.standings .name {
		text-align: left;
	}
	.standings tbody tr:nth-child(2) td {
		border-bottom: 2px solid #00a933;
	}
	.standings .advancement {
		background: #ccffcc;
		color: black;
	}
	.standings .elimination {
		background: #ffcccc;
		color: black;
	}
</style>
