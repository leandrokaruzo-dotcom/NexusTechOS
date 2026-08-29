#!/usr/bin/env node
import fs from 'fs';
import path from 'path';

/**
 * Validates the binary signatures (magic bytes) of brand assets and images
 * to prevent corrupted or text-encoded files from entering the build.
 */

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const JPG_MAGIC = Buffer.from([0xff, 0xd8, 0xff]);
const ICO_MAGIC = Buffer.from([0x00, 0x00, 0x01, 0x00]);

const ASSETS_TO_VALIDATE = [
  'src/assets/branding/nexustech-logo.png',
  'public/branding/nexustech-logo.png',
  'public/favicon.ico',
  'public/logo.jpg',
  'public/branding/icons/icon-16x16.png',
  'public/branding/icons/icon-32x32.png',
  'public/branding/icons/icon-48x48.png',
  'public/branding/icons/icon-72x72.png',
  'public/branding/icons/icon-96x96.png',
  'public/branding/icons/icon-128x128.png',
  'public/branding/icons/icon-144x144.png',
  'public/branding/icons/icon-152x152.png',
  'public/branding/icons/icon-192x192.png',
  'public/branding/icons/icon-384x384.png',
  'public/branding/icons/icon-512x512.png',
  'public/branding/icons/apple-touch-icon.png',
  'public/branding/icons/icon-maskable-192x192.png',
  'public/branding/icons/icon-maskable-512x512.png',
];

console.log('[BRAND VALIDATION] Validando integridade binária dos assets...');

let hasErrors = false;

for (const relPath of ASSETS_TO_VALIDATE) {
  if (!fs.existsSync(relPath)) {
    console.error(`❌ [BRAND VALIDATION] Arquivo inexistente: ${relPath}`);
    hasErrors = true;
    continue;
  }

  const buf = fs.readFileSync(relPath);
  const ext = path.extname(relPath).toLowerCase();

  if (ext === '.png') {
    const isPng = buf.length >= 8 && buf.subarray(0, 8).equals(PNG_MAGIC);
    if (!isPng) {
      console.error(`❌ [BRAND VALIDATION] Assinatura PNG inválida em ${relPath} (header: ${buf.subarray(0, 8).toString('hex')})`);
      hasErrors = true;
    } else {
      console.log(`✅ [PNG VÁLIDO] ${relPath} (${buf.length} bytes)`);
    }
  } else if (ext === '.jpg' || ext === '.jpeg') {
    const isJpg = buf.length >= 3 && buf.subarray(0, 3).equals(JPG_MAGIC);
    if (!isJpg) {
      console.error(`❌ [BRAND VALIDATION] Assinatura JPG inválida em ${relPath} (header: ${buf.subarray(0, 3).toString('hex')})`);
      hasErrors = true;
    } else {
      console.log(`✅ [JPG VÁLIDO] ${relPath} (${buf.length} bytes)`);
    }
  } else if (ext === '.ico') {
    const isIco = buf.length >= 4 && buf.subarray(0, 4).equals(ICO_MAGIC);
    if (!isIco) {
      console.error(`❌ [BRAND VALIDATION] Assinatura ICO inválida em ${relPath} (header: ${buf.subarray(0, 4).toString('hex')})`);
      hasErrors = true;
    } else {
      console.log(`✅ [ICO VÁLIDO] ${relPath} (${buf.length} bytes)`);
    }
  }
}

if (hasErrors) {
  console.error('\n🚫 [BRAND VALIDATION FAILED] Encontrados assets corrompidos ou inválidos!');
  process.exit(1);
} else {
  console.log('\n✨ [BRAND VALIDATION SUCCESS] Todos os assets de branding possuem integridade binária validada com sucesso.');
  process.exit(0);
}
