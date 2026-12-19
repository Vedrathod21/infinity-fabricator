import * as THREE from 'three';
import { MaterialType } from './models.ts';

export type ViewportRenderMode = 'shaded' | 'blueprint' | 'xray';

export interface MaterialLibrary {
  getMaterial(material: MaterialType, mode: ViewportRenderMode, selected: boolean): THREE.Material;
  getAccentMaterial(kind: 'brass' | 'steel' | 'rubber', mode: ViewportRenderMode): THREE.Material;
  dispose(): void;
}

function createLayerBumpTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  for (let y = 0; y < 128; y++) {
    const shade = 115 + Math.round(Math.sin(y * 1.45) * 45);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(0, y, 128, 1);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 6);
  return tex;
}

function createBrushedMetalTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#d4d8df';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y++) {
    const v = 195 + Math.floor(Math.sin(y * 1.9) * 14 + Math.cos(y * 7.3) * 10);
    ctx.fillStyle = `rgba(${v},${v},${v + 4},0.45)`;
    ctx.fillRect(0, y, 256, 1);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

function createCarbonWeaveTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#181c24';
  ctx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 8) {
    for (let x = 0; x < 64; x += 8) {
      const alt = ((x + y) / 8) % 2 === 0;
      ctx.fillStyle = alt ? '#2c323f' : '#11141a';
      ctx.fillRect(x, y, 7, 7);
      ctx.fillStyle = alt ? '#3c4456' : '#1b2029';
      ctx.fillRect(x + 1, y + 1, 5, 3);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  return tex;
}

function createWoodGrainTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#8b6442';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 64; i++) {
    const y = i * 4;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(65,42,24,0.35)' : 'rgba(170,126,84,0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= 256; x += 16) {
      const wave = Math.sin(x * 0.04 + i * 0.4) * 3;
      if (x === 0) ctx.moveTo(x, y + wave);
      else ctx.lineTo(x, y + wave);
    }
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createBuildPlateTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#090e18';
  ctx.fillRect(0, 0, size, size);

  // Fine 10mm grid
  ctx.strokeStyle = 'rgba(72, 102, 148, 0.16)';
  ctx.lineWidth = 1;
  const minor = size / 24;
  for (let i = 0; i <= 24; i++) {
    const p = i * minor;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  // Major 50mm grid
  ctx.strokeStyle = 'rgba(200, 169, 107, 0.24)';
  ctx.lineWidth = 1.5;
  const major = size / 6;
  for (let i = 0; i <= 6; i++) {
    const p = i * major;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  // Center crosshairs
  ctx.strokeStyle = 'rgba(200, 169, 107, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(size / 2, 0);
  ctx.lineTo(size / 2, size);
  ctx.moveTo(0, size / 2);
  ctx.lineTo(size, size / 2);
  ctx.stroke();

  // Outer perimeter ring
  ctx.strokeStyle = 'rgba(139, 184, 238, 0.28)';
  ctx.lineWidth = 3;
  ctx.strokeRect(20, 20, size - 40, size - 40);

  // Subtle corner ticks
  ctx.fillStyle = 'rgba(200, 169, 107, 0.6)';
  ctx.font = '500 22px monospace';
  ctx.fillText('ORIGIN 0,0', size / 2 + 12, size / 2 - 12);
  ctx.fillText('+X (mm)', size - 135, size / 2 - 12);
  ctx.fillText('+Z (mm)', size / 2 + 12, size - 36);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createCadMaterialLibrary(
  isSoftwareGl: boolean,
  maxAnisotropy: number,
): MaterialLibrary {
  const layerBump = createLayerBumpTexture();
  const brushedMap = createBrushedMetalTexture();
  brushedMap.anisotropy = maxAnisotropy;
  const carbonMap = createCarbonWeaveTexture();
  carbonMap.anisotropy = maxAnisotropy;
  const woodMap = createWoodGrainTexture();
  woodMap.anisotropy = maxAnisotropy;

  const cache = new Map<string, THREE.Material>();

  function buildMaterial(
    material: MaterialType,
    mode: ViewportRenderMode,
    selected: boolean,
  ): THREE.Material {
    if (mode === 'blueprint') {
      return new THREE.MeshBasicMaterial({
        color: selected ? 0xc8a96b : 0x5c9ce6,
        wireframe: true,
        transparent: true,
        opacity: selected ? 0.95 : 0.72,
      });
    }

    if (mode === 'xray') {
      return new THREE.MeshPhysicalMaterial({
        color: selected ? 0xc8a96b : 0x6ba2e6,
        metalness: 0.1,
        roughness: 0.3,
        transparent: true,
        opacity: selected ? 0.55 : 0.24,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
    }

    const emissive = selected ? 0x5a4420 : 0x000000;
    const emissiveIntensity = selected ? 0.55 : 0;

    switch (material) {
      case MaterialType.ALUMINUM:
        return new THREE.MeshPhysicalMaterial({
          color: 0xbac3cf,
          map: brushedMap,
          metalness: 0.92,
          roughness: 0.26,
          anisotropy: isSoftwareGl ? 0 : 0.75,
          clearcoat: 0.12,
          emissive,
          emissiveIntensity,
        });
      case MaterialType.STEEL:
        return new THREE.MeshPhysicalMaterial({
          color: 0x768090,
          map: brushedMap,
          metalness: 0.95,
          roughness: 0.32,
          anisotropy: isSoftwareGl ? 0 : 0.65,
          emissive,
          emissiveIntensity,
        });
      case MaterialType.TITANIUM:
        return new THREE.MeshPhysicalMaterial({
          color: 0x99958c,
          map: brushedMap,
          metalness: 0.93,
          roughness: 0.22,
          anisotropy: isSoftwareGl ? 0 : 0.85,
          emissive,
          emissiveIntensity,
        });
      case MaterialType.CARBON_FIBER:
        return new THREE.MeshPhysicalMaterial({
          color: 0xffffff,
          map: carbonMap,
          metalness: 0.35,
          roughness: 0.32,
          clearcoat: 0.7,
          clearcoatRoughness: 0.18,
          emissive,
          emissiveIntensity,
        });
      case MaterialType.RESIN:
        return new THREE.MeshPhysicalMaterial({
          color: 0x7e64b8,
          metalness: 0.08,
          roughness: 0.16,
          clearcoat: 1.0,
          clearcoatRoughness: 0.08,
          reflectivity: 0.9,
          emissive,
          emissiveIntensity,
        });
      case MaterialType.PETG:
        return new THREE.MeshPhysicalMaterial({
          color: 0x3b6ca3,
          bumpMap: layerBump,
          bumpScale: 0.008,
          metalness: 0.05,
          roughness: 0.28,
          clearcoat: 0.45,
          clearcoatRoughness: 0.25,
          emissive,
          emissiveIntensity,
        });
      case MaterialType.NYLON:
        return new THREE.MeshStandardMaterial({
          color: 0xd0d4d8,
          bumpMap: layerBump,
          bumpScale: 0.012,
          metalness: 0.02,
          roughness: 0.58,
          emissive,
          emissiveIntensity,
        });
      case MaterialType.ABS:
        return new THREE.MeshStandardMaterial({
          color: 0x333c4d,
          bumpMap: layerBump,
          bumpScale: 0.01,
          metalness: 0.04,
          roughness: 0.48,
          emissive,
          emissiveIntensity,
        });
      case MaterialType.WOOD:
        return new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: woodMap,
          metalness: 0.0,
          roughness: 0.78,
          emissive,
          emissiveIntensity,
        });
      case MaterialType.PLA:
      default:
        return new THREE.MeshStandardMaterial({
          color: 0x435169,
          bumpMap: layerBump,
          bumpScale: 0.014,
          metalness: 0.05,
          roughness: 0.52,
          emissive,
          emissiveIntensity,
        });
    }
  }

  return {
    getMaterial(material, mode, selected) {
      const key = `${material}|${mode}|${selected ? '1' : '0'}`;
      let mat = cache.get(key);
      if (!mat) {
        mat = buildMaterial(material, mode, selected);
        cache.set(key, mat);
      }
      return mat;
    },
    getAccentMaterial(kind, mode) {
      const key = `accent|${kind}|${mode}`;
      let mat = cache.get(key);
      if (!mat) {
        if (mode === 'blueprint') {
          mat = new THREE.MeshBasicMaterial({
            color: 0xc8a96b,
            wireframe: true,
            transparent: true,
            opacity: 0.85,
          });
        } else if (mode === 'xray') {
          mat = new THREE.MeshBasicMaterial({
            color: kind === 'brass' ? 0xc8a96b : 0x9fb4d1,
            transparent: true,
            opacity: 0.45,
            depthWrite: false,
          });
        } else if (kind === 'brass') {
          mat = new THREE.MeshPhysicalMaterial({
            color: 0xc8a96b,
            metalness: 0.92,
            roughness: 0.22,
          });
        } else if (kind === 'steel') {
          mat = new THREE.MeshPhysicalMaterial({
            color: 0xd0d7e2,
            metalness: 0.95,
            roughness: 0.18,
          });
        } else {
          mat = new THREE.MeshStandardMaterial({
            color: 0x161a22,
            metalness: 0.0,
            roughness: 0.9,
          });
        }
        cache.set(key, mat);
      }
      return mat;
    },
    dispose() {
      cache.forEach((m) => m.dispose());
      cache.clear();
      layerBump.dispose();
      brushedMap.dispose();
      carbonMap.dispose();
      woodMap.dispose();
    },
  };
}
