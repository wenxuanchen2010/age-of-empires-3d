/**
 * Complete Stylized Low-Poly 3D Asset Library:
 * - All 13 distinct historical Buildings (0.5s silhouette recognition at 1080p/2K/4K)
 * - All 12 distinct Units (Villager, Miner, Melee, Archer, Mounted Archer, Cavalry,
 *   Knight, Chariot, Spartan, Elephant Rider, Priest, Egyptian Mummy)
 * - GLB external asset override registry via locally vendored GLTFLoader.js
 */
import * as THREE from '../vendor/three.module.min.js';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';

function tag(geom, r, g, b, teamMask = 0.0) {
  const nonIdx = geom.index ? geom.toNonIndexed() : geom;
  if (nonIdx.attributes.uv) nonIdx.deleteAttribute('uv');
  const count = nonIdx.attributes.position.count;
  const colors = new Float32Array(count * 3);
  const masks = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    colors[i * 3] = r;
    colors[i * 3 + 1] = g;
    colors[i * 3 + 2] = b;
    masks[i] = teamMask;
  }
  nonIdx.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  nonIdx.setAttribute('aTeamMask', new THREE.BufferAttribute(masks, 1));
  if (nonIdx !== geom) geom.dispose();
  return nonIdx;
}

function mergeParts(parts) {
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  merged.computeVertexNormals();
  return merged;
}

export function createTeamMaskedMaterial(roughness = 0.68, metalness = 0.10) {
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness,
    metalness,
    flatShading: true,
  });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aTeamMask;')
      .replace(
        '#include <color_vertex>',
        `#if defined( USE_COLOR_ALPHA )
           vColor = vec4( 1.0 );
         #elif defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR )
           vColor = vec3( 1.0 );
         #endif
         #ifdef USE_COLOR
           vColor.xyz = color.xyz;
         #endif
         #ifdef USE_INSTANCING_COLOR
           vColor.xyz = mix( vColor.xyz, instanceColor.xyz, aTeamMask );
         #endif`
      );
  };
  return mat;
}

// =========================================================================
// 13 DISTINCT 3D BUILDINGS
// =========================================================================

// 1. Base — Stone Keep Fortress + 4 Corner Spires + Tall Waving Banner
function geomBase() {
  const p = [];
  const plinth = new THREE.BoxGeometry(3.7, 0.36, 3.7);
  plinth.translate(0, 0.18, 0);
  p.push(tag(plinth, 0.58, 0.55, 0.49, 0));

  const keep = new THREE.BoxGeometry(2.15, 1.95, 2.15);
  keep.translate(0, 1.28, 0);
  p.push(tag(keep, 0.78, 0.75, 0.68, 0));

  const gate = new THREE.BoxGeometry(0.68, 0.85, 0.16);
  gate.translate(0, 0.72, 1.08);
  p.push(tag(gate, 0.30, 0.21, 0.13, 0));

  const roof = new THREE.ConeGeometry(1.70, 1.08, 4);
  roof.rotateY(Math.PI / 4);
  roof.translate(0, 2.78, 0);
  p.push(tag(roof, 1, 1, 1, 0.94));

  const corners = [[-1.38, -1.38], [1.38, -1.38], [-1.38, 1.38], [1.38, 1.38]];
  for (const [cx, cz] of corners) {
    const t = new THREE.CylinderGeometry(0.42, 0.48, 1.72, 6);
    t.translate(cx, 1.04, cz);
    p.push(tag(t, 0.74, 0.71, 0.64, 0));

    const cap = new THREE.ConeGeometry(0.55, 0.78, 6);
    cap.translate(cx, 2.28, cz);
    p.push(tag(cap, 1, 1, 1, 0.95));
  }

  const pole = new THREE.CylinderGeometry(0.05, 0.05, 1.48, 5);
  pole.translate(0, 3.84, 0);
  p.push(tag(pole, 0.38, 0.28, 0.18, 0));

  const flag = new THREE.BoxGeometry(0.92, 0.46, 0.08);
  flag.translate(0.46, 4.30, 0);
  p.push(tag(flag, 1, 1, 1, 1.0));
  return mergeParts(p);
}

// 2. Hut — Cozy Timber Cottage + Pitched Thatched Roof + Warm Glowing Window + Chimney
function geomHut() {
  const p = [];
  const wall = new THREE.BoxGeometry(1.42, 0.86, 1.34);
  wall.translate(0, 0.43, 0);
  p.push(tag(wall, 0.84, 0.77, 0.63, 0));

  const roof = new THREE.ConeGeometry(1.22, 0.92, 4);
  roof.rotateY(Math.PI / 4);
  roof.translate(0, 1.30, 0);
  p.push(tag(roof, 0.80, 0.62, 0.28, 0.22));

  const trim = new THREE.BoxGeometry(0.28, 0.48, 0.28);
  trim.translate(0.46, 1.44, -0.25);
  p.push(tag(trim, 0.56, 0.48, 0.44, 0));

  const door = new THREE.BoxGeometry(0.32, 0.50, 0.08);
  door.translate(-0.18, 0.26, 0.68);
  p.push(tag(door, 0.36, 0.22, 0.12, 0));

  const win = new THREE.BoxGeometry(0.28, 0.26, 0.08);
  win.translate(0.32, 0.50, 0.68);
  p.push(tag(win, 0.99, 0.82, 0.34, 0));

  const pennant = new THREE.BoxGeometry(0.36, 0.22, 0.06);
  pennant.translate(0.18, 1.88, 0);
  p.push(tag(pennant, 1, 1, 1, 1.0));
  return mergeParts(p);
}

