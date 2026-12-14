import * as THREE from 'three';
import { Team, WeaponId } from './types';

export interface BotVisualRig {
  root: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  torso: THREE.Group;
  headMesh: THREE.Mesh;
  muzzlePoint: THREE.Object3D;
}

export function createWeaponViewModel(weaponId: WeaponId): THREE.Group {
  const root = new THREE.Group();

  // Shared tactical materials (varied roughness & metalness >= 0.25 delta)
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x262b33, roughness: 0.85, metalness: 0.05 });
  const sleeveMat = new THREE.MeshStandardMaterial({ color: 0x3b4451, roughness: 0.9, metalness: 0.02 });
  const gunMetal = new THREE.MeshStandardMaterial({ color: 0x22272e, roughness: 0.28, metalness: 0.85 });
  const brushedSteel = new THREE.MeshStandardMaterial({ color: 0x9aa4b2, roughness: 0.22, metalness: 0.92 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x7c4a24, roughness: 0.72, metalness: 0.05 });
  const polymerMat = new THREE.MeshStandardMaterial({ color: 0x181c22, roughness: 0.65, metalness: 0.12 });
  const oliveMat = new THREE.MeshStandardMaterial({ color: 0x4b5b3e, roughness: 0.68, metalness: 0.08 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a442, roughness: 0.25, metalness: 0.9 });

  // Right & Left Tactical Forearms
  if (weaponId !== 'knife' && weaponId !== 'he_grenade' && weaponId !== 'c4') {
    const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.075, 0.34), sleeveMat);
    rightArm.position.set(0.055, -0.1, 0.18);
    rightArm.rotation.x = 0.22;
    root.add(rightArm);

    const rightHand = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.068, 0.09), gloveMat);
    rightHand.position.set(0.0, -0.055, 0.02);
    root.add(rightHand);

    const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.072, 0.36), sleeveMat);
    leftArm.position.set(-0.11, -0.1, 0.08);
    leftArm.rotation.y = -0.35;
    leftArm.rotation.x = 0.15;
    root.add(leftArm);

    const leftHand = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.065, 0.085), gloveMat);
    leftHand.position.set(-0.01, -0.038, -0.19);
    root.add(leftHand);
  }

  if (weaponId === 'ak47') {
    // Receiver
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.07, 0.28), gunMetal);
    receiver.position.set(0, 0, -0.05);
    root.add(receiver);
    // Dust cover top
    const cover = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.026, 0.24, 8), gunMetal);
    cover.rotation.x = Math.PI / 2;
    cover.position.set(0, 0.032, -0.04);
    root.add(cover);
    // Wood stock
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.08, 0.22), woodMat);
    stock.position.set(0, -0.02, 0.18);
    stock.rotation.x = 0.12;
    root.add(stock);
    // Wood handguard
    const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.062, 0.19), woodMat);
    handguard.position.set(0, -0.005, -0.26);
    root.add(handguard);
    // Barrel & gas tube
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.012, 0.34, 10), gunMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.012, -0.42);
    root.add(barrel);
    const gasTube = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.18, 8), gunMetal);
    gasTube.rotation.x = Math.PI / 2;
    gasTube.position.set(0, 0.032, -0.28);
    root.add(gasTube);
    // Front sight post
    const sight = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.032, 0.018), gunMetal);
    sight.position.set(0, 0.032, -0.53);
    root.add(sight);
    // Iconic curved banana mag (2 segments)
    const mag1 = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.11, 0.065), woodMat);
    mag1.position.set(0, -0.08, -0.11);
    mag1.rotation.x = -0.25;
    root.add(mag1);
    const mag2 = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.1, 0.06), woodMat);
    mag2.position.set(0, -0.16, -0.145);
    mag2.rotation.x = -0.5;
    root.add(mag2);
  } else if (weaponId === 'm4a1s') {
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.068, 0.27), polymerMat);
    receiver.position.set(0, 0, -0.05);
    root.add(receiver);
    // Stock
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.085, 0.2), polymerMat);
    stock.position.set(0, -0.015, 0.17);
    root.add(stock);
    // Quad rail handguard
    const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.058, 0.22), gunMetal);
    handguard.position.set(0, 0.005, -0.27);
    root.add(handguard);
    // Suppressor (signature M4A1-S)
    const suppressor = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.24, 14), gunMetal);
    suppressor.rotation.x = Math.PI / 2;
    suppressor.position.set(0, 0.008, -0.51);
    root.add(suppressor);
    // Holo optic on top rail
    const opticBase = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.036, 0.075), polymerMat);
    opticBase.position.set(0, 0.052, -0.05);
    root.add(opticBase);
    const opticLens = new THREE.Mesh(
      new THREE.BoxGeometry(0.028, 0.024, 0.01),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.1, metalness: 0.9, emissive: 0x0ea5e9, emissiveIntensity: 0.35 })
    );
    opticLens.position.set(0, 0.054, -0.01);
    root.add(opticLens);
    // Straight mag
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.15, 0.058), gunMetal);
    mag.position.set(0, -0.09, -0.11);
    mag.rotation.x = -0.12;
    root.add(mag);
  } else if (weaponId === 'awp') {
    // Olive chassis stock & body
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.075, 0.44), oliveMat);
    chassis.position.set(0, -0.01, -0.08);
    root.add(chassis);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.095, 0.24), oliveMat);
    stock.position.set(0, -0.025, 0.18);
    root.add(stock);
    // Long fluted sniper barrel + muzzle brake
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.017, 0.56, 12), gunMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.016, -0.52);
    root.add(barrel);
    const brake = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.028, 0.06), gunMetal);
    brake.position.set(0, 0.016, -0.8);
    root.add(brake);
    // Sniper scope tube & bells
    const scopeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.26, 14), gunMetal);
    scopeTube.rotation.x = Math.PI / 2;
    scopeTube.position.set(0, 0.068, -0.08);
    root.add(scopeTube);
    const scopeBell = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.022, 0.08, 14), gunMetal);
    scopeBell.rotation.x = Math.PI / 2;
    scopeBell.position.set(0, 0.068, -0.22);
    root.add(scopeBell);
    const scopeLens = new THREE.Mesh(
      new THREE.CircleGeometry(0.019, 14),
      new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.08, metalness: 0.95 })
    );
    scopeLens.position.set(0, 0.068, 0.052);
    root.add(scopeLens);
    // Bolt handle
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.055, 8), brushedSteel);
    bolt.rotation.z = Math.PI / 2;
    bolt.position.set(0.04, 0.01, 0.02);
    root.add(bolt);
  } else if (weaponId === 'deagle') {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.034, 0.21), polymerMat);
    frame.position.set(0, 0.005, -0.07);
    root.add(frame);
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.042, 0.23), brushedSteel);
    slide.position.set(0, 0.034, -0.075);
    root.add(slide);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.11, 0.052), polymerMat);
    grip.position.set(0, -0.05, 0.01);
    grip.rotation.x = 0.24;
    root.add(grip);
  } else if (weaponId === 'knife') {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.075, 0.34), sleeveMat);
    arm.position.set(0.04, -0.1, 0.16);
    arm.rotation.x = 0.25;
    root.add(arm);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.13, 10), polymerMat);
    handle.position.set(0, -0.04, -0.02);
    handle.rotation.x = -0.35;
    root.add(handle);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.015, 0.025), gunMetal);
    guard.position.set(0, 0.018, -0.04);
    guard.rotation.x = -0.35;
    root.add(guard);
    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.18, 4), brushedSteel);
    blade.position.set(0, 0.095, -0.075);
    blade.rotation.x = -0.35;
    blade.scale.set(0.45, 1, 1.35);
    root.add(blade);
  } else if (weaponId === 'he_grenade') {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.075, 0.32), sleeveMat);
    arm.position.set(0.03, -0.11, 0.15);
    root.add(arm);
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.055, 14, 12), oliveMat);
    body.scale.set(0.9, 1.15, 0.9);
    body.position.set(0, -0.02, -0.05);
    root.add(body);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.03, 10), gunMetal);
    cap.position.set(0, 0.048, -0.05);
    root.add(cap);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.004, 8, 16), brassMat);
    ring.position.set(0.028, 0.048, -0.05);
    root.add(ring);
  } else if (weaponId === 'c4') {
    const satchel = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 0.12), oliveMat);
    satchel.position.set(0, -0.04, -0.08);
    root.add(satchel);
    const keypad = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.02, 0.08), polymerMat);
    keypad.position.set(0, 0.01, -0.08);
    root.add(keypad);
    const led = new THREE.Mesh(
      new THREE.SphereGeometry(0.01, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xef4444 })
    );
    led.position.set(0.03, 0.025, -0.1);
    root.add(led);
  }

  return root;
}

