const { genFloor } = require('../../live/dungeon.js');
const { TILE, BIOMES, GEN_VERSION: GENERATOR_VERSION } = require('../../live/data.js');

const LIGHT_RADIUS_TILES = globalThis.DGX.LIGHT_R;

const SEED_RUNS = [
  { seed: 1, town: 0 }, { seed: 3, town: 0 }, { seed: 7, town: 0 }, { seed: 26837, town: 0 },
  { seed: 1, town: 1 }, { seed: 586791, town: 1 },
];
const FLOORS = Array.from({ length: 16 }, (_, index) => index + 1);
const FLOOR_TYPES = [
  { id: 'cave', title: 'Пещеры (9–12)' },
  { id: 'magma', title: 'Магма (13–16)' },
  { id: 'dungeon', title: 'Подземелье (1–2)' },
  { id: 'crypt', title: 'Крипты (3–4)' },
  { id: 'lava', title: 'Огненные глубины (5–6)' },
  { id: 'arcane', title: 'Чертоги (7–8)' },
];
const FOUR_TYPES = ['dungeon', 'crypt', 'lava', 'arcane'];
const FOUR_TYPES_ID = 'four';
const LOOKS_FLAG = '--looks';
const LOOKS_MODE = 'looks';   // not a run: the label of the look runs' floors, laid as the one sequence they are cut from
const { SEQUENCE_FLOORS: LOOKS_FLOORS, layLookFloor } = require('../lib/lookfloors.cjs');
const LOOK_COLUMNS = [
  { id: 'redbrick', title: 'Кирпич (тестовый забег, 1–2)' },
  { id: 'glacier', title: 'Ледник (тестовый забег, 3–4)' },
];

const SCREEN = { width: 1920, height: 1080 };
const SCREEN_TILES = { width: SCREEN.width / TILE, height: SCREEN.height / TILE };
const HERO_SAMPLE_STRIDE = 4;
const LIGHT_Y_SQUASH = 0.8;
const LIGHT_CORE_FRACTION = 0.5;
const LAVA_GLOW_SAMPLING = 2;
const STRAIGHT_RUN_MIN = 5;
const RAGGED_RUN_MAX = 2;
const ROCK_CELLS = new Set([0, 4]);
const FLOOR_CELL = 1;
const LAVA_CELL = 3;
const SIDES = [[0, -1], [0, 1], [-1, 0], [1, 0]];
const LIQUID_CELLS = new Set([3, 6]);
const BASIC_ROOM_TYPES = new Set(['combat', 'start', 'exit']);
const SHOP_PREFIX = 'shop_';
const STRUCTURAL_PROPS = new Set(['balustrade', 'stairs_tier']);
const WATER_CHANNEL_KINDS = new Set(['stream', 'spring']);
const TERRAIN_GLOW_KINDS = new Set(['shroom', 'shroom_a', 'shroom_b', 'crystal_cv', 'vent_mg', 'obsidian_mg']);
const FALL_KINDS = new Set(['fall', 'waterfall']);
const BRIDGE_AND_FORD_KINDS = new Set(['bridge', 'ford', 'neck', 'slabs', 'arch']);
const ISLAND_ROOM_TYPE = 'islet';
const PIT_SHAPE = 'pit';
const GALLERY_FLOOR_BIOME = { arcane: 'dungeon', default: 'arcane' };

const sum = (values) => values.reduce((total, value) => total + value, 0);
const mean = (values) => (values.length ? sum(values) / values.length : 0);
const countBy = (items, predicate) => items.reduce((total, item) => total + (predicate(item) ? 1 : 0), 0);
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

function floorSeed(seed, floor) { return (seed * 31 + floor * 1013) >>> 0; }

function generateFloors(mode, floorNumbers) {
  const floors = [];
  for (const { seed, town } of SEED_RUNS) {
    for (const floor of floorNumbers) {
      floors.push(mode === LOOKS_MODE ? layLookFloor(seed, floor, { town }) : genFloor(floorSeed(seed, floor), floor, { mode, runSeed: seed, from: 1, town }));
    }
  }
  return floors;
}

const cellAt = (map, x, y) => (x < 0 || y < 0 || x >= map.W || y >= map.H ? 0 : map.cells[y * map.W + x]);
const isRock = (map, x, y) => ROCK_CELLS.has(cellAt(map, x, y));
const cellOfPoint = (point) => [Math.floor(point.x / TILE), Math.floor(point.y / TILE)];

function floorCellList(map) {
  const cells = [];
  for (let y = 0; y < map.H; y++) for (let x = 0; x < map.W; x++) if (cellAt(map, x, y) === FLOOR_CELL) cells.push([x, y]);
  return cells;
}

function isScenicProp(decorItem) {
  return !decorItem.wall && !decorItem.n.startsWith(SHOP_PREFIX) && !STRUCTURAL_PROPS.has(decorItem.n);
}

function propsOf(map) {
  const furniture = map.decor.filter(isScenicProp).map((item) => ({ x: item.x, y: item.y, kind: item.n }));
  const breakables = map.pots.map((pot) => ({ x: pot.x, y: pot.y, kind: 'pot:' + pot.kind }));
  return furniture.concat(breakables);
}

function discreteLightsOf(map) {
  const fromTorches = map.torches.map((torch) => ({ x: torch.x, y: torch.y, kind: torch.kind, radius: LIGHT_RADIUS_TILES[torch.kind] }));
  const fromProps = map.decor.filter((item) => LIGHT_RADIUS_TILES[item.n] && !item.wall).map((item) => ({ x: item.x, y: item.y, kind: item.n, radius: LIGHT_RADIUS_TILES[item.n] }));
  const fromShrines = map.shrines.map((shrine) => ({ x: shrine.x, y: shrine.y, kind: 'shrine', radius: LIGHT_RADIUS_TILES.shrine }));
  const fromShopLanterns = map.shop && map.shop.lanterns ? map.shop.lanterns.map((lantern) => ({ x: lantern.x, y: lantern.y, kind: 'wall', radius: LIGHT_RADIUS_TILES.wall })) : [];
  return fromTorches.concat(fromProps, fromShrines, fromShopLanterns).filter((light) => light.radius);
}

function lavaGlowLightsOf(map) {
  const lights = [];
  for (let y = 0; y < map.H; y++) for (let x = 0; x < map.W; x++) {
    if (cellAt(map, x, y) !== LAVA_CELL || (x + y) % LAVA_GLOW_SAMPLING !== 0) continue;
    lights.push({ x: x * TILE + TILE / 2, y: y * TILE + TILE / 2, kind: 'lava', radius: LIGHT_RADIUS_TILES.lava });
  }
  return lights;
}

function litFloorShare(map, floorCells, lights, reachFraction = 1) {
  const lit = new Set();
  for (const light of lights) {
    const reach = light.radius * TILE * reachFraction;
    const [cx, cy] = cellOfPoint(light);
    const spanX = Math.ceil(light.radius) + 1;
    const spanY = Math.ceil(light.radius * LIGHT_Y_SQUASH) + 1;
    for (let y = cy - spanY; y <= cy + spanY; y++) for (let x = cx - spanX; x <= cx + spanX; x++) {
      if (cellAt(map, x, y) !== FLOOR_CELL) continue;
      const dx = x * TILE + TILE / 2 - light.x, dy = (y * TILE + TILE / 2 - light.y) / LIGHT_Y_SQUASH;
      if (Math.hypot(dx, dy) <= reach) lit.add(y * map.W + x);
    }
  }
  return floorCells.length ? lit.size / floorCells.length : 0;
}

// the share of the blocking cells in the halls (solid props, pots, chests) that stand on a hall's lanes: the shortest walks over its
// floor between every two of its openings (live/dungeon_ways.js, as the generator keeps them)
const WAYLESS_ROOMS = new Set(['shop', 'secret']);
function propsOnWayShare(map) {
  const { W } = map, DGX = globalThis.DGX, floor = (x, y) => map.cells[y * W + x] === FLOOR_CELL;
  const blocked = new Set([...map.block, ...map.pots.map((p) => Math.floor(p.y / TILE) * W + Math.floor(p.x / TILE))]);
  let inHalls = 0, onWay = 0;
  for (const room of map.rooms) { if (WAYLESS_ROOMS.has(room.type)) continue;
    const lane = DGX.lanesOf(room, W, floor, DGX.openingsOf(room, W, floor));
    for (let y = room.y; y < room.y + room.h; y++) for (let x = room.x; x < room.x + room.w; x++) { const k = y * W + x; if (!blocked.has(k)) continue; inHalls++; if (lane.has(k)) onWay++; } }
  return inHalls ? onWay / inHalls : 0;
}

