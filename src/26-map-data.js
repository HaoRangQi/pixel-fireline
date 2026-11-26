// ─────────────────────────────────────────────────────────────
// 26-map-data.js — 原创地图目录。MAP 只持有当前地图的运行时状态。
// 战术位置、出生、导航候选点与几何入口由同一 descriptor 提供。
// ─────────────────────────────────────────────────────────────

function mapSpawnRows(sign) {
  return [24.5, 21.5].flatMap(z => [-7.5, -4.5, -1.5, 1.5, 4.5, 7.5].map(x => [x, z * sign]));
}
const MAP_GRID_POINTS = [];
for (let z = -24; z <= 24; z += 4) for (let x = -24; x <= 24; x += 4) MAP_GRID_POINTS.push([x, z]);

const MAPS = {
  harbor: {
    id: 'harbor', name: '灰港 · 3 号泊位', subtitle: 'GREY HARBOR / DOCK 03 / DUSK',
    brief: '暮色压在集装箱码头。守住两侧仓库与中路，阻止潜伏者炸开灰港的货运咽喉。',
    terrain: '灰港甲板', environment: 'harbor', half: 28, wallIn: 27.3, theme: {},
    sites: { A: { x: -15.5, z: 7, r: 3.6, label: 'A' }, B: { x: 15.5, z: 7, r: 3.6, label: 'B' } },
    playerSpawn: { x: 0, z: 23.6, yaw: 0 },
    spawns: {
      atk: [[-3, -24], [0, -23], [3, -24], [6, -22], [-6, -22], [-9, -26], [9, -26], [-12, -26], [12, -26], [-3, -26], [3, -26], [0, -26]],
      def: [[-3, 22], [3, 22], [6, 21], [-6, 21], [-9, 26], [9, 26], [-12, 26], [12, 26], [-3, 26], [3, 26], [6, 26], [-6, 26]],
    },
    spawnAreas: { atk: [-13, 13, -26.2, -21], def: [-13, 13, 21, 26.2] },
    lamps: [
      { x: -22, z: -12, y: 4.7 }, { x: 22, z: -12, y: 4.7 },
      { x: -17, z: 17, y: 4.7 }, { x: 17, z: 17, y: 4.7 },
      { x: 6, z: -3, y: 4.7 }, { x: -6, z: -4, y: 4.7 },
      { x: -5.6, z: -17.8, y: 4.7 }, { x: 5.6, z: 17.8, y: 4.7 },
    ],
    navPoints: [
      [-3, -24], [0, -23], [3, -24], [-17, -20], [0, -17], [17, -20],
      [-20, -15], [-20, -9], [-19.2, -2], [-20, 5], [-17, 10], [-15, 15],
      [20, -15], [20, -9], [20, -2], [18, 5.6], [17, 10], [15, 15.8],
      [-4, -13], [4, -13], [-6, -6], [5, -7], [-3, 1], [3, 3], [-6, 9], [6, 9], [0, 13],
      [-10, 17], [-3, 22], [3, 22], [10, 17], [-15, 16], [15, 16], [0, 19],
      [-13, 4], [-18, 4.8], [-13.8, 12], [12, 4], [18, 4.8], [13.8, 12],
      [-10, -3], [10, -3], [-7, -15], [9, -14], [-9.5, 8], [9.5, 8], [-22, 14.8], [22, 14.8], [0, 1.5],
      [-17, -26], [17, -26], [-6, -26], [6, -26],
    ],
    tactics: {
      defendPosts: { A: [[-18, 4.8], [-13.8, 12], [-17, 10], [-13, 4]], B: [[18, 4.8], [13.8, 12], [17, 10], [12, 4]], mid: [[-10, -3], [10, -3], [0, 1.5], [-6, 9], [6, 9]] },
      attackCover: { A: [[-18, 4.8], [-17, 10], [-13.8, 12], [-9.5, 8]], B: [[18, 4.8], [17, 10], [13.8, 12], [9.5, 8]] },
      attackStage: { A: [[-9.5, 8], [-13.8, 12], [-6, 9], [-17, 10]], B: [[9.5, 8], [13.8, 12], [6, 9], [17, 10]] },
      attackLanes: [[[-17, -20], [-20, -9], [-19.2, -2], [-20, 5]], [[0, -17], [-6, -6], [0, 1.5]], [[17, -20], [20, -9], [20, -2], [18, 5.6]]],
    },
    build: () => buildHarborMap(),
    backdrop: () => buildBackdrop(),
  },
  saltcity: {
    id: 'saltcity', name: '盐城 · 旧市集', subtitle: 'SALT CITY / OLD BAZAAR / HIGH SUN',
    brief: '砂岩街巷围绕旧市集展开。西侧长街通向 A 庭院，东侧拱廊直达 B 货栈；争夺中央水井即可快速转点。',
    terrain: '砂岩街区', environment: 'desert', half: 28, wallIn: 27.3,
    theme: { hemiSky: 0xb7cbd4, hemiGround: 0x998a70, hemiInt: 1.5, sunColor: 0xffdda3, sunInt: 2.1,
      sunDir: [-0.5, 0.72, -0.28], fillColor: 0x96b9cf, fillInt: 0.8, fogColor: 0xb8a187, fogDensity: 0.0035,
      skyTop: 0x5884a5, skyHor: 0xe3c499, skySun: 0xffe5b0, skyCloud: 0xe8d6bd, skyCloudDark: 0x8e9eaa,
      exposure: 1.02, saturation: 1.0, lampColor: 0xffd79a, lampInt: 80, mistAmb: 0x655b4d, mist: [-0.35, 0.25, 0.06, 0.035], lift: 0x16160e },
    sites: { A: { x: -18, z: 9, r: 3.6, label: 'A' }, B: { x: 18, z: 9, r: 3.6, label: 'B' } },
    playerSpawn: { x: 0, z: 25, yaw: 0 }, spawns: { atk: mapSpawnRows(-1), def: mapSpawnRows(1) },
    spawnAreas: { atk: [-13, 13, -26, -20.5], def: [-13, 13, 20.5, 26] },
    lamps: [{ x: -24, z: -15, y: 4.7 }, { x: 24, z: -12, y: 4.7 }, { x: -24, z: 15, y: 4.7 }, { x: 24, z: 15, y: 4.7 }, { x: -5, z: 12, y: 4.7 }, { x: 5, z: -10, y: 4.7 }],
    navPoints: MAP_GRID_POINTS,
    tactics: {
      defendPosts: { A: [[-21, 7], [-18, 14], [-13, 10], [-15, 2]], B: [[21, 7], [17, 14], [13, 9], [18, 2]], mid: [[-3, 5], [3, 8], [0, 13], [-4, -1], [4, -6]] },
      attackCover: { A: [[-21, 7], [-18, 14], [-13, 10], [-15, 2]], B: [[21, 7], [17, 14], [13, 9], [18, 2]] },
      attackStage: { A: [[-15, 2], [-13, 10], [-18, 14], [-21, 7]], B: [[18, 2], [13, 9], [17, 14], [21, 7]] },
      attackLanes: [[[-21, -20], [-21, -11], [-21, -1], [-20, 4]], [[-5, -20], [-4.5, -11], [-4, -1], [0, 5]], [[21, -20], [21, -11], [21, -1], [20, 4]]],
    },
    build: () => buildSaltcityMap(),
    backdrop: () => buildInlandBackdrop(),
  },
  railyard: {
    id: 'railyard', name: '铁栈 · 货运枢纽', subtitle: 'IRON SIDING / FREIGHT TERMINAL / BLUE HOUR',
    brief: '停驶货列把调车场切成错位走廊。沿西侧维修线突入 A 装卸区，穿过中央吊架转往东侧 B 信号站。',
    terrain: '铁路货场', environment: 'rail', half: 28, wallIn: 27.3,
    theme: { hemiSky: 0xb9d0e3, hemiGround: 0x6a7c84, hemiInt: 1.65, sunColor: 0xb8d4ee, sunInt: 1.25,
      sunDir: [0.32, 0.42, -0.7], fillColor: 0xa0c0dc, fillInt: 0.85, fogColor: 0x536777, fogDensity: 0.0045,
      skyTop: 0x162d46, skyHor: 0x8da3af, skySun: 0xb6d6ed, skyCloud: 0x748798, skyCloudDark: 0x344b63,
      exposure: 1.1, saturation: 0.96, lampColor: 0xffba65, lampInt: 190, mistAmb: 0x2c4258, mist: [-0.35, 0.32, 0.1, 0.06], waterSky: 0x617b8c },
    sites: { A: { x: -17, z: 3, r: 3.6, label: 'A' }, B: { x: 18, z: 12, r: 3.6, label: 'B' } },
    playerSpawn: { x: 0, z: 25, yaw: 0 }, spawns: { atk: mapSpawnRows(-1), def: mapSpawnRows(1) },
    spawnAreas: { atk: [-13, 13, -26, -20.5], def: [-9, 9, 21.5, 26] },
    lamps: [{ x: -24, z: -19, y: 4.7 }, { x: 24, z: -19, y: 4.7 }, { x: -24, z: 18, y: 4.7 }, { x: 24, z: 22, y: 4.7 }, { x: -5, z: -6, y: 4.7 }, { x: 6, z: 6, y: 4.7 }, { x: -18, z: 8, y: 4.7 }, { x: 19, z: 4, y: 4.7 }],
    navPoints: MAP_GRID_POINTS,
    tactics: {
      defendPosts: { A: [[-19, 0], [-17, 7], [-13, 4], [-19.5, 10]], B: [[18, 7], [18, 16], [14, 11], [24, 3]], mid: [[-4, 0], [5, 3], [0, 9], [-3, 15], [7, -7]] },
      attackCover: { A: [[-19, 0], [-17, 7], [-13, 4], [-19.5, 10]], B: [[18, 7], [18, 16], [14, 11], [24, 3]] },
      attackStage: { A: [[-19, 0], [-13, 4], [-17, 7], [-19.5, 10]], B: [[18, 7], [14, 11], [18, 16], [24, 3]] },
      attackLanes: [[[-18, -20], [-18, -11], [-18, -2]], [[-3, -20], [-3, -11], [-4, -2], [-3, 6]], [[18, -20], [18, -11], [18, -2], [18, 5]]],
    },
    build: () => buildRailyardMap(),
    backdrop: () => buildInlandBackdrop(),
  },
};
