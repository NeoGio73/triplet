// The ship's rooms and everything in them a student can use (handoff section 6). This list is shared by the 3D ship
// (src/ship.js places each one) and by Flat mode (src/flat.js lists them), so both always offer the same actions.
// `step` is the build step (handoff section 14) that gives the console its real task; until then it is a stub.

export const ROOMS = [
	{ key: 'bridge', name: 'Bridge' },
	{ key: 'lab', name: 'Lab' },
	{ key: 'bay', name: 'Probe bay' },
	{ key: 'airlock', name: 'Airlock' }
];

export const CONSOLES = [
	{ id: 'throttle', room: 'bridge', label: 'Throttle', what: 'The lever that takes the ship from rest to 0.90 c. The sky and both clocks answer it as it moves.', step: 3 },
	{ id: 'nav', room: 'bridge', label: 'Navigation', what: 'Trip legs, orbits and the Lagrange sandbox.', step: 3 },
	{ id: 'comms', room: 'bridge', label: 'Comms', what: 'Messages from Earth, and the delay on each one.', step: 3 },
	{ id: 'reserve', room: 'bridge', label: 'Reserve gauge', what: 'The ship\'s reserve. Each recovery after a mistake spends 1 unit. At 0 units the mission still goes on.', step: 2 },
	{ id: 'window', room: 'lab', label: 'Observation window', what: 'The window is the instrument: the reticle aims the spectrographs and the gun.', step: 3 },
	{ id: 'vis', room: 'lab', label: 'Visible spectrograph', what: 'Atomic lines, with the reference card of vacuum wavelengths.', step: 3 },
	{ id: 'ir', room: 'lab', label: 'IR spectrograph', what: 'Infrared spectra from 4000 to 600 cm⁻¹.', step: 3 },
	{ id: 'gcms', room: 'lab', label: 'GC-MS', what: 'Gas chromatograph and mass spectrometer, with an inlet for the cartridge and an oven for the powder cup.', step: 4 },
	{ id: 'nmr', room: 'lab', label: 'NMR', what: '¹H NMR in D₂O.', step: 5 },
	{ id: 'polarimeter', room: 'lab', label: 'Polarimeter', what: 'A dial, two tubes and a field of view that goes dark at the rotation.', step: 5 },
	{ id: 'gun', room: 'lab', label: 'Gun console', what: 'The impactor gun, for Stop 3.', step: 5 },
	{ id: 'beacon', room: 'lab', label: 'Beacon console', what: 'The falling beacon\'s strobe and spectrum, for Stop 5.', step: 5 },
	{ id: 'board', room: 'lab', label: 'Evidence board', what: 'One card is pinned here after each stop.', step: 2 },
	{ id: 'shelf', room: 'lab', label: 'Sample shelf', what: 'Each container stays here after its stop.', step: 2 },
	{ id: 'probes', room: 'bay', label: 'Probe bay', what: 'Where returning probes leave their containers, at Stops 2 and 3.', step: 4 },
	{ id: 'airlock', room: 'airlock', label: 'Airlock control', what: 'Used once, for the walk at Stop 4.', step: 5 }
];

export const consoleById = id => CONSOLES.find( c => c.id === id );