function nearestSameKindShare(props) {
  if (props.length < 2) return 0;
  let same = 0;
  for (const prop of props) {
    let nearest = null, nearestDistance = Infinity;
    for (const other of props) {
      if (other === prop) continue;
      const distance = Math.hypot(prop.x - other.x, prop.y - other.y);
      if (distance < nearestDistance) { nearestDistance = distance; nearest = other; }
    }
    if (nearest.kind === prop.kind) same++;
  }
  return same / props.length;
}

function boundaryRunLengths(map) {
  const lengths = [];
  for (const [sideX, sideY] of SIDES) {
    const alongX = sideY !== 0;
    const lines = alongX ? map.H : map.W, cellsPerLine = alongX ? map.W : map.H;
    for (let line = 0; line < lines; line++) {
      let run = 0;
      for (let along = 0; along <= cellsPerLine; along++) {
        const x = alongX ? along : line, y = alongX ? line : along;
        const exposed = along < cellsPerLine && !isRock(map, x, y) && isRock(map, x + sideX, y + sideY);
        if (exposed) run++; else if (run) { lengths.push(run); run = 0; }
      }
    }
  }
  return lengths;
}

function cornerCount(map) {
  let corners = 0;
  for (let y = -1; y < map.H; y++) for (let x = -1; x < map.W; x++) {
    const open = [[0, 0], [1, 0], [0, 1], [1, 1]].filter(([dx, dy]) => !isRock(map, x + dx, y + dy)).length;
    if (open === 1 || open === 3) corners++;
  }
  return corners;
}

function shoreEdgeCount(map, floorCells) {
  let edges = 0;
  for (const [x, y] of floorCells) for (const [dx, dy] of SIDES) if (LIQUID_CELLS.has(cellAt(map, x + dx, y + dy))) edges++;
  return edges;
}

function wallStats(map) {
  const lengths = boundaryRunLengths(map);
  const edges = sum(lengths);
  const edgesIn = (predicate) => sum(lengths.filter(predicate));
  return {
    edges,
    straightShare: edges ? edgesIn((length) => length >= STRAIGHT_RUN_MIN) / edges : 0,
    raggedShare: edges ? edgesIn((length) => length <= RAGGED_RUN_MAX) / edges : 0,
    meanRun: lengths.length ? edges / lengths.length : 0,
    cornersPer100Edges: edges ? 100 * cornerCount(map) / edges : 0,
  };
}

function galleryCells(map) {
  const cells = new Set();
  for (const room of map.rooms) {
    if (!room.tier) continue;
    for (let y = room.y; y < room.tier.y; y++) for (let x = room.x; x < room.x + room.w; x++) cells.add(y * map.W + x);
  }
  return cells;
}

function zoneRooms(map) { return map.rooms.filter((room) => room.zone); }

function floorTextureAt(map, x, y, zones, gallery) {
  const zone = zones.find((room) => x >= room.x && x < room.x + room.w && y >= room.y && y < room.y + room.h);
  if (zone) return BIOMES[zone.zone].floor;
  if (gallery.has(y * map.W + x)) return BIOMES[GALLERY_FLOOR_BIOME[map.biome] || GALLERY_FLOOR_BIOME.default].floor;
  return BIOMES[map.biome].floor;
}

// the floor's small things: decals and the props that do not stand in the way (a bowl, a scroll, bones); the wall's details: what
// hangs on a wall face but a banner, a shop's sign or a torch
const smallThingsOf = (map) => map.decals.concat(map.decor.filter((item) => !item.wall && !item.solid && !item.n.startsWith(SHOP_PREFIX)));
const WALL_HANGINGS_LEFT_OUT = new Set(['banner']);
const wallDetailsOf = (map) => map.decor.filter((item) => item.wall && !WALL_HANGINGS_LEFT_OUT.has(item.n) && !item.n.startsWith(SHOP_PREFIX));
function topWallFaceCells(map) {
  let count = 0;
  for (let y = 2; y < map.H; y++) for (let x = 0; x < map.W; x++) if (cellAt(map, x, y) === FLOOR_CELL && ROCK_CELLS.has(cellAt(map, x, y - 1)) && ROCK_CELLS.has(cellAt(map, x, y - 2))) count++;
  return count;
}

