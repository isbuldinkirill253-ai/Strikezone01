import * as THREE from 'three';

export interface ProceduralTextureSet {
  sandFloor: THREE.CanvasTexture;
  sandstoneWall: THREE.CanvasTexture;
  woodCrate: THREE.CanvasTexture;
  metalContainer: THREE.CanvasTexture;
  siteADecal: THREE.CanvasTexture;
  siteBDecal: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  // 1. Desert sand & cobblestone floor
  const [floorC, floorCtx] = makeCanvas(512, 512);
  floorCtx.fillStyle = '#c8aa7e';
  floorCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const s = 1 + Math.random() * 3;
    const v = Math.random() > 0.5 ? 'rgba(255,244,214,0.16)' : 'rgba(110,82,48,0.16)';
    floorCtx.fillStyle = v;
    floorCtx.fillRect(x, y, s, s);
  }
  floorCtx.strokeStyle = 'rgba(105,78,48,0.22)';
  floorCtx.lineWidth = 2;
  for (let y = 0; y < 512; y += 64) {
    floorCtx.beginPath();
    floorCtx.moveTo(0, y);
    floorCtx.lineTo(512, y);
    floorCtx.stroke();
  }
  for (let x = 0; x < 512; x += 128) {
    floorCtx.beginPath();
    floorCtx.moveTo(x, 0);
    floorCtx.lineTo(x, 512);
    floorCtx.stroke();
  }
  const sandFloor = new THREE.CanvasTexture(floorC);
  sandFloor.colorSpace = THREE.SRGBColorSpace;
  sandFloor.wrapS = THREE.RepeatWrapping;
  sandFloor.wrapT = THREE.RepeatWrapping;
  sandFloor.repeat.set(18, 18);
  sandFloor.anisotropy = maxAnisotropy;

  // 2. Sandstone block wall
  const [wallC, wallCtx] = makeCanvas(512, 512);
  wallCtx.fillStyle = '#d8be98';
  wallCtx.fillRect(0, 0, 512, 512);
  const rows = 8;
  const rowH = 512 / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 4;
    const colW = 512 / cols;
    const offset = (r % 2) * (colW / 2);
    for (let c = -1; c <= cols; c++) {
      const shade = 205 + Math.floor(Math.random() * 24);
      wallCtx.fillStyle = `rgb(${shade}, ${Math.floor(shade * 0.87)}, ${Math.floor(shade * 0.68)})`;
      wallCtx.fillRect(c * colW + offset + 2, r * rowH + 2, colW - 4, rowH - 4);
    }
  }
  // Weathering & bottom grime gradient
  const grime = wallCtx.createLinearGradient(0, 340, 0, 512);
  grime.addColorStop(0, 'rgba(90,65,40,0)');
  grime.addColorStop(1, 'rgba(90,65,40,0.32)');
  wallCtx.fillStyle = grime;
  wallCtx.fillRect(0, 340, 512, 172);
  for (let i = 0; i < 2400; i++) {
    wallCtx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(60,40,20,0.08)';
    wallCtx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  const sandstoneWall = new THREE.CanvasTexture(wallC);
  sandstoneWall.colorSpace = THREE.SRGBColorSpace;
  sandstoneWall.wrapS = THREE.RepeatWrapping;
  sandstoneWall.wrapT = THREE.RepeatWrapping;
  sandstoneWall.repeat.set(2, 1);
  sandstoneWall.anisotropy = maxAnisotropy;

  // 3. Military wooden crate
  const [crateC, crateCtx] = makeCanvas(256, 256);
  crateCtx.fillStyle = '#9c6e3b';
  crateCtx.fillRect(0, 0, 256, 256);
  // Planks
  for (let i = 0; i < 6; i++) {
    crateCtx.fillStyle = i % 2 === 0 ? '#a87942' : '#906432';
    crateCtx.fillRect(20, 20 + i * 36, 216, 33);
  }
  // Frame & diagonal cross brace
  crateCtx.strokeStyle = '#6c4720';
  crateCtx.lineWidth = 22;
  crateCtx.strokeRect(11, 11, 234, 234);
  crateCtx.beginPath();
  crateCtx.moveTo(20, 20);
  crateCtx.lineTo(236, 236);
  crateCtx.stroke();
  crateCtx.strokeStyle = '#3b2410';
  crateCtx.lineWidth = 3;
  crateCtx.strokeRect(22, 22, 212, 212);
  const woodCrate = new THREE.CanvasTexture(crateC);
  woodCrate.colorSpace = THREE.SRGBColorSpace;
  woodCrate.anisotropy = maxAnisotropy;

  // 4. Corrugated shipping container
  const [metalC, metalCtx] = makeCanvas(256, 256);
  metalCtx.fillStyle = '#3b4c5a';
  metalCtx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 16) {
    metalCtx.fillStyle = 'rgba(255,255,255,0.12)';
    metalCtx.fillRect(x, 0, 6, 256);
    metalCtx.fillStyle = 'rgba(0,0,0,0.22)';
    metalCtx.fillRect(x + 6, 0, 6, 256);
  }
  metalCtx.strokeStyle = '#24303a';
  metalCtx.lineWidth = 10;
  metalCtx.strokeRect(5, 5, 246, 246);
  const metalContainer = new THREE.CanvasTexture(metalC);
  metalContainer.colorSpace = THREE.SRGBColorSpace;
  metalContainer.anisotropy = maxAnisotropy;

  // 5. Bomb site decals A & B
  const makeSiteDecal = (letter: string) => {
    const [c, ctx] = makeCanvas(256, 256);
    ctx.clearRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.85)';
    ctx.lineWidth = 14;
    ctx.setLineDash([28, 14]);
    ctx.strokeRect(16, 16, 224, 224);
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(239, 68, 68, 0.85)';
    ctx.font = 'bold 148px Oswald, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(letter, 128, 134);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAnisotropy;
    return tex;
  };
  const siteADecal = makeSiteDecal('A');
  const siteBDecal = makeSiteDecal('B');

  // 6. Soft radial contact shadow
  const [shadC, shadCtx] = makeCanvas(128, 128);
  const grad = shadCtx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0,0,0,0.55)');
  grad.addColorStop(0.6, 'rgba(0,0,0,0.22)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  shadCtx.fillStyle = grad;
  shadCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shadC);

  return {
    sandFloor,
    sandstoneWall,
    woodCrate,
    metalContainer,
    siteADecal,
    siteBDecal,
    contactShadow,
  };
}
