// File: src/data/events.js
// イベント：ステージをまたいで進む、敵ごとの特別な出来事。進み具合は persistent.events[id] = { n, seen, done }
//   選択肢の出るイベント（見習いサキュバス：HP を 0 にしたとき）は、combatEvents.js の requestEventChoice
//   goal 回進むと達成。達成すると、その敵の力が目覚める（data/awakenings.js の同じ id。永続）
//   how：進め方（ステータス画面（M）の「イベント」に出す）／steps：進んだときのひとこと（n 回目）
//   起きる場所（寝室・隠し金庫・狐の社・秘伝書・検問・行商ちゃん？・採用面接の階）は、balance.js の events。処理は battle/combatEvents.js
export const EVENTS = {};

export const EVENT_IDS = Object.keys(EVENTS);