function buildContext(map) {
  const floorCells = floorCellList(map);
  const props = propsOf(map);
  const discreteLights = discreteLightsOf(map);
  const lavaGlowLights = lavaGlowLightsOf(map);
  return {
    map, floorCells, props, discreteLights, lavaGlowLights,
    zones: zoneRooms(map), gallery: galleryCells(map),
    biome: BIOMES[map.biome],
    walls: wallStats(map),
  };
}

function heroPositions(context) {
  return context.floorCells.filter(([x, y]) => x % HERO_SAMPLE_STRIDE === 0 && y % HERO_SAMPLE_STRIDE === 0);
}

function viewAround(map, [cellX, cellY]) {
  const left = clamp(cellX * TILE + TILE / 2 - SCREEN.width / 2, 0, Math.max(0, map.W * TILE - SCREEN.width));
  const top = clamp(cellY * TILE + TILE / 2 - SCREEN.height / 2, 0, Math.max(0, map.H * TILE - SCREEN.height));
  return { left, top, right: left + SCREEN.width, bottom: top + SCREEN.height };
}

const inView = (view, point) => point.x >= view.left && point.x < view.right && point.y >= view.top && point.y < view.bottom;

function screenSnapshot(context, view) {
  const { map } = context;
  const x0 = Math.floor(view.left / TILE), x1 = Math.ceil(view.right / TILE), y0 = Math.floor(view.top / TILE), y1 = Math.ceil(view.bottom / TILE);
  const textures = new Set([context.biome.wall, context.biome.top]);
  let liquidInView = false, floorTiles = 0;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const cell = cellAt(map, x, y);
    if (cell === FLOOR_CELL) { floorTiles++; textures.add(floorTextureAt(map, x, y, context.zones, context.gallery)); }
    else if (LIQUID_CELLS.has(cell)) liquidInView = true;
  }
  if (liquidInView && context.biome.shore) textures.add(context.biome.shore);
  return {
    props: context.props.filter((prop) => inView(view, prop)),
    lights: context.discreteLights.filter((light) => inView(view, light)),
    lavaGlow: context.lavaGlowLights.filter((light) => inView(view, light)),
    decals: map.decals.filter((decal) => inView(view, decal)),
    smallThings: smallThingsOf(map).filter((item) => inView(view, item)),
    textures, floorTiles,
  };
}

function terrainFeatureKinds(map) {
  const kinds = [];
  for (const feature of map.waterFeatures || []) kinds.push('water:' + feature.kind);
  for (const feature of map.lavaFeatures || []) kinds.push('lava:' + feature.kind);
  for (const body of map.lavaBodies || []) kinds.push('body:' + body.kind);
  for (const stream of map.streams || []) kinds.push('stream:' + stream.kind);
  for (const crossing of map.crossings || []) kinds.push('cross:' + crossing.kind);
  for (const room of map.rooms) {
    if (room.type === ISLAND_ROOM_TYPE) kinds.push('room:islet');
    if (room.shape === PIT_SHAPE) kinds.push('room:pit');
  }
  return kinds;
}

const featuresOfKind = (map, predicate) => terrainFeatureKinds(map).filter(predicate).length;
const kindName = (kind) => kind.slice(kind.indexOf(':') + 1);

function setPieceCount(map) {
  return (map.events || []).length + map.rooms.filter((room) => room.hall).length + map.shrines.length + (map.serpentPools || []).length;
}

const hasCliff = (map) => (map.cliff ? 1 : 0);

