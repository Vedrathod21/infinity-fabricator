import * as THREE from 'three';
import { CadShapeType } from './models.ts';
import type { ComponentSpec, FabricationResult } from './models.ts';
import type { MaterialLibrary, ViewportRenderMode } from './cadMaterials.ts';

// 1 scene unit = 10 mm so 100mm object sits nicely around 10 units wide
export const MM_TO_SCENE = 0.1;

function createRoundedRectShape(w: number, d: number, r: number): THREE.Shape {
  const hw = w / 2;
  const hd = d / 2;
  const radius = Math.min(r, hw * 0.4, hd * 0.4);
  const s = new THREE.Shape();
  s.moveTo(-hw + radius, -hd);
  s.lineTo(hw - radius, -hd);
  s.quadraticCurveTo(hw, -hd, hw, -hd + radius);
  s.lineTo(hw, hd - radius);
  s.quadraticCurveTo(hw, hd, hw - radius, hd);
  s.lineTo(-hw + radius, hd);
  s.quadraticCurveTo(-hw, hd, -hw, hd - radius);
  s.lineTo(-hw, -hd + radius);
  s.quadraticCurveTo(-hw, -hd, -hw + radius, -hd);
  return s;
}

function addHole(shape: THREE.Shape, x: number, y: number, r: number) {
  const hole = new THREE.Path();
  hole.absarc(x, y, r, 0, Math.PI * 2, true);
  shape.holes.push(hole);
}

function createSpurGearGeometry(outerR: number, thickness: number, teethCount: number): THREE.ExtrudeGeometry {
  const teeth = Math.max(8, Math.min(36, teethCount));
  const rootR = outerR * 0.84;
  const step = (Math.PI * 2) / teeth;
  const shape = new THREE.Shape();

  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.18;
    const a2 = a0 + step * 0.34;
    const a3 = a0 + step * 0.62;
    const a4 = a0 + step * 0.78;
    const p0x = Math.cos(a0) * rootR;
    const p0y = Math.sin(a0) * rootR;
    if (i === 0) shape.moveTo(p0x, p0y);
    else shape.lineTo(p0x, p0y);
    shape.lineTo(Math.cos(a1) * rootR, Math.sin(a1) * rootR);
    shape.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
    shape.lineTo(Math.cos(a3) * outerR, Math.sin(a3) * outerR);
    shape.lineTo(Math.cos(a4) * rootR, Math.sin(a4) * rootR);
  }
  shape.closePath();

  // Central bore hole
  addHole(shape, 0, 0, outerR * 0.22);

  // Lightening windows
  const holeRingR = outerR * 0.54;
  const winR = outerR * 0.13;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    addHole(shape, Math.cos(a) * holeRingR, Math.sin(a) * holeRingR, winR);
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: thickness * 0.08,
    bevelSize: outerR * 0.015,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.center();
  geo.rotateX(-Math.PI / 2);
  return geo;
}

