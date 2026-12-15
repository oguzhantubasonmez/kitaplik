import bounds from './bounds.json';
import type { ThemeId } from '../types';

export interface AssetDef {
  id: string; label: string; category: 'oturma' | 'masa' | 'dolap' | 'dekor' | 'aydinlatma' | 'bitki';
  seat?: { y: number; z: number };   // oturma gözü (modelin yerel koordinatı)
  solid?: boolean;                    // çarpışma
  wall?: boolean;                     // duvara asılı (çarpışmasız)
}
/** Poly Haven (CC0) GLB varlıkları. Ek model eklemek için public/assets/models/<id>.glb + buraya bir satır. */
export const ASSETS: Record<string, AssetDef> = {
  ArmChair_01: { id: 'ArmChair_01', label: 'Kadife koltuk', category: 'oturma', seat: { y: 1.0, z: -0.05 }, solid: true },
  Rockingchair_01: { id: 'Rockingchair_01', label: 'Sallanan sandalye', category: 'oturma', seat: { y: 1.0, z: -0.05 }, solid: true },
  sofa_03: { id: 'sofa_03', label: 'Deri kanepe', category: 'oturma', seat: { y: 1.0, z: -0.05 }, solid: true },
  Sofa_01: { id: 'Sofa_01', label: 'Kanepe', category: 'oturma', seat: { y: 0.95, z: -0.05 }, solid: true },
  mid_century_lounge_chair: { id: 'mid_century_lounge_chair', label: 'Deri berjer', category: 'oturma', seat: { y: 1.0, z: 0.0 }, solid: true },
  modern_arm_chair_01: { id: 'modern_arm_chair_01', label: 'Modern koltuk', category: 'oturma', seat: { y: 1.0, z: -0.1 }, solid: true },
  vintage_day_bed: { id: 'vintage_day_bed', label: 'Divan', category: 'oturma', seat: { y: 0.95, z: -0.1 }, solid: true },
  Ottoman_01: { id: 'Ottoman_01', label: 'Puf', category: 'oturma', solid: true },
  side_table_01: { id: 'side_table_01', label: 'Yan sehpa', category: 'masa', solid: true },
  round_wooden_table_01: { id: 'round_wooden_table_01', label: 'Yuvarlak ahşap masa', category: 'masa', solid: true },
  modern_coffee_table_01: { id: 'modern_coffee_table_01', label: 'Orta sehpa', category: 'masa', solid: true },
  ClassicConsole_01: { id: 'ClassicConsole_01', label: 'Klasik konsol', category: 'masa', solid: true },
  vintage_cabinet_01: { id: 'vintage_cabinet_01', label: 'Antika vitrin', category: 'dolap', solid: true },
  GothicCabinet_01: { id: 'GothicCabinet_01', label: 'Gotik dolap', category: 'dolap', solid: true },
  chinese_cabinet: { id: 'chinese_cabinet', label: 'Oymalı dolap', category: 'dolap', solid: true },
  painted_wooden_shelves: { id: 'painted_wooden_shelves', label: 'Boyalı küçük raf', category: 'dolap', solid: true },
  wooden_ladder: { id: 'wooden_ladder', label: 'Ahşap merdiven', category: 'dekor', solid: true },
  wicker_basket_01: { id: 'wicker_basket_01', label: 'Hasır sepet', category: 'dekor' },
  mantel_clock_01: { id: 'mantel_clock_01', label: 'Şömine saati', category: 'dekor' },
  vintage_grandfather_clock_01: { id: 'vintage_grandfather_clock_01', label: 'Büyük boy saat', category: 'dekor', solid: true },
  antique_ceramic_vase_01: { id: 'antique_ceramic_vase_01', label: 'Seramik vazo', category: 'dekor' },
  ceramic_vase_02: { id: 'ceramic_vase_02', label: 'Küçük vazo', category: 'dekor' },
  brass_vase_01: { id: 'brass_vase_01', label: 'Pirinç vazo', category: 'dekor' },
  potted_plant_01: { id: 'potted_plant_01', label: 'Saksı bitkisi (büyük)', category: 'bitki', solid: true },
  potted_plant_02: { id: 'potted_plant_02', label: 'Saksı bitkisi', category: 'bitki', solid: true },
  fancy_picture_frame_02: { id: 'fancy_picture_frame_02', label: 'Çerçeveli tablo', category: 'dekor', wall: true },
  hanging_picture_frame_03: { id: 'hanging_picture_frame_03', label: 'Yuvarlak çerçeve', category: 'dekor', wall: true },
  ornate_mirror_01: { id: 'ornate_mirror_01', label: 'Süslü ayna', category: 'dekor', wall: true },
  marble_bust_01: { id: 'marble_bust_01', label: 'Mermer büst', category: 'dekor' },
  Lantern_01: { id: 'Lantern_01', label: 'Fener', category: 'aydinlatma' },
  throw_pillows_01: { id: 'throw_pillows_01', label: 'Kırlent', category: 'dekor' },
  tea_set_01: { id: 'tea_set_01', label: 'Çay seti', category: 'dekor' },
  brass_candleholders: { id: 'brass_candleholders', label: 'Pirinç şamdan', category: 'aydinlatma' },
  wooden_candlestick: { id: 'wooden_candlestick', label: 'Ahşap şamdan', category: 'aydinlatma' },
  lantern_chandelier_01: { id: 'lantern_chandelier_01', label: 'Fenerli avize', category: 'aydinlatma', wall: true },
  modern_ceiling_lamp_01: { id: 'modern_ceiling_lamp_01', label: 'Modern tavan lambası', category: 'aydinlatma', wall: true },
  desk_lamp_arm_01: { id: 'desk_lamp_arm_01', label: 'Okuma lambası', category: 'aydinlatma' },
  chess_set: { id: 'chess_set', label: 'Satranç takımı', category: 'dekor' },
  book_encyclopedia_set_01: { id: 'book_encyclopedia_set_01', label: 'Ansiklopedi seti', category: 'dekor' },
  CoffeeTable_01: { id: 'CoffeeTable_01', label: 'Ahşap orta sehpa', category: 'masa', solid: true },
  painted_wooden_bench: { id: 'painted_wooden_bench', label: 'Boyalı ahşap bank', category: 'oturma', solid: true },
  painted_wooden_chair_01: { id: 'painted_wooden_chair_01', label: 'Boyalı sandalye', category: 'oturma', seat: { y: 0.5, z: 0 }, solid: true },
  outdoor_table_chair_set_01: { id: 'outdoor_table_chair_set_01', label: 'Bahçe masa takımı', category: 'masa', solid: true },
  planter_box_01: { id: 'planter_box_01', label: 'Çiçeklik (küçük)', category: 'bitki', solid: true },
  planter_box_02: { id: 'planter_box_02', label: 'Çiçeklik (uzun)', category: 'bitki', solid: true },
  planter_pot_clay: { id: 'planter_pot_clay', label: 'Toprak saksı', category: 'bitki' },
  potted_plant_04: { id: 'potted_plant_04', label: 'Küçük saksı bitkisi', category: 'bitki' },
  wooden_bucket_01: { id: 'wooden_bucket_01', label: 'Ahşap kova', category: 'dekor' },
  wicker_basket_02: { id: 'wicker_basket_02', label: 'Küçük hasır sepet', category: 'dekor' },
  vintage_oil_lamp: { id: 'vintage_oil_lamp', label: 'Gaz lambası', category: 'aydinlatma' },
  wooden_lantern_01: { id: 'wooden_lantern_01', label: 'Ahşap fener', category: 'aydinlatma' },
  Barrel_01: { id: 'Barrel_01', label: 'Fıçı', category: 'dekor', solid: true },
  wooden_bookshelf_worn: { id: 'wooden_bookshelf_worn', label: 'Eskitilmiş ahşap kitaplık (GLB)', category: 'dolap', solid: true }
};
export type AssetBounds = { min: number[]; max: number[]; size: number[] };
export const BOUNDS = bounds as Record<string, AssetBounds>;
export const assetUrl = (id: string) => import.meta.env.BASE_URL + 'assets/models/' + id + '.glb';

/** Seçilebilir (sahneye eklenebilir) mobilya listesi */
export const ADDABLE = Object.values(ASSETS).filter((a) => a.id !== 'wooden_bookshelf_worn' && !a.wall);
export type { ThemeId };