const METRICS = [
  { id: 'decalsPer100Tiles', section: 'Декали и пол в кадре', label: 'Декали на 100 клеток пола', digits: 1, scope: 'floor',
    measure: ({ map, floorCells }) => 100 * map.decals.length / floorCells.length },
  { id: 'decalKinds', section: 'Декали и пол в кадре', label: 'Видов декалей на этаж', digits: 1, scope: 'floor',
    measure: ({ map }) => new Set(map.decals.map((decal) => decal.n)).size },
  { id: 'floraPer100Tiles', section: 'Декали и пол в кадре', label: 'Растительность (flora) на 100 клеток пола', digits: 1, scope: 'floor',
    measure: ({ map, floorCells }) => 100 * (map.flora || []).length / floorCells.length },
  { id: 'floorTilesPerScreen', section: 'Декали и пол в кадре', label: 'Клеток пола в кадре (экран — 60×33,75 клетки)', digits: 0, scope: 'screen',
    measure: (snapshot) => snapshot.floorTiles },
  { id: 'decalsPerScreen', section: 'Декали и пол в кадре', label: 'Декалей на экран', digits: 1, scope: 'screen',
    measure: (snapshot) => snapshot.decals.length },

  { id: 'smallThingsPerScreen', section: 'Наполнение облика', label: 'Мелочи и пятен на экран (декали и проходимые мелкие пропсы; имена без картинок тоже)', digits: 1, scope: 'screen',
    measure: (snapshot) => snapshot.smallThings.length },
  { id: 'smallThingKinds', section: 'Наполнение облика', label: 'Видов мелочи и пятен на этаж', digits: 1, scope: 'floor',
    measure: ({ map }) => new Set(smallThingsOf(map).map((item) => item.n)).size },
  { id: 'wallDetailsPer8Face', section: 'Наполнение облика', label: 'Деталей стены на 8 клеток лица верхних стен (без знамён и факелов)', digits: 2, scope: 'floor',
    measure: ({ map }) => 8 * wallDetailsOf(map).length / Math.max(1, topWallFaceCells(map)) },
  { id: 'wallDetailKinds', section: 'Наполнение облика', label: 'Видов деталей стены на этаж', digits: 1, scope: 'floor',
    measure: ({ map }) => new Set(wallDetailsOf(map).map((item) => item.n)).size },
  { id: 'setHalls', section: 'Наполнение облика', label: 'Залов с набором по плану (стол с лавками, бочки в ряд, клетки, помост) на этаж', digits: 1, scope: 'floor',
    measure: ({ map }) => countBy(map.rooms, (room) => room.set) },
  { id: 'rimPieces', section: 'Наполнение облика', label: 'Кусков края на углах и концах низкого бортика на этаж', digits: 1, scope: 'floor',
    measure: ({ map }) => (map.trim || []).length },

  { id: 'propsPerRoom', section: 'Пропсы', label: 'Пропсов на комнату', digits: 1, scope: 'floor',
    measure: ({ map, props }) => props.length / countBy(map.rooms, (room) => room.type !== 'shop') },
  { id: 'propsPerScreen', section: 'Пропсы', label: 'Пропсов на экран 1920×1080', digits: 1, scope: 'screen',
    measure: (snapshot) => snapshot.props.length },
  { id: 'propKindsPerScreen', section: 'Пропсы', label: 'Разных видов пропсов в кадре', digits: 1, scope: 'screen',
    measure: (snapshot) => new Set(snapshot.props.map((prop) => prop.kind)).size },
  { id: 'propKindsPerFloor', section: 'Пропсы', label: 'Разных видов пропсов на этаж', digits: 1, scope: 'floor',
    measure: ({ props }) => new Set(props.map((prop) => prop.kind)).size },
  { id: 'sameNeighbourShare', section: 'Пропсы', label: 'Доля пропсов, чей ближайший сосед того же вида', digits: 2, scope: 'floor',
    measure: ({ props }) => nearestSameKindShare(props) },
  { id: 'propsOnWayShare', section: 'Пропсы', label: 'Доля занятых клеток залов на осевых линиях между входами', digits: 3, scope: 'floor',
    measure: ({ map }) => propsOnWayShare(map) },

  { id: 'lightsPerScreen', section: 'Свет', label: 'Источников света на экран (факелы, жаровни, светящиеся пропсы)', digits: 1, scope: 'screen',
    measure: (snapshot) => snapshot.lights.length },
  { id: 'terrainLightsPerScreen', section: 'Свет', label: 'из них светит сам рельеф (грибы, кристаллы пещер, жерла, обсидиан)', digits: 1, scope: 'screen',
    measure: (snapshot) => countBy(snapshot.lights, (light) => TERRAIN_GLOW_KINDS.has(light.kind)) },
  { id: 'lightKindsPerScreen', section: 'Свет', label: 'Разных видов света в кадре (с лавой)', digits: 1, scope: 'screen',
    measure: (snapshot) => new Set(snapshot.lights.map((light) => light.kind).concat(snapshot.lavaGlow.length ? ['lava'] : [])).size },
  { id: 'lavaGlowPerScreen', section: 'Свет', label: 'Точек свечения лавы на экран', digits: 1, scope: 'screen',
    measure: (snapshot) => snapshot.lavaGlow.length },
  { id: 'litFloorShare', section: 'Свет', label: 'Доля пола в свете источников', digits: 2, scope: 'floor',
    measure: ({ map, floorCells, discreteLights, lavaGlowLights }) => litFloorShare(map, floorCells, discreteLights.concat(lavaGlowLights)) },

  { id: 'litCoreShare', section: 'Свет', label: `Доля пола в ядре света (до ${LIGHT_CORE_FRACTION} радиуса источника)`, digits: 2, scope: 'floor',
    measure: ({ map, floorCells, discreteLights, lavaGlowLights }) => litFloorShare(map, floorCells, discreteLights.concat(lavaGlowLights), LIGHT_CORE_FRACTION) },

  { id: 'waterCells', section: 'Рельеф', label: 'Клеток воды (мелкой) на этаж', digits: 0, scope: 'floor',
    measure: ({ map }) => (map.water || []).length },
  { id: 'deepWaterCells', section: 'Рельеф', label: 'Клеток глубокой воды на этаж', digits: 0, scope: 'floor',
    measure: ({ map }) => Math.max(0, (map.deep || 0) - (map.pits || []).length) },
  { id: 'lavaCells', section: 'Рельеф', label: 'Клеток лавы на этаж', digits: 0, scope: 'floor',
    measure: ({ map }) => map.lava || 0 },
  { id: 'crustCells', section: 'Рельеф', label: 'Клеток корки на этаж', digits: 0, scope: 'floor',
    measure: ({ map }) => (map.crust || []).length },
  { id: 'chasmCells', section: 'Рельеф', label: 'Клеток пропасти (провалы и настилы над ними) на этаж', digits: 0, scope: 'floor',
    measure: ({ map }) => (map.pits || []).length + (map.chasmUnder || []).length },
  { id: 'crossings', section: 'Рельеф', label: 'Мостов, бродов и переправ на этаж', digits: 1, scope: 'floor',
    measure: ({ map }) => featuresOfKind(map, (kind) => kind.startsWith('cross:') && BRIDGE_AND_FORD_KINDS.has(kindName(kind))) },
  { id: 'falls', section: 'Рельеф', label: 'Лавопадов и водопадов на этаж', digits: 1, scope: 'floor',
    measure: ({ map }) => featuresOfKind(map, (kind) => FALL_KINDS.has(kindName(kind))) },
  { id: 'islands', section: 'Рельеф', label: 'Островов на этаж', digits: 1, scope: 'floor',
    measure: ({ map }) => featuresOfKind(map, (kind) => kind === 'room:islet') },
  { id: 'channels', section: 'Рельеф', label: 'Каналов и русел (ручьи, родники, реки лавы) на этаж', digits: 1, scope: 'floor',
    measure: ({ map }) => featuresOfKind(map, (kind) => WATER_CHANNEL_KINDS.has(kindName(kind)) || kind === 'body:river' || kind.startsWith('stream:')) },
  { id: 'shoreEdgesPer100Tiles', section: 'Рельеф', label: 'Длина берега (края пола у глубокой воды, лавы, пропасти) на 100 клеток пола, клеток', digits: 1, scope: 'floor',
    measure: ({ map, floorCells }) => 100 * shoreEdgeCount(map, floorCells) / floorCells.length },
  { id: 'terrainFeatures', section: 'Рельеф', label: 'Деталей рельефа всего на этаж', digits: 1, scope: 'floor',
    measure: ({ map }) => terrainFeatureKinds(map).length },
  { id: 'terrainFeatureKinds', section: 'Рельеф', label: 'Разных видов деталей рельефа на этаж', digits: 1, scope: 'floor',
    measure: ({ map }) => new Set(terrainFeatureKinds(map)).size },
  { id: 'plateauShare', section: 'Рельеф', label: 'Доля этажей-плато (карта с уступом)', digits: 2, scope: 'floor',
    measure: ({ map }) => hasCliff(map) },

  { id: 'straightWallShare', section: 'Стены', label: `Доля края в прямых отрезках от ${STRAIGHT_RUN_MIN} клеток`, digits: 2, scope: 'floor',
    measure: ({ walls }) => walls.straightShare },
  { id: 'raggedWallShare', section: 'Стены', label: `Доля края в рваных отрезках до ${RAGGED_RUN_MAX} клеток`, digits: 2, scope: 'floor',
    measure: ({ walls }) => walls.raggedShare },
  { id: 'meanWallRun', section: 'Стены', label: 'Средняя длина прямого отрезка края, клеток', digits: 1, scope: 'floor',
    measure: ({ walls }) => walls.meanRun },
  { id: 'cornersPer100Edges', section: 'Стены', label: 'Углов на 100 клеток края', digits: 1, scope: 'floor',
    measure: ({ walls }) => walls.cornersPer100Edges },
  { id: 'shaderWallShare', section: 'Стены', label: 'Доля этажей, где край рисует шейдер (скруглён), а не кладка', digits: 2, scope: 'floor',
    measure: ({ biome, map }) => (biome.cave || map.cliff ? 1 : 0) },

  { id: 'specialRooms', section: 'Залы', label: 'Особых комнат на этаж (босс, лавка, тайник, святилище, остров)', digits: 1, scope: 'floor',
    measure: ({ map }) => countBy(map.rooms, (room) => !BASIC_ROOM_TYPES.has(room.type)) },
  { id: 'roomPlanKinds', section: 'Залы', label: 'Разных планов комнат (plan) на этаж', digits: 1, scope: 'floor',
    measure: ({ map }) => new Set(map.rooms.map((room) => room.plan).filter(Boolean)).size },
  { id: 'shapedRooms', section: 'Залы', label: 'Комнат не-прямоугольной формы или особого вида на этаж', digits: 1, scope: 'floor',
    measure: ({ map }) => countBy(map.rooms, (room) => (room.shape && room.shape !== 'rect' && room.shape !== 'closet') || room.kind || room.hall || room.form) },
  { id: 'setPieces', section: 'Залы', label: 'Сет-пьес на этаж (события, залы-сцены, святилища, змеиные пруды)', digits: 1, scope: 'floor',
    measure: ({ map }) => setPieceCount(map) },
  { id: 'hazards', section: 'Залы', label: 'Ловушек среды на этаж (жерла, обвалы, приливы)', digits: 1, scope: 'floor',
    measure: ({ map }) => (map.hazards || []).length },

  { id: 'texturesPerScreen', section: 'Текстуры', label: 'Разных текстур в кадре (пол, стена, верх стены, берег)', digits: 2, scope: 'screen',
    measure: (snapshot) => snapshot.textures.size },
  { id: 'floorTexturesPerFloor', section: 'Текстуры', label: 'Разных текстур пола на этаж', digits: 2, scope: 'floor',
    measure: ({ map, floorCells, zones, gallery }) => new Set(floorCells.map(([x, y]) => floorTextureAt(map, x, y, zones, gallery))).size },
];