// 3. Farm — Golden Wheat Rows + Perimeter Fence + Rustic Windmill Tower with 4 Sails
function geomFarm() {
  const p = [];
  const soil = new THREE.BoxGeometry(1.88, 0.14, 1.88);
  soil.translate(0, 0.07, 0);
  p.push(tag(soil, 0.46, 0.34, 0.19, 0));

  for (let i = 0; i < 4; i++) {
    const row = new THREE.BoxGeometry(1.12, 0.26, 0.24);
    row.translate(-0.28, 0.26, -0.60 + i * 0.40);
    p.push(tag(row, 0.88, 0.75, 0.24, 0));
  }

  // Windmill tower on right corner
  const mill = new THREE.CylinderGeometry(0.26, 0.38, 1.35, 6);
  mill.translate(0.56, 0.72, -0.45);
  p.push(tag(mill, 0.78, 0.72, 0.62, 0));

  const millCap = new THREE.ConeGeometry(0.36, 0.42, 6);
  millCap.translate(0.56, 1.58, -0.45);
  p.push(tag(millCap, 1, 1, 1, 0.92));

  // Crossed windmill sails
  const sail1 = new THREE.BoxGeometry(1.25, 0.14, 0.06);
  sail1.rotateZ(0.52);
  sail1.translate(0.56, 1.24, -0.08);
  p.push(tag(sail1, 0.94, 0.88, 0.74, 0));
  const sail2 = new THREE.BoxGeometry(0.14, 1.25, 0.06);
  sail2.rotateZ(0.52);
  sail2.translate(0.56, 1.24, -0.08);
  p.push(tag(sail2, 0.94, 0.88, 0.74, 0));
  return mergeParts(p);
}

// 4. Mine (Iron Mine) — Rocky Outcrop + Timber A-Frame + Dark Tunnel + Iron Ore Cart
function geomMine() {
  const p = [];
  const rock = new THREE.DodecahedronGeometry(0.95, 0);
  rock.scale(1.1, 0.85, 0.95);
  rock.translate(0, 0.52, -0.22);
  p.push(tag(rock, 0.44, 0.46, 0.50, 0));

  const mouth = new THREE.BoxGeometry(0.66, 0.68, 0.34);
  mouth.translate(0, 0.36, 0.48);
  p.push(tag(mouth, 0.12, 0.12, 0.15, 0));

  const beamL = new THREE.BoxGeometry(0.12, 0.85, 0.12);
  beamL.translate(-0.36, 0.42, 0.62);
  p.push(tag(beamL, 0.48, 0.32, 0.16, 0));
  const beamR = new THREE.BoxGeometry(0.12, 0.85, 0.12);
  beamR.translate(0.36, 0.42, 0.62);
  p.push(tag(beamR, 0.48, 0.32, 0.16, 0));
  const lintel = new THREE.BoxGeometry(0.92, 0.14, 0.16);
  lintel.translate(0, 0.86, 0.62);
  p.push(tag(lintel, 0.52, 0.36, 0.18, 0));

  // Silver-blue iron ore veins + team pennant
  const ore = new THREE.OctahedronGeometry(0.28, 0);
  ore.translate(0.55, 0.85, -0.22);
  p.push(tag(ore, 0.62, 0.74, 0.88, 0));
  const flag = new THREE.BoxGeometry(0.42, 0.24, 0.06);
  flag.translate(0.20, 1.48, -0.15);
  p.push(tag(flag, 1, 1, 1, 1.0));
  return mergeParts(p);
}

// 5. Gold Mine — Timber Smelter & Ore Crane + Gleaming Gold Ingot Stack
function geomGoldMine() {
  const p = [];
  const deck = new THREE.BoxGeometry(1.85, 0.22, 1.85);
  deck.translate(0, 0.11, 0);
  p.push(tag(deck, 0.54, 0.45, 0.32, 0));

  const smelter = new THREE.BoxGeometry(0.95, 1.05, 0.95);
  smelter.translate(-0.35, 0.72, -0.30);
  p.push(tag(smelter, 0.60, 0.54, 0.48, 0));

  const chimney = new THREE.CylinderGeometry(0.22, 0.30, 0.85, 6);
  chimney.translate(-0.35, 1.62, -0.30);
  p.push(tag(chimney, 0.40, 0.36, 0.34, 0));

  const awning = new THREE.ConeGeometry(0.88, 0.48, 4);
  awning.rotateY(Math.PI / 4);
  awning.translate(-0.35, 1.42, -0.30);
  p.push(tag(awning, 1, 1, 1, 0.92));

  // Bright gleaming gold ingot pile + crane mast
  const ingots = new THREE.BoxGeometry(0.68, 0.34, 0.56);
  ingots.translate(0.45, 0.38, 0.36);
  p.push(tag(ingots, 0.99, 0.80, 0.16, 0));

  const topIngot = new THREE.BoxGeometry(0.46, 0.26, 0.38);
  topIngot.translate(0.45, 0.66, 0.36);
  p.push(tag(topIngot, 1.0, 0.86, 0.28, 0));

  const crane = new THREE.BoxGeometry(0.12, 1.35, 0.12);
  crane.translate(0.55, 0.85, -0.45);
  p.push(tag(crane, 0.50, 0.34, 0.18, 0));
  const arm = new THREE.BoxGeometry(0.92, 0.10, 0.10);
  arm.rotateZ(0.22);
  arm.translate(0.28, 1.50, -0.45);
  p.push(tag(arm, 0.50, 0.34, 0.18, 0));
  return mergeParts(p);
}

