import * as THREE from 'three';
import { block, merge, rod } from './geometry';
import { inHall } from './light';
import type { Uniforms } from './light';

/** The conductor's stand, with the score open on it. */
export class ConductorDesk {
  readonly group = new THREE.Group();
  /** The two open pages. Whoever knows the music draws on them. */
  readonly page: HTMLCanvasElement = document.createElement('canvas');
  private tex: THREE.CanvasTexture;
  private turn = 0;
  private leaf: THREE.Mesh;

  constructor(u: Uniforms) {
    this.page.width = 1024; this.page.height = 704;
    this.blank();
    this.tex = new THREE.CanvasTexture(this.page);
    this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8;
    const black = inHall(new THREE.MeshStandardMaterial({ color: 0x131014, roughness: 0.4, metalness: 0.3, envMapIntensity: 0.7 }), u);
    const paper = inHall(new THREE.MeshStandardMaterial({ map: this.tex, emissive: 0xffd9a0, emissiveMap: this.tex, emissiveIntensity: 0.3, roughness: 0.9, side: THREE.DoubleSide }), u);
    const stand = new THREE.Mesh(merge([rod([0, 0, 0], [0, 0.98, 0], 0.018, 0.015, 10), rod([0, 0.0, 0], [0, 0.03, 0], 0.2, 0.18, 20)]), black);
    const top = new THREE.Group();
    // a book that is not quite flat: each page rises toward the middle
    const book = new THREE.PlaneGeometry(0.66, 0.4535, 40, 1), p = book.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = Math.abs(p.getX(i)) / 0.33; p.setZ(i, 0.012 + 0.02 * Math.exp(-x * 5) * (1 - Math.exp(-x * 30)) + 0.008 * Math.sin(x * 3)); }
    book.computeVertexNormals();
    const sheet = new THREE.Mesh(book, paper);
    const tray = new THREE.Mesh(merge([block([0, 0, -0.006], [0.74, 0.5, 0.012]), block([0, -0.25, 0.02], [0.74, 0.014, 0.06])]), black);
    // the page in the air while it is being turned
    const lg = new THREE.PlaneGeometry(0.33, 0.4535, 12, 1).translate(0.165, 0, 0);
    this.leaf = new THREE.Mesh(lg, inHall(new THREE.MeshStandardMaterial({ color: 0xf6e8cc, roughness: 0.9, side: THREE.DoubleSide, emissive: 0xffd9a0, emissiveIntensity: 0.08 }), u));
    this.leaf.position.z = 0.03; this.leaf.visible = false;
    top.add(sheet, tray, this.leaf);
    top.position.set(0, 1.03, 0); top.rotation.x = -1.02;
    tray.castShadow = stand.castShadow = true;
    this.group.add(stand, top);
    this.group.position.set(0, 0.2, -0.72);
    this.group.scale.setScalar(0.98);
  }

  /** Paper with empty staves, until there is a score to show. */
  private blank(): void {
    const g = this.page.getContext('2d')!; g.fillStyle = '#f7ead0'; g.fillRect(0, 0, 1024, 704); g.fillStyle = 'rgba(60,40,20,.28)'; g.fillRect(510, 0, 4, 704);
    g.strokeStyle = 'rgba(40,26,16,.55)'; g.lineWidth = 1; for (const x of [48, 560]) for (let s = 0; s < 14; s++) for (let l = 0; l < 5; l++) { g.beginPath(); g.moveTo(x, 40 + s * 46 + l * 5); g.lineTo(x + 416, 40 + s * 46 + l * 5); g.stroke(); }
  }

  /** Call after drawing on the pages. */
  refresh(turned = false): void { this.tex.needsUpdate = true; if (turned) this.turn = 1; }

  update(dt: number): void {
    if (this.turn <= 0) { this.leaf.visible = false; return; }
    this.turn = Math.max(0, this.turn - dt / 0.55);
    const k = 1 - this.turn, e = k * k * (3 - 2 * k);
    this.leaf.visible = true; this.leaf.rotation.y = -e * Math.PI;
    const p = this.leaf.geometry.attributes.position, bend = Math.sin(e * Math.PI) * 0.07;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getX(i) / 0.33) * Math.PI) * bend);
    p.needsUpdate = true;
  }
}