function measureAll(maps) {
  return maps.map((map) => {
    const context = buildContext(map);
    const screens = heroPositions(context).map((position) => screenSnapshot(context, viewAround(map, position)));
    const values = {};
    for (const metric of METRICS) {
      values[metric.id] = metric.scope === 'floor' ? metric.measure(context) : mean(screens.map((snapshot) => metric.measure(snapshot, context)));
    }
    return { biome: map.biome, look: map.look, floor: map.floor, seed: map.seed, values };
  });
}

function columnsOf(measured, lookRows) {
  const columns = FLOOR_TYPES.map((type) => ({ ...type, rows: measured.filter((row) => row.biome === type.id) }));
  columns.push({ id: FOUR_TYPES_ID, title: 'Четыре типа (1–8)', rows: measured.filter((row) => FOUR_TYPES.includes(row.biome)) });
  if (lookRows) for (const look of LOOK_COLUMNS) columns.push({ ...look, rows: lookRows.filter((row) => row.look === look.id) });
  return columns;
}

const valueOf = (column, metric) => mean(column.rows.map((row) => row.values[metric.id]));
const format = (value, digits) => value.toFixed(digits);

function ratio(numerator, denominator) {
  if (!denominator) return numerator ? '∞' : '-';
  return (numerator / denominator).toFixed(2);
}

