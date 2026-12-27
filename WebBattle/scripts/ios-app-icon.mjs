import sharp from 'sharp';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';

const number = process.argv[2];
if (!/^[1-9]\d*$/.test(number)) throw Error('Expected iOS build number');
const catalog = resolve('Builds', 'iOS-' + number, 'Unity-iPhone/Images.xcassets/AppIcon.appiconset');
const {images} = JSON.parse(await readFile(resolve(catalog, 'Contents.json'), 'utf8'));
const source = 'Assets/03.Graphic/CardSprite/AppIcon.png';
// iOS masks the edges itself. Fill the source's transparent corners with nearby artwork.
const background = await sharp(source).resize(380, 380).extend({
  top:66, left:66, bottom:66, right:66, extendWith:'copy'
}).removeAlpha().blur(14).png().toBuffer();
const opaque = await sharp(background).composite([{input:source}]).png().toBuffer();
for (const {filename, size, scale} of images) {
  if (!filename) continue;
  const px = Number(size.split('x')[0]) * parseInt(scale || '1', 10);
  await sharp(opaque).resize(px, px).removeAlpha().png().toFile(resolve(catalog, filename));
}
