import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

async function generateIcons() {
  const iconsDir = path.join(process.cwd(), 'public', 'icons');
  if (!fs.existsSync(iconsDir)) {
    fs.mkdirSync(iconsDir, { recursive: true });
  }

  const logoUrl = 'https://raw.githubusercontent.com/Melphyre/Bundeswiega/main/Bundeswiega.png';
  console.log('Downloading logo from:', logoUrl);

  const res = await fetch(logoUrl);
  if (!res.ok) {
    throw new Error(`Failed to download logo: HTTP ${res.status} ${res.statusText}`);
  }
  const arrayBuffer = await res.arrayBuffer();
  const imageBuffer = Buffer.from(arrayBuffer);
  console.log('Downloaded logo successfully, size:', imageBuffer.length);

  // Save the clean source logo in public/
  fs.writeFileSync(path.join(process.cwd(), 'public', 'Bundeswiega.png'), imageBuffer);

  const sizes = [16, 32, 180, 192, 512];

  for (const size of sizes) {
    const outPath = path.join(iconsDir, `Bundeswiega_${size}x${size}.png`);
    await sharp(imageBuffer)
      .resize(size, size, { fit: 'contain', background: { r: 15, g: 23, b: 42, alpha: 0 } })
      .png()
      .toFile(outPath);
    console.log(`Generated: ${outPath}`);
  }

  console.log('All Bundeswiega icons generated successfully!');
}

generateIcons().catch((err) => {
  console.error(err);
  process.exit(1);
});