export function createBotModel(team: Team, botId: string, isSoftwareGl: boolean): BotVisualRig {
  const root = new THREE.Group();

  const isCT = team === 'CT';
  const uniformMat = new THREE.MeshStandardMaterial({
    color: isCT ? 0x1e3a5f : 0x7c6244,
    roughness: 0.84,
    metalness: 0.06,
  });
  const vestMat = new THREE.MeshStandardMaterial({
    color: isCT ? 0x172536 : 0x4b5338,
    roughness: 0.72,
    metalness: 0.14,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: 0x1a1d21,
    roughness: 0.8,
    metalness: 0.1,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xd9a886,
    roughness: 0.75,
    metalness: 0.02,
  });
  const helmetMat = new THREE.MeshStandardMaterial({
    color: isCT ? 0x1e293b : 0x3b2f24,
    roughness: 0.45,
    metalness: 0.25,
  });
  const gunMat = new THREE.MeshStandardMaterial({
    color: 0x20242b,
    roughness: 0.35,
    metalness: 0.8,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: isCT ? 0x3b82f6 : 0xf59e0b,
    roughness: 0.5,
    metalness: 0.2,
  });

  const tagMesh = (mesh: THREE.Mesh, hitbox: 'head' | 'body') => {
    mesh.castShadow = !isSoftwareGl;
    mesh.receiveShadow = !isSoftwareGl;
    mesh.userData.botId = botId;
    mesh.userData.hitbox = hitbox;
    mesh.userData.team = team;
    return mesh;
  };

  // Legs (pivot at hip y = 0.82)
  const makeLeg = (xOffset: number) => {
    const legGroup = new THREE.Group();
    legGroup.position.set(xOffset, 0.82, 0);
    const thigh = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.72, 0.2), uniformMat), 'body');
    thigh.position.y = -0.36;
    legGroup.add(thigh);
    const boot = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.16, 0.28), bootMat), 'body');
    boot.position.set(0, -0.74, 0.04);
    legGroup.add(boot);
    return legGroup;
  };

  const leftLeg = makeLeg(-0.14);
  const rightLeg = makeLeg(0.14);
  root.add(leftLeg, rightLeg);

  // Upper Torso Group
  const torso = new THREE.Group();
  torso.position.set(0, 0.82, 0);
  root.add(torso);

  const chest = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.62, 0.28), vestMat), 'body');
  chest.position.y = 0.31;
  torso.add(chest);

  // Team shoulder bands for clear silhouette ID
  const leftBand = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.18), accentMat), 'body');
  leftBand.position.set(-0.31, 0.52, 0);
  torso.add(leftBand);
  const rightBand = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.18), accentMat), 'body');
  rightBand.position.set(0.31, 0.52, 0);
  torso.add(rightBand);

  // Arms holding rifle forward (+Z in local rig space)
  const rightArm = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.44), uniformMat), 'body');
  rightArm.position.set(0.28, 0.44, 0.22);
  torso.add(rightArm);

  const leftArm = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.46), uniformMat), 'body');
  leftArm.position.set(-0.24, 0.43, 0.24);
  leftArm.rotation.y = 0.25;
  torso.add(leftArm);

  // Rifle in bot hands
  const rifleBody = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, 0.68), gunMat);
  rifleBody.position.set(0.12, 0.42, 0.48);
  torso.add(rifleBody);

  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0.12, 0.44, 0.86);
  torso.add(muzzlePoint);

  // Head + Helmet / Visor
  const headMesh = tagMesh(new THREE.Mesh(new THREE.SphereGeometry(0.165, 12, 10), skinMat), 'head');
  headMesh.position.set(0, 0.8, 0);
  torso.add(headMesh);

  const helmet = tagMesh(new THREE.Mesh(new THREE.SphereGeometry(0.185, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58), helmetMat), 'head');
  helmet.position.set(0, 0.82, 0);
  torso.add(helmet);

  if (isCT) {
    const visor = tagMesh(
      new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.075, 0.08),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.15, metalness: 0.9 })
      ),
      'head'
    );
    visor.position.set(0, 0.81, 0.14);
    torso.add(visor);
  }

  return {
    root,
    leftLeg,
    rightLeg,
    torso,
    headMesh,
    muzzlePoint,
  };
}

export function createPlantedC4Model(): { group: THREE.Group; ledMat: THREE.MeshBasicMaterial } {
  const group = new THREE.Group();
  const pack = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.1, 0.2),
    new THREE.MeshStandardMaterial({ color: 0x4b5b3e, roughness: 0.7 })
  );
  pack.position.y = 0.05;
  group.add(pack);

  const keypad = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.03, 0.12),
    new THREE.MeshStandardMaterial({ color: 0x181c22, roughness: 0.5 })
  );
  keypad.position.y = 0.11;
  group.add(keypad);

  const ledMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 8), ledMat);
  led.position.set(0.05, 0.135, -0.03);
  group.add(led);

  return { group, ledMat };
}
