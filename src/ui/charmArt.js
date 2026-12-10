// File: src/ui/charmArt.js
// チャームポイントの絵（2026-12-04 main.js から切り出し）：表示の設定（charmCfg）・部位ごとの別の画像の読み込み・チャームポイントの編集画面
import { ENEMIES, ATTRS } from '../data/enemies.js';
import { getCharmPoints, setCharmPoints, resetCharmPoint } from '../data/charmPoint.js';
import { scheduleSave, flushSave, saveCharmPointsNow } from '../core/storage.js';
import { getPortrait, preloadPortrait, importPortrait, charmVariantId, removePortrait, exportPortraits } from './portraitLoader.js';
import { openCharmPointEditor } from './charmPointEditor.js';
import { getGirlLook, setGirlLook, hasLooks, hairStylesFor } from '../data/girlLooks.js';
import { HAIR_COLOR_PRESETS } from './hairTint.js';
import { LEWD_ALLIES, LEWD_ALLY_IDS } from '../data/lewdAllies.js';

// 敵の一覧に無いけれど、一枚絵・チャームポイントを設定できる子（2026-12-10：エロ味方）
const EXTRA_CHARM_CHARS = LEWD_ALLY_IDS.map((id) => ({ id, name: LEWD_ALLIES[id].name }));

export function createCharmArt({ B, save }) {
  const charmCfg = {
    ...B.charm,
    get centerTransparency() {
      return save.settings.charmCenterTransparency ?? B.charm.centerTransparency;
    },
    get innerRatio() {
      return save.settings.charmInnerRatio ?? B.charm.innerRatio;
    },
    // 拘束中のチャームポイントの表示の大きさ
    get sizeMul() {
      return save.settings.charmSizeMul ?? B.charm.sizeMul ?? 1;
    },
    get sizePx() {
      return B.charm.sizePx * this.sizeMul;
    }
  };
  // チャームポイントごとの別の画像（2026-12-01）：attr を渡すと、その部位の画像があればそれ、無ければ一枚絵
  const variantMissing = new Set();   // 調べて無かった別の画像（何度も探しに行かない。登録したら消す）
  async function loadCharmVariant(speciesId, attr) {
    if (!attr || attr === 'all') return null;
    const vid = charmVariantId(speciesId, attr);
    if (variantMissing.has(vid)) return null;
    await preloadPortrait(vid);
    const img = getPortrait(vid);
    if (!img) variantMissing.add(vid);
    return img;
  }
  /** その部位の別の画像が、もう読み込まれているか（一枚絵の上に、ほかの部位の的を描くかどうか） */
  function hasCharmVariant(speciesId, attr) {
    return Boolean(attr && getPortrait(charmVariantId(speciesId, attr)));
  }
  async function loadEnemyPortrait(speciesId, attr = null) {
    const v = await loadCharmVariant(speciesId, attr);
    if (v) return v;
    await preloadPortrait(speciesId);
    return getPortrait(speciesId);
  }

  function openCharmEditor(initialId = null, onClose = null) {
    return openCharmPointEditor({
      initialId,
      onClose,
      // 立ち姿から開いたときは、その子だけ
      enemies: initialId ? [...ENEMIES, ...EXTRA_CHARM_CHARS].filter((e) => e.id === initialId) : ENEMIES,   // 敵でない子（淫魔のおねえさん。2026-12-09）も、その子から開けば
      attrLabels: {
        ...Object.fromEntries(Object.entries(ATTRS).map(([key, def]) => [key, def.label])),
      },
      attrColors: Object.fromEntries(Object.entries(ATTRS).map(([key, def]) => [key, def.color])),
      cfg: charmCfg,
      loadPortrait: loadEnemyPortrait,
      importPortrait: async (id, file) => {
        const result = await importPortrait(id, file);
        if (!result.ok) throw new Error(result.message);
        variantMissing.delete(id);
        return getPortrait(id);
      },
      // チャームポイントごとの別の画像（2026-12-01）
      variantId: charmVariantId,
      exportPortraits,   // 設定した一枚絵を、まとめて書き出す（2026-12-08）
      loadVariant: (id, attr) => loadCharmVariant(id, attr),
      removeVariant: async (id, attr) => { await removePortrait(charmVariantId(id, attr)); variantMissing.add(charmVariantId(id, attr)); },
      getPoints: (id) => getCharmPoints(save.persistent, id, B.charm),
      setPoints: (id, points) => {
        const stored = setCharmPoints(save.persistent, id, points, B.charm);
        saveCharmPointsNow(save.persistent.charmPoints);
        flushSave(save);
        return stored;
      },
      resetPoint: (id) => {
        resetCharmPoint(save.persistent, id);
        saveCharmPointsNow(save.persistent.charmPoints);
        flushSave(save);
        return getCharmPoints(save.persistent, id, B.charm);
      },
      onTransparencyChange: (value) => {
        save.settings.charmCenterTransparency = Math.min(0.9, Math.max(0, value));
        scheduleSave(save);
      },
      onInnerChange: (value) => {
        save.settings.charmInnerRatio = Math.min(0.9, Math.max(0.3, value));
        scheduleSave(save);
      },
      onSizeChange: (value) => {
        save.settings.charmSizeMul = Math.min(1.8, Math.max(0.7, value));
        scheduleSave(save);
      },
      onTransparencyCommit: () => flushSave(save),
      // 見た目（髪型・髪の色）。選べない子は looks が null
      looks: {
        has: (id) => hasLooks(id),
        styles: (id) => hairStylesFor(id),
        colors: HAIR_COLOR_PRESETS,
        get: (id) => getGirlLook(save.persistent, id),
        set: (id, patch) => {
          const v = setGirlLook(save.persistent, id, patch);
          scheduleSave(save);
          return v;
        }
      }
    });
  }

  return { charmCfg, loadCharmVariant, hasCharmVariant, loadEnemyPortrait, openCharmEditor };
}
