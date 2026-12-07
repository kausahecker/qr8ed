// Run with: node scripts/generate-icons.js
// Generates placeholder PNG icons for the app
// Replace with real icons later

const fs = require("fs");
const path = require("path");

function createPNG(width, height) {
  // Minimal valid PNG: solid dark background with a colored circle
  // Using a simple approach - create a basic PNG manually
  const { createCanvas } = require("canvas");
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");

  // Dark background
  ctx.fillStyle = "#0a0a0a";
  ctx.fillRect(0, 0, width, height);

  // Accent circle
  ctx.beginPath();
  ctx.arc(width / 2, height / 2, width * 0.4, 0, Math.PI * 2);
  ctx.fillStyle = "#6366f1";
  ctx.fill();

  // Inner circle
  ctx.beginPath();
  ctx.arc(width / 2, height / 2, width * 0.15, 0, Math.PI * 2);
  ctx.fillStyle = "#0a0a0a";
  ctx.fill();

  return canvas.toBuffer("image/png");
}

// For now, create a simple SVG that can be converted
const svgIcon = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
  <rect width="256" height="256" rx="48" fill="#0a0a0a"/>
  <circle cx="128" cy="128" r="90" fill="#6366f1"/>
  <circle cx="128" cy="128" r="35" fill="#0a0a0a"/>
  <circle cx="128" cy="128" r="12" fill="#6366f1"/>
  <rect x="128" y="40" width="4" height="50" rx="2" fill="#0a0a0a" transform="rotate(30 128 128)"/>
  <rect x="128" y="40" width="4" height="50" rx="2" fill="#0a0a0a" transform="rotate(150 128 128)"/>
  <rect x="128" y="40" width="4" height="50" rx="2" fill="#0a0a0a" transform="rotate(270 128 128)"/>
</svg>`;

const assetsDir = path.join(__dirname, "..", "assets");
fs.mkdirSync(assetsDir, { recursive: true });
fs.writeFileSync(path.join(assetsDir, "icon.svg"), svgIcon);
console.log("Created icon.svg in assets/");
console.log("Convert to .ico/.icns/.png using an image tool for production builds.");
console.log("For development, Electron will use the SVG or a fallback.");
