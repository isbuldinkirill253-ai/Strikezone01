import * as THREE from 'three';
import { ProceduralTextureSet } from './textures';

export interface AABB {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export interface RadarRect {
  x: number;
  z: number;
  w: number;
  d: number;
  kind: 'wall' | 'crate';
}

export interface BombSiteZone {
  id: 'A' | 'B';
  center: THREE.Vector3;
  radius: number;
}

export interface TacticalMapData {
  group: THREE.Group;
  colliders: AABB[];
  raycastMeshes: THREE.Object3D[];
  spawnPoints: {
    CT: THREE.Vector3[];
    T: THREE.Vector3[];
    DM: THREE.Vector3[];
  };
  bombSites: BombSiteZone[];
  waypoints: THREE.Vector3[];
  radarRects: RadarRect[];
}

export function buildTacticalMap(
  textures: ProceduralTextureSet,
  isSoftwareGl: boolean
): TacticalMapData {
  const group = new THREE.Group();
  const colliders: AABB[] = [];
  const raycastMeshes: THREE.Object3D[] = [];
  const radarRects: RadarRect[] = [];

  // Materials
  const floorMat = new THREE.MeshStandardMaterial({
    map: textures.sandFloor,
    roughness: 0.92,
    metalness: 0.02,
  });

  const wallMat = new THREE.MeshStandardMaterial({
    map: textures.sandstoneWall,
    roughness: 0.88,
    metalness: 0.04,
  });

  const trimWallMat = new THREE.MeshStandardMaterial({
    color: 0xb9986b,
    roughness: 0.82,
    metalness: 0.05,
  });

  const crateMat = new THREE.MeshStandardMaterial({
    map: textures.woodCrate,
    roughness: 0.78,
    metalness: 0.05,
  });

  const containerMat = new THREE.MeshStandardMaterial({
    map: textures.metalContainer,
    roughness: 0.45,
    metalness: 0.55,
  });

  const duneMat = new THREE.MeshStandardMaterial({
    color: 0xd4b282,
    roughness: 0.95,
    metalness: 0.0,
  });

  // Expansive desert ground (320 x 320 so there is never an abrupt void)
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(320, 320), floorMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = !isSoftwareGl;
  group.add(ground);
  raycastMeshes.push(ground);

  const addBox = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    kind: 'wall' | 'crate' | 'decor' = 'wall',
    collide = true
  ) => {
    const geo = new THREE.BoxGeometry(w, h, d);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y + h / 2, z);
    mesh.castShadow = !isSoftwareGl;
    mesh.receiveShadow = !isSoftwareGl;
    group.add(mesh);