function buildComponentGroup(
  comp: ComponentSpec,
  index: number,
  mats: MaterialLibrary,
  mode: ViewportRenderMode,
  selected: boolean,
): THREE.Group {
  const group = new THREE.Group();
  group.name = comp.name;
  group.userData.componentIndex = index;
  group.userData.componentName = comp.name;

  const mainMat = mats.getMaterial(comp.material, mode, selected);
  const brassMat = mats.getAccentMaterial('brass', mode);
  const steelMat = mats.getAccentMaterial('steel', mode);
  const rubberMat = mats.getAccentMaterial('rubber', mode);

  const dims = comp.dimensions_mm;
  const l = Math.max(0.8, (dims.length ?? dims.diameter ?? 80) * MM_TO_SCENE);
  const w = Math.max(0.8, (dims.width ?? dims.diameter ?? 60) * MM_TO_SCENE);
  const h = Math.max(0.3, (dims.height ?? 20) * MM_TO_SCENE);
  const shapeType = comp.cad?.shape ?? CadShapeType.ENCLOSURE_SHELL;

  const registerMesh = (mesh: THREE.Mesh) => {
    mesh.castShadow = mode === 'shaded';
    mesh.receiveShadow = mode === 'shaded';
    mesh.userData.componentIndex = index;
    mesh.layers.enable(1);
    group.add(mesh);
  };

  const addFastener = (x: number, y: number, z: number, r = 0.22) => {
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(r, r, r * 0.85, 6), steelMat);
    bolt.position.set(x, y, z);
    registerMesh(bolt);
  };

  const addBrassBoss = (x: number, y: number, z: number, r = 0.26, bossH = 0.5) => {
    const boss = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.15, bossH, 16), brassMat);
    boss.position.set(x, y, z);
    registerMesh(boss);
  };

  switch (shapeType) {
    case CadShapeType.ENCLOSURE_SHELL: {
      const wall = Math.max(0.28, (comp.cad?.wall_thickness_mm ?? 3.5) * MM_TO_SCENE);
      const outer = createRoundedRectShape(l, w, Math.min(l, w) * 0.12);
      const inner = createRoundedRectShape(
        Math.max(0.4, l - wall * 2),
        Math.max(0.4, w - wall * 2),
        Math.min(l, w) * 0.08,
      );
      outer.holes.push(inner);
      const wallsGeo = new THREE.ExtrudeGeometry(outer, {
        depth: h,
        bevelEnabled: true,
        bevelThickness: 0.08,
        bevelSize: 0.08,
        bevelSegments: 2,
      });
      wallsGeo.center();
      wallsGeo.rotateX(-Math.PI / 2);
      registerMesh(new THREE.Mesh(wallsGeo, mainMat));

      // Solid bottom floor
      const floorGeo = new THREE.ExtrudeGeometry(
        createRoundedRectShape(l, w, Math.min(l, w) * 0.12),
        { depth: wall * 0.9, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 1 },
      );
      floorGeo.center();
      floorGeo.rotateX(-Math.PI / 2);
      const floor = new THREE.Mesh(floorGeo, mainMat);
      floor.position.y = -h / 2 + wall * 0.35;
      registerMesh(floor);

      // Corner brass screw bosses inside cavity
      const bx = l / 2 - wall * 1.65;
      const bz = w / 2 - wall * 1.65;
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          addBrassBoss(sx * bx, 0, sz * bz, 0.28, h * 0.9);
        }
      }

      // Metallic gasket trim lip
      const rim = new THREE.Mesh(
        new THREE.BoxGeometry(l * 0.99, 0.12, w * 0.02 + 0.08),
        brassMat,
      );
      rim.position.set(0, h / 2 - 0.05, w / 2 - 0.12);
      registerMesh(rim);
      const rimBack = rim.clone();
      rimBack.position.z = -(w / 2 - 0.12);
      registerMesh(rimBack);
      break;
    }

    case CadShapeType.LID_COVER: {
      const lidGeo = new THREE.ExtrudeGeometry(
        createRoundedRectShape(l, w, Math.min(l, w) * 0.12),
        {
          depth: h,
          bevelEnabled: true,
          bevelThickness: Math.min(0.14, h * 0.25),
          bevelSize: 0.12,
          bevelSegments: 2,
        },
      );
      lidGeo.center();
      lidGeo.rotateX(-Math.PI / 2);
      registerMesh(new THREE.Mesh(lidGeo, mainMat));

      // Raised center inspection recess plate
      const inset = new THREE.Mesh(
        new THREE.BoxGeometry(l * 0.72, h * 0.32, w * 0.72),
        brassMat,
      );
      inset.position.y = h * 0.48;
      registerMesh(inset);

      const fx = l * 0.41;
      const fz = w * 0.41;
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          addFastener(sx * fx, h * 0.56, sz * fz, Math.min(0.28, Math.min(l, w) * 0.035));
        }
      }
      break;
    }

    case CadShapeType.BASE_PLATE: {
      const shape = createRoundedRectShape(l, w, Math.min(l, w) * 0.14);
      const hx = l * 0.43;
      const hz = w * 0.43;
      const holeR = Math.min(0.32, Math.min(l, w) * 0.045);
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          addHole(shape, sx * hx, sz * hz, holeR);
        }
      }
      const plateGeo = new THREE.ExtrudeGeometry(shape, {
        depth: h,
        bevelEnabled: true,
        bevelThickness: 0.1,
        bevelSize: 0.1,
        bevelSegments: 2,
      });
      plateGeo.center();
      plateGeo.rotateX(-Math.PI / 2);
      registerMesh(new THREE.Mesh(plateGeo, mainMat));

      // Corner rubber pads underneath
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.5, 0.22, 16), rubberMat);
          foot.position.set(sx * (l * 0.36), -h / 2 - 0.1, sz * (w * 0.36));
          registerMesh(foot);
          addBrassBoss(sx * hx, h / 2 + 0.04, sz * hz, holeR * 1.32, 0.16);
        }
      }
      break;
    }

    case CadShapeType.PCB_TRAY: {
      const shape = createRoundedRectShape(l, w, Math.min(l, w) * 0.08);
      // Central ventilation slots
      for (let i = -2; i <= 2; i++) {
        const slot = new THREE.Path();
        const sw = l * 0.52;
        const sh = Math.max(0.2, w * 0.045);
        const sy = i * w * 0.12;
        slot.moveTo(-sw / 2, sy - sh / 2);
        slot.lineTo(sw / 2, sy - sh / 2);
        slot.lineTo(sw / 2, sy + sh / 2);
        slot.lineTo(-sw / 2, sy + sh / 2);
        slot.closePath();
        shape.holes.push(slot);
      }
      const trayGeo = new THREE.ExtrudeGeometry(shape, {
        depth: Math.max(0.28, h),
        bevelEnabled: true,
        bevelThickness: 0.05,
        bevelSize: 0.05,
        bevelSegments: 1,
      });
      trayGeo.center();
      trayGeo.rotateX(-Math.PI / 2);
      registerMesh(new THREE.Mesh(trayGeo, mainMat));

      // Brass PCB standoffs
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          addBrassBoss(sx * l * 0.39, h / 2 + 0.35, sz * w * 0.39, 0.24, 0.7);
        }
      }
      break;
    }

    case CadShapeType.SPUR_GEAR: {
      const outerR = Math.max(1.2, ((dims.diameter ?? 36) * MM_TO_SCENE) / 2);
      const gearH = Math.max(0.6, (dims.height ?? 10) * MM_TO_SCENE);
      const teeth = comp.cad?.teeth_count ?? 16;
      const count = Math.min(2, Math.max(1, comp.quantity));

      for (let g = 0; g < count; g++) {
        const gearGeo = createSpurGearGeometry(outerR, gearH, teeth);
        const gearMesh = new THREE.Mesh(gearGeo, mainMat);
        const xOff = count === 2 ? (g === 0 ? -outerR * 0.92 : outerR * 0.92) : 0;
        gearMesh.position.x = xOff;
        if (g === 1) gearMesh.rotation.y = Math.PI / teeth;
        registerMesh(gearMesh);

        // Machined shaft collar & brass hub ring
        const hub = new THREE.Mesh(
          new THREE.CylinderGeometry(outerR * 0.3, outerR * 0.3, gearH * 1.4, 24),
          brassMat,
        );
        hub.position.x = xOff;
        registerMesh(hub);

        const axle = new THREE.Mesh(
          new THREE.CylinderGeometry(outerR * 0.14, outerR * 0.14, gearH * 1.9, 16),
          steelMat,
        );
        axle.position.x = xOff;
        registerMesh(axle);
      }
      break;
    }

    case CadShapeType.L_BRACKET: {
      const thick = Math.max(0.45, Math.min(l, w, h) * 0.22);
      const prof = new THREE.Shape();
      prof.moveTo(-l / 2, -h / 2);
      prof.lineTo(l / 2, -h / 2);
      prof.lineTo(l / 2, -h / 2 + thick);
      prof.lineTo(-l / 2 + thick * 1.35, -h / 2 + thick);
      prof.lineTo(-l / 2 + thick, -h / 2 + thick * 1.35);
      prof.lineTo(-l / 2 + thick, h / 2);
      prof.lineTo(-l / 2, h / 2);
      prof.closePath();

      const bodyGeo = new THREE.ExtrudeGeometry(prof, {
        depth: w,
        bevelEnabled: true,
        bevelThickness: 0.08,
        bevelSize: 0.08,
        bevelSegments: 2,
      });
      bodyGeo.center();
      registerMesh(new THREE.Mesh(bodyGeo, mainMat));

      // Dual stiffening triangular gusset ribs
      const ribShape = new THREE.Shape();
      ribShape.moveTo(-l / 2 + thick, -h / 2 + thick);
      ribShape.lineTo(l * 0.28, -h / 2 + thick);
      ribShape.lineTo(-l / 2 + thick, h * 0.28);
      ribShape.closePath();
      const ribGeo = new THREE.ExtrudeGeometry(ribShape, {
        depth: thick * 0.55,
        bevelEnabled: false,
      });
      for (const sz of [-1, 1]) {
        const rib = new THREE.Mesh(ribGeo, mainMat);
        rib.position.z = sz * (w * 0.41) - thick * 0.27;
        registerMesh(rib);
      }

      // Stainless bolts on horizontal flange & vertical flange
      for (const sz of [-1, 1]) {
        addFastener(l * 0.22, -h / 2 + thick + 0.08, sz * w * 0.24, 0.34);
        const hBolt = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.32, 6), brassMat);
        hBolt.rotation.z = Math.PI / 2;
        hBolt.position.set(-l / 2 + thick + 0.08, h * 0.22, sz * w * 0.22);
        registerMesh(hBolt);
      }
      break;
    }

    case CadShapeType.STAND_CRADLE: {
      // Angled backrest plate
      const backH = Math.max(4.5, l * 0.85);
      const backW = Math.max(3.6, w * 0.72);
      const plateShape = createRoundedRectShape(backW, backH, 0.65);
      // Cable pass-through cutout
      const slot = new THREE.Path();
      slot.moveTo(-0.7, -backH * 0.38);
      slot.lineTo(0.7, -backH * 0.38);
      slot.lineTo(0.7, -backH * 0.12);
      slot.lineTo(-0.7, -backH * 0.12);
      slot.closePath();
      plateShape.holes.push(slot);

      const backGeo = new THREE.ExtrudeGeometry(plateShape, {
        depth: 0.48,
        bevelEnabled: true,
        bevelThickness: 0.1,
        bevelSize: 0.1,
        bevelSegments: 2,
      });
      backGeo.center();
      const backMesh = new THREE.Mesh(backGeo, mainMat);
      backMesh.rotation.x = -0.34;
      backMesh.position.set(0, backH * 0.22, -0.4);
      registerMesh(backMesh);

      // Front lower cradle lip
      const lip = new THREE.Mesh(new THREE.BoxGeometry(backW * 0.94, 0.42, 1.35), mainMat);
      lip.position.set(0, -backH * 0.16, 1.3);
      registerMesh(lip);
      const lipHook = new THREE.Mesh(new THREE.BoxGeometry(backW * 0.94, 0.9, 0.34), brassMat);
      lipHook.position.set(0, -backH * 0.16 + 0.48, 1.84);
      registerMesh(lipHook);

      // Rear articulated support strut
      const strut = new THREE.Mesh(new THREE.BoxGeometry(backW * 0.34, backH * 0.72, 0.46), mainMat);
      strut.rotation.x = 0.42;
      strut.position.set(0, backH * 0.08, -2.0);
      registerMesh(strut);

      // Dynasty Gold knurled hinge axle
      const hinge = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.42, backW * 1.06, 20),
        brassMat,
      );
      hinge.rotation.z = Math.PI / 2;
      hinge.position.set(0, -backH * 0.16, -0.65);
      registerMesh(hinge);
      break;
    }

    case CadShapeType.PENDANT_MEDALLION: {
      const r = Math.max(1.8, ((dims.diameter ?? 40) * MM_TO_SCENE) / 2);
      const t = Math.max(0.42, h * 0.65);

      // Outer sculpted medallion halo
      const rim = new THREE.Mesh(new THREE.TorusGeometry(r, t * 0.32, 20, 48), mainMat);
      rim.rotation.x = Math.PI / 2;
      registerMesh(rim);

      // Faceted octagonal bezel core
      const coreShape = new THREE.Shape();
      const sides = 12;
      for (let i = 0; i < sides; i++) {
        const a = (i / sides) * Math.PI * 2;
        const rad = i % 2 === 0 ? r * 0.92 : r * 0.78;
        if (i === 0) coreShape.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else coreShape.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      coreShape.closePath();
      const coreGeo = new THREE.ExtrudeGeometry(coreShape, {
        depth: t * 0.55,
        bevelEnabled: true,
        bevelThickness: t * 0.25,
        bevelSize: r * 0.04,
        bevelSegments: 2,
      });
      coreGeo.center();
      coreGeo.rotateX(-Math.PI / 2);
      registerMesh(new THREE.Mesh(coreGeo, mainMat));

      // Central Dynasty Gold celestial inlay
      const inlay = new THREE.Mesh(new THREE.OctahedronGeometry(r * 0.42, 0), brassMat);
      inlay.scale.set(1, 0.42, 1);
      inlay.position.y = t * 0.22;
      registerMesh(inlay);

      // Bail suspension loop
      const bail = new THREE.Mesh(new THREE.TorusGeometry(r * 0.24, r * 0.07, 12, 24), brassMat);
      bail.position.set(0, 0, -r * 1.18);
      registerMesh(bail);
      break;
    }

    case CadShapeType.FRAME_HOUSING: {
      const frame = createRoundedRectShape(l, w, Math.min(l, w) * 0.14);
      addHole(frame, -l * 0.2, 0, Math.min(l, w) * 0.2);
      addHole(frame, l * 0.2, 0, Math.min(l, w) * 0.2);
      const housingGeo = new THREE.ExtrudeGeometry(frame, {
        depth: h * 0.65,
        bevelEnabled: true,
        bevelThickness: 0.14,
        bevelSize: 0.12,
        bevelSegments: 2,
      });
      housingGeo.center();
      housingGeo.rotateX(-Math.PI / 2);
      registerMesh(new THREE.Mesh(housingGeo, mainMat));

      // Side bearing rings in brass
      for (const sx of [-1, 1]) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(Math.min(l, w) * 0.21, 0.14, 14, 32),
          brassMat,
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.set(sx * l * 0.2, h * 0.34, 0);
        registerMesh(ring);
      }
      // Corner fasteners
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          addFastener(sx * l * 0.42, h * 0.4, sz * w * 0.4, 0.26);
        }
      }
      break;
    }

    case CadShapeType.CYLINDER_HUB:
    default: {
      const count = Math.min(2, Math.max(1, comp.quantity));
      const radius = Math.max(0.7, Math.min(l, w) * 0.42);
      for (let i = 0; i < count; i++) {
        const xPos = count === 2 ? (i === 0 ? -l * 0.9 : l * 0.9) : 0;
        const flange = new THREE.Mesh(
          new THREE.CylinderGeometry(radius * 1.25, radius * 1.25, h * 0.32, 24),
          mainMat,
        );
        flange.position.set(xPos, -h * 0.2, 0);
        registerMesh(flange);

        const barrel = new THREE.Mesh(
          new THREE.CylinderGeometry(radius * 0.72, radius * 0.8, h * 0.9, 24),
          brassMat,
        );
        barrel.position.set(xPos, h * 0.1, 0);
        registerMesh(barrel);

        const cap = new THREE.Mesh(
          new THREE.CylinderGeometry(radius * 0.38, radius * 0.38, h * 1.15, 16),
          steelMat,
        );
        cap.position.set(xPos, h * 0.12, 0);
        registerMesh(cap);
      }
      break;
    }
  }

  return group;
}