function tableRows(columns) {
  const byId = Object.fromEntries(columns.map((column) => [column.id, column]));
  return METRICS.map((metric) => {
    const cells = columns.map((column) => format(valueOf(column, metric), metric.digits));
    const cave = valueOf(byId.cave, metric), magma = valueOf(byId.magma, metric), four = valueOf(byId[FOUR_TYPES_ID], metric);
    return { metric, cells: cells.concat(ratio(cave, four), ratio(magma, four)) };
  });
}

function headerCells(columns) {
  return ['Метрика'].concat(columns.map((column) => column.title), ['пещеры / четыре', 'магма / четыре']);
}

function renderMarkdown(columns) {
  const header = headerCells(columns);
  const lines = [];
  let section = null;
  for (const { metric, cells } of tableRows(columns)) {
    if (metric.section !== section) {
      section = metric.section;
      lines.push('', `### ${section}`, '', `| ${header.join(' | ')} |`, `|${header.map((_, index) => (index ? '---:' : ':---')).join('|')}|`);
    }
    lines.push(`| ${metric.label} | ${cells.join(' | ')} |`);
  }
  return lines.slice(1).join('\n');
}

function renderText(columns) {
  const header = headerCells(columns);
  const rows = tableRows(columns);
  const labelWidth = Math.max(...rows.map(({ metric }) => metric.label.length));
  const lines = [header.map((cell, index) => (index ? cell.padStart(Math.max(cell.length, 8)) : cell.padEnd(labelWidth))).join('  ')];
  for (const { metric, cells } of rows) {
    lines.push([metric.label.padEnd(labelWidth)].concat(cells.map((cell, index) => cell.padStart(Math.max(header[index + 1].length, 8)))).join('  '));
  }
  return lines.join('\n');
}