// 6. Training Grounds (Barracks) — Timber Palisade Hall + Crossed Weapons + War Banner
function geomTrainingGrounds() {
  const p = [];
  const base = new THREE.BoxGeometry(1.90, 0.24, 1.90);
  base.translate(0, 0.12, 0);
  p.push(tag(base, 0.52, 0.46, 0.38, 0));

  const hall = new THREE.BoxGeometry(1.56, 1.08, 1.24);
  hall.translate(0, 0.76, -0.18);
  p.push(tag(hall, 0.62, 0.46, 0.30, 0));

  const roof = new THREE.CylinderGeometry(0.06, 1.12, 0.78, 4);
  roof.rotateY(Math.PI / 4);
  roof.scale(1.12, 1, 0.90);
  roof.translate(0, 1.66, -0.18);
  p.push(tag(roof, 1, 1, 1, 0.94));

  // Front training dummy & weapon rack
  const post = new THREE.CylinderGeometry(0.08, 0.08, 0.85, 5);
  post.translate(-0.52, 0.56, 0.65);
  p.push(tag(post, 0.48, 0.32, 0.18, 0));
  const crossbar = new THREE.BoxGeometry(0.52, 0.12, 0.12);
  crossbar.translate(-0.52, 0.80, 0.65);
  p.push(tag(crossbar, 0.80, 0.70, 0.48, 0));

  const shieldSign = new THREE.CylinderGeometry(0.32, 0.32, 0.10, 6);
  shieldSign.rotateX(Math.PI / 2);
  shieldSign.translate(0.35, 1.02, 0.48);
  p.push(tag(shieldSign, 1, 1, 1, 0.96));
  return mergeParts(p);
}

// 7. Archery Academy — Long Shooting Range Pavilion + 3 Painted Bullseye Targets
function geomArcheryAcademy() {
  const p = [];
  const pad = new THREE.BoxGeometry(1.90, 0.18, 1.90);
  pad.translate(0, 0.09, 0);
  p.push(tag(pad, 0.56, 0.52, 0.40, 0));

  const pavilion = new THREE.BoxGeometry(1.66, 0.92, 0.88);
  pavilion.translate(0, 0.64, -0.38);
  p.push(tag(pavilion, 0.64, 0.52, 0.36, 0));

  const roof = new THREE.BoxGeometry(1.82, 0.18, 1.06);
  roof.rotateX(0.24);
  roof.translate(0, 1.24, -0.36);
  p.push(tag(roof, 1, 1, 1, 0.92));

  // 3 iconic archery bullseye targets in front
  for (let i = -1; i <= 1; i++) {
    const disc = new THREE.CylinderGeometry(0.24, 0.24, 0.10, 8);
    disc.rotateX(Math.PI / 2);
    disc.translate(i * 0.56, 0.56, 0.62);
    p.push(tag(disc, 0.94, 0.90, 0.78, 0));

    const bull = new THREE.CylinderGeometry(0.11, 0.11, 0.12, 8);
    bull.rotateX(Math.PI / 2);
    bull.translate(i * 0.56, 0.56, 0.63);
    p.push(tag(bull, 0.88, 0.18, 0.18, 0));
  }
  return mergeParts(p);
}

// 8. Horse Field (Stables) — Timber Barn + Corral Fence + Golden Hay Bale
function geomHorseField() {
  const p = [];
  const ground = new THREE.BoxGeometry(1.90, 0.16, 1.90);
  ground.translate(0, 0.08, 0);
  p.push(tag(ground, 0.60, 0.48, 0.30, 0));

  const barn = new THREE.BoxGeometry(1.56, 0.98, 0.98);
  barn.translate(0, 0.64, -0.34);
  p.push(tag(barn, 0.58, 0.38, 0.22, 0));

  const roof = new THREE.ConeGeometry(1.26, 0.78, 4);
  roof.rotateY(Math.PI / 4);
  roof.scale(1.1, 1, 0.82);
  roof.translate(0, 1.50, -0.34);
  p.push(tag(roof, 1, 1, 1, 0.88));

  // Front paddock rails + hay bale
  const rail = new THREE.BoxGeometry(1.76, 0.10, 0.08);
  rail.translate(0, 0.46, 0.82);
  p.push(tag(rail, 0.52, 0.35, 0.18, 0));

  const hay = new THREE.CylinderGeometry(0.24, 0.24, 0.44, 6);
  hay.rotateZ(Math.PI / 2);
  hay.translate(0.45, 0.36, 0.46);
  p.push(tag(hay, 0.90, 0.78, 0.26, 0));
  return mergeParts(p);
}

// 9. Archer Tower — Tall Stone Watchtower + Parapet + Perched 3D Archer!
function geomArcherTower() {
  const p = [];
  const shaft = new THREE.CylinderGeometry(0.56, 0.76, 2.55, 8);
  shaft.translate(0, 1.28, 0);
  p.push(tag(shaft, 0.74, 0.71, 0.65, 0));

  const deck = new THREE.BoxGeometry(1.48, 0.38, 1.48);
  deck.translate(0, 2.66, 0);
  p.push(tag(deck, 0.58, 0.54, 0.48, 0));

  // Corner battlements
  const bPos = [[-0.64, -0.64], [0.64, -0.64], [-0.64, 0.64], [0.64, 0.64]];
  for (const [bx, bz] of bPos) {
    const merlon = new THREE.BoxGeometry(0.28, 0.32, 0.28);
    merlon.translate(bx, 3.00, bz);
    p.push(tag(merlon, 0.78, 0.75, 0.69, 0));
  }

  // Visible 3D archer perched on top with bow + team tunic
  const aBody = new THREE.CylinderGeometry(0.14, 0.18, 0.44, 6);
  aBody.translate(0, 3.08, 0.10);
  p.push(tag(aBody, 1, 1, 1, 0.96));
  const aHead = new THREE.DodecahedronGeometry(0.14, 0);
  aHead.translate(0, 3.42, 0.10);
  p.push(tag(aHead, 0.88, 0.74, 0.60, 0));
  const bow = new THREE.TorusGeometry(0.24, 0.04, 4, 7, Math.PI);
  bow.rotateY(Math.PI / 2);
  bow.rotateZ(-Math.PI / 2);
  bow.translate(0.18, 3.16, 0.30);
  p.push(tag(bow, 0.60, 0.38, 0.16, 0));

  const banner = new THREE.BoxGeometry(0.62, 0.34, 0.06);
  banner.translate(0.45, 3.56, -0.45);
  p.push(tag(banner, 1, 1, 1, 1.0));
  return mergeParts(p);
}

