// File: tools/hero-baseline.mjs
// スキル固有の数値を測るとき、武器の熟練・耐性・発見距離などの上乗せを除く。
// 新規セーブそのものと、実際に全て失った状態は test-hero-web-order で確かめる。
import { createDefaultSave } from '../src/data/saveSchema.js';

export function createBasicHeroSave() {
  const save = createDefaultSave();
  save.persistent.baseUpgrades = { manaCycle: 1, finForm: 1, itemUse: 1, mapReading: 1, skillMemory: 1 };
  save.persistent.rareSkills = {};
  return save;
}