    if (collide) {
      colliders.push({
        minX: x - w / 2,
        maxX: x + w / 2,
        minY: y,
        maxY: y + h,
        minZ: z - d / 2,
        maxZ: z + d / 2,
      });
      raycastMeshes.push(mesh);
      if (kind !== 'decor') {
        radarRects.push({ x, z, w, d, kind });
      }
    }
    return mesh;
  };

  // Perimeter sandstone ramparts (playable area: -42..42)
  addBox(0, 0, -43, 88, 6.5, 2, wallMat, 'wall');
  addBox(0, 0, 43, 88, 6.5, 2, wallMat, 'wall');
  addBox(-43, 0, 0, 2, 6.5, 84, wallMat, 'wall');
  addBox(43, 0, 0, 2, 6.5, 84, wallMat, 'wall');

  // Architectural battlements & outer desert dunes/cliffs beyond perimeter
  for (let i = -36; i <= 36; i += 12) {
    addBox(i, 6.5, -43, 4, 1.1, 2.2, trimWallMat, 'decor', false);
    addBox(i, 6.5, 43, 4, 1.1, 2.2, trimWallMat, 'decor', false);
  }
  const cliffCoords: [number, number, number, number, number][] = [
    [-75, -70, 55, 18, 35],
    [72, -68, 52, 22, 32],
    [-80, 65, 60, 16, 40],
    [76, 66, 58, 20, 38],
    [0, -88, 120, 24, 30],
    [0, 90, 130, 19, 30],
    [-90, 0, 32, 21, 110],
    [92, 0, 34, 23, 110],
  ];
  for (const [cx, cz, cw, ch, cd] of cliffCoords) {
    const cliff = new THREE.Mesh(new THREE.BoxGeometry(cw, ch, cd), duneMat);
    cliff.position.set(cx, ch / 2 - 1, cz);
    cliff.rotation.y = ((cx + cz) % 7) * 0.04;
    group.add(cliff);
  }

  // --- TACTICAL MAP GEOMETRY (Dust2-inspired layout) ---

  // T Spawn cover blocks (South, z ~ +30)
  addBox(-8, 0, 30, 3.2, 2.2, 1.8, crateMat, 'crate');
  addBox(9, 0, 29, 2.6, 1.6, 2.6, crateMat, 'crate');

  // CT Spawn cover blocks (North, z ~ -30)
  addBox(-7, 0, -31, 3.4, 2.1, 1.8, crateMat, 'crate');
  addBox(7, 0, -31, 3.4, 2.1, 1.8, crateMat, 'crate');

  // Central Mid Corridor & Double Doors
  // Left & Right corridor walls framing Mid
  addBox(-11, 0, 12, 2.2, 5.0, 24, wallMat, 'wall');
  addBox(11, 0, 12, 2.2, 5.0, 24, wallMat, 'wall');

  // Mid Double Doors (gap of 2.8m in center for sniper duel)
  addBox(-5.6, 0, -6, 8.6, 4.4, 1.2, containerMat, 'wall');
  addBox(5.6, 0, -6, 8.6, 4.4, 1.2, containerMat, 'wall');
  // Mid Doors lintel overhead
  addBox(0, 4.4, -6, 20, 1.4, 1.4, wallMat, 'decor', false);

  // Mid Xbox crate
  addBox(-2.8, 0, 4, 2.2, 1.5, 2.2, crateMat, 'crate');
  addBox(3.4, 0, 14, 2.0, 2.4, 2.0, crateMat, 'crate');

  // --- SITE A (North-East: x ~ 24, z ~ -21) ---
  // Dividing wall between Mid/CT and A Long
  addBox(16, 0, -14, 1.8, 5.0, 18, wallMat, 'wall');
  // Long A outer corridor wall
  addBox(27, 0, 8, 2.0, 5.0, 28, wallMat, 'wall');
  // Long A double doors frame
  addBox(35.5, 0, 16, 13, 4.8, 1.4, wallMat, 'wall');
  // Site A elevated platform & cover crates
  addBox(24, 0, -24, 9.5, 0.7, 8.5, trimWallMat, 'crate'); // raised platform step
  addBox(22, 0.7, -23, 2.2, 1.6, 2.2, crateMat, 'crate');
  addBox(26.5, 0.7, -25.5, 2.4, 2.3, 2.0, crateMat, 'crate');
  addBox(33, 0, -16, 3.2, 2.2, 2.4, containerMat, 'crate');
  // Goose corner cover
  addBox(35, 0, -33, 4.0, 2.0, 2.2, crateMat, 'crate');

  // --- SITE B (North-West: x ~ -24, z ~ -21) ---
  // Dividing wall between Mid/CT and B
  addBox(-16, 0, -14, 1.8, 5.0, 18, wallMat, 'wall');
  // B Tunnels wall
  addBox(-27, 0, 8, 2.0, 5.0, 28, wallMat, 'wall');
  // B Tunnels choke wall
  addBox(-35.5, 0, 16, 13, 4.8, 1.4, wallMat, 'wall');
  // B Site shipping container & double stacked crates
  addBox(-26, 0, -24, 6.2, 2.8, 2.8, containerMat, 'crate');
  addBox(-21, 0, -19, 2.0, 1.7, 2.0, crateMat, 'crate');
  addBox(-34, 0, -29, 2.4, 2.4, 2.4, crateMat, 'crate');
  addBox(-33, 0, -14, 2.8, 1.6, 2.0, crateMat, 'crate');

  // --- Bomb Site Floor Markings (offset +0.02 Y to prevent Z-fighting) ---
  const addSiteDecal = (x: number, z: number, tex: THREE.CanvasTexture) => {
    const decal = new THREE.Mesh(
      new THREE.PlaneGeometry(7.2, 7.2),
      new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    decal.rotation.x = -Math.PI / 2;
    decal.position.set(x, 0.03, z);
    group.add(decal);
  };
  addSiteDecal(25, -18, textures.siteADecal);
  addSiteDecal(-24, -20, textures.siteBDecal);

  // Subtle decorative palm/desert pillars outside perimeter
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6e4e2e, roughness: 0.9 });
  const frondMat = new THREE.MeshStandardMaterial({ color: 0x4b6e35, roughness: 0.8 });
  const palmSpots: [number, number][] = [
    [-54, -52],
    [54, -52],
    [-55, 52],
    [55, 52],
  ];
  for (const [px, pz] of palmSpots) {
    const palm = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.55, 9.5, 7), trunkMat);
    trunk.position.y = 4.75;
    palm.add(trunk);
    for (let f = 0; f < 5; f++) {
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(1.4, 4.2, 5), frondMat);
      leaf.position.y = 9.5;
      leaf.rotation.z = Math.PI * 0.36;
      leaf.rotation.y = (f / 5) * Math.PI * 2;
      palm.add(leaf);
    }
    palm.position.set(px, 0, pz);
    group.add(palm);
  }

  const bombSites: BombSiteZone[] = [
    { id: 'A', center: new THREE.Vector3(25, 0, -18), radius: 5.5 },
    { id: 'B', center: new THREE.Vector3(-24, 0, -20), radius: 5.5 },
  ];

  const spawnPoints = {
    CT: [
      new THREE.Vector3(-3, 0, -35),
      new THREE.Vector3(0, 0, -36),
      new THREE.Vector3(3, 0, -35),
      new THREE.Vector3(-6, 0, -34),
      new THREE.Vector3(6, 0, -34),
    ],
    T: [
      new THREE.Vector3(-3, 0, 35),
      new THREE.Vector3(0, 0, 36),
      new THREE.Vector3(3, 0, 35),
      new THREE.Vector3(-6, 0, 34),
      new THREE.Vector3(6, 0, 34),
    ],
    DM: [
      new THREE.Vector3(0, 0, 35),
      new THREE.Vector3(0, 0, -35),
      new THREE.Vector3(33, 0, 26),
      new THREE.Vector3(-33, 0, 26),
      new THREE.Vector3(25, 0, -16),
      new THREE.Vector3(-24, 0, -18),
      new THREE.Vector3(0, 0, 8),
      new THREE.Vector3(0, 0, -15),
    ],
  };

  const waypoints: THREE.Vector3[] = [
    new THREE.Vector3(0, 0, 24), // T Mid
    new THREE.Vector3(0, 0, 0), // Mid
    new THREE.Vector3(0, 0, -14), // CT Mid
    new THREE.Vector3(22, 0, 28), // Outside Long A
    new THREE.Vector3(34, 0, 4), // Long A
    new THREE.Vector3(25, 0, -18), // Site A
    new THREE.Vector3(22, 0, -32), // CT A Cross
    new THREE.Vector3(-22, 0, 28), // Outside B Tunnels
    new THREE.Vector3(-34, 0, 4), // B Tunnels
    new THREE.Vector3(-24, 0, -20), // Site B
    new THREE.Vector3(-22, 0, -32), // CT B Cross
  ];

  return {
    group,
    colliders,
    raycastMeshes,
    spawnPoints,
    bombSites,
    waypoints,
    radarRects,
  };
}