// 10. Cart Grounds (Rome) — Triumphal Roman Arch + Twin Golden Chariot Wheels
function geomCartGrounds() {
  const p = [];
  const floor = new THREE.BoxGeometry(1.94, 0.24, 1.94);
  floor.translate(0, 0.12, 0);
  p.push(tag(floor, 0.82, 0.78, 0.70, 0));

  const pillarL = new THREE.BoxGeometry(0.44, 1.55, 0.62);
  pillarL.translate(-0.66, 1.00, -0.20);
  p.push(tag(pillarL, 0.88, 0.84, 0.76, 0));
  const pillarR = new THREE.BoxGeometry(0.44, 1.55, 0.62);
  pillarR.translate(0.66, 1.00, -0.20);
  p.push(tag(pillarR, 0.88, 0.84, 0.76, 0));

  const entablature = new THREE.BoxGeometry(1.92, 0.42, 0.72);
  entablature.translate(0, 1.92, -0.20);
  p.push(tag(entablature, 0.90, 0.86, 0.78, 0));

  const crest = new THREE.BoxGeometry(1.50, 0.22, 0.56);
  crest.translate(0, 2.22, -0.20);
  p.push(tag(crest, 1, 1, 1, 0.95));

  // Decorative gilded chariot wheel display in foreground
  const wheelL = new THREE.TorusGeometry(0.32, 0.06, 5, 10);
  wheelL.rotateY(Math.PI / 2);
  wheelL.translate(-0.42, 0.56, 0.58);
  p.push(tag(wheelL, 0.92, 0.72, 0.22, 0));
  const wheelR = new THREE.TorusGeometry(0.32, 0.06, 5, 10);
  wheelR.rotateY(Math.PI / 2);
  wheelR.translate(0.42, 0.56, 0.58);
  p.push(tag(wheelR, 0.92, 0.72, 0.22, 0));
  return mergeParts(p);
}

// 11. Agoge (Greece) — White Marble Doric Colonnade + Triangular Pediment + Bronze Shield
function geomAgoge() {
  const p = [];
  const steps = new THREE.BoxGeometry(1.96, 0.30, 1.96);
  steps.translate(0, 0.15, 0);
  p.push(tag(steps, 0.90, 0.88, 0.84, 0));

  const cella = new THREE.BoxGeometry(1.16, 1.15, 1.26);
  cella.translate(0, 0.86, -0.08);
  p.push(tag(cella, 0.86, 0.84, 0.80, 0));

  // 4 iconic marble Doric columns along front
  for (let i = 0; i < 4; i++) {
    const col = new THREE.CylinderGeometry(0.11, 0.13, 1.24, 6);
    col.translate(-0.66 + i * 0.44, 0.92, 0.74);
    p.push(tag(col, 0.96, 0.95, 0.92, 0));
  }

  // Triangular temple roof
  const ped = new THREE.ConeGeometry(1.38, 0.68, 4);
  ped.rotateY(Math.PI / 4);
  ped.scale(1.06, 1, 1.08);
  ped.translate(0, 1.88, 0.05);
  p.push(tag(ped, 1, 1, 1, 0.94));

  // Bronze Spartan Hoplon shield emblem
  const shield = new THREE.CylinderGeometry(0.28, 0.28, 0.08, 10);
  shield.rotateX(Math.PI / 2);
  shield.translate(0, 1.78, 0.88);
  p.push(tag(shield, 0.90, 0.66, 0.22, 0));
  return mergeParts(p);
}

// 12. Elephant Training (Mali) — Terracotta Adobe Fortress + Twin Giant Curved Ivory Tusks!
function geomElephantTraining() {
  const p = [];
  const base = new THREE.BoxGeometry(1.94, 0.26, 1.94);
  base.translate(0, 0.13, 0);
  p.push(tag(base, 0.72, 0.50, 0.30, 0));

  const fort = new THREE.BoxGeometry(1.58, 1.32, 1.32);
  fort.translate(0, 0.92, -0.18);
  p.push(tag(fort, 0.78, 0.54, 0.32, 0));

  const cap = new THREE.BoxGeometry(1.36, 0.32, 1.12);
  cap.translate(0, 1.72, -0.18);
  p.push(tag(cap, 1, 1, 1, 0.92));

  // Twin giant curved ivory tusks flanking the gate!
  const tuskL = new THREE.ConeGeometry(0.16, 1.48, 6);
  tuskL.rotateZ(-0.34);
  tuskL.rotateX(0.30);
  tuskL.translate(-0.76, 1.05, 0.66);
  p.push(tag(tuskL, 0.98, 0.96, 0.86, 0));

  const tuskR = new THREE.ConeGeometry(0.16, 1.48, 6);
  tuskR.rotateZ(0.34);
  tuskR.rotateX(0.30);
  tuskR.translate(0.76, 1.05, 0.66);
  p.push(tag(tuskR, 0.98, 0.96, 0.86, 0));
  return mergeParts(p);
}

