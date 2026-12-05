// Cell colours taken from the spreadsheet's cell styles.

/** c01-c15, handed out in the order outcomes first appear in the matrix */
const PALETTE = [
	'#004a4a',
	'#008080',
	'#00aaaa',
	'#ff6db6',
	'#ffb677',
	'#490092',
	'#006ddb',
	'#b66dff',
	'#6db6ff',
	'#b6dbff',
	'#920000',
	'#924900',
	'#dbd100',
	'#23ff23',
	'#ffff66'
];

/** fixed colour per result code, used when there are more outcomes than the palette holds */
const FALLBACK: Record<string, string> = {
	'12': '#ff0000',
	'120': '#ff00ff',
	'123': '#b84700',
	'124': '#ff6633',
	'13': '#94476b',
	'130': '#94006b',
	'134': '#993366',
	'14': '#ff420e',
	'140': '#ff950e',
	'21': '#198a8a',
	'213': '#47b8b8',
	'214': '#00dcff',
	'23': '#008000',
	'230': '#00ff00',
	'234': '#33cc66',
	'24': '#666600',
	'240': '#b3b300',
	'31': '#0000ff',
	'312': '#0047ff',
	'314': '#0099ff',
	'32': '#00ffff',
	'324': '#99ccff',
	'34': '#666666',
	'340': '#999999',
	'41': '#ffff00',
	'412': '#e6e64c',
	'413': '#ffff99',
	'42': '#ffcc99',
	'423': '#ff8080',
	'43': '#ffd320'
};

export const UNRESOLVED_COLOUR = '#000000';

/** codes must be in order of first appearance */
export function colourMap(codes: string[]): Record<string, string> {
	const useFallback = codes.length > PALETTE.length;
	return Object.fromEntries(
		codes.map((code, i) => [code, useFallback ? FALLBACK[code] : PALETTE[i]])
	);
}
