// Puts a triangle list on screen in one colour, and can swap it for another one later.

import { MeshData } from "./Shapes";

const LAYOUT = [
  { name: "position", components: 3 },
  { name: "normal", components: 3, normalized: true },
];

/** "#RRGGBB" as a colour. */
export function hex(color: string, alpha = 1): vec4 {
  const n = parseInt(color.slice(1), 16);
  return new vec4(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, alpha);
}

export class Drawn {
  readonly object: SceneObject;
  readonly transform: Transform;
  private readonly builder = new MeshBuilder(LAYOUT);
  private readonly material: Material;

  constructor(parent: SceneObject, name: string, material: Material, color: vec4, order: number, data?: MeshData) {
    this.object = global.scene.createSceneObject(name);
    this.object.setParent(parent);
    this.transform = this.object.getTransform();
    this.builder.topology = MeshTopology.Triangles;
    this.builder.indexType = MeshIndexType.UInt16;
    this.material = material.clone();
    this.material.mainPass.baseColor = color;
    const visual = this.object.createComponent("Component.RenderMeshVisual") as RenderMeshVisual;
    visual.mesh = this.builder.getMesh();
    visual.mainMaterial = this.material;
    visual.setRenderOrder(order);
    if (data) this.set(data);
    this.visible = false;
  }

  get visible(): boolean {
    return this.object.enabled;
  }

  set visible(on: boolean) {
    if (this.object.enabled !== on) this.object.enabled = on;
  }

  get opacity(): number {
    return (this.material.mainPass.baseColor as vec4).w;
  }

  set opacity(a: number) {
    const c = this.material.mainPass.baseColor as vec4;
    this.material.mainPass.baseColor = new vec4(c.x, c.y, c.z, a);
  }

  /** Light a lit material gives off by itself. */
  glow(color: vec3): void {
    (this.material.mainPass as unknown as { Port_Emissive_N006: vec3 }).Port_Emissive_N006 = color;
  }

  set(data: MeshData): void {
    if (this.builder.getVerticesCount() > 0) {
      this.builder.eraseIndices(0, this.builder.getIndicesCount());
      this.builder.eraseVertices(0, this.builder.getVerticesCount());
    }
    if (data.indices.length === 0) return;
    this.builder.appendVerticesInterleaved(data.vertices);
    this.builder.appendIndices(data.indices);
    this.builder.updateMesh();
  }
}