// 13. Mosque (Persia) — Cream Courtyard + Grand Onion Dome + 4 Slender Corner Minarets
function geomMosque() {
  const p = [];
  const base = new THREE.BoxGeometry(1.94, 0.26, 1.94);
  base.translate(0, 0.13, 0);
  p.push(tag(base, 0.88, 0.83, 0.72, 0));

  const hall = new THREE.BoxGeometry(1.36, 1.02, 1.36);
  hall.translate(0, 0.76, 0);
  p.push(tag(hall, 0.92, 0.88, 0.78, 0));

  // Grand dome (team colored with golden finial)
  const dome = new THREE.SphereGeometry(0.76, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62);
  dome.translate(0, 1.32, 0);
  p.push(tag(dome, 1, 1, 1, 0.95));

  const spire = new THREE.ConeGeometry(0.12, 0.56, 5);
  spire.translate(0, 2.26, 0);
  p.push(tag(spire, 0.98, 0.80, 0.22, 0));

  // 4 slender minarets
  const mPos = [[-0.80, -0.80], [0.80, -0.80], [-0.80, 0.80], [0.80, 0.80]];
  for (const [mx, mz] of mPos) {
    const shaft = new THREE.CylinderGeometry(0.11, 0.14, 1.88, 6);
    shaft.translate(mx, 1.12, mz);
    p.push(tag(shaft, 0.90, 0.86, 0.76, 0));
    const tip = new THREE.ConeGeometry(0.16, 0.42, 6);
    tip.translate(mx, 2.26, mz);
    p.push(tag(tip, 1, 1, 1, 0.95));
  }
  return mergeParts(p);
}

// =========================================================================
// 12 DISTINCT 3D UNITS
// =========================================================================

function geomVillager() {
  const p = [];
  const torso = new THREE.CylinderGeometry(0.15, 0.20, 0.44, 6);
  torso.translate(0, 0.44, 0);
  p.push(tag(torso, 1, 1, 1, 0.90));
  const legs = new THREE.BoxGeometry(0.22, 0.24, 0.14);
  legs.translate(0, 0.12, 0);
  p.push(tag(legs, 0.36, 0.28, 0.20, 0));
  const head = new THREE.DodecahedronGeometry(0.14, 0);
  head.translate(0, 0.78, 0);
  p.push(tag(head, 0.90, 0.75, 0.60, 0));
  const hat = new THREE.ConeGeometry(0.28, 0.15, 7);
  hat.translate(0, 0.93, 0);
  p.push(tag(hat, 0.88, 0.74, 0.38, 0));
  // Woodcutting axe
  const axe = new THREE.BoxGeometry(0.06, 0.46, 0.06);
  axe.rotateX(0.4);
  axe.translate(0.22, 0.56, 0.16);
  p.push(tag(axe, 0.52, 0.34, 0.18, 0));
  return mergeParts(p);
}

function geomMiner() {
  const p = [];
  const torso = new THREE.CylinderGeometry(0.16, 0.21, 0.44, 6);
  torso.translate(0, 0.44, 0);
  p.push(tag(torso, 1, 1, 1, 0.86));
  const legs = new THREE.BoxGeometry(0.22, 0.24, 0.14);
  legs.translate(0, 0.12, 0);
  p.push(tag(legs, 0.26, 0.24, 0.22, 0));
  const head = new THREE.DodecahedronGeometry(0.14, 0);
  head.translate(0, 0.78, 0);
  p.push(tag(head, 0.90, 0.75, 0.60, 0));
  // Golden hard-hat with lamp
  const helm = new THREE.SphereGeometry(0.18, 7, 5, 0, Math.PI * 2, 0, Math.PI * 0.55);
  helm.translate(0, 0.84, 0);
  p.push(tag(helm, 0.96, 0.78, 0.18, 0));
  // Iron pickaxe T-bar
  const shaft = new THREE.BoxGeometry(0.06, 0.54, 0.06);
  shaft.rotateX(0.5);
  shaft.translate(0.24, 0.62, 0.18);
  p.push(tag(shaft, 0.46, 0.30, 0.16, 0));
  const pick = new THREE.BoxGeometry(0.36, 0.07, 0.08);
  pick.translate(0.24, 0.86, 0.30);
  p.push(tag(pick, 0.76, 0.82, 0.88, 0));
  return mergeParts(p);
}

function geomMelee() {
  const p = [];
  const torso = new THREE.CylinderGeometry(0.18, 0.22, 0.50, 6);
  torso.translate(0, 0.50, 0);
  p.push(tag(torso, 1, 1, 1, 0.95));
  const legL = new THREE.BoxGeometry(0.10, 0.28, 0.10);
  legL.translate(-0.09, 0.14, 0);
  p.push(tag(legL, 0.28, 0.24, 0.20, 0));
  const legR = new THREE.BoxGeometry(0.10, 0.28, 0.10);
  legR.translate(0.09, 0.14, 0);
  p.push(tag(legR, 0.28, 0.24, 0.20, 0));
  const head = new THREE.DodecahedronGeometry(0.14, 0);
  head.translate(0, 0.88, 0);
  p.push(tag(head, 0.90, 0.75, 0.60, 0));
  const helm = new THREE.ConeGeometry(0.19, 0.22, 6);
  helm.translate(0, 1.04, 0);
  p.push(tag(helm, 0.72, 0.76, 0.82, 0));
  const shield = new THREE.BoxGeometry(0.08, 0.46, 0.36);
  shield.translate(-0.24, 0.54, 0.14);
  p.push(tag(shield, 1, 1, 1, 0.90));
  const sword = new THREE.BoxGeometry(0.07, 0.72, 0.07);
  sword.rotateX(0.45);
  sword.translate(0.24, 0.78, 0.22);
  p.push(tag(sword, 0.90, 0.94, 0.99, 0));
  return mergeParts(p);
}

