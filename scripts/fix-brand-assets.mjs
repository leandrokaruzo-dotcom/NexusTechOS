import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

async function main() {
  const masterLogo = 'public/branding/nexustech-logo.png';
  if (!fs.existsSync(masterLogo)) {
    console.error('Master logo not found at', masterLogo);
    process.exit(1);
  }

  // 1. Copy master logo to src/assets/branding/nexustech-logo.png
  fs.mkdirSync('src/assets/branding', { recursive: true });
  fs.copyFileSync(masterLogo, 'src/assets/branding/nexustech-logo.png');
  console.log('Copied master logo to src/assets/branding/nexustech-logo.png');

  // 2. Generate public/logo.jpg
  await sharp(masterLogo)
    .jpeg({ quality: 90 })
    .toFile('public/logo.jpg');
  console.log('Generated valid public/logo.jpg');

  // 3. Generate all PNG icon sizes in public/branding/icons/
  fs.mkdirSync('public/branding/icons', { recursive: true });
  const sizes = [16, 32, 48, 72, 96, 128, 144, 152, 192, 384, 512];
  for (const s of sizes) {
    await sharp(masterLogo)
      .resize(s, s, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toFile(`public/branding/icons/icon-${s}x${s}.png`);
    console.log(`Generated icon-${s}x${s}.png`);
  }

  // 4. Generate apple-touch-icon.png (180x180) and maskable icons
  await sharp(masterLogo)
    .resize(180, 180, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toFile('public/branding/icons/apple-touch-icon.png');

  await sharp(masterLogo)
    .resize(192, 192, { fit: 'cover' })
    .png()
    .toFile('public/branding/icons/icon-maskable-192x192.png');

  await sharp(masterLogo)
    .resize(512, 512, { fit: 'cover' })
    .png()
    .toFile('public/branding/icons/icon-maskable-512x512.png');

  console.log('All brand assets successfully generated and fixed.');
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
