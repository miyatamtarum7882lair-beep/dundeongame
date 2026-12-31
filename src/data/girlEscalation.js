// File: src/data/girlEscalation.js
// 2026-11-30：子ごとの技のテコ入れ（docs/girl-web-escalation.md の「3. 子ごとの案」）。しくみは battle/combatEscalation.js
//   段（その子のスキルウェブの進み）：段 1 はじめ／段 2 開いたノード 30%／段 3 60% か 1 周／段 4 2 周以上
//   t2：段 2 から、技が当たると（くじで）つく副次効果
//   t3：段 3 から、技が「育った技」になると（くじで）、溜めてから当たり、新しいしくみ（封印・呼び寄せ・地形 など）につながる
//   t4：段 4 から、大技が必殺化（カットイン・溜め・画面全体の演出）。名前と、そのときの効果
//   rework：我慢だけを削っていた技の作り替え（skillId → 効果。'exp' は経験値も吸う技に）
//
// 効果の種類（fx の kind）
//   weak    { id, pct }          「◯◯に弱い」が上がる
//   spill   { n, piece }         まき散らし（piece：スキル・ノードも 1 つ）
//   seal    { turns }            主人公のスキルを封印
//   node    {}                   スキルウェブのノードを 1 つ、その階のあいだ閉じる（上書き）
//   stat    { stat }             能力を奪う（rp 雪辱ポイント・mpMax 我慢の最大値・guard 部位への抵抗・resist 耐性）
//   status  { id, turns }        一時状態（gazeLocked 見とれ・charmed 動けない・weakExposed 吸われやすい）
//   call    { n, steps }         呼び寄せ：まわりの子が、主人公のほうへ寄ってくる
//   terrain { terrain, label }   地形変え（slick 滑る床・scent 香り・sofa 座りこむ・light 見とれる光・stage その子の舞台・fence 柵）
//   exp     { levels }           経験値を、その段数ぶん吸う
//   buff    { mul, range }       まわりの子が強くなる
//   pamper  { heal, maxMp }      甘やかし：我慢が少し戻るが、最大値が下がる（得に見えて損）
//   copy    {}                   写し取り：主人公が最後に使ったスキルを写し取り、使い返す（そのスキルは数ターン使えない）
//   reserve { turns }            予約：turns ターン後、どこにいても吸いに来る（その子を叩けば取り消せる）
//   promise {}                   約束「次のターン、動かないで」：動けば大きく削られ、動かなければ、その子の次の技が強い
//   sigil   { need }             聖印：need 個で跪かされる（1 ターン動けない・経験値を吸われる）
//   mark    {}                   指名：指名の印。印のある主人公に技を当てた子は強くなり、印は次の子へ
//   jar     { need }             吸い溜め：技が当たるたびにハートの瓶に溜め、need 回で一気に浴びせる
//   shoo    {}                   追い払い：まわりの子を追い払い、しばらく、ひとりじめ（その子の技が強い）
//   share   { turns }            くっついて感覚共有：そのあいだ、ほかの子の技が当たるたび、経験値も吸われる

const E = (label, ...fx) => ({ label, fx });

