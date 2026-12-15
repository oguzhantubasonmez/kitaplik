// Poly Haven (CC0) varlık indirici — lisans/yazar bilgisini ASSETS.json'a yazar
import fs from 'node:fs/promises';
import path from 'node:path';
const OUT = 'public/assets';
const MODELS = `wooden_bookshelf_worn ArmChair_01 Sofa_01 sofa_03 mid_century_lounge_chair Rockingchair_01 side_table_01 round_wooden_table_01 brass_candleholders wooden_candlestick decorative_book_set_01 book_encyclopedia_set_01 vintage_cabinet_01 GothicCabinet_01 wooden_ladder wicker_basket_01 mantel_clock_01 vintage_grandfather_clock_01 antique_ceramic_vase_01 ceramic_vase_02 potted_plant_01 potted_plant_02 fancy_picture_frame_02 hanging_picture_frame_03 marble_bust_01 Lantern_01 throw_pillows_01 ornate_mirror_01 tea_set_01 brass_vase_01 modern_ceiling_lamp_01 lantern_chandelier_01 desk_lamp_arm_01 modern_arm_chair_01 ClassicConsole_01 Ottoman_01 chess_set vintage_day_bed chinese_cabinet modern_coffee_table_01 painted_wooden_shelves`.split(/\s+/);
const TEXTURES = `herringbone_parquet old_wooden_floor_02 wooden_floor_01 dark_wood oak_wood_planks dark_paneled_wood dark_wooden_planks painted_plaster_wall worn_plaster_wall plastered_wall_03 white_plaster_02 rustic_stone_wall rock_wall_08 fabric_pattern_07 quatrefoil_jacquard_fabric fabric_pattern_05 velour_velvet leather_red_02 leather_red_03 brown_leather fabric_leather_01 fabric_leather_02 denim_fabric lacquered_cherry_wood fine_grained_wood hinoki_planks marble_tiles slate_floor wood_plank_wall snow_02`.split(/\s+/);
const HDRIS = {snowy_forest_path_01:'2k', snowy_hillside:'2k', frozen_lake:'2k', snowy_park_01:'2k', warm_reception_dinner:'1k', wooden_lounge:'1k'};
const j = async (u) => { const r = await fetch(u); if(!r.ok) throw new Error(u+' '+r.status); return r.json(); };
async function dl(url, dest) {
  await fs.mkdir(path.dirname(dest), {recursive:true});
  try { await fs.access(dest); return; } catch {}
  for (let i=0;i<4;i++){ try { const r = await fetch(url); if(!r.ok) throw new Error(r.status); await fs.writeFile(dest, Buffer.from(await r.arrayBuffer())); return; } catch(e){ if(i==3) throw new Error('indirilemedi '+url+' '+e); await new Promise(r=>setTimeout(r,1000)); } }
}
const manifest = {generated: new Date().toISOString(), source:'Poly Haven (polyhaven.com)', license:'CC0 1.0 (Public Domain) — https://polyhaven.com/license', models:[], textures:[], hdris:[]};
const pool = async (items, n, fn) => { const q=[...items]; await Promise.all(Array.from({length:n},async()=>{ while(q.length){ const x=q.shift(); try{ await fn(x);}catch(e){console.error('HATA',x,String(e));} } })); };
await pool(MODELS, 4, async (id) => {
  const [files, info] = await Promise.all([j('https://api.polyhaven.com/files/'+id), j('https://api.polyhaven.com/info/'+id)]);
  const g = (files.gltf['1k']||files.gltf['2k']).gltf; const dir = path.join(OUT,'models',id);
  await dl(g.url, path.join(dir, id+'.gltf'));
  for (const [rel, f] of Object.entries(g.include)) await dl(f.url, path.join(dir, rel));
  manifest.models.push({id, name:info.name, authors:Object.keys(info.authors), license:'CC0', url:'https://polyhaven.com/a/'+id, polycount:info.polycount, path:'assets/models/'+id+'/'+id+'.gltf'});
  console.log('model', id);
});
await pool(TEXTURES, 4, async (id) => {
  const [files, info] = await Promise.all([j('https://api.polyhaven.com/files/'+id), j('https://api.polyhaven.com/info/'+id)]);
  const maps = {};
  for (const [key, short] of [['Diffuse','diff'],['nor_gl','nor'],['arm','arm'],['Rough','rough'],['AO','ao']]) {
    const f = files[key]?.['1k']?.jpg; if(!f) continue;
    if ((key==='Rough'||key==='AO') && files.arm?.['1k']?.jpg) continue;
    await dl(f.url, path.join(OUT,'textures',id,short+'.jpg')); maps[short]=true;
  }
  manifest.textures.push({id, name:info.name, authors:Object.keys(info.authors), license:'CC0', url:'https://polyhaven.com/a/'+id, maps:Object.keys(maps), path:'assets/textures/'+id+'/'});
  console.log('texture', id);
});
await pool(Object.entries(HDRIS), 3, async ([id,res]) => {
  const [files, info] = await Promise.all([j('https://api.polyhaven.com/files/'+id), j('https://api.polyhaven.com/info/'+id)]);
  await dl(files.hdri[res].hdr.url, path.join(OUT,'hdri',id+'_'+res+'.hdr'));
  manifest.hdris.push({id, name:info.name, authors:Object.keys(info.authors), license:'CC0', url:'https://polyhaven.com/a/'+id, resolution:res, path:'assets/hdri/'+id+'_'+res+'.hdr'});
  console.log('hdri', id);
});
for (const k of ['models','textures','hdris']) manifest[k].sort((a,b)=>a.id.localeCompare(b.id));
await fs.writeFile(path.join(OUT,'ASSETS.json'), JSON.stringify(manifest,null,2));
console.log('bitti', manifest.models.length, manifest.textures.length, manifest.hdris.length);
