// Stateless rules shared by the match and its presentation.
const DEFAULT_TDM_LOADOUT = Object.freeze({ primary: 'm4', secondary: 'pistol', armor: false, frag: false });

function loadoutHasItem(loadout, item) {
  if (item.kind === 'armor') return loadout.armor;
  if (item.kind === 'nade') return loadout.frag;
  return loadout.primary === item.id || loadout.secondary === item.id;
}

function missionInteractionStatus(mission, player) {
  if (!mission || !['secure', 'extract'].includes(mission.stage) || !player.alive) return { active: false };
  const secure = mission.stage === 'secure', point = secure ? mission.intel : mission.extract;
  const distance = Math.hypot(player.x - point.x, player.z - point.z);
  const near = distance <= point.r;
  const reason = !near ? 'distance' : Math.abs(player.y - point.y) >= .65 || player.onGround === false ? 'ground'
    : Math.hypot(player.vx, player.vz) >= .6 ? 'moving' : 'ready';
  const duration = secure ? GAME.intelTime : GAME.extractTime;
  const elapsed = (secure ? mission.secureT : mission.extractT) || 0;
  return { active: true, secure, point, distance, near, reason, ready: reason === 'ready', duration, elapsed, remaining: Math.max(0, duration - elapsed) };
}
