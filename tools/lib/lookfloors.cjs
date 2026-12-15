// The floors of the look runs addressed by their place in the sequence they are cut from (red brick 1–2, glacier 3–4): the measuring
// scripts walk that sequence, the runs hold two floors each. layLookFloor(runSeed, sequenceFloor, opts) → the map the run lays there.
const path = require('path'), ROOT = path.resolve(__dirname, '../..');
const D = require(path.join(ROOT, 'live/data.js')), DG = require(path.join(ROOT, 'live/dungeon.js'));
const SEQUENCE_FLOORS = D.LOOK_FLOORS.map(([, , sequenceFloor]) => sequenceFloor);
const layLookFloor = (runSeed, sequenceFloor, opts = {}) => { const { mode, floor } = D.lookFloorAt(sequenceFloor);
  return DG.genFloor((runSeed * 31 + floor * D.FLOOR_SEED_STRIDE) >>> 0, floor, { mode, runSeed, from: 1, town: 0, ...opts }); };
module.exports = { SEQUENCE_FLOORS, layLookFloor };