function renderJson(measured) {
  return JSON.stringify(measured.map((row) => ({ ...row, values: Object.fromEntries(Object.entries(row.values).map(([id, value]) => [id, +value.toFixed(4)])) })), null, 1);
}

function banner(columns) {
  const floorsOf = (column) => column.rows.length;
  const runs = SEED_RUNS.map(({ seed, town }) => `${seed}${town ? ' (город)' : ''}`).join(', ');
  const counts = columns.map((column) => `${column.title}: ${floorsOf(column)}`).join('; ');
  return `floorrich: GEN_VERSION ${GENERATOR_VERSION}, сиды ${runs}; этажей: ${counts}; экран ${SCREEN.width}×${SCREEN.height} (${SCREEN_TILES.width}×${SCREEN_TILES.height} клеток), шаг героя ${HERO_SAMPLE_STRIDE} клетки`;
}

function main(argv) {
  const measured = measureAll(generateFloors('campaign', FLOORS));
  const lookRows = argv.includes(LOOKS_FLAG) ? measureAll(generateFloors(LOOKS_MODE, LOOKS_FLOORS)) : null;
  const columns = columnsOf(measured, lookRows);
  if (argv.includes('--json')) { console.log(renderJson(lookRows ? measured.concat(lookRows) : measured)); return; }
  console.log(banner(columns));
  console.log(argv.includes('--markdown') ? renderMarkdown(columns) : renderText(columns));
}

if (require.main === module) main(process.argv.slice(2));
module.exports = { METRICS, SEED_RUNS, LOOKS_MODE, LOOKS_FLOORS, generateFloors, measureAll };
