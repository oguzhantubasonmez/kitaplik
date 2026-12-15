import type { Ambience, ShelfModel, ThemeId } from '../types';

export type Wall = 'n' | 's' | 'e' | 'w';
export interface OpeningDef { wall: Wall; offset: number; width: number; height: number; sill: number }
export interface MatDef { tex: string; tile: number; tint?: string; normal?: number; rough?: number }
export interface FurnTpl { model: string; x: number; z: number; y?: number; rot?: number; scale?: number; type?: string; cfg?: Record<string, unknown> }
export interface ShelfTpl { name: string; model: ShelfModel; x: number; z: number; rot: number; width: number; shelfCount: number }
export interface ThemeDef {
  id: ThemeId; name: string; desc: string;
  width: number; depth: number; height: number;
  floor: MatDef; wall: MatDef; wainscot?: { h: number; mat: MatDef }; ceiling: MatDef; beams?: MatDef; trim: MatDef;
  outdoor: string; env: string; envIntensity: number;
  windows: OpeningDef[]; door: { wall: Wall; offset: number };
  fireplace: boolean; rug?: { mat: MatDef; w: number; d: number; x: number; z: number; rot?: number };
  ambience: Ambience; hemi: [string, string, number]; windowColor: string; windowIntensity: number; fogColor: string;
  chandelier?: boolean; chandelierY?: number; veranda?: boolean; lookAt?: [number, number];
  template: (w: number, d: number) => { furniture: FurnTpl[]; shelves: ShelfTpl[] };
}

export const SHELF_DEPTH = 0.36;
/** Duvar boyunca (along) kitaplık yerleşimi: merkez x,z ve dönüş */
export function onWall(wall: Wall, along: number, W: number, D: number, depth = SHELF_DEPTH, gap = 0.02) {
  const o = depth / 2 + gap;
  if (wall === 'n') return { x: along, z: -D / 2 + o, rot: 0 };
  if (wall === 's') return { x: along, z: D / 2 - o, rot: Math.PI };
  if (wall === 'e') return { x: W / 2 - o, z: along, rot: -Math.PI / 2 };
  return { x: -W / 2 + o, z: along, rot: Math.PI / 2 };
}
export const faceTo = (x: number, z: number, tx: number, tz: number) => Math.atan2(tx - x, tz - z);

const amb = (p: Partial<Ambience>): Ambience => ({
  fireplace: false, snow: 0, rain: false, light: 1, timeOfDay: 17.5, master: 0.55,
  fireVolume: 0.6, rainVolume: 0.5, windVolume: 0.3, fireSound: true, rainSound: true, windSound: true, ...p
});
const shelf = (name: string, model: ShelfModel, wall: Wall, along: number, width: number, W: number, D: number, shelfCount = 6): ShelfTpl => {
  const p = onWall(wall, along, W, D); return { name, model, x: p.x, z: p.z, rot: p.rot, width, shelfCount };
};

