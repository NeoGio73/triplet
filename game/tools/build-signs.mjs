// Render the ship's signs as placards, ahead of time, so they look the same on every device and no font ships with the
// game. Each sign in ../art/layout.json (what src/ship.js records: its words, kind, pictogram, module and size) becomes
// a WebP in public/textures/signs/, listed in public/textures/signs/signs.json, which src/ship.js reads to swap the
// placard in for its plain stand-in. Run it after changing any sign (and after tools/dump-layout.mjs):
//
//     cd game && node tools/dump-layout.mjs && node tools/build-signs.mjs
//
// The lettering is Inter (SIL Open Font License; ../art/fonts holds the subset used, with its licence). Only the
// rendered pictures go into the game. The pictograms are drawn here, line by line, on a 24-unit grid.
//
// The design, after spacecraft placards: a dark anodised plate with a bevelled edge and screws; a colour per module
// (01 bridge blue, 02 lab teal, 03 probe bay amber, 04 airlock red); names in tracked capitals; a second line saying
// what the thing is for; an equipment code. Over each doorway a module plate names where the door leads. The outer
// hatch carries a caution placard in safety yellow.
//
// Add --sheet <file.png> to also write every placard on one contact sheet, to look them over.

import { readFileSync, writeFileSync, mkdirSync, readdirSync, unlinkSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const require = createRequire( import.meta.url );
const { chromium } = require( 'playwright' );

const ROOT = path.join( path.dirname( fileURLToPath( import.meta.url ) ), '..' );
const OUT = path.join( ROOT, 'public', 'textures', 'signs' );
const FONTS = path.join( ROOT, '..', 'art', 'fonts' );
const PX_PER_M = 800; // texture pixels per metre of sign
const MAX_W = 2048;

const MODULE_COLOR = { '01': '#2f6cd6', '02': '#0f9d87', '03': '#e0891f', '04': '#d4443b' };
const SAFETY_YELLOW = '#f4b400';

// ---------------------------------------------------------------- pictograms: 24-unit line drawings

const P = {
	arrow: '<path d="M12 3 21 13h-5.5v8h-7v-8H3Z" fill="currentColor" stroke="none"/>',
	helm: '<circle cx="12" cy="12" r="9"/><path d="M12 6.2 16.6 15.8 12 13.4 7.4 15.8Z" fill="currentColor"/>',
	flask: '<path d="M9.3 3h5.4M10.4 3v6.3L5.2 18.3a1.8 1.8 0 0 0 1.6 2.7h10.4a1.8 1.8 0 0 0 1.6-2.7L13.6 9.3V3M7.4 15h9.2"/>',
	probe: '<path d="M12 2.6 15.2 8.8v7.7H8.8V8.8Z"/><circle cx="12" cy="10.6" r="1.5"/><path d="M8.8 12.6 5.8 16v3l3-1.6M15.2 12.6l3 3.4v3l-3-1.6M10.4 19.4 12 22l1.6-2.6"/>',
	hatch: '<rect x="4.2" y="2.8" width="15.6" height="18.4" rx="5"/><circle cx="12" cy="9.4" r="2.9"/><path d="M8.8 16.2h6.4" stroke-width="2.2"/>',
	compass: '<circle cx="12" cy="12" r="9"/><path d="M12 5.2 14.4 12 12 18.8 9.6 12Z"/><path d="M12 5.2 14.4 12H9.6Z" fill="currentColor"/>',
	antenna: '<path d="M12 11.6V21M8.4 21h7.2"/><circle cx="12" cy="10" r="1.7" fill="currentColor"/><path d="M8.6 6.6a4.8 4.8 0 0 0 0 6.8M15.4 6.6a4.8 4.8 0 0 1 0 6.8M5.7 3.7a8.9 8.9 0 0 0 0 12.6M18.3 3.7a8.9 8.9 0 0 1 0 12.6"/>',
	prism: '<path d="M12 4.2 19.2 17.6H4.8Z"/><path d="M1.6 13.4 9.4 11.5"/><path d="M14.7 11 22.4 8.3M15.1 12.5h7.3M15.5 14l6.9 2.4" stroke-width="1.4"/>',
	irtrace: '<path d="M2.5 5.5H6l1.2 7.5 1.2-7.5H11l1.3 12.5 1.3-12.5h2.7l1 5 1-5h3.2M2.5 21h19"/>',
	peaks: '<path d="M3 3v18h18"/><path d="M3 19.4h2.6L7 10.5l1.4 8.9h2.1L12.2 5l1.7 14.4h1.8l1.1-5.4 1.1 5.4H21"/>',
	triplet: '<path d="M3 20.5h18M8.4 20.5v-8M12 20.5V5M15.6 20.5v-8"/>',
	polar: '<circle cx="12" cy="12" r="9"/><path d="M12 3v18" stroke-dasharray="1.6 1.9"/><path d="M7.2 4.4 16.8 19.6"/><path d="M12 7.2a4.8 4.8 0 0 1 2.4.7M13.1 6.1l1.3 1.8-1.9.9"/>',
	target: '<circle cx="12" cy="12" r="7.4"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/><path d="M12 1.6v5M12 17.4v5M1.6 12h5M17.4 12h5"/>',
	strobe: '<circle cx="12" cy="12" r="3" fill="currentColor"/><path d="M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4M5.3 5.3l2.8 2.8M15.9 15.9l2.8 2.8M18.7 5.3l-2.8 2.8M8.1 15.9l-2.8 2.8"/>',
	board: '<rect x="2.8" y="3.8" width="18.4" height="13.6" rx="1.4"/><path d="M6.6 17.4 5.4 21.2M17.4 17.4l1.2 3.8M6.2 7.4h4.4v6.4H6.2ZM13.2 7.4h4.6v3.8h-4.6Z"/>',
	vials: '<path d="M5.6 3h5.6M6.6 3v14.2a1.8 1.8 0 0 0 3.6 0V3M12.8 3h5.6M13.8 3v14.2a1.8 1.8 0 0 0 3.6 0V3M6.6 12.2h3.6M13.8 9.4h3.6"/>',
	gauge: '<rect x="2.4" y="6.8" width="17" height="10.4" rx="1.6"/><path d="M19.4 10.4h2v3.2h-2"/><path d="M4.8 9.2h2.6v5.6H4.8ZM8.7 9.2h2.6v5.6H8.7ZM12.6 9.2h2.6v5.6h-2.6Z" fill="currentColor" stroke="none"/>',
	lever: '<path d="M4 20.5h16M8 20.5a4 4 0 0 1 8 0"/><path d="M12 20.5 16 7.8"/><circle cx="16.5" cy="6.2" r="2.3" fill="currentColor"/>',
	keypad: '<rect x="5" y="2.5" width="14" height="19" rx="2"/><path d="M8 5.6h8v3.6H8Z"/><g fill="currentColor" stroke="none"><circle cx="9" cy="13" r="1.05"/><circle cx="12" cy="13" r="1.05"/><circle cx="15" cy="13" r="1.05"/><circle cx="9" cy="17" r="1.05"/><circle cx="12" cy="17" r="1.05"/><circle cx="15" cy="17" r="1.05"/></g>',
	plume: '<path d="M3 21h18"/><path d="M12 19.6c-2-5 2-7.6 0-12.4-1-2.4.5-4.2.5-4.2M8 19.6c-1.6-3.8 1.6-6-.2-10M16 19.6c1.6-3.8-1.6-6 .2-10"/>',
	drop: '<path d="M12 2.5v12M7.6 10.1 12 14.5l4.4-4.4M3 18.4h18"/><path d="M12 18.4V22M10.3 20.4h3.4" stroke-width="1.4"/>',
	hazard: '<path d="M12 2.8 22.3 20.6H1.7Z" fill="currentColor" stroke-linejoin="round"/><path d="M12 9v5.6" stroke="var(--on)" stroke-width="2.2"/><circle cx="12" cy="17.4" r="1.25" fill="var(--on)" stroke="none"/>'
};

const icon = ( name, size, color, extra = '' ) => P[ name ] ? `<svg class="ico" viewBox="0 0 24 24" style="width:${ size }px;height:${ size }px;color:${ color };${ extra }" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${ P[ name ] }</svg>` : '';

// ---------------------------------------------------------------- the placards, as HTML in a page W x H pixels

const font = f => `data:font/otf;base64,${ readFileSync( path.join( FONTS, f ) ).toString( 'base64' ) }`;
const CSS = `
@font-face { font-family: Disp; font-weight: 700; src: url(${ font( 'InterDisplay-Bold.otf' ) }); }
@font-face { font-family: Disp; font-weight: 600; src: url(${ font( 'InterDisplay-SemiBold.otf' ) }); }
@font-face { font-family: Text; font-weight: 500; src: url(${ font( 'Inter-Medium.otf' ) }); }
@font-face { font-family: Text; font-weight: 600; src: url(${ font( 'Inter-SemiBold.otf' ) }); }
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { background: #000; }
.plate { position: relative; overflow: hidden; display: flex; align-items: stretch;
	background: linear-gradient( 180deg, #2b3138 0%, #22272d 46%, #1b1f24 100% );
	font-feature-settings: "case", "tnum"; color: #eef2f5; }
/* the plate's bevelled edge, and a faint brushed grain */
.plate::before { content: ""; position: absolute; inset: 0; pointer-events: none; z-index: 5;
	box-shadow: inset 0 calc( var(--u) * 1.1 ) 0 -0.2px rgba(255,255,255,.16), inset 0 calc( var(--u) * -1.3 ) 0 -0.2px rgba(0,0,0,.55),
		inset calc( var(--u) * 1.1 ) 0 0 -0.2px rgba(255,255,255,.08), inset calc( var(--u) * -1.1 ) 0 0 -0.2px rgba(0,0,0,.4), inset 0 0 0 calc( var(--u) * 2.4 ) rgba(0,0,0,.12); }
.plate::after { content: ""; position: absolute; inset: 0; pointer-events: none; z-index: 4; opacity: .35;
	background: repeating-linear-gradient( 90deg, rgba(255,255,255,.018) 0 1px, rgba(0,0,0,.02) 1px 3px, rgba(255,255,255,.012) 3px 4px ); }
.screw { position: absolute; z-index: 6; border-radius: 50%;
	background: radial-gradient( circle at 35% 32%, #f3f5f7 0%, #b9c0c6 28%, #6e767e 70%, #3b4147 100% );
	box-shadow: 0 0 0 calc( var(--u) * .45 ) rgba(0,0,0,.55), 0 calc( var(--u) * .5 ) calc( var(--u) * .8 ) rgba(0,0,0,.5); }
.screw::before, .screw::after { content: ""; position: absolute; left: 50%; top: 50%; background: rgba(30,34,38,.85); border-radius: 1px; }
.screw::before { width: 62%; height: 15%; transform: translate(-50%,-50%) rotate(35deg); }
.screw::after { width: 15%; height: 62%; transform: translate(-50%,-50%) rotate(35deg); }
.title { font-family: Disp; font-weight: 600; white-space: nowrap; line-height: 1; letter-spacing: .075em; }
.sub { font-family: Text; font-weight: 500; white-space: nowrap; line-height: 1; letter-spacing: .15em; color: #9aa8b4; }
.code { font-family: Text; font-weight: 600; white-space: nowrap; line-height: 1; letter-spacing: .1em; color: #c3ccd4; }
.grow { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; justify-content: center; }
.ico { flex: none; display: block; }
`;

const screws = ( W, H, u, where ) => where.map( ( [ fx, fy ] ) => {

	const d = Math.max( 9, Math.round( 6.6 * u ) ), m = Math.round( 9 * u );
	const x = fx < 0.5 ? m : fx > 0.5 ? W - m - d : ( W - d ) / 2, y = fy < 0.5 ? m : fy > 0.5 ? H - m - d : ( H - d ) / 2;
	return `<i class="screw" style="left:${ x }px;top:${ y }px;width:${ d }px;height:${ d }px"></i>`;

} ).join( '' );

// two screws at the ends of a label, either side of its contents
const rivets = ( W, H, u ) => {

	const d = Math.max( 9, Math.round( 6.6 * u ) ), y = ( H - d ) / 2;
	return [ 5.5 * u, W - 5.5 * u - d ].map( x => `<i class="screw" style="left:${ x }px;top:${ y }px;width:${ d }px;height:${ d }px"></i>` ).join( '' );

};

// paint worn by boots: a speckled mask over the whole marking
const WEAR = `<svg width="0" height="0" style="position:absolute"><filter id="wear" x="0" y="0" width="1" height="1">
	<feTurbulence type="fractalNoise" baseFrequency="0.045 0.03" numOctaves="4" seed="7" result="n"/>
	<feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -2.6 0 0 0 2.2" result="m"/>
	<feComposite in="SourceGraphic" in2="m" operator="in"/></filter></svg>`;

/** Paint on the floor: an arrow, the module's number and name (to the next module); or a stencilled warning; or a
 *  hazard frame with a warning inside. Read by someone walking toward the image's top. */
function floorHTML( s, W, H, u, col ) {

	// the decks are pale: dark paint for words, safety yellow for warnings
	const paint = 'rgba(30,33,37,.9)', yellow = 'rgba(240,186,30,.95)';
	if ( s.icon === 'arrow' ) {

		return `${ WEAR }<div style="width:${ W }px;height:${ H }px;display:flex;align-items:center;gap:${ 7 * u }px;padding:0 ${ 8 * u }px;filter:url(#wear)">
			${ icon( 'arrow', 74 * u, col ) }
			<div style="flex:none;border-radius:${ 6 * u }px;padding:${ 6 * u }px ${ 8 * u }px;font-family:Disp;font-weight:700;font-size:${ 34 * u }px;line-height:1;color:#fff;background:${ col }">${ s.module }</div>
			<div class="grow"><div class="title fit" style="font-family:Disp;font-weight:700;font-size:${ 44 * u }px;letter-spacing:.1em;color:${ paint }">${ s.text }</div></div>
		</div>`;

	}

	if ( s.icon === 'hazard' ) {

		const band = 11 * u;
		return `${ WEAR }<div style="width:${ W }px;height:${ H }px;position:relative;filter:url(#wear)">
			<div style="position:absolute;inset:0;border:${ band }px solid transparent;border-image:repeating-linear-gradient(-45deg, ${ yellow } 0 ${ 9 * u }px, rgba(20,20,20,.9) ${ 9 * u }px ${ 18 * u }px) ${ Math.round( band ) }"></div>
			<div style="position:absolute;inset:${ band * 1.6 }px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:${ 4 * u }px">
				<div class="title" style="font-family:Disp;font-weight:700;font-size:${ 22 * u }px;letter-spacing:.14em;color:${ paint };margin-right:-.14em">${ s.text }</div>
				<div class="title" style="font-family:Text;font-weight:600;font-size:${ 9 * u }px;letter-spacing:.3em;color:${ paint };margin-right:-.3em">${ s.sub }</div>
			</div>
		</div>`;

	}

	return `${ WEAR }<div style="width:${ W }px;height:${ H }px;display:flex;align-items:center;padding:0 ${ 8 * u }px;background:${ yellow };filter:url(#wear)">
		<div class="grow"><div class="title fit" style="font-family:Disp;font-weight:700;font-size:${ 56 * u }px;letter-spacing:.14em;color:${ paint };text-align:center">${ s.text } · ${ s.sub }</div></div>
	</div>`;

}

/** The mission patch: an embroidered crew patch, round, with the three bodies of the Trojan point (the star, the gas
 *  giant and the asteroid at the triangle's corner, 60 degrees apart), the ship on its way, and the mission's name. */
function patchHTML( s, W ) {

	const stars = [ [ 64, 74 ], [ 140, 66 ], [ 88, 52 ], [ 118, 140 ], [ 70, 132 ], [ 136, 104 ], [ 58, 100 ], [ 110, 46 ], [ 150, 122 ], [ 84, 148 ] ]
		.map( ( [ x, y ], i ) => `<circle cx="${ x }" cy="${ y }" r="${ i % 3 ? 0.9 : 1.4 }" fill="#e8eef8" opacity="${ i % 2 ? 0.7 : 1 }"/>` ).join( '' );
	return `<svg width="${ W }" height="${ W }" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">
		<defs>
			<radialGradient id="field" cx="45%" cy="38%" r="70%"><stop offset="0" stop-color="#1f3b63"/><stop offset="1" stop-color="#0a1322"/></radialGradient>
			<radialGradient id="sun" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fff6d8"/><stop offset=".45" stop-color="#ffd25a"/><stop offset="1" stop-color="#ffb02e" stop-opacity="0"/></radialGradient>
			<linearGradient id="giant" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9c48a"/><stop offset=".3" stop-color="#c98b4f"/><stop offset=".5" stop-color="#f0d3a0"/><stop offset=".72" stop-color="#b8763f"/><stop offset="1" stop-color="#e3b77c"/></linearGradient>
			<filter id="thread"><feTurbulence type="fractalNoise" baseFrequency="1.6" numOctaves="2" seed="4"/><feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .22 0"/><feComposite in2="SourceGraphic" operator="in"/><feBlend in="SourceGraphic" mode="multiply"/></filter>
			<path id="top" d="M 33 100 A 67 67 0 0 1 167 100"/>
			<path id="bottom" d="M 25 100 A 75 75 0 0 0 175 100"/>
		</defs>
		<g filter="url(#thread)">
			<circle cx="100" cy="100" r="98" fill="#b8902e"/>
			<circle cx="100" cy="100" r="94" fill="none" stroke="#3a2c0c" stroke-width="1.2" stroke-dasharray="1.6 1.4" opacity=".55"/>
			<circle cx="100" cy="100" r="89" fill="#101a2b"/>
			<circle cx="100" cy="100" r="62" fill="url(#field)" stroke="#d9b24a" stroke-width="2"/>
			${ stars }
			<path d="M 78 116 L 124 116 L 101 76 Z" fill="none" stroke="#8fc3ff" stroke-width="1" stroke-dasharray="2.2 2" opacity=".85"/>
			<path d="M 86 116 A 8 8 0 0 0 82 109" fill="none" stroke="#8fc3ff" stroke-width=".9"/>
			<circle cx="78" cy="116" r="15" fill="url(#sun)"/><circle cx="78" cy="116" r="6.5" fill="#fff3c4"/>
			<circle cx="124" cy="116" r="9" fill="url(#giant)"/>
			<ellipse cx="124" cy="116" rx="14" ry="3" fill="none" stroke="#e8d2a8" stroke-width=".9" opacity=".8"/>
			<path d="M 98.5 74 l 3 -2.4 l 3.1 1.6 l .4 3.4 l -3 2.2 l -3.2 -1.2 Z" fill="#8d8a85"/>
			<path d="M 52 146 C 66 132 82 104 99 88" fill="none" stroke="#ffffff" stroke-width="1" stroke-dasharray="1 2.2" opacity=".8"/>
			<path d="M 99 88 l 6 -5.5 l -2.2 7.6 l -1.6 -1.9 Z" fill="#ffffff"/>
			<text font-family="Disp" font-weight="700" font-size="21" letter-spacing="5" fill="#f1e6c8" text-anchor="middle"><textPath href="#top" startOffset="50%">${ s.text }</textPath></text>
			<text font-family="Text" font-weight="600" font-size="8.6" letter-spacing="2.2" fill="#e6c766" text-anchor="middle"><textPath href="#bottom" startOffset="50%">${ s.sub }</textPath></text>
			<circle cx="27" cy="100" r="2.4" fill="#e6c766"/><circle cx="173" cy="100" r="2.4" fill="#e6c766"/>
			<text x="100" y="140" font-family="Text" font-weight="600" font-size="6.5" letter-spacing="1.6" fill="#bcd2ee" text-anchor="middle">${ s.code }</text>
		</g>
	</svg>`;

}

/** The HTML for one placard. u is a hundredth of the sign's height, in pixels. */
function placardHTML( s0, W, H ) {

	// tracked capitals leave a hyphen floating between wide gaps: close them up (GC-MS)
	const s = { ...s0, text: s0.text.replace( /(.)-(.)/g, '<span style="letter-spacing:.01em">$1-</span>$2' ) };

	const u = H / 100, col = MODULE_COLOR[ s.module ] || '#6b7782';
	const corners = [ [ 0, 0 ], [ 1, 0 ], [ 0, 1 ], [ 1, 1 ] ];

	if ( s.kind === 'patch' ) return patchHTML( s, W );
	if ( s.kind === 'floor' ) return floorHTML( s, W, H, u, col );

	if ( s.kind === 'door' ) {

		// a module plate over a doorway: the module's number on its colour, the name it leads to, what it is
		return `<div class="plate" style="width:${ W }px;height:${ H }px;--u:${ u }px">
			<div style="flex:none;width:${ H * 1.04 }px;background:linear-gradient(180deg, ${ col } 0%, color-mix(in srgb, ${ col } 78%, #000) 100%);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:${ 5 * u }px;box-shadow:inset ${ -1.2 * u }px 0 0 rgba(0,0,0,.35)">
				<div class="sub" style="font-family:Text;font-weight:600;font-size:${ 9.5 * u }px;color:rgba(255,255,255,.82);letter-spacing:.2em;margin-left:.2em">MODULE</div>
				<div class="title" style="font-family:Disp;font-weight:700;font-size:${ 44 * u }px;letter-spacing:.02em;color:#fff">${ s.module }</div>
			</div>
			<div class="grow" style="padding:0 ${ 9 * u }px 0 ${ 13 * u }px;gap:${ 9.5 * u }px">
				<div class="title fit" style="font-size:${ 38 * u }px">${ s.text }</div>
				<div style="display:flex;align-items:center;gap:${ 5 * u }px"><i style="flex:none;width:${ 15 * u }px;height:${ 2.2 * u }px;background:${ col }"></i><div class="sub fit" style="font-size:${ 10.5 * u }px">${ s.sub }</div></div>
			</div>
			<div style="flex:none;display:flex;align-items:center;padding-right:${ 15 * u }px">${ icon( s.icon, 46 * u, col ) }</div>
			${ screws( W, H, u, [ [ 1, 0 ], [ 1, 1 ] ] ) }
		</div>`;

	}

	if ( s.kind === 'hazard' ) {

		// a caution placard: the safety-yellow header, the name, what is beyond, and the rule, over a hazard edge
		const head = 23 * u, edge = 7 * u;
		return `<div class="plate" style="width:${ W }px;height:${ H }px;--u:${ u }px;flex-direction:column">
			<div style="flex:none;height:${ head }px;background:${ SAFETY_YELLOW };display:flex;align-items:center;justify-content:center;gap:${ 5 * u }px;color:#111;--on:${ SAFETY_YELLOW };box-shadow:inset 0 ${ -0.8 * u }px 0 rgba(0,0,0,.35)">
				${ icon( 'hazard', 15 * u, '#111' ) }
				<div class="title" style="font-family:Disp;font-weight:700;font-size:${ 11.5 * u }px;letter-spacing:.22em;color:#111;margin-right:-.22em">CAUTION</div>
			</div>
			<div class="grow" style="align-items:flex-start;padding:0 ${ 9 * u }px;gap:${ 6.5 * u }px">
				<div class="title fit" style="font-family:Disp;font-weight:700;font-size:${ 17 * u }px;letter-spacing:.06em">${ s.text }</div>
				<div class="sub fit" style="font-family:Text;font-weight:600;font-size:${ 7.6 * u }px;color:${ SAFETY_YELLOW };letter-spacing:.17em">${ s.sub }</div>
				<div class="sub fit" style="font-size:${ 5.2 * u }px;letter-spacing:.12em;color:#aab5bf">${ s.code }</div>
			</div>
			<div style="flex:none;height:${ edge }px;background:repeating-linear-gradient(-45deg, ${ SAFETY_YELLOW } 0 ${ 4.5 * u }px, #121212 ${ 4.5 * u }px ${ 9 * u }px)"></div>
			${ screws( W, H, u * 0.55, [ [ 0, 0 ], [ 1, 0 ] ] ) }
		</div>`;

	}

	// a console or equipment label: the module's colour as a tile with the pictogram, the name and what it is for, and
	// the equipment code
	const tile = 64 * u, hasSub = !! s.sub;
	return `<div class="plate" style="width:${ W }px;height:${ H }px;--u:${ u }px;align-items:center">
		<div style="flex:none;margin-left:${ 18 * u }px;width:${ tile }px;height:${ tile }px;border-radius:${ 9 * u }px;background:linear-gradient(180deg, ${ col }, color-mix(in srgb, ${ col } 80%, #000));display:flex;align-items:center;justify-content:center;box-shadow:inset 0 ${ 1 * u }px 0 rgba(255,255,255,.25), 0 ${ 1 * u }px ${ 1.5 * u }px rgba(0,0,0,.5)">${ icon( s.icon, tile * 0.7, '#fff' ) }</div>
		<div class="grow" style="padding:0 ${ 10 * u }px 0 ${ 13 * u }px;gap:${ 10 * u }px">
			<div class="title fit" style="font-size:${ ( hasSub ? 34 : 40 ) * u }px">${ s.text }</div>
			${ hasSub ? `<div class="sub fit" style="font-size:${ 11 * u }px">${ s.sub }</div>` : '' }
		</div>
		${ s.code ? `<div style="flex:none;align-self:stretch;display:flex;align-items:center;gap:${ 8 * u }px;padding-right:${ 22 * u }px"><i style="width:${ 0.9 * u }px;height:46%;background:rgba(255,255,255,.14)"></i><div class="code" style="font-size:${ 10.5 * u }px">${ s.code }</div></div>` : '' }
		${ rivets( W, H, u ) }
	</div>`;

}

// ---------------------------------------------------------------- render every sign

const layout = JSON.parse( readFileSync( path.join( ROOT, '..', 'art', 'layout.json' ), 'utf8' ) );
const specOf = s => ( { text: s.text, sub: s.sub, kind: s.kind, icon: s.icon, code: s.code, module: s.module, w: s.w, h: s.h } ); // the key order of src/ship.js
const slug = s => `${ s.kind }-${ s.text }-${ s.w }x${ s.h }`.toLowerCase().replace( /[^a-z0-9.]+/g, '-' ).replace( /-+/g, '-' );
const specs = new Map();
for ( const s of layout.signs ) { const spec = specOf( s ); specs.set( JSON.stringify( spec ), spec ); }

mkdirSync( OUT, { recursive: true } );
for ( const f of readdirSync( OUT ) ) if ( /\.webp$/.test( f ) ) unlinkSync( path.join( OUT, f ) );

const browser = await chromium.launch();
const page = await browser.newPage( { deviceScaleFactor: 1 } );
const index = {}, sheet = [];
let bytes = 0, texels = 0;
try {

	for ( const [ key, s ] of specs ) {

		// paint on the floor is seen from above at a slant, and the large hazard frame is mostly empty: half the density
		const scale = Math.min( 1, MAX_W / ( s.w * PX_PER_M ) ) * ( s.kind === 'floor' ? 0.5 : 1 );
		const W = Math.round( s.w * PX_PER_M * scale ), H = Math.round( s.h * PX_PER_M * scale );
		await page.setViewportSize( { width: W, height: H } );
		const clear = s.kind === 'patch' || s.kind === 'floor';   // round, or paint on the floor: the rest shows through
		await page.setContent( `<!doctype html><html${ clear ? ' style="background:transparent"' : '' }><meta charset="utf-8"><style>${ CSS }</style><body${ clear ? ' style="background:transparent"' : '' }>${ placardHTML( s, W, H ) }</body></html>` );
		await page.evaluate( () => document.fonts.ready );
		// shrink any line that does not fit its box: take the lines out of the sizing, then measure each one's text
		const overflow = await page.evaluate( () => {

			const fits = [ ...document.querySelectorAll( '.fit' ) ];
			for ( const el of fits ) el.style.width = '0px';
			let n = 0;
			for ( const el of fits ) {

				const box = el.closest( '.grow' ), cs = getComputedStyle( box );
				const lead = el.getBoundingClientRect().left - box.getBoundingClientRect().left - parseFloat( cs.paddingLeft );
				const room = box.clientWidth - parseFloat( cs.paddingLeft ) - parseFloat( cs.paddingRight ) - lead;
				const range = document.createRange(); range.selectNodeContents( el );
				let size = parseFloat( getComputedStyle( el ).fontSize ), guard = 80;
				while ( range.getBoundingClientRect().width > room && guard -- ) { size *= 0.97; el.style.fontSize = size + 'px'; n ++; }

			}
			for ( const el of fits ) el.style.width = '';   // it fits now: back into the layout, centred or not as it was
			return n;

		} );
		const png = await page.screenshot( { type: 'png', clip: { x: 0, y: 0, width: W, height: H }, omitBackground: clear } );
		const webp = await page.evaluate( async b64 => {

			const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
			const c = document.createElement( 'canvas' ); c.width = img.width; c.height = img.height;
			c.getContext( '2d' ).drawImage( img, 0, 0 );
			return c.toDataURL( 'image/webp', 0.9 ).split( ',' )[ 1 ];

		}, png.toString( 'base64' ) );
		const file = slug( s ) + '.webp';
		const buf = Buffer.from( webp, 'base64' );
		writeFileSync( path.join( OUT, file ), buf );
		index[ key ] = file;
		bytes += buf.length; texels += W * H;
		sheet.push( { file, W, H, png: png.toString( 'base64' ) } );
		console.log( `${ file }  ${ W }x${ H }  ${ ( buf.length / 1024 ).toFixed( 1 ) } KB${ overflow ? `  (${ overflow } shrink steps)` : '' }` );

	}

	writeFileSync( path.join( OUT, 'signs.json' ), JSON.stringify( index, null, 1 ) + '\n' );
	console.log( `\n${ specs.size } placards for ${ layout.signs.length } signs: ${ ( bytes / 1024 ).toFixed( 0 ) } KB on disk, about ${ ( texels * 4 * 1.33 / 1048576 ).toFixed( 1 ) } MB on the GPU` );

	const at = process.argv.indexOf( '--sheet' );
	if ( at > 0 ) {

		const w = 1400;
		await page.setViewportSize( { width: w, height: 800 } );
		await page.setContent( `<body style="margin:0;background:#8a9096;padding:24px;display:flex;flex-wrap:wrap;gap:22px;align-items:flex-start;width:${ w }px;box-sizing:border-box">${ sheet.map( p => `<img src="data:image/png;base64,${ p.png }" style="width:${ Math.round( p.W * ( p.file.startsWith( 'floor' ) ? 1.24 : 0.62 ) ) }px;background:#9ea4a9;box-shadow:0 2px 8px rgba(0,0,0,.35)">` ).join( '' ) }</body>` );
		await page.screenshot( { path: process.argv[ at + 1 ], fullPage: true } );
		console.log( 'contact sheet:', process.argv[ at + 1 ] );

	}

} finally {

	await browser.close();

}