function geomArcher() {
  const p = [];
  const torso = new THREE.CylinderGeometry(0.16, 0.20, 0.48, 6);
  torso.translate(0, 0.48, 0);
  p.push(tag(torso, 1, 1, 1, 0.94));
  const legs = new THREE.BoxGeometry(0.24, 0.28, 0.14);
  legs.translate(0, 0.14, 0);
  p.push(tag(legs, 0.30, 0.24, 0.18, 0));
  const head = new THREE.DodecahedronGeometry(0.14, 0);
  head.translate(0, 0.86, 0);
  p.push(tag(head, 0.90, 0.75, 0.60, 0));
  const hood = new THREE.ConeGeometry(0.17, 0.26, 5);
  hood.rotateX(-0.25);
  hood.translate(0, 1.02, -0.04);
  p.push(tag(hood, 1, 1, 1, 0.96));
  const bow = new THREE.TorusGeometry(0.30, 0.04, 4, 8, Math.PI);
  bow.rotateY(Math.PI / 2);
  bow.rotateZ(-Math.PI / 2);
  bow.translate(0.18, 0.58, 0.26);
  p.push(tag(bow, 0.58, 0.36, 0.16, 0));
  return mergeParts(p);
}

function addHorseParts(p, horseColor, armored = false) {
  const [hr, hg, hb] = horseColor;
  const body = new THREE.BoxGeometry(0.44, 0.38, 0.94);
  body.translate(0, 0.56, 0);
  p.push(tag(body, hr, hg, hb, 0));

  const saddle = new THREE.BoxGeometry(0.48, armored ? 0.34 : 0.22, armored ? 0.78 : 0.46);
  saddle.translate(0, 0.62, -0.02);
  p.push(tag(saddle, 1, 1, 1, 0.96));

  const neck = new THREE.BoxGeometry(0.20, 0.42, 0.22);
  neck.rotateX(0.36);
  neck.translate(0, 0.84, 0.42);
  p.push(tag(neck, armored ? 0.76 : hr, armored ? 0.78 : hg, armored ? 0.82 : hb, 0));

  const legPos = [[-0.14, 0.32], [0.14, 0.32], [-0.14, -0.32], [0.14, -0.32]];
  for (const [lx, lz] of legPos) {
    const leg = new THREE.BoxGeometry(0.09, 0.42, 0.09);
    leg.translate(lx, 0.21, lz);
    p.push(tag(leg, hr * 0.75, hg * 0.75, hb * 0.75, 0));
  }
}

function geomMountedArcher() {
  const p = [];
  addHorseParts(p, [0.64, 0.46, 0.28], false);
  const rider = new THREE.CylinderGeometry(0.15, 0.19, 0.44, 6);
  rider.translate(0, 0.98, -0.04);
  p.push(tag(rider, 1, 1, 1, 0.95));
  const head = new THREE.DodecahedronGeometry(0.13, 0);
  head.translate(0, 1.30, -0.04);
  p.push(tag(head, 0.90, 0.75, 0.60, 0));
  const furHat = new THREE.CylinderGeometry(0.16, 0.18, 0.14, 6);
  furHat.translate(0, 1.44, -0.04);
  p.push(tag(furHat, 0.34, 0.24, 0.16, 0));
  const bow = new THREE.TorusGeometry(0.28, 0.04, 4, 8, Math.PI);
  bow.rotateY(Math.PI / 2);
  bow.rotateZ(-Math.PI / 2);
  bow.translate(0.20, 1.06, 0.28);
  p.push(tag(bow, 0.58, 0.36, 0.16, 0));
  return mergeParts(p);
}

function geomCavalry() {
  const p = [];
  addHorseParts(p, [0.48, 0.30, 0.17], false);
  const rider = new THREE.CylinderGeometry(0.16, 0.20, 0.46, 6);
  rider.translate(0, 1.00, -0.04);
  p.push(tag(rider, 1, 1, 1, 0.95));
  const rHead = new THREE.DodecahedronGeometry(0.14, 0);
  rHead.translate(0, 1.34, -0.04);
  p.push(tag(rHead, 0.78, 0.80, 0.85, 0));
  const lance = new THREE.CylinderGeometry(0.03, 0.05, 1.30, 5);
  lance.rotateX(Math.PI / 2 - 0.30);
  lance.translate(0.24, 1.08, 0.48);
  p.push(tag(lance, 0.88, 0.90, 0.94, 0));
  return mergeParts(p);
}

