import path from "node:path";
import sharp from "sharp";

const outPath = path.join(process.cwd(), "public", "images", "wearhouse-og-logo.png");

// Exact geometric vector copy of BrandLogo.tsx — clean brand logo ONLY, zero description/tagline.
const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="1200" height="630" viewBox="0 0 1200 630" fill="none" xmlns="http://www.w3.org/2000/svg">
  <rect width="1200" height="630" fill="#0F1A2B"/>
  <rect x="30" y="30" width="1140" height="570" fill="none" stroke="#F5F7FA" stroke-opacity="0.08" stroke-width="2"/>

  <!-- Hang-tag streetwear emblem (exact geometry from BrandLogo.tsx) -->
  <g transform="translate(500, 146) scale(4.1666667)">
    <polygon points="15.5,2 32.5,2 44.5,14 44.5,41 39.5,46 8.5,46 3.5,41 3.5,14"
      fill="#F5F7FA" stroke="#F5F7FA" stroke-width="0.5" stroke-linejoin="round"/>
    <polygon points="16.5,4.8 31.5,4.8 41.7,15 41.7,39.7 38.2,43.2 9.8,43.2 6.3,39.7 6.3,15"
      fill="none" stroke="#0F1A2B" stroke-opacity="0.14" stroke-width="0.95" stroke-linejoin="round"/>
    <circle cx="24" cy="9.9" r="2.6" fill="none" stroke="#A67B52" stroke-width="2.1"/>
    <polygon points="10.4,19.4 24,14.2 37.6,19.4 36.2,21.45 24,16.85 11.8,21.45" fill="#1E408A"/>
    <path d="M10.4 22.8H16.2L19.2 33.8L24 23.2L28.8 33.8L31.8 22.8H37.6L32.1 39.4H26.1L24 33.4L21.9 39.4H15.9L10.4 22.8Z"
      fill="#0F1A2B"/>
  </g>

  <!-- Centered Wordmark: WEARHOUSE _ [229] -->
  <g transform="translate(600, 444)">
    <text x="-82" y="0" text-anchor="middle"
      font-family="Arial, Helvetica, sans-serif"
      font-size="60" font-weight="800" letter-spacing="4" fill="#F5F7FA">WEARHOUSE</text>
    <text x="150" y="2" text-anchor="middle"
      font-family="Consolas, 'Courier New', monospace"
      font-size="64" font-weight="700" fill="#A67B52">_</text>
    <rect x="176" y="-48" width="128" height="62" rx="6"
      fill="#1E408A" stroke="#F5F7FA" stroke-opacity="0.18" stroke-width="1.5"/>
    <text x="240" y="-1" text-anchor="middle"
      font-family="Consolas, 'Courier New', monospace"
      font-size="48" font-weight="700" letter-spacing="3" fill="#F5F7FA">229</text>
  </g>
</svg>`;

await sharp(Buffer.from(svg))
  .png({ compressionLevel: 9 })
  .toFile(outPath);

console.log("Generated:", outPath);
