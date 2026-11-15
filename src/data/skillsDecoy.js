// File: src/data/skillsDecoy.js
// 分身の拘束（battle/combatEnemy.js の enemyDecide）。分身を出す子（強敵）は自分の拘束の技を持たないので、分身はこの技で抱きついてくる。
//   チャームポイントの部位ごとに 1 つ（本体の部位の技を使う）。吸われる量は balance.js の gimmick.decoyBindDrain でも控えめ
export const DECOY_BIND_OF = { mouth: 'decoyHoldMouth', bust: 'decoyHoldBust', hip: 'decoyHoldHip', hand: 'decoyHoldHand', foot: 'decoyHoldFoot' };

const HOLD = (attr) => ({ category: 'bind', attr, fx: 'embrace', se: 'heartSteal' });
export const DECOY_SKILL_DEFS = {
  decoyHoldMouth: HOLD('mouth'),
  decoyHoldBust: HOLD('bust'),
  decoyHoldHip: HOLD('hip'),
  decoyHoldHand: HOLD('hand'),
  decoyHoldFoot: HOLD('foot')
};

export const DECOY_SKILL_NAMES = {
  decoyHoldMouth: { name: '分身の抱擁（くちびる）', kind: 'bind', attr: 'mouth' },
  decoyHoldBust: { name: '分身の抱擁（むね）', kind: 'bind', attr: 'bust' },
  decoyHoldHip: { name: '分身の抱擁（おしり）', kind: 'bind', attr: 'hip' },
  decoyHoldHand: { name: '分身の抱擁（おてて）', kind: 'bind', attr: 'hand' },
  decoyHoldFoot: { name: '分身の抱擁（あし）', kind: 'bind', attr: 'foot' }
};

export const DECOY_SKILL_NUMS = Object.fromEntries(Object.keys(DECOY_SKILL_DEFS).map((id) => [id, { mpRate: 0.1, range: 1 }]));