export const GIRL_ESCALATION = {
  // ---- ステージ 1 ----
  thiefChan: {
    t2: E('スキルを盗み見', { kind: 'seal', turns: 2 }),
    t3: E('盗んだものを、床に', { kind: 'spill', n: 1, piece: true }),
    t4: { name: '大泥棒', fx: [{ kind: 'stat', stat: 'mana' }, { kind: 'seal', turns: 3 }, { kind: 'spill', n: 2, piece: true }] },
    rework: { thiefPeek: { kind: 'copy' } }
  },
  kissDevil: {
    t2: E('キスマークで、耳が弱く', { kind: 'weak', id: 'ear', pct: 1 }),
    t3: E('キスマークの吸い上げ', { kind: 'exp', levels: 2 }, { kind: 'spill', n: 1 }),
    t4: { name: '千のキス', fx: [{ kind: 'exp', levels: 5 }, { kind: 'spill', n: 3 }, { kind: 'weak', id: 'mouth', pct: 2 }] },
    rework: { kissTriple: { kind: 'exp' } }
  },
  peachGal: {
    t2: E('振り回して、まき散らす', { kind: 'spill', n: 1 }),
    t3: E('お尻の回転で、甘い匂い', { kind: 'terrain', terrain: 'scent', label: '桃色の匂い' }),
    t4: { name: '桃色竜巻', fx: [{ kind: 'call', n: 4, steps: 3 }, { kind: 'spill', n: 3 }] },
    rework: {}
  },
  jitoMaid: {
    t2: E('宣言した部位を封印', { kind: 'seal', turns: 2 }),
    t3: E('お嬢様方、こちらに', { kind: 'call', n: 3, steps: 3 }),
    t4: { name: '総点検', fx: [{ kind: 'call', n: 5, steps: 4 }, { kind: 'stat', stat: 'mana' }, { kind: 'stat', stat: 'resist' }] },
    rework: { maidReport: { kind: 'seal', turns: 2 }, maidZone: { kind: 'terrain', terrain: 'slick', label: '掃除したての床' } }
  },
  sweetOnee: {
    t2: E('甘やかし', { kind: 'pamper', heal: 0.06, manaMul: 1 }),
    t3: E('ここで休んでいく？', { kind: 'promise' }),
    t4: { name: 'ずっと甘やかし', fx: [{ kind: 'pamper', heal: 0.15, manaMul: 3 }, { kind: 'status', id: 'charmed', turns: 1 }, { kind: 'exp', levels: 3 }] },
    rework: { sweetBeckon: { kind: 'stat', stat: 'mana' } }
  },
  fallenSister: {
    t2: E('跪かせて、こぼす', { kind: 'spill', n: 2 }),
    t3: E('聖印', { kind: 'sigil', need: 3 }),
    t4: { name: '堕天の審判', fx: [{ kind: 'status', id: 'charmed', turns: 1 }, { kind: 'spill', n: 4, piece: true }, { kind: 'stat', stat: 'resist' }] },
    rework: { sisterDecree: { kind: 'seal', turns: 2 } }
  },
  fallenDancer: {
    t2: E('鈴の音で、みんなが速く', { kind: 'buff', mul: 1.15, range: 4 }),
    t3: E('花びらの舞台', { kind: 'terrain', terrain: 'light', label: '花びらの舞台' }),
    t4: { name: '堕落の舞', fx: [{ kind: 'status', id: 'gazeLocked', turns: 2 }, { kind: 'call', n: 4, steps: 3 }, { kind: 'buff', mul: 1.3, range: 5 }] },
    rework: {}
  },
  pinkBreathImp: {
    t2: E('吐息の霧で、こぼれやすく', { kind: 'spill', n: 1 }),
    t3: E('霧が広がる', { kind: 'terrain', terrain: 'scent', label: '桃色の霧' }),
    t4: { name: '桃色の海', fx: [{ kind: 'terrain', terrain: 'scent', label: '桃色の海' }, { kind: 'status', id: 'gazeLocked', turns: 2 }, { kind: 'exp', levels: 3 }] },
    rework: {}
  },
  bustSuccubus: {
    t2: E('見せつけで、胸に弱く', { kind: 'weak', id: 'bust', pct: 1 }),
    t3: E('谷間の吸い溜め', { kind: 'jar', need: 3 }),
    t4: { name: 'おっぱい監獄', fx: [{ kind: 'status', id: 'charmed', turns: 1 }, { kind: 'exp', levels: 5 }, { kind: 'spill', n: 3 }] },
    rework: {}
  },
  plumpGal: {
    t2: E('見せつけて、こぼれやすく', { kind: 'spill', n: 1 }),
    t3: E('みんな見て〜', { kind: 'call', n: 3, steps: 3 }),
    t4: { name: 'むちむち包囲', fx: [{ kind: 'call', n: 5, steps: 4 }, { kind: 'status', id: 'charmed', turns: 1 }, { kind: 'exp', levels: 3 }] },
    rework: { plumpCome: { kind: 'exp' } }
  },
  // ---- ステージ 2 ----
  nekoMaid: {
    t2: E('雫を横取り', { kind: 'spill', n: 1 }),
    t3: E('猫じゃらしの写し取り', { kind: 'copy' }),
    t4: { name: '猫の宝箱', fx: [{ kind: 'stat', stat: 'mana' }, { kind: 'stat', stat: 'mana' }, { kind: 'stat', stat: 'mana' }] },
    rework: { nekoSnatch: { kind: 'stat', stat: 'mana' }, nekoLick: { kind: 'stat', stat: 'mana' } }
  },
  soleImp: {
    t2: E('足の裏の刻印', { kind: 'weak', id: 'foot', pct: 1 }),
    t3: E('刻印の数だけ、こぼれる', { kind: 'spill', n: 2 }),
    t4: { name: 'ぜんぶ踏み出す', fx: [{ kind: 'spill', n: 5, piece: true }] },
    rework: { soleTrip: { kind: 'terrain', terrain: 'slick', label: '足跡のぬかるみ' } }
  },
  sexyBunny: {
    t2: E('ビームで、見とれ', { kind: 'status', id: 'gazeLocked', turns: 1 }),
    t3: E('光る床', { kind: 'terrain', terrain: 'light', label: 'ビームの跡' }),
    t4: { name: 'フルバースト', fx: [{ kind: 'status', id: 'gazeLocked', turns: 2 }, { kind: 'exp', levels: 4 }, { kind: 'spill', n: 2 }] },
    rework: {}
  },
  traineeSuccubus: {
    t2: E('反応を学習', { kind: 'status', id: 'weakExposed', turns: 2 }),
    t3: E('学んだ技の写し取り', { kind: 'copy' }),
    t4: { name: '卒業試験', fx: [{ kind: 'copy' }, { kind: 'exp', levels: 3 }, { kind: 'stat', stat: 'resist' }] },
    rework: { trnStudy: { kind: 'exp' }, trnShow: { kind: 'exp' } }
  },
  bustOnee: {
    t2: E('子守歌の眠気', { kind: 'status', id: 'charmed', turns: 1 }),
    t3: E('起きたら、吸ってあげる', { kind: 'reserve', turns: 3 }),
    t4: { name: '永遠の子守歌', fx: [{ kind: 'status', id: 'charmed', turns: 1 }, { kind: 'reserve', turns: 2 }, { kind: 'exp', levels: 3 }] },
    rework: { boLullaby: { kind: 'reserve', turns: 3 } }
  },
  hipOnee: {
    t2: E('カウンターで封印', { kind: 'seal', turns: 2 }),
    t3: E('動いたら、お仕置き', { kind: 'promise' }),
    t4: { name: 'お仕置き百叩き', fx: [{ kind: 'spill', n: 4 }, { kind: 'seal', turns: 3 }, { kind: 'exp', levels: 3 }] },
    rework: { hoShow: { kind: 'seal', turns: 2 }, hoCounter: { kind: 'seal', turns: 2 }, hoSeal: { kind: 'seal', turns: 3 } }
  },
  hipThief: {
    t2: E('背後から', { kind: 'status', id: 'weakExposed', turns: 1 }),
    t3: E('壁ぎわへ呼び寄せ', { kind: 'call', n: 3, steps: 3 }),
    t4: { name: 'ハメハメ', fx: [{ kind: 'stat', stat: 'mana' }, { kind: 'exp', levels: 4 }, { kind: 'spill', n: 2 }] },
    rework: { hthLure: { kind: 'stat', stat: 'mana' }, hthSwap: { kind: 'stat', stat: 'mana' } }
  },
  nigiIdol: {
    t2: E('ファンの印', { kind: 'mark' }),
    t3: E('指名のバトン', { kind: 'mark' }, { kind: 'call', n: 2, steps: 3 }),
    t4: { name: '握手会', fx: [{ kind: 'call', n: 5, steps: 4 }, { kind: 'mark' }, { kind: 'exp', levels: 3 }] },
    rework: { idolHold: { kind: 'exp' }, idolWhisper: { kind: 'exp' } }
  },
  thighBunny: {
    t2: E('挟まれて、こぼれる', { kind: 'spill', n: 1 }),
    t3: E('太ももの刻印', { kind: 'weak', id: 'foot', pct: 2 }, { kind: 'spill', n: 1 }),
    t4: { name: '太もも牢獄', fx: [{ kind: 'status', id: 'charmed', turns: 1 }, { kind: 'spill', n: 4 }] },
    rework: {}
  },
  princess: {
    t2: E('分身も吸う', { kind: 'exp', levels: 1 }),
    t3: E('わたくしの宴へ', { kind: 'call', n: 3, steps: 3 }),
    t4: { name: '姫の大宴', fx: [{ kind: 'call', n: 5, steps: 4 }, { kind: 'exp', levels: 5 }] },
    rework: {}
  },
  // ---- ステージ 3 ----
  witchSuccubus: {
    t2: E('媚薬の雫が増える', { kind: 'spill', n: 1 }),
    t3: E('湯気の床', { kind: 'terrain', terrain: 'scent', label: '媚薬の湯気' }),
    t4: { name: '魔女の大釜', fx: [{ kind: 'terrain', terrain: 'scent', label: '大釜の湯気' }, { kind: 'spill', n: 4 }] },
    rework: { wchLick: { kind: 'terrain', terrain: 'scent', label: '媚薬の湯気' }, wchRoad: { kind: 'terrain', terrain: 'slick', label: '魔女の道' } }
  },
  kissBunny: {
    t2: E('唇の跡が増える', { kind: 'weak', id: 'mouth', pct: 1 }),
    t3: E('3 ターン後に、まとめて', { kind: 'reserve', turns: 3 }),
    t4: { name: 'キスの流星群', fx: [{ kind: 'exp', levels: 4 }, { kind: 'weak', id: 'ear', pct: 2 }, { kind: 'spill', n: 2 }] },
    rework: { kbLick: { kind: 'exp' }, kbLatch: { kind: 'exp' }, kbRain: { kind: 'exp' } }
  },
  twinAngel: {
    t2: E('命令が 2 つ', { kind: 'seal', turns: 1 }, { kind: 'status', id: 'gazeLocked', turns: 1 }),
    t3: E('命令の約束', { kind: 'promise' }),
    t4: { name: '双子の調教', fx: [{ kind: 'weak', id: 'ear', pct: 3 }, { kind: 'promise' }, { kind: 'exp', levels: 3 }] },
    rework: { twaOrder: { kind: 'promise' }, twaPraise: { kind: 'promise' } }
  },
  twinDevil: {
    t2: E('うその命令', { kind: 'status', id: 'weakExposed', turns: 1 }),
    t3: E('ノードの上書き', { kind: 'node' }),
    t4: { name: '双子の調教', fx: [{ kind: 'node' }, { kind: 'weak', id: 'ear', pct: 3 }, { kind: 'exp', levels: 3 }] },
    rework: { twdTease: { kind: 'node' }, twdSecret: { kind: 'node' } }
  },
  meltBunny: {
    t2: E('とろけが早い', { kind: 'status', id: 'weakExposed', turns: 2 }),
    t3: E('とろけた床', { kind: 'terrain', terrain: 'slick', label: 'とろけた床' }),
    t4: { name: 'とろとろの海', fx: [{ kind: 'terrain', terrain: 'slick', label: 'とろとろの海' }, { kind: 'spill', n: 4 }] },
    rework: {}
  },
  bigHipBunny: {
    t2: E('振り下ろしの範囲', { kind: 'spill', n: 1 }),
    t3: E('揺らして、呼び寄せ', { kind: 'call', n: 3, steps: 3 }),
    t4: { name: 'お尻の大地震', fx: [{ kind: 'status', id: 'charmed', turns: 1 }, { kind: 'spill', n: 5 }, { kind: 'call', n: 4, steps: 3 }] },
    rework: {}
  },
  pleadBunny: {
    t2: E('断ると、みんなが強く', { kind: 'buff', mul: 1.15, range: 4 }),
    t3: E('ずっといて', { kind: 'promise' }),
    t4: { name: 'おねだり地獄', fx: [{ kind: 'promise' }, { kind: 'stat', stat: 'mana' }, { kind: 'stat', stat: 'mana' }] },
    rework: { pldStay: { kind: 'promise' }, pldPlead: { kind: 'promise' } }
  },
  backBunny: {
    t2: E('背中を取って、こぼす', { kind: 'spill', n: 2 }),
    t3: E('見えないうちに、背後へ', { kind: 'call', n: 2, steps: 3 }),
    t4: { name: '背後の支配', fx: [{ kind: 'status', id: 'charmed', turns: 1 }, { kind: 'spill', n: 3 }, { kind: 'exp', levels: 3 }] },
    rework: {}
  },
  loveBunny: {
    t2: E('見つめ返して、見とれ', { kind: 'status', id: 'gazeLocked', turns: 1 }),
    t3: E('両想いの印', { kind: 'mark' }),
    t4: { name: '両想い', fx: [{ kind: 'mark' }, { kind: 'status', id: 'gazeLocked', turns: 2 }, { kind: 'exp', levels: 4 }] },
    rework: { lvGaze: { kind: 'status', id: 'gazeLocked', turns: 1 }, lvHeart: { kind: 'status', id: 'gazeLocked', turns: 1 } }
  },
  pamperOnee: {
    t2: E('癒すほど、魔力を', { kind: 'stat', stat: 'mana' }),
    t3: E('ほかの子を、追い払う', { kind: 'shoo' }),
    t4: { name: 'ひとりじめの檻', fx: [{ kind: 'shoo' }, { kind: 'status', id: 'charmed', turns: 1 }, { kind: 'stat', stat: 'mana' }] },
    rework: { pmpHeal: { kind: 'stat', stat: 'mana' } }
  },
  shrinkWitch: {
    t2: E('小さいあいだ、こぼれやすく', { kind: 'spill', n: 1 }),
    t3: E('小さなまま、呼び寄せ', { kind: 'call', n: 3, steps: 3 }),
    t4: { name: 'ちいさな玩具', fx: [{ kind: 'call', n: 4, steps: 3 }, { kind: 'spill', n: 3 }, { kind: 'stat', stat: 'mana' }] },
    rework: { shrLook: { kind: 'stat', stat: 'mana' } }
  },
  gooGirl: {
    t2: E('粘液の沼が広がる', { kind: 'terrain', terrain: 'slick', label: '粘液の沼' }),
    t3: E('ノードを吸い込む', { kind: 'node' }),
    t4: { name: '粘液の繭', fx: [{ kind: 'status', id: 'charmed', turns: 1 }, { kind: 'node' }, { kind: 'spill', n: 3 }] },
    rework: { gooLick: { kind: 'terrain', terrain: 'slick', label: '粘液の沼' }, gooCage: { kind: 'terrain', terrain: 'slick', label: '粘液の沼' } }
  },
  clingBunny: {
    t2: E('くっついたまま', { kind: 'status', id: 'weakExposed', turns: 1 }),
    t3: E('くっついて、感覚共有', { kind: 'share', turns: 4 }),
    t4: { name: '離れない', fx: [{ kind: 'share', turns: 6 }, { kind: 'exp', levels: 3 }] },
    rework: { clArm: { kind: 'exp' }, clFingers: { kind: 'exp' } }
  },
  casinoBunny: {
    t2: E('賭けに負けて、魔力を', { kind: 'stat', stat: 'mana' }),
    t3: E('賭けの約束', { kind: 'promise' }),
    t4: { name: 'オールイン', fx: [{ kind: 'stat', stat: 'mana' }, { kind: 'stat', stat: 'mana' }, { kind: 'stat', stat: 'mana' }, { kind: 'stat', stat: 'resist' }] },
    rework: { casRaise: { kind: 'stat', stat: 'mana' }, casBet: { kind: 'stat', stat: 'mana' } }
  }
  // 清楚なシスター（hypnoSister）：見とれ × シスターは保留（docs/girl-web-escalation.md の 2.）
};
