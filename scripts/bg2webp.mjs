import sharp from 'sharp'; import fs from 'node:fs';
for (const id of ['snowy_forest_path_01','snowy_hillside','frozen_lake','snowy_park_01']) {
  const p='public/assets/hdri/'+id+'_bg.jpg';
  await sharp(p,{limitInputPixels:false}).resize(4096,2048).webp({quality:82}).toFile('public/assets/hdri/'+id+'_bg.webp');
  fs.renameSync(p,'_raw/'+id+'_bg.jpg');
}
