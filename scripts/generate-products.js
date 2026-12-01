import { existsSync, mkdirSync, writeFileSync } from 'fs';
import { join } from 'path';

function mulberry32(a) {
  return function() {
    let t = a += 0x6D2B79F5;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  }
}

const rng = mulberry32(12345);

function randomInt(min, max) {
  return Math.floor(rng() * (max - min + 1)) + min;
}

function randomChoice(arr) {
  return arr[randomInt(0, arr.length - 1)];
}

const cpuNames = ['AMD Ryzen 5 5600X', 'AMD Ryzen 7 5800X', 'AMD Ryzen 9 5900X', 'AMD Ryzen 5 7600X'];
const gpuNames = ['NVIDIA GeForce RTX 3060', 'NVIDIA GeForce RTX 3070', 'NVIDIA GeForce RTX 4080'];
const ramNames = ['Corsair Vengeance LPX 16GB', 'Corsair Vengeance RGB 32GB'];
const diskNames = ['Kingston NV2 500GB SSD', 'Kingston KC3000 1TB SSD'];

const imagesByType = {
  cpu: '/images/cpu.webp',
  gpu: '/images/gpu.webp',
  ram: '/images/ram.webp',
  disk: '/images/disk.webp'
};

const products = [];
const codesSet = new Set();

for (let i = 1; i <= 100; i++) {
  let code;
  do {
    code = '';
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    for (let j = 0; j < 10; j++) {
      code += chars[Math.floor(rng() * chars.length)];
    }
  } while (codesSet.has(code));
  codesSet.add(code);

  let name;
  let type = 'cpu';

  if (i === 1) { name = 'alfa'; type = 'cpu'; }
  else if (i === 2) { name = 'ALFA'; type = 'cpu'; }
  else if (i === 3) { name = 'Beta'; type = 'gpu'; }
  else if (i === 4) { name = 'Zeta'; type = 'ram'; }
  else if (i === 5) { name = 'Alfa'; type = 'disk'; }
  else if (i === 6) { name = 'Łącznik'; type = 'cpu'; }
  else if (i === 7) { name = 'Ą'; type = 'gpu'; }
  else if (i === 8) { name = 'A\u0328'; type = 'ram'; }
  else {
    const roll = rng();
    if (roll < 0.25) { type = 'cpu'; name = randomChoice(cpuNames) + ` ${i}`; }
    else if (roll < 0.50) { type = 'gpu'; name = randomChoice(gpuNames) + ` ${i}`; }
    else if (roll < 0.75) { type = 'ram'; name = randomChoice(ramNames) + ` ${i}`; }
    else { type = 'disk'; name = randomChoice(diskNames) + ` ${i}`; }
  }

  const price = randomInt(1000, 500000); 
  
  let amount;
  if (i === 7 || i === 25) {
    amount = 0;
  } else {
    amount = randomInt(0, 100);
  }

  const description = `Wysokiej jakości komponent ${name} o unikalnym numerze seryjnym.`;
  
  const year = 2026;
  const month = String(randomInt(1, 12)).padStart(2, '0');
  const day = String(randomInt(1, 28)).padStart(2, '0');
  const hour = String(randomInt(0, 23)).padStart(2, '0');
  const minute = String(randomInt(0, 59)).padStart(2, '0');
  const second = String(randomInt(0, 59)).padStart(2, '0');
  const millisecond = String(randomInt(0, 999)).padStart(3, '0');
  
  const date = `${year}-${month}-${day}T${hour}:${minute}:${second}.${millisecond}Z`;
  const image = imagesByType[type];

  products.push({
    id: i,
    code,
    name,
    type,
    price,
    amount,
    description,
    date,
    image
  });
}

const dirPath = join(process.cwd(), 'prisma', 'data');
if (!existsSync(dirPath)) {
  mkdirSync(dirPath, { recursive: true });
}

writeFileSync(
  join(dirPath, 'products.json'),
  JSON.stringify(products, null, 2),
  'utf-8'
);

console.log('Wygenerowano 100 produktów');