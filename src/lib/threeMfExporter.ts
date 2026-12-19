import { createStoreZip, escapeXml } from './zipStore.ts';

/**
 * Real 3MF (3D Manufacturing Format) archive builder.
 * Produces an uncompressed (STORE) PKZIP package containing valid OPCXML
 * metadata and 3D/3dmodel.model geometry compatible with PrusaSlicer, OrcaSlicer,
 * Cura, Bambu Studio, and Windows 3D Viewer.
 */

export interface MeshTriangleSet {
  name: string;
  /** Flat XYZ vertex positions (length % 3 === 0) in millimeters */
  vertices: number[];
  /** Flat triangle indices (length % 3 === 0) into vertices */
  triangles: number[];
}

export function buildThreeMfArchive(title: string, objects: MeshTriangleSet[]): Uint8Array {
  const encoder = new TextEncoder();

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>
</Types>`;

  const relsXml = `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>
</Relationships>`;

  const objectXmls: string[] = [];
  const buildItems: string[] = [];

  objects.forEach((obj, idx) => {
    const id = idx + 1;
    const vLines: string[] = [];
    for (let i = 0; i + 2 < obj.vertices.length; i += 3) {
      vLines.push(
        `          <vertex x="${obj.vertices[i].toFixed(3)}" y="${obj.vertices[i + 1].toFixed(3)}" z="${obj.vertices[i + 2].toFixed(3)}"/>`,
      );
    }
    const tLines: string[] = [];
    for (let i = 0; i + 2 < obj.triangles.length; i += 3) {
      tLines.push(
        `          <triangle v1="${obj.triangles[i]}" v2="${obj.triangles[i + 1]}" v3="${obj.triangles[i + 2]}"/>`,
      );
    }
    objectXmls.push(`    <object id="${id}" name="${escapeXml(obj.name)}" type="model">
      <mesh>
        <vertices>
${vLines.join('\n')}
        </vertices>
        <triangles>
${tLines.join('\n')}
        </triangles>
      </mesh>
    </object>`);
    buildItems.push(`    <item objectid="${id}"/>`);
  });

  const modelXml = `<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">
  <metadata name="Title">${escapeXml(title)}</metadata>
  <metadata name="Application">Infinity Fabricator - Cloud Dynasty</metadata>
  <resources>
${objectXmls.join('\n')}
  </resources>
  <build>
${buildItems.join('\n')}
  </build>
</model>`;

  return createStoreZip([
    { name: '[Content_Types].xml', data: encoder.encode(contentTypesXml) },
    { name: '_rels/.rels', data: encoder.encode(relsXml) },
    { name: '3D/3dmodel.model', data: encoder.encode(modelXml) },
  ]);
}
