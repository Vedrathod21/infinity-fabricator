import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { STLExporter } from 'three/addons/exporters/STLExporter.js';
import { OBJExporter } from 'three/addons/exporters/OBJExporter.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import {
  ChevronDown,
  ChevronUp,
  Download,
  RotateCcw,
  Ruler,
} from 'lucide-react';
import type { FabricationResult } from '../lib/models.ts';
import {
  createBuildPlateTexture,
  createCadMaterialLibrary,
} from '../lib/cadMaterials.ts';
import type { MaterialLibrary, ViewportRenderMode } from '../lib/cadMaterials.ts';
import { buildFabricationAssembly, MM_TO_SCENE } from '../lib/cadBuilder.ts';
import type { BuiltAssembly } from '../lib/cadBuilder.ts';
import { buildThreeMfArchive } from '../lib/threeMfExporter.ts';
import type { MeshTriangleSet } from '../lib/threeMfExporter.ts';

import { formatLength } from '../lib/units.ts';
import type { UnitSystem } from '../lib/units.ts';

interface CadViewportProps {
  result: FabricationResult;
  selectedComponentIndex: number | null;
  onSelectComponent: (index: number | null) => void;
  unitSystem?: UnitSystem;
}

interface CaliperMeasurement {
  distanceMm: number;
  dxMm: number;
  dyMm: number;
  dzMm: number;
}

type CameraPreset = 'iso' | 'top' | 'front' | 'right';