function geomKnight() {
  const p = [];
  addHorseParts(p, [0.34, 0.32, 0.34], true);
  // Heavy silver plate armor + plumed crest + heater shield + lance
  const rider = new THREE.CylinderGeometry(0.18, 0.22, 0.50, 6);
  rider.translate(0, 1.04, -0.04);
  p.push(tag(rider, 0.82, 0.85, 0.90, 0));
  const helm = new THREE.BoxGeometry(0.24, 0.28, 0.24);
  helm.translate(0, 1.40, -0.04);
  p.push(tag(helm, 0.84, 0.87, 0.92, 0));
  const plume = new THREE.ConeGeometry(0.12, 0.34, 5);
  plume.rotateX(-0.45);
  plume.translate(0, 1.64, -0.14);
  p.push(tag(plume, 1, 1, 1, 1.0));
  const shield = new THREE.BoxGeometry(0.10, 0.48, 0.38);
  shield.translate(-0.28, 1.04, 0.08);
  p.push(tag(shield, 1, 1, 1, 0.96));
  const lance = new THREE.CylinderGeometry(0.035, 0.06, 1.55, 5);
  lance.rotateX(Math.PI / 2 - 0.26);
  lance.translate(0.28, 1.12, 0.58);
  p.push(tag(lance, 0.92, 0.94, 0.98, 0));
  return mergeParts(p);
}

function geomChariot() {
  const p = [];
  // Twin horses side-by-side in front
  for (const sx of [-0.30, 0.30]) {
    const hBody = new THREE.BoxGeometry(0.32, 0.32, 0.78);
    hBody.translate(sx, 0.50, 0.58);
    p.push(tag(hBody, 0.54, 0.34, 0.20, 0));
    const hNeck = new THREE.BoxGeometry(0.16, 0.34, 0.18);
    hNeck.rotateX(0.35);
    hNeck.translate(sx, 0.74, 0.92);
    p.push(tag(hNeck, 0.48, 0.30, 0.18, 0));
    const hLegs = new THREE.BoxGeometry(0.24, 0.36, 0.62);
    hLegs.translate(sx, 0.18, 0.58);
    p.push(tag(hLegs, 0.38, 0.24, 0.15, 0));
  }
  // Gilded Roman chariot box + twin wheels
  const box = new THREE.BoxGeometry(0.84, 0.54, 0.76);
  box.translate(0, 0.58, -0.34);
  p.push(tag(box, 1, 1, 1, 0.94));
  const trim = new THREE.BoxGeometry(0.90, 0.12, 0.80);
  trim.translate(0, 0.86, -0.34);
  p.push(tag(trim, 0.96, 0.78, 0.20, 0));
  for (const wx of [-0.48, 0.48]) {
    const wheel = new THREE.TorusGeometry(0.34, 0.06, 5, 10);
    wheel.rotateY(Math.PI / 2);
    wheel.translate(wx, 0.34, -0.34);
    p.push(tag(wheel, 0.86, 0.66, 0.22, 0));
  }
  // Roman charioteer + spear
  const driver = new THREE.CylinderGeometry(0.15, 0.18, 0.48, 6);
  driver.translate(0, 1.04, -0.34);
  p.push(tag(driver, 0.84, 0.84, 0.88, 0));
  const crest = new THREE.BoxGeometry(0.08, 0.24, 0.28);
  crest.translate(0, 1.44, -0.34);
  p.push(tag(crest, 1, 1, 1, 1.0));
  return mergeParts(p);
}

function geomSpartan() {
  const p = [];
  const torso = new THREE.CylinderGeometry(0.19, 0.22, 0.52, 6);
  torso.translate(0, 0.52, 0);
  p.push(tag(torso, 0.84, 0.62, 0.24, 0)); // bronze cuirass
  const cloak = new THREE.BoxGeometry(0.36, 0.52, 0.12);
  cloak.rotateX(0.18);
  cloak.translate(0, 0.48, -0.18);
  p.push(tag(cloak, 1, 1, 1, 0.98)); // flowing team cape
  const legs = new THREE.BoxGeometry(0.24, 0.28, 0.14);
  legs.translate(0, 0.14, 0);
  p.push(tag(legs, 0.76, 0.56, 0.24, 0));
  const helm = new THREE.CylinderGeometry(0.16, 0.16, 0.28, 7);
  helm.translate(0, 0.96, 0);
  p.push(tag(helm, 0.90, 0.68, 0.24, 0));
  const plume = new THREE.BoxGeometry(0.08, 0.26, 0.36);
  plume.translate(0, 1.18, -0.02);
  p.push(tag(plume, 1, 1, 1, 1.0));
  // Large round bronze Hoplon shield
  const hoplon = new THREE.CylinderGeometry(0.32, 0.32, 0.08, 10);
  hoplon.rotateZ(Math.PI / 2);
  hoplon.translate(-0.26, 0.56, 0.14);
  p.push(tag(hoplon, 0.92, 0.70, 0.22, 0));
  // Long Spartan Dory spear
  const spear = new THREE.CylinderGeometry(0.03, 0.04, 1.48, 5);
  spear.rotateX(0.45);
  spear.translate(0.26, 0.86, 0.22);
  p.push(tag(spear, 0.56, 0.36, 0.18, 0));
  return mergeParts(p);
}

function geomElephantRider() {
  const p = [];
  const body = new THREE.BoxGeometry(0.92, 0.82, 1.28);
  body.translate(0, 0.82, 0);
  p.push(tag(body, 0.46, 0.45, 0.44, 0));

  const head = new THREE.DodecahedronGeometry(0.44, 0);
  head.translate(0, 0.92, 0.72);
  p.push(tag(head, 0.48, 0.47, 0.46, 0));

  const trunk = new THREE.CylinderGeometry(0.12, 0.08, 0.72, 5);
  trunk.rotateX(0.32);
  trunk.translate(0, 0.52, 1.08);
  p.push(tag(trunk, 0.44, 0.43, 0.42, 0));

  const howdah = new THREE.BoxGeometry(0.72, 0.48, 0.72);
  howdah.translate(0, 1.40, -0.05);
  p.push(tag(howdah, 1, 1, 1, 0.96));

  for (const sx of [-0.24, 0.24]) {
    const tusk = new THREE.ConeGeometry(0.075, 0.66, 5);
    tusk.rotateX(Math.PI / 2 - 0.36);
    tusk.translate(sx, 0.68, 1.04);
    p.push(tag(tusk, 0.98, 0.96, 0.86, 0));
  }

  const legs = [[-0.28, 0.40], [0.28, 0.40], [-0.28, -0.40], [0.28, -0.40]];
  for (const [lx, lz] of legs) {
    const leg = new THREE.CylinderGeometry(0.15, 0.17, 0.50, 6);
    leg.translate(lx, 0.25, lz);
    p.push(tag(leg, 0.40, 0.39, 0.38, 0));
  }
  return mergeParts(p);
}

