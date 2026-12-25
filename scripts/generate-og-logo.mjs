import path from "node:path";
import sharp from "sharp";

const logoPath = path.join(process.cwd(), "public", "images", "wearhouse-logo.png");
const outPath = path.join(process.cwd(), "public", "images", "wearhouse-og-logo.png");

// Génère l'aperçu de partage 1200×630 avec le logo officiel WEARHOUSE 229 centré sur fond blanc.
const resized = await sharp(logoPath)
  .resize({ width: 760, height: 500, fit: "inside", kernel: "lanczos3" })
  .toBuffer();
const meta = await sharp(resized).metadata();

await sharp({
  create: { width: 1200, height: 630, channels: 4, background: { r: 255, g: 255, b: 255, alpha: 1 } },
})
  .composite([
    {
      input: resized,
      left: Math.round((1200 - (meta.width ?? 0)) / 2),
      top: Math.round((630 - (meta.height ?? 0)) / 2),
    },
  ])
  .flatten({ background: "#FFFFFF" })
  .png({ compressionLevel: 9 })
  .toFile(outPath);

console.log("Generated:", outPath);