export const THEMES: Record<ThemeId, ThemeDef> = {
  kis: {
    id: 'kis', name: 'Şömineli kış kütüphanesi', desc: 'Küçük ve samimi okuma odası: taş şömine, boydan boya cam duvar ve karlı veranda, mumlar, kitaplıklar.',
    width: 6.4, depth: 5.0, height: 2.95, veranda: true, lookAt: [-2.4, -0.4],
    floor: { tex: 'herringbone_parquet', tile: 1.4, tint: '#8c7358' }, wall: { tex: 'plastered_wall_03', tile: 2.0, tint: '#c4a784', normal: 0.7 }, wainscot: { h: 1.05, mat: { tex: 'wood_plank_wall', tile: 1.1, tint: '#7d6048', normal: 1.0 } },
    ceiling: { tex: 'dark_wooden_planks', tile: 1.6, tint: '#8f7a65' }, beams: { tex: 'dark_wood', tile: 1.2, tint: '#9a7a62' }, trim: { tex: 'dark_wood', tile: 1.2, tint: '#8c6e57' },
    outdoor: 'snowy_forest_path_01', env: 'wooden_lounge', envIntensity: 0.4,
    windows: [{ wall: 'w', offset: 0, width: 4.7, height: 2.72, sill: 0.04 }],
    door: { wall: 'e', offset: 1.5 }, fireplace: true,
    rug: { mat: { tex: 'poly_wool_herringbone', tile: 0.45, tint: '#9c4f42' }, w: 3.3, d: 2.4, x: -0.15, z: 0.2 },
    ambience: amb({ fireplace: true, snow: 0.8, light: 1, timeOfDay: 17.5, windVolume: 0.3, rainVolume: 0.5 }),
    hemi: ['#6f86a8', '#3b2a1c', 0.2], windowColor: '#9fb7dc', windowIntensity: 1.6, fogColor: '#1a1410', chandelier: true, chandelierY: 2.95,
    template: (W, D) => ({
      furniture: [
        // oturma grubu: kanepe şömineye, koltuk cama bakar
        { model: 'Sofa_01', x: -0.2, z: 1.0, rot: Math.PI },
        { model: 'throw_pillows_01', x: 0.25, z: 1.05, y: 0.42, rot: Math.PI, scale: 0.6 },
        { model: 'modern_coffee_table_01', x: -0.2, z: -0.05, rot: Math.PI / 2 },
        { model: 'tea_set_01', x: -0.2, z: -0.05, y: 0.39, scale: 0.6, rot: 0.2 },
        { model: 'ArmChair_01', x: -1.95, z: -0.45, rot: faceTo(-1.95, -0.45, -4.5, 0.2) },
        { model: 'throw_pillows_01', x: -1.95, z: -0.45, y: 0.42, rot: faceTo(-1.95, -0.45, -4.5, 0.2), scale: 0.55 },
        { model: 'Ottoman_01', x: -2.65, z: -0.2, rot: Math.PI / 2, scale: 0.8 },
        { model: 'side_table_01', x: -1.9, z: 0.55 },
        { model: 'desk_lamp_arm_01', x: -1.9, z: 0.55, y: 0.55, rot: Math.PI * 0.8, scale: 0.8, type: 'light' },
        { model: 'Rockingchair_01', x: 1.75, z: -0.5, rot: faceTo(1.75, -0.5, 0, -2.0) },
        { model: 'wicker_basket_01', x: 1.45, z: -1.75, rot: 0.4, scale: 1.4 },
        { model: 'Lantern_01', x: 2.15, z: -0.2, scale: 1.4, type: 'light' },
        { model: 'potted_plant_01', x: -2.85, z: 2.05 },
        { model: 'potted_plant_02', x: 2.8, z: 0.62 },
        { model: 'vintage_grandfather_clock_01', x: 2.86, z: 2.17, rot: -Math.PI / 2 - 0.0 },
        { model: 'ornate_mirror_01', x: W / 2 - 0.03, z: 0.6, y: 1.55, rot: -Math.PI / 2, scale: 0.8 },
        { model: 'hanging_picture_frame_03', x: W / 2 - 0.03, z: 1.5, y: 2.45, rot: -Math.PI / 2, scale: 0.8 },
        { model: 'fancy_picture_frame_02', x: -W / 2 + 0.2, z: D / 2 - 0.03, y: 2.55, rot: Math.PI, scale: 0.8 },
        { model: 'lantern_chandelier_01', x: -0.2, z: 0.2, y: 2.95 },
        { model: 'wooden_candlestick', x: -1.1, z: -D / 2 + 0.55, y: 1.32 }, { model: 'wooden_candlestick', x: 1.1, z: -D / 2 + 0.55, y: 1.32 },
        { model: 'mantel_clock_01', x: 0.5, z: -D / 2 + 0.55, y: 1.32 }, { model: 'antique_ceramic_vase_01', x: -0.5, z: -D / 2 + 0.55, y: 1.32 },
        { model: 'fancy_picture_frame_02', x: 0, z: -D / 2 + 0.64, y: 2.05 }
      ],
      shelves: [
        shelf('Şömine solu', 'ceviz', 'n', -2.45, 1.2, W, D), shelf('Şömine sağı', 'mese', 'n', 2.45, 1.2, W, D),
        shelf('Doğu duvarı', 'ceviz', 'e', -0.85, 2.2, W, D), shelf('Güney sol', 'mese', 's', -1.3, 2.4, W, D), shelf('Güney sağ', 'ceviz', 's', 1.55, 1.6, W, D)
      ]
    })
  },
  klasik: {
    id: 'klasik', name: 'Klasik ahşap kütüphane', desc: 'Koyu lambri, tavana kadar kitaplıklar, okuma masası.',
    width: 8, depth: 6, height: 3.4,
    floor: { tex: 'old_wooden_floor_02', tile: 1.6, tint: '#b09c84' }, wall: { tex: 'plastered_wall_03', tile: 2.0, tint: '#a98d6e', normal: 0.7 }, wainscot: { h: 1.2, mat: { tex: 'dark_paneled_wood', tile: 1.2, tint: '#8d7058', normal: 0.9 } },
    ceiling: { tex: 'dark_wooden_planks', tile: 1.6, tint: '#7d6a58' }, beams: { tex: 'dark_wood', tile: 1.2, tint: '#8a6a52' }, trim: { tex: 'dark_wood', tile: 1.2, tint: '#7d5f4a' },
    outdoor: 'snowy_park_01', env: 'wooden_lounge', envIntensity: 0.35,
    windows: [{ wall: 'n', offset: -1.7, width: 1.3, height: 2.2, sill: 0.6 }, { wall: 'n', offset: 1.7, width: 1.3, height: 2.2, sill: 0.6 }],
    door: { wall: 'e', offset: 1.8 }, fireplace: false,
    rug: { mat: { tex: 'fabric_pattern_07', tile: 0.9, tint: '#9c5a4a' }, w: 3.4, d: 2.4, x: 0, z: 0.2 },
    ambience: amb({ snow: 0.25, light: 1.05, timeOfDay: 15, windVolume: 0.2, fireSound: false }),
    hemi: ['#8da3c0', '#3b2a1c', 0.22], windowColor: '#bcd0ea', windowIntensity: 1.9, fogColor: '#17110c', chandelier: true, chandelierY: 3.4,
    template: (W, D) => ({
      furniture: [
        { model: 'round_wooden_table_01', x: 0, z: 0.2, scale: 1.0 },
        { model: 'chess_set', x: 0, z: 0.2, y: 1.0 },
        { model: 'mid_century_lounge_chair', x: -1.8, z: 1.4, rot: faceTo(-1.8, 1.4, 0, 0.2) + 0.3 },
        { model: 'sofa_03', x: 0, z: -D / 2 + 0.7, rot: 0 },
        { model: 'vintage_grandfather_clock_01', x: W / 2 - 0.3, z: -1.7, rot: -Math.PI / 2 },
        { model: 'marble_bust_01', x: 3.0, z: 0.9, y: 0.0, rot: -Math.PI / 2, scale: 1.0 },
        { model: 'potted_plant_02', x: -W / 2 + 0.5, z: -D / 2 + 0.5 },
        { model: 'fancy_picture_frame_02', x: 0, z: -D / 2 + 0.03, y: 2.0, rot: 0, scale: 1.0 },
        { model: 'lantern_chandelier_01', x: 0, z: 0.2, y: 3.4 }
      ],
      shelves: [
        shelf('Batı 1', 'ceviz', 'w', -1.75, 2.1, W, D, 7), shelf('Batı 2', 'ceviz', 'w', 0.5, 2.1, W, D, 7), shelf('Batı 3', 'ceviz', 'w', 2.4, 1.6, W, D, 7),
        shelf('Güney 1', 'ceviz', 's', -2.3, 2.2, W, D, 7), shelf('Güney 2', 'ceviz', 's', 0.1, 2.2, W, D, 7), shelf('Güney 3', 'ceviz', 's', 2.4, 1.9, W, D, 7),
        shelf('Doğu', 'ceviz', 'e', -1.2, 2.4, W, D, 7)
      ]
    })
  },
  modern: {
    id: 'modern', name: 'Modern minimalist okuma odası', desc: 'Açık renk duvarlar, ince ahşap zemin, yağmurlu pencere.',
    width: 7.5, depth: 5.5, height: 2.9,
    floor: { tex: 'hinoki_planks', tile: 1.6, tint: '#e6d8c0' }, wall: { tex: 'white_plaster_02', tile: 2.0, tint: '#e3dccf', normal: 0.4 },
    ceiling: { tex: 'white_plaster_02', tile: 2.0, tint: '#ece6da' }, trim: { tex: 'white_plaster_02', tile: 2.0, tint: '#f0eadf' },
    outdoor: 'snowy_hillside', env: 'wooden_lounge', envIntensity: 0.4,
    windows: [{ wall: 'w', offset: 0, width: 3.6, height: 2.0, sill: 0.45 }],
    door: { wall: 'e', offset: -1.5 }, fireplace: false,
    rug: { mat: { tex: 'wool_boucle', tile: 0.8, tint: '#cfc7b8' }, w: 3.2, d: 2.4, x: -0.4, z: 0.4 },
    ambience: amb({ rain: true, snow: 0, light: 1.05, timeOfDay: 14, rainVolume: 0.55, windVolume: 0.2, fireSound: false }),
    hemi: ['#9db3cc', '#6b5a48', 0.3], windowColor: '#c9d6e6', windowIntensity: 1.5, fogColor: '#2a2824', chandelier: false,
    template: (W, D) => ({
      furniture: [
        { model: 'modern_arm_chair_01', x: -1.2, z: 0.6, rot: faceTo(-1.2, 0.6, -W / 2, 0.0) + 0.4 },
        { model: 'Sofa_01', x: 1.6, z: -D / 2 + 0.7, rot: 0 },
        { model: 'modern_coffee_table_01', x: 0.1, z: 0.4, rot: Math.PI / 2 },
        { model: 'modern_ceiling_lamp_01', x: 0, z: 0.4, y: 2.9 - 0.95 - 0.22, type: 'light', cfg: { hang: true } },
        { model: 'potted_plant_01', x: -W / 2 + 0.5, z: -2.0 },
        { model: 'potted_plant_02', x: -W / 2 + 0.5, z: 2.0 },
        { model: 'side_table_01', x: -2.1, z: 1.7 },
        { model: 'desk_lamp_arm_01', x: -2.1, z: 1.7, y: 0.55, rot: 0.5, type: 'light', scale: 0.7 }
      ],
      shelves: [
        shelf('Kuzey', 'boyali', 'n', -1.9, 2.0, W, D, 5), shelf('Doğu', 'boyali', 'e', 1.1, 2.4, W, D, 5), shelf('Güney', 'boyali', 's', 1.0, 2.4, W, D, 5), shelf('Kuzey 2', 'boyali', 'n', 0.3, 1.6, W, D, 5)
      ]
    })
  },
  manzara: {
    id: 'manzara', name: 'Büyük pencereli manzaralı oda', desc: 'Tavandan zemine cam, donmuş göl manzarası.',
    width: 8, depth: 6, height: 3.1,
    floor: { tex: 'wooden_floor_01', tile: 1.6, tint: '#d8c4a0' }, wall: { tex: 'plastered_wall_03', tile: 2.0, tint: '#d0c3b0', normal: 0.5 },
    ceiling: { tex: 'dark_wooden_planks', tile: 1.6, tint: '#a2907c' }, beams: { tex: 'dark_wood', tile: 1.2, tint: '#a58468' }, trim: { tex: 'dark_wood', tile: 1.2, tint: '#a58468' },
    outdoor: 'frozen_lake', env: 'wooden_lounge', envIntensity: 0.4,
    windows: [{ wall: 'w', offset: -1.9, width: 1.9, height: 2.6, sill: 0.15 }, { wall: 'w', offset: 0, width: 1.9, height: 2.6, sill: 0.15 }, { wall: 'w', offset: 1.9, width: 1.9, height: 2.6, sill: 0.15 }],
    door: { wall: 'e', offset: -1.6 }, fireplace: false,
    rug: { mat: { tex: 'rough_linen', tile: 0.8, tint: '#b8a58a' }, w: 3.4, d: 2.6, x: -1.0, z: 0.0 },
    ambience: amb({ snow: 0.35, light: 1.1, timeOfDay: 12.5, windVolume: 0.3, fireSound: false }),
    hemi: ['#a9bfdc', '#4d3b2b', 0.3], windowColor: '#d5e3f5', windowIntensity: 2.2, fogColor: '#241d17', chandelier: false,
    template: (W, D) => ({
      furniture: [
        { model: 'mid_century_lounge_chair', x: -1.4, z: -0.6, rot: faceTo(-1.4, -0.6, -W / 2, 0) },
        { model: 'vintage_day_bed', x: 0.8, z: D / 2 - 0.8, rot: Math.PI },
        { model: 'side_table_01', x: -1.4, z: 0.9, rot: 0.3 },
        { model: 'Lantern_01', x: -1.4, z: 0.9, y: 0.55, scale: 1.2, type: 'light' },
        { model: 'potted_plant_01', x: -W / 2 + 0.6, z: 2.5 },
        { model: 'potted_plant_02', x: -W / 2 + 0.6, z: -2.5 },
        { model: 'hanging_picture_frame_03', x: 1.0, z: -D / 2 + 0.03, y: 1.9 }
      ],
      shelves: [shelf('Kuzey', 'mese', 'n', -1.6, 2.2, W, D, 6), shelf('Kuzey 2', 'mese', 'n', 1.4, 1.8, W, D, 6), shelf('Doğu', 'mese', 'e', 1.0, 2.4, W, D, 6)]
    })
  },
  akademi: {
    id: 'akademi', name: 'Karanlık akademi kütüphanesi', desc: 'Koyu ahşap, mum ışığı, taş şömine ve yüksek raflar.',
    width: 7.5, depth: 6, height: 3.6,
    floor: { tex: 'slate_floor', tile: 1.8, tint: '#8a8178' }, wall: { tex: 'plastered_wall_03', tile: 2.0, tint: '#6a5546', normal: 0.8 }, wainscot: { h: 1.4, mat: { tex: 'dark_paneled_wood', tile: 1.2, tint: '#6d5546', normal: 1.0 } },
    ceiling: { tex: 'dark_wooden_planks', tile: 1.6, tint: '#4e4137' }, beams: { tex: 'dark_wood', tile: 1.2, tint: '#58443a' }, trim: { tex: 'dark_wood', tile: 1.2, tint: '#5a4538' },
    outdoor: 'snowy_forest_path_01', env: 'warm_reception_dinner', envIntensity: 0.18,
    windows: [{ wall: 'w', offset: 0, width: 1.1, height: 2.4, sill: 0.8 }],
    door: { wall: 'e', offset: 1.7 }, fireplace: true,
    rug: { mat: { tex: 'quatrefoil_jacquard_fabric', tile: 1.0, tint: '#8a3a36' }, w: 3.2, d: 2.2, x: 0, z: 0.4 },
    ambience: amb({ fireplace: true, snow: 0.3, light: 0.75, timeOfDay: 21, windVolume: 0.35, rain: false }),
    hemi: ['#445470', '#2a1d14', 0.1], windowColor: '#6f86b0', windowIntensity: 0.7, fogColor: '#100c09', chandelier: true, chandelierY: 3.6,
    template: (W, D) => ({
      furniture: [
        { model: 'mid_century_lounge_chair', x: -1.5, z: 1.0, rot: faceTo(-1.5, 1.0, 0, -2.4) },
        { model: 'ArmChair_01', x: 1.6, z: 1.0, rot: faceTo(1.6, 1.0, 0, -2.4) },
        { model: 'side_table_01', x: 0.0, z: 0.9 },
        { model: 'wooden_candlestick', x: 0.0, z: 0.9, y: 0.55, type: 'candle' },
        { model: 'vintage_cabinet_01', x: 0, z: D / 2 - 0.4, rot: Math.PI },
        { model: 'marble_bust_01', x: 2.3, z: -2.2, y: 0 },
        { model: 'vintage_grandfather_clock_01', x: W / 2 - 0.3, z: -0.3, rot: -Math.PI / 2 },
        { model: 'fancy_picture_frame_02', x: -W / 2 + 0.03, z: 1.9, y: 1.8, rot: Math.PI / 2 },
        { model: 'lantern_chandelier_01', x: 0, z: 0.4, y: 3.6 },
        { model: 'wooden_candlestick', x: -1.1, z: -D / 2 + 0.55, y: 1.32 }, { model: 'wooden_candlestick', x: 1.1, z: -D / 2 + 0.55, y: 1.32 },
        { model: 'fancy_picture_frame_02', x: 0, z: -D / 2 + 0.64, y: 2.2 }
      ],
      shelves: [
        shelf('Kuzey sol', 'ceviz', 'n', -2.7, 1.6, W, D, 7), shelf('Kuzey sağ', 'ceviz', 'n', 2.7, 1.6, W, D, 7),
        shelf('Batı 1', 'ceviz', 'w', -2.0, 1.8, W, D, 7), shelf('Batı 2', 'ceviz', 'w', 2.0, 1.8, W, D, 7),
        shelf('Güney 1', 'ceviz', 's', -1.7, 2.2, W, D, 7), shelf('Güney 2', 'ceviz', 's', 2.0, 2.0, W, D, 7), shelf('Doğu', 'ceviz', 'e', -1.3, 2.2, W, D, 7)
      ]
    })
  },
  tavan: {
    id: 'tavan', name: 'Çatı katı kütüphanesi', desc: 'Alçak tavan, açık kirişler, yağmurlu çatı penceresi sesi.',
    width: 8, depth: 5.5, height: 2.7,
    floor: { tex: 'old_wooden_floor_02', tile: 1.6, tint: '#a58f76' }, wall: { tex: 'wood_plank_wall', tile: 1.4, tint: '#9a846c', normal: 0.9 },
    ceiling: { tex: 'dark_wooden_planks', tile: 1.6, tint: '#8f7a65' }, beams: { tex: 'dark_wood', tile: 1.2, tint: '#7f6350' }, trim: { tex: 'dark_wood', tile: 1.2, tint: '#7f6350' },
    outdoor: 'snowy_hillside', env: 'wooden_lounge', envIntensity: 0.3,
    windows: [{ wall: 'n', offset: 0, width: 1.4, height: 1.3, sill: 0.9 }, { wall: 'w', offset: 0, width: 1.4, height: 1.3, sill: 0.9 }],
    door: { wall: 'e', offset: 1.4 }, fireplace: false,
    rug: { mat: { tex: 'fabric_pattern_05', tile: 0.9, tint: '#a0795f' }, w: 3.0, d: 2.2, x: 0, z: 0.4 },
    ambience: amb({ rain: true, snow: 0, light: 0.9, timeOfDay: 19, rainVolume: 0.7, windVolume: 0.3, fireSound: false }),
    hemi: ['#6a7d99', '#3b2a1c', 0.2], windowColor: '#8ea6c8', windowIntensity: 1.0, fogColor: '#17110c', chandelier: false,
    template: (W, D) => ({
      furniture: [
        { model: 'vintage_day_bed', x: 0.6, z: D / 2 - 0.7, rot: Math.PI },
        { model: 'ArmChair_01', x: -1.2, z: 0.4, rot: faceTo(-1.2, 0.4, -W / 2, 0) + 0.5 },
        { model: 'side_table_01', x: -1.2, z: 1.5 }, { model: 'wooden_candlestick', x: -1.2, z: 1.5, y: 0.55, type: 'candle' },
        { model: 'potted_plant_02', x: -W / 2 + 0.5, z: 2.2 }, { model: 'wooden_bookshelf_worn', x: 2.2, z: -D / 2 + 0.32 }
      ],
      shelves: [shelf('Doğu', 'ceviz', 'e', -0.8, 1.4, W, D, 5), shelf('Batı', 'ceviz', 'w', -1.9, 1.8, W, D, 5), shelf('Güney', 'ceviz', 's', -2.2, 2.0, W, D, 5), shelf('Kuzey', 'mese', 'n', -2.4, 2.0, W, D, 5), shelf('Kuzey 2', 'mese', 'n', 2.4, 1.8, W, D, 5)]
    })
  }
};
export const THEME_LIST = Object.values(THEMES);
export const SHELF_MODELS: Record<ShelfModel, { label: string; tex: string; tint: string; back: string }> = {
  mese: { label: 'Meşe', tex: 'oak_wood_planks', tint: '#94724f', back: '#4a3523' },
  ceviz: { label: 'Ceviz', tex: 'dark_wood', tint: '#8a684c', back: '#3a281b' },
  boyali: { label: 'Boyalı beyaz', tex: 'white_plaster_02', tint: '#cfc8ba', back: '#8d877b' },
  eskitilmis: { label: 'Eskitilmiş', tex: 'old_wooden_floor_02', tint: '#8c7863', back: '#493c30' }
};
export const SHELF_SPACING = 0.36;
export const SHELF_BOARD = 0.025;