const _vec3 = new THREE.Vector3();
const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();
const _rayMouse = new THREE.Vector2();

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function disposeGroup(group: THREE.Object3D) {
  group.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      mesh.geometry.dispose();
    }
  });
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function CadViewport({
  result,
  selectedComponentIndex,
  onSelectComponent,
  unitSystem = 'metric',
}: CadViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [explode, setExplode] = useState(0);
  const [sectionPct, setSectionPct] = useState(100);
  const [measureMode, setMeasureMode] = useState(false);
  const [measurement, setMeasurement] = useState<CaliperMeasurement | null>(null);
  const [measurePtsCount, setMeasurePtsCount] = useState(0);
  const [renderMode, setRenderMode] = useState<ViewportRenderMode>('shaded');
  const [dockOpen, setDockOpen] = useState(true);
  const [webglError, setWebglError] = useState<string | null>(null);

  const explodeTargetRef = useRef(0);
  const explodeCurrentRef = useRef(0);
  const sectionPctRef = useRef(100);
  const measureModeRef = useRef(false);
  const onSelectRef = useRef(onSelectComponent);
  onSelectRef.current = onSelectComponent;
  measureModeRef.current = measureMode;

  const sceneApiRef = useRef<{
    rebuild: (res: FabricationResult, mode: ViewportRenderMode, sel: number | null) => void;
    setCameraPreset: (preset: CameraPreset) => void;
    setSectionCut: (pct: number) => void;
    clearMeasure: () => void;
    exportMesh: (format: 'stl' | 'obj' | 'glb' | '3mf', onlySelected: boolean) => void;
    requestRender: () => void;
  } | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    let renderer: THREE.WebGLRenderer;

    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError('WebGL is unavailable in this browser environment.');
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.localClippingEnabled = false;
    const sectionPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 999);
    renderer.setSize(container.clientWidth || 800, container.clientHeight || 520);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x030509);
    scene.fog = new THREE.Fog(0x030509, 48, 120);

    const camera = new THREE.PerspectiveCamera(
      40,
      (container.clientWidth || 800) / (container.clientHeight || 520),
      0.1,
      250,
    );
    camera.position.set(18, 15, 22);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 4;
    controls.maxDistance = 85;
    controls.maxPolarAngle = Math.PI * 0.495;
    controls.target.set(0, 3, 0);

    // Studio RoomEnvironment reflection map on every device
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    // Balanced 3-point warm/cool studio rig
    const hemi = new THREE.HemisphereLight(0xaec6f0, 0x161b26, 0.9);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff0d4, 2.2);
    keyLight.position.set(18, 28, 20);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 80;
    const d = 22;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x6e9bd8, 1.15);
    rimLight.position.set(-20, 14, -18);
    scene.add(rimLight);

    // Grounded metric build plate
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const plateTex = createBuildPlateTexture(maxAniso);
    const plateMat = new THREE.MeshStandardMaterial({
      map: plateTex,
      roughness: 0.72,
      metalness: 0.25,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });
    const buildPlate = new THREE.Mesh(new THREE.PlaneGeometry(36, 36), plateMat);
    buildPlate.rotation.x = -Math.PI / 2;
    buildPlate.receiveShadow = !isSoftwareGl;
    scene.add(buildPlate);

    // Subtle matte outer studio floor extending into fog
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x04070e,
      roughness: 0.95,
      metalness: 0.0,
    });
    const outerFloor = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), floorMat);
    outerFloor.rotation.x = -Math.PI / 2;
    outerFloor.position.y = -0.04;
    scene.add(outerFloor);

    const matLib: MaterialLibrary = createCadMaterialLibrary(isSoftwareGl, maxAniso);
    const measureGroup = new THREE.Group();
    scene.add(measureGroup);
    const markerGeo = new THREE.SphereGeometry(0.18, 16, 12);
    const markerMat = new THREE.MeshBasicMaterial({ color: 0xe6c178, depthTest: false });
    const lineMat = new THREE.LineBasicMaterial({ color: 0xc8a96b, depthTest: false });
    let measurePoints: THREE.Vector3[] = [];
    let measureLine: THREE.Line | null = null;
    const clearMeasure = () => {
      while (measureGroup.children.length > 0) {
        const child = measureGroup.children[0];
        measureGroup.remove(child);
        if (child === measureLine) {
          measureLine.geometry.dispose();
          measureLine = null;
        }
      }
      measurePoints = [];
      setMeasurePtsCount(0);
      setMeasurement(null);
      requestRender();
    };

    let currentAssembly: BuiltAssembly | null = null;
    let activeResult: FabricationResult = result;
    let activeSelectedIndex: number | null = selectedComponentIndex;

    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let cameraTransitionActive = false;
    let lastTime = performance.now();

    function applyCameraPreset(preset: CameraPreset) {
      const r = currentAssembly?.boundingRadius ?? 10;
      const cy = currentAssembly?.centerY ?? 3;
      const dist = Math.max(12, r * 2.55);
      _targetLook.set(0, cy * 0.9, 0);

      if (preset === 'top') {
        _targetPos.set(0.01, cy + dist * 1.15, 0.01);
      } else if (preset === 'front') {
        _targetPos.set(0, cy + dist * 0.12, dist * 1.1);
      } else if (preset === 'right') {
        _targetPos.set(dist * 1.1, cy + dist * 0.12, 0);
      } else {
        _targetPos.set(dist * 0.78, cy + dist * 0.62, dist * 0.92);
      }
      cameraTransitionActive = true;
      requestRender();
    }

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function stepFrame(now: number) {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      let needsAnotherFrame = false;

      // Smoothly damp exploded view separation
      const prevExp = explodeCurrentRef.current;
      const targetExp = explodeTargetRef.current;
      if (Math.abs(targetExp - prevExp) > 0.002) {
        explodeCurrentRef.current = THREE.MathUtils.damp(prevExp, targetExp, 9, dt);
        needsAnotherFrame = true;
      } else {
        explodeCurrentRef.current = targetExp;
      }

      if (currentAssembly) {
        const t = explodeCurrentRef.current;
        for (const p of currentAssembly.parts) {
          _vec3.copy(p.explodeOffset).multiplyScalar(t);
          p.group.position.copy(p.basePos).add(_vec3);
        }
      }

      // Smooth camera preset transition
      if (cameraTransitionActive) {
        const dampLambda = 7;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetPos.x, dampLambda, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetPos.y, dampLambda, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetPos.z, dampLambda, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetLook.x, dampLambda, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetLook.y, dampLambda, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetLook.z, dampLambda, dt);

        if (
          camera.position.distanceTo(_targetPos) < 0.06 &&
          controls.target.distanceTo(_targetLook) < 0.06
        ) {
          cameraTransitionActive = false;
        } else {
          needsAnotherFrame = true;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      const finish = () => {
        renderBusy = false;
        if (needsAnotherFrame || renderDirty) {
          requestRender();
        }
      };

      if (isSoftwareGl) afterDraw(finish);
      else finish();
    }

    function requestRender() {
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      renderDirty = false;
      frameId = requestAnimationFrame(stepFrame);
    }

    function rebuild(res: FabricationResult, mode: ViewportRenderMode, sel: number | null) {
      const sameDesign = activeResult.design.design_id === res.design.design_id;
      activeResult = res;
      activeSelectedIndex = sel;

      if (currentAssembly) {
        scene.remove(currentAssembly.root);
        disposeGroup(currentAssembly.root);
      }

      currentAssembly = buildFabricationAssembly(res, matLib, mode, sel);
      scene.add(currentAssembly.root);

      const t = explodeCurrentRef.current;
      for (const p of currentAssembly.parts) {
        _vec3.copy(p.explodeOffset).multiplyScalar(t);
        p.group.position.copy(p.basePos).add(_vec3);
      }

      if (!sameDesign) {
        clearMeasure();
        applyCameraPreset('iso');
      } else {
        requestRender();
      }
    }

    function exportMesh(format: 'stl' | 'obj' | 'glb' | '3mf', onlySelected: boolean) {
      if (!currentAssembly) return;
      let targetObj: THREE.Object3D = currentAssembly.root;
      let suffix = 'assembly';

      if (onlySelected && activeSelectedIndex !== null) {
        const part = currentAssembly.parts.find((p) => p.componentIndex === activeSelectedIndex);
        if (part) {
          targetObj = part.group;
          suffix = part.group.name.toLowerCase().replace(/[^a-z0-9]+/g, '_');
        }
      }

      const id = activeResult.design.design_id;
      if (format === 'stl') {
        const exporter = new STLExporter();
        const bin = exporter.parse(targetObj, { binary: true }) as DataView;
        const copy = new Uint8Array(bin.byteLength);
        copy.set(new Uint8Array(bin.buffer, bin.byteOffset, bin.byteLength));
        triggerDownload(
          new Blob([copy], { type: 'application/octet-stream' }),
          `${id}_${suffix}.stl`,
        );
      } else if (format === 'obj') {
        const exporter = new OBJExporter();
        const objText = exporter.parse(targetObj);
        triggerDownload(
          new Blob([objText], { type: 'text/plain;charset=utf-8' }),
          `${id}_${suffix}.obj`,
        );
      } else if (format === '3mf') {
        targetObj.updateMatrixWorld(true);
        const scaleMm = 1 / MM_TO_SCENE;
        const meshSets: MeshTriangleSet[] = [];
        const tmp = new THREE.Vector3();
        targetObj.traverse((node) => {
          if (!(node instanceof THREE.Mesh)) return;
          const geom = node.geometry as THREE.BufferGeometry;
          const posAttr = geom.getAttribute('position');
          if (!posAttr) return;
          const vertices: number[] = [];
          for (let i = 0; i < posAttr.count; i++) {
            tmp.fromBufferAttribute(posAttr, i).applyMatrix4(node.matrixWorld);
            // Right-handed Y-up (Three.js) to Z-up (slicer build plate) in millimeters
            vertices.push(tmp.x * scaleMm, -tmp.z * scaleMm, tmp.y * scaleMm);
          }
          const triangles: number[] = [];
          const index = geom.getIndex();
          if (index) {
            for (let i = 0; i < index.count; i++) triangles.push(index.getX(i));
          } else {
            for (let i = 0; i < posAttr.count; i++) triangles.push(i);
          }
          if (triangles.length >= 3) {
            meshSets.push({
              name: node.name || `Component_${meshSets.length + 1}`,
              vertices,
              triangles,
            });
          }
        });
        const archive = buildThreeMfArchive(activeResult.design.title, meshSets);
        const copy = new Uint8Array(archive.byteLength);
        copy.set(archive);
        triggerDownload(
          new Blob([copy], { type: 'model/3mf' }),
          `${id}_${suffix}.3mf`,
        );
      } else {
        const exporter = new GLTFExporter();
        exporter.parse(
          targetObj,
          (output) => {
            if (output instanceof ArrayBuffer) {
              triggerDownload(
                new Blob([output], { type: 'model/gltf-binary' }),
                `${id}_${suffix}.glb`,
              );
            }
          },
          () => {
            // ignore export error
          },
          { binary: true },
        );
      }
    }

    // Raycast click-to-select on layer 1
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    let pointerDownPos = { x: 0, y: 0 };

    const handlePointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };
    const handlePointerUp = (e: PointerEvent) => {
      const dx = e.clientX - pointerDownPos.x;
      const dy = e.clientY - pointerDownPos.y;
      if (Math.hypot(dx, dy) > 6 || !currentAssembly) return;

      const rect = renderer.domElement.getBoundingClientRect();
      _rayMouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _rayMouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(_rayMouse, camera);
      const hits = raycaster.intersectObjects(currentAssembly.root.children, true);
      if (measureModeRef.current) {
        if (hits.length > 0) {
          const hitPt = hits[0].point.clone();
          if (measurePoints.length >= 2) clearMeasure();
          measurePoints.push(hitPt);
          const dot = new THREE.Mesh(markerGeo, markerMat);
          dot.position.copy(hitPt);
          dot.renderOrder = 10;
          measureGroup.add(dot);
          setMeasurePtsCount(measurePoints.length);
          if (measurePoints.length === 2) {
            const lineGeo = new THREE.BufferGeometry().setFromPoints(measurePoints);
            measureLine = new THREE.Line(lineGeo, lineMat);
            measureLine.renderOrder = 9;
            measureGroup.add(measureLine);
            const inv = 1 / MM_TO_SCENE;
            const [p1, p2] = measurePoints;
            setMeasurement({
              distanceMm: Number((p1.distanceTo(p2) * inv).toFixed(2)),
              dxMm: Number((Math.abs(p2.x - p1.x) * inv).toFixed(2)),
              dyMm: Number((Math.abs(p2.y - p1.y) * inv).toFixed(2)),
              dzMm: Number((Math.abs(p2.z - p1.z) * inv).toFixed(2)),
            });
          }
          requestRender();
        }
        return;
      }
      if (hits.length > 0) {
        const idx = hits[0].object.userData.componentIndex;
        if (typeof idx === 'number') {
          onSelectRef.current(idx);
          return;
        }
      }
      onSelectRef.current(null);
    };

    const handleControlsStart = () => {
      cameraTransitionActive = false;
    };
    const handleControlsChange = () => {
      requestRender();
    };

    controls.addEventListener('start', handleControlsStart);
    controls.addEventListener('change', handleControlsChange);
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError('WebGL context was interrupted. Reload to restore 3D CAD rendering.');
    };
    const handleContextRestored = () => {
      setWebglError(null);
      requestRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const resizeObserver = new ResizeObserver(() => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w <= 0 || h <= 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    });
    resizeObserver.observe(container);

    // Initial assembly build & shader pre-warm
    currentAssembly = buildFabricationAssembly(result, matLib, renderMode, selectedComponentIndex);
    scene.add(currentAssembly.root);
    applyCameraPreset('iso');

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const setSectionCut = (pct: number) => {
      sectionPctRef.current = pct;
      if (pct >= 100 || !currentAssembly) {
        renderer.clippingPlanes = [];
      } else {
        const box = new THREE.Box3().setFromObject(currentAssembly.root);
        const h = Math.max(0.5, box.max.y - box.min.y);
        const cutY = Math.max(0.25, box.min.y + h * (pct / 100));
        sectionPlane.constant = cutY;
        renderer.clippingPlanes = [sectionPlane];
      }
      requestRender();
    };

    sceneApiRef.current = {
      rebuild,
      setCameraPreset: applyCameraPreset,
      setSectionCut,
      clearMeasure,
      exportMesh,
      requestRender,
    };

    return () => {
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', handleControlsStart);
      controls.removeEventListener('change', handleControlsChange);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      clearMeasure();
      markerGeo.dispose();
      markerMat.dispose();
      lineMat.dispose();
      if (currentAssembly) disposeGroup(currentAssembly.root);
      plateTex.dispose();
      plateMat.dispose();
      buildPlate.geometry.dispose();
      floorMat.dispose();
      outerFloor.geometry.dispose();
      envTex.dispose();
      matLib.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      sceneApiRef.current = null;
    };
    // Mount WebGL canvas once per lifecycle; updates flow through sceneApiRef
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync design / render mode / selected component changes
  useEffect(() => {
    sceneApiRef.current?.rebuild(result, renderMode, selectedComponentIndex);
  }, [result, renderMode, selectedComponentIndex]);

  // Sync explode target smoothly
  useEffect(() => {
    explodeTargetRef.current = explode;
    sceneApiRef.current?.requestRender();
  }, [explode]);

  // Sync horizontal section cut plane
  useEffect(() => {
    sceneApiRef.current?.setSectionCut(sectionPct);
  }, [sectionPct, result]);

  // Hotkey H to toggle control dock
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'h' || e.key === 'H') {
        setDockOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const selectedComp =
    selectedComponentIndex !== null ? result.design.components[selectedComponentIndex] : null;

  return (
    <div className="relative h-[560px] w-full overflow-hidden rounded-[14px] border border-[#252F3D] bg-[#030509] shadow-[0_20px_60px_#00000055]">
      {/* Dedicated isolated WebGL mount */}
      <div ref={mountRef} className="h-full w-full" />

      {webglError && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#030509] p-6 text-center text-sm text-[#D9E0E8]">
          {webglError}
        </div>
      )}

      {/* Minimal top-left title & dimension readout (solid translucent backing, no backdrop-blur) */}
      <div className="pointer-events-none absolute left-4 top-4 max-w-[65%] rounded-[10px] border border-[#252F3D] bg-[#080F1D]/90 px-3.5 py-2">
        <p
          className="truncate text-lg font-semibold leading-tight text-[#F4F3EF]"
          style={{ fontFamily: 'var(--cd-heading)' }}
        >
          {result.design.title}
        </p>
        <p
          className="mt-0.5 text-[11px] text-[#AAB7C8] tabular-nums"
          style={{ fontFamily: 'var(--cd-label)' }}
        >
          {selectedComp
            ? `${selectedComp.name} · ${selectedComp.material} · Order ${selectedComp.assembly_order}`
            : `${result.design.overall_dimensions_mm.length?.toFixed(0) ?? 100} × ${
                result.design.overall_dimensions_mm.width?.toFixed(0) ?? 80
              } × ${result.design.overall_dimensions_mm.height?.toFixed(0) ?? 40} mm · ${
                result.design.components.length
              } parts`}
        </p>
      </div>

      {/* Live 2-point caliper readout (top-right, no backdrop-blur) */}
      {(measureMode || measurement) && (
        <div
          className="absolute right-4 top-4 rounded-lg border border-[#C8A96B]/60 bg-[#080d18]/92 px-3 py-2 text-[11px] text-[#dce2ee] tabular-nums"
          style={{ fontFamily: 'var(--font-mono)' }}
        >
          {measurement ? (
            <>
              <p className="font-semibold text-[#C8A96B]">
                Dist: {formatLength(measurement.distanceMm, unitSystem, 2)}
              </p>
              <p className="mt-0.5 text-[#98a8c2]">
                ΔX {formatLength(measurement.dxMm, unitSystem, 1)} · ΔY {formatLength(measurement.dyMm, unitSystem, 1)} · ΔZ {formatLength(measurement.dzMm, unitSystem, 1)}
              </p>
            </>
          ) : (
            <p className="text-[#e6cc96]">
              {measurePtsCount === 1 ? 'Click second point on part' : 'Caliper: click first point'}
            </p>
          )}
        </div>
      )}

      {/* Collapsible Unified Bottom Control Dock */}
      <div className="absolute bottom-3 left-1/2 z-10 w-[min(920px,95%)] -translate-x-1/2">
        <div className="flex justify-center">
          <button
            type="button"
            aria-expanded={dockOpen}
            onClick={() => setDockOpen((prev) => !prev)}
            className="mb-1 inline-flex items-center gap-1 rounded-t-md border border-b-0 border-[#263657] bg-[#0a101d]/92 px-3 py-1 text-[11px] font-medium text-[#b7c5dc] transition hover:text-[#C8A96B] whitespace-nowrap shrink-0"
          >
            {dockOpen ? (
              <>
                <ChevronDown className="h-3.5 w-3.5" />
                Hide Controls
              </>
            ) : (
              <>
                <ChevronUp className="h-3.5 w-3.5" />
                Show Controls
              </>
            )}
          </button>
        </div>

        {dockOpen && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#263657] bg-[#0a101d]/95 px-4 py-2.5">
            {/* Explode & Section Cut sliders */}
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2 text-xs text-[#b7c5dc] whitespace-nowrap shrink-0">
                <span>Explode</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={explode}
                  onChange={(e) => setExplode(parseFloat(e.target.value))}
                  className="h-1.5 w-20 cursor-pointer accent-[#C8A96B]"
                />
                <span
                  className="w-8 text-right text-[11px] text-[#C8A96B] tabular-nums"
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  {Math.round(explode * 100)}%
                </span>
              </label>
              <label className="flex items-center gap-2 text-xs text-[#b7c5dc] whitespace-nowrap shrink-0">
                <span>Cut</span>
                <input
                  type="range"
                  min={15}
                  max={100}
                  step={1}
                  value={sectionPct}
                  onChange={(e) => setSectionPct(Number(e.target.value))}
                  className="h-1.5 w-16 cursor-pointer accent-[#6592d4]"
                />
                <span
                  className="w-8 text-right text-[11px] text-[#8bb8ee] tabular-nums"
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  {sectionPct}%
                </span>
              </label>
            </div>

            {/* Render mode segmented control */}
            <div className="flex items-center gap-0.5 rounded-md border border-[#1f2c48] bg-[#060912] p-0.5">
              {(['shaded', 'blueprint', 'xray'] as ViewportRenderMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={renderMode === mode}
                  onClick={() => setRenderMode(mode)}
                  className={`rounded px-2.5 py-1 text-[11px] font-medium capitalize transition whitespace-nowrap shrink-0 ${
                    renderMode === mode
                      ? 'bg-[#C8A96B] text-[#080c15]'
                      : 'text-[#9aa8c0] hover:text-white'
                  }`}
                >
                  {mode === 'xray' ? 'X-Ray' : mode}
                </button>
              ))}
            </div>

            {/* Camera presets */}
            <div className="flex items-center gap-1">
              {(
                [
                  ['iso', 'Iso'],
                  ['top', 'Top'],
                  ['front', 'Front'],
                  ['right', 'Right'],
                ] as Array<[CameraPreset, string]>
              ).map(([preset, label]) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => sceneApiRef.current?.setCameraPreset(preset)}
                  className="rounded border border-[#22304f] bg-[#0f172a] px-2 py-1 text-[11px] text-[#c2cde0] transition hover:border-[#C8A96B] hover:text-white whitespace-nowrap shrink-0"
                >
                  {label}
                </button>
              ))}
              <button
                type="button"
                aria-pressed={measureMode}
                title="2-point caliper measurement"
                onClick={() => {
                  setMeasureMode((prev) => {
                    const next = !prev;
                    if (!next) sceneApiRef.current?.clearMeasure();
                    return next;
                  });
                }}
                className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] transition whitespace-nowrap shrink-0 ${
                  measureMode
                    ? 'border-[#C8A96B] bg-[#C8A96B] text-[#080c15] font-medium'
                    : 'border-[#22304f] bg-[#0f172a] text-[#c2cde0] hover:border-[#C8A96B] hover:text-white'
                }`}
              >
                <Ruler className="h-3.5 w-3.5" />
                Measure
              </button>
              <button
                type="button"
                aria-label="Reset camera and view"
                title="Reset view"
                onClick={() => {
                  setExplode(0);
                  setSectionPct(100);
                  setMeasureMode(false);
                  sceneApiRef.current?.clearMeasure();
                  onSelectComponent(null);
                  sceneApiRef.current?.setCameraPreset('iso');
                }}
                className="rounded border border-[#22304f] bg-[#0f172a] p-1.5 text-[#9aa8c0] transition hover:border-[#C8A96B] hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Real CAD Mesh Exports */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => sceneApiRef.current?.exportMesh('stl', false)}
                className="inline-flex items-center gap-1 rounded border border-[#C8A96B]/60 bg-[#C8A96B]/15 px-2.5 py-1 text-[11px] font-medium text-[#e6cc96] transition hover:bg-[#C8A96B] hover:text-[#080c15] whitespace-nowrap shrink-0"
              >
                <Download className="h-3 w-3" />
                STL
              </button>
              <button
                type="button"
                onClick={() => sceneApiRef.current?.exportMesh('obj', false)}
                className="inline-flex items-center gap-1 rounded border border-[#2b3f66] bg-[#10192b] px-2.5 py-1 text-[11px] font-medium text-[#c2cde0] transition hover:border-[#C8A96B] hover:text-white whitespace-nowrap shrink-0"
              >
                <Download className="h-3 w-3" />
                OBJ
              </button>
              <button
                type="button"
                onClick={() => sceneApiRef.current?.exportMesh('3mf', false)}
                className="inline-flex items-center gap-1 rounded border border-[#2b3f66] bg-[#10192b] px-2.5 py-1 text-[11px] font-medium text-[#c2cde0] transition hover:border-[#C8A96B] hover:text-white whitespace-nowrap shrink-0"
              >
                <Download className="h-3 w-3" />
                3MF
              </button>
              <button
                type="button"
                onClick={() => sceneApiRef.current?.exportMesh('glb', false)}
                className="inline-flex items-center gap-1 rounded border border-[#2b3f66] bg-[#10192b] px-2.5 py-1 text-[11px] font-medium text-[#c2cde0] transition hover:border-[#C8A96B] hover:text-white whitespace-nowrap shrink-0"
              >
                <Download className="h-3 w-3" />
                GLB
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