export interface BuiltAssembly {
  root: THREE.Group;
  parts: Array<{
    group: THREE.Group;
    basePos: THREE.Vector3;
    explodeOffset: THREE.Vector3;
    componentIndex: number;
  }>;
  boundingRadius: number;
  centerY: number;
}

export function buildFabricationAssembly(
  result: FabricationResult,
  mats: MaterialLibrary,
  mode: ViewportRenderMode,
  selectedComponentIndex: number | null,
): BuiltAssembly {
  const root = new THREE.Group();
  root.name = `Assembly_${result.design.design_id}`;

  const parts: BuiltAssembly['parts'] = [];
  result.design.components.forEach((comp, idx) => {
    const selected = selectedComponentIndex === idx;
    const partGroup = buildComponentGroup(comp, idx, mats, mode, selected);
    const off = comp.cad?.offset_mm ?? [0, idx * 14, 0];
    const exp = comp.cad?.explode_vector ?? [0, (idx - 0.5) * 32, 0];
    const basePos = new THREE.Vector3(off[0] * MM_TO_SCENE, off[1] * MM_TO_SCENE, off[2] * MM_TO_SCENE);
    const explodeOffset = new THREE.Vector3(
      exp[0] * MM_TO_SCENE,
      exp[1] * MM_TO_SCENE,
      exp[2] * MM_TO_SCENE,
    );

    if (comp.cad?.rotation_deg) {
      partGroup.rotation.set(
        THREE.MathUtils.degToRad(comp.cad.rotation_deg[0]),
        THREE.MathUtils.degToRad(comp.cad.rotation_deg[1]),
        THREE.MathUtils.degToRad(comp.cad.rotation_deg[2]),
      );
    }

    partGroup.position.copy(basePos);
    root.add(partGroup);
    parts.push({ group: partGroup, basePos, explodeOffset, componentIndex: idx });
  });

  // Ground assembly flush on y = 0 build plate
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  if (Number.isFinite(box.min.y)) {
    const shiftY = -box.min.y + 0.06;
    root.position.y += shiftY;
  }

  root.updateMatrixWorld(true);
  const groundedBox = new THREE.Box3().setFromObject(root);
  const sphere = new THREE.Sphere();
  groundedBox.getBoundingSphere(sphere);

  return {
    root,
    parts,
    boundingRadius: Math.max(4.5, sphere.radius),
    centerY: Math.max(1.0, sphere.center.y),
  };
}