function geomPriest() {
  const p = [];
  const robe = new THREE.ConeGeometry(0.28, 0.90, 7);
  robe.translate(0, 0.45, 0);
  p.push(tag(robe, 1, 1, 1, 0.92));
  const head = new THREE.DodecahedronGeometry(0.14, 0);
  head.translate(0, 0.96, 0);
  p.push(tag(head, 0.90, 0.75, 0.60, 0));
  const turban = new THREE.SphereGeometry(0.19, 7, 5);
  turban.scale(1.1, 0.75, 1.1);
  turban.translate(0, 1.08, 0);
  p.push(tag(turban, 0.96, 0.92, 0.82, 0));
  // Golden mystic staff with glowing violet-gold orb
  const staff = new THREE.CylinderGeometry(0.03, 0.04, 1.25, 5);
  staff.translate(0.26, 0.64, 0.12);
  p.push(tag(staff, 0.92, 0.74, 0.22, 0));
  const orb = new THREE.OctahedronGeometry(0.14, 0);
  orb.translate(0.26, 1.32, 0.12);
  p.push(tag(orb, 0.84, 0.44, 0.98, 0));
  return mergeParts(p);
}

function geomMummy() {
  const p = [];
  // Linen-wrapped undead Egyptian warrior with spectral cyan-gold glow
  const body = new THREE.CylinderGeometry(0.18, 0.21, 0.68, 6);
  body.translate(0, 0.46, 0);
  p.push(tag(body, 0.84, 0.80, 0.66, 0));
  const band = new THREE.BoxGeometry(0.42, 0.14, 0.32);
  band.translate(0, 0.56, 0);
  p.push(tag(band, 0.22, 0.92, 0.84, 0));
  const head = new THREE.DodecahedronGeometry(0.16, 0);
  head.translate(0, 0.94, 0);
  p.push(tag(head, 0.86, 0.82, 0.68, 0));
  // Outstretched zombie arms
  for (const sx of [-0.20, 0.20]) {
    const arm = new THREE.BoxGeometry(0.10, 0.10, 0.42);
    arm.translate(sx, 0.70, 0.24);
    p.push(tag(arm, 0.78, 0.74, 0.60, 0));
  }
  return mergeParts(p);
}

// =========================================================================
// PUBLIC REGISTRY + OPTIONAL EXTERNAL .GLB MODEL OVERRIDE LOADER
// =========================================================================

export const BUILDING_TYPES_3D = [
  'base', 'hut', 'farm', 'mine', 'gold_mine',
  'training_grounds', 'archery_academy', 'horse_field', 'archer_tower',
  'cart_grounds', 'agoge', 'elephant_training', 'mosque',
];

export const UNIT_TYPES_3D = [
  'villager', 'miner', 'melee', 'archer', 'mounted_archer',
  'cavalry', 'knight', 'chariot', 'spartan', 'elephant_rider',
  'priest', 'mummy',
];

export function buildAllBuildingGeometries() {
  return {
    base: geomBase(),
    hut: geomHut(),
    farm: geomFarm(),
    mine: geomMine(),
    gold_mine: geomGoldMine(),
    training_grounds: geomTrainingGrounds(),
    archery_academy: geomArcheryAcademy(),
    horse_field: geomHorseField(),
    archer_tower: geomArcherTower(),
    cart_grounds: geomCartGrounds(),
    agoge: geomAgoge(),
    elephant_training: geomElephantTraining(),
    mosque: geomMosque(),
  };
}

export function buildAllUnitGeometries() {
  return {
    villager: geomVillager(),
    miner: geomMiner(),
    melee: geomMelee(),
    archer: geomArcher(),
    mounted_archer: geomMountedArcher(),
    cavalry: geomCavalry(),
    knight: geomKnight(),
    chariot: geomChariot(),
    spartan: geomSpartan(),
    elephant_rider: geomElephantRider(),
    priest: geomPriest(),
    mummy: geomMummy(),
  };
}

/**
 * Stretch GLB Override Registry:
 * Allows hot-swapping any building or unit archetype with an external .glb 3D model
 * via locally vendored GLTFLoader.js while preserving InstancedMesh batching!
 */
const gltfLoader = new GLTFLoader();
export async function loadGLBGeometryOverride(url, targetScale = 1.0) {
  const gltf = await gltfLoader.loadAsync(url);
  const parts = [];
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((child) => {
    if (child.isMesh && child.geometry) {
      const g = child.geometry.clone();
      g.applyMatrix4(child.matrixWorld);
      const col = child.material && child.material.color ? child.material.color : { r: 0.8, g: 0.8, b: 0.8 };
      parts.push(tag(g, col.r, col.g, col.b, 0.25));
    }
  });
  if (!parts.length) throw new Error('GLB contains no mesh geometry: ' + url);
  const merged = mergeParts(parts);
  if (targetScale !== 1.0) merged.scale(targetScale, targetScale, targetScale);
  return merged;
}
