import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { AABB, buildTacticalMap, RadarRect, TacticalMapData } from './mapBuilder';
import { BotVisualRig, createBotModel, createPlantedC4Model, createWeaponViewModel } from './models';
import { soundEngine } from './soundEngine';
import { createProceduralTextures, ProceduralTextureSet } from './textures';
import {
  BotDifficulty,
  GameMode,
  HudSnapshot,
  InventoryItem,
  KillFeedEntry,
  MatchSettings,
  RoundPhase,
  ScoreEntry,
  Team,
  WEAPONS,
  WeaponId,
} from './types';

interface BotActor {
  id: string;
  name: string;
  team: Team;
  alive: boolean;
  hp: number;
  armor: number;
  kills: number;
  deaths: number;
  position: THREE.Vector3;
  yaw: number;
  rig: BotVisualRig;
  weapon: WeaponId;
  targetWaypointIdx: number;
  nextFireAt: number;
  reactionTimer: number;
  strafeDir: number;
  strafeTimer: number;
  walkCycle: number;
  respawnTimer: number;
  spottedTimer: number;
  defuseProgress: number;
}

interface TracerEffect {
  line: THREE.Line;
  life: number;
  maxLife: number;
}

interface SparkParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
}

interface ThrownGrenade {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  fuse: number;
  ownerId: string;
  ownerName: string;
  ownerTeam: Team;
}

const BOT_NAMES_CT = ['Сокол', 'Беркут', 'Шторм', 'Зенит'];
const BOT_NAMES_T = ['Волк', 'Кобра', 'Тайфун', 'Арес'];

// Pre-allocated math helpers (zero GC inside animation loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();

export class CSGameEngine {
  private container: HTMLElement;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private textures!: ProceduralTextureSet;
  private mapData!: TacticalMapData;
  private isSoftwareGl = false;

  private frameId = 0;
  private disposed = false;
  private lastTime = performance.now();
  private hudEmitTimer = 0;
  private paused = false;

  // Match settings & state
  private settings: MatchSettings;
  private roundNumber = 1;
  private ctScore = 0;
  private tScore = 0;
  private phase: RoundPhase = 'live';
  private timeRemaining = 105;
  private roundEndTimer = 0;
  private roundWinner: Team | null = null;
  private roundEndReason = '';
  private matchWinner: Team | null = null;
  private killCounter = 1;
  private killfeed: KillFeedEntry[] = [];

  // Bomb state
  private bombPlantedSite: 'A' | 'B' | null = null;
  private bombPlantedPos: THREE.Vector3 | null = null;
  private bombTimeRemaining = 0;
  private bombBeepTimer = 0;
  private plantedC4Visual: { group: THREE.Group; ledMat: THREE.MeshBasicMaterial } | null = null;
  private plantDefuseProgress = 0;
  private plantDefuseHolding = false;

  // Player state
  private playerPos = new THREE.Vector3(0, 0, 35);
  private playerVel = new THREE.Vector3();
  private playerYaw = 0;
  private playerPitch = 0;
  private playerAlive = true;
  private playerHp = 100;
  private playerArmor = 0;
  private playerMoney = 800;
  private playerKills = 0;
  private playerDeaths = 0;
  private playerRespawnTimer = 0;
  private onGround = true;
  private isCrouching = false;
  private eyeHeight = 1.65;
  private walkBob = 0;
  private stepTimer = 0;
  private buyZoneActive = true;
  private buyZonePos = new THREE.Vector3();

  // Player weapons & viewmodel
  private inventory: Partial<Record<1 | 2 | 3 | 4 | 5, InventoryItem>> = {};
  private currentSlot: 1 | 2 | 3 | 4 | 5 = 2;
  private viewmodelAnchor = new THREE.Group();
  private viewmodels: Partial<Record<WeaponId, THREE.Group>> = {};
  private muzzleLight!: THREE.PointLight;
  private muzzleFlashMesh!: THREE.Mesh;
  private muzzleFlashTimer = 0;
  private recoilPitch = 0;
  private recoilKickZ = 0;
  private isReloading = false;
  private reloadTimer = 0;
  private nextFireAt = 0;
  private isFiring = false;
  private fireSinglePending = false;
  private isScoped = false;
  private hitMarker: 'none' | 'body' | 'head' = 'none';
  private hitMarkerTimer = 0;
  private damageFlash = 0;

  // Inputs
  private keys: Record<string, boolean> = {};
  private touchMove = { x: 0, y: 0, sprint: false };
  private pointerLocked = false;

  // World entities
  private bots: BotActor[] = [];
  private botHitMeshes: THREE.Object3D[] = [];
  private tracers: TracerEffect[] = [];
  private sparks: SparkParticle[] = [];
  private grenades: ThrownGrenade[] = [];

  private onHudUpdate: (hud: HudSnapshot) => void;
  private onContextLostCb?: () => void;

  constructor(
    container: HTMLElement,
    settings: MatchSettings,
    onHudUpdate: (hud: HudSnapshot) => void,
    onContextLost?: () => void
  ) {
    this.container = container;
    this.settings = { ...settings };
    this.onHudUpdate = onHudUpdate;
    this.onContextLostCb = onContextLost;
    soundEngine.enabled = settings.soundEnabled;

    this.initRendererAndScene();
    this.initPlayerViewmodels();
    this.startNewMatch();
    this.bindEvents();
    this.emitHud();
    this.startLoop();
  }

  public getRadarRects(): RadarRect[] {
    return this.mapData.radarRects;
  }

  private initRendererAndScene() {
    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas');
        const gl = probe.getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(this.container.clientWidth || window.innerWidth, this.container.clientHeight || window.innerHeight);

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const skyColor = 0xe9d5b5;
    this.scene.background = new THREE.Color(skyColor);
    this.scene.fog = new THREE.FogExp2(skyColor, 0.0095);

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(75, w / h, 0.05, 260);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);

    // Studio / Desert Environment Reflection
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Warm Sun Key + Cool Sky/Desert Hemisphere Fill + Rim
    const hemi = new THREE.HemisphereLight(0xbfd8f2, 0xb88b58, 0.72);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff1d6, 1.45);
    sun.position.set(38, 62, 26);
    sun.castShadow = !this.isSoftwareGl;
    sun.shadow.mapSize.width = 2048;
    sun.shadow.mapSize.height = 2048;
    sun.shadow.camera.near = 10;
    sun.shadow.camera.far = 160;
    const d = 52;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.02;
    this.scene.add(sun);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.35);
    rimLight.position.set(-40, 28, -35);
    this.scene.add(rimLight);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);
    this.mapData = buildTacticalMap(this.textures, this.isSoftwareGl);
    this.scene.add(this.mapData.group);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private initPlayerViewmodels() {
    this.camera.add(this.viewmodelAnchor);
    const ids: WeaponId[] = ['ak47', 'm4a1s', 'awp', 'deagle', 'knife', 'he_grenade', 'c4'];
    for (const id of ids) {
      const vm = createWeaponViewModel(id);
      vm.visible = false;
      this.viewmodelAnchor.add(vm);
      this.viewmodels[id] = vm;
    }

    this.muzzleLight = new THREE.PointLight(0xffb74d, 0, 7);
    this.muzzleLight.position.set(0.18, -0.14, -0.95);
    this.camera.add(this.muzzleLight);

    const flashGeo = new THREE.SphereGeometry(0.065, 6, 6);
    const flashMat = new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.9 });
    this.muzzleFlashMesh = new THREE.Mesh(flashGeo, flashMat);
    this.muzzleFlashMesh.position.set(0.21, -0.18, -0.92);
    this.muzzleFlashMesh.visible = false;
    this.camera.add(this.muzzleFlashMesh);
  }

  private startNewMatch() {
    this.roundNumber = 1;
    this.ctScore = 0;
    this.tScore = 0;
    this.playerKills = 0;
    this.playerDeaths = 0;
    this.playerMoney = this.settings.mode === 'deathmatch' ? 16000 : 1200;
    this.killfeed = [];
    this.matchWinner = null;

    // Clear old bots
    for (const bot of this.bots) {
      this.scene.remove(bot.rig.root);
    }
    this.bots = [];
    this.botHitMeshes = [];

    // Create 7 bots (3 teammates + 4 enemies)
    const playerTeam = this.settings.team;
    const enemyTeam: Team = playerTeam === 'CT' ? 'T' : 'CT';

    const allyNames = playerTeam === 'CT' ? BOT_NAMES_CT.slice(0, 3) : BOT_NAMES_T.slice(0, 3);
    const foeNames = enemyTeam === 'CT' ? BOT_NAMES_CT : BOT_NAMES_T;

    allyNames.forEach((name, i) => this.spawnBotEntity(`ally_${i}`, name, playerTeam));
    foeNames.forEach((name, i) => this.spawnBotEntity(`enemy_${i}`, name, enemyTeam));

    // Give default pistol + knife
    this.resetPlayerLoadout(true);
    this.startRound();
  }

  private spawnBotEntity(id: string, name: string, team: Team) {
    const rig = createBotModel(team, id, this.isSoftwareGl);
    this.scene.add(rig.root);
    rig.root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh && obj.userData.hitbox) {
        this.botHitMeshes.push(obj);
      }
    });

    this.bots.push({
      id,
      name,
      team,
      alive: true,
      hp: 100,
      armor: 50,
      kills: 0,
      deaths: 0,
      position: new THREE.Vector3(),
      yaw: 0,
      rig,
      weapon: team === 'CT' ? 'm4a1s' : 'ak47',
      targetWaypointIdx: Math.floor(Math.random() * this.mapData.waypoints.length),
      nextFireAt: 0,
      reactionTimer: 0,
      strafeDir: Math.random() > 0.5 ? 1 : -1,
      strafeTimer: 1.5,
      walkCycle: Math.random() * 6,
      respawnTimer: 0,
      spottedTimer: 0,
      defuseProgress: 0,
    });
  }

  private resetPlayerLoadout(fullReset: boolean) {
    if (fullReset || !this.playerAlive) {
      this.inventory = {
        2: { id: 'deagle', mag: WEAPONS.deagle.magSize, reserve: WEAPONS.deagle.reserveMax },
        3: { id: 'knife', mag: 0, reserve: 0 },
      };
      if (this.settings.mode === 'deathmatch') {
        const rifle: WeaponId = this.settings.team === 'CT' ? 'm4a1s' : 'ak47';
        this.inventory[1] = { id: rifle, mag: WEAPONS[rifle].magSize, reserve: WEAPONS[rifle].reserveMax };
        this.currentSlot = 1;
      } else {
        this.currentSlot = 2;
      }
      this.playerArmor = this.settings.mode === 'deathmatch' ? 100 : 0;
    } else {
      // Survived round: refill ammo
      for (const s of [1, 2] as const) {
        const item = this.inventory[s];
        if (item) {
          item.mag = WEAPONS[item.id].magSize;
          item.reserve = WEAPONS[item.id].reserveMax;
        }
      }
    }

    if (this.settings.mode === 'defusal' && this.settings.team === 'T') {
      this.inventory[5] = { id: 'c4', mag: 1, reserve: 0 };
    } else {
      delete this.inventory[5];
    }

    this.syncActiveViewmodel();
  }

  private startRound() {
    this.phase = 'live';
    this.timeRemaining = this.settings.mode === 'deathmatch' ? 180 : 105;
    this.roundWinner = null;
    this.roundEndReason = '';
    this.isReloading = false;
    this.isScoped = false;
    this.plantDefuseProgress = 0;

    // Clear planted C4
    this.bombPlantedSite = null;
    this.bombPlantedPos = null;
    this.bombTimeRemaining = 0;
    if (this.plantedC4Visual) {
      this.scene.remove(this.plantedC4Visual.group);
      this.plantedC4Visual = null;
    }

    // Clear thrown grenades
    for (const g of this.grenades) this.scene.remove(g.mesh);
    this.grenades = [];

    // Spawn player
    this.resetPlayerLoadout(false);
    this.spawnPlayer();

    // Spawn bots
    let ctIdx = 1;
    let tIdx = 1;
    for (const bot of this.bots) {
      bot.alive = true;
      bot.hp = 100;
      bot.armor = 50;
      bot.defuseProgress = 0;
      bot.spottedTimer = 0;
      bot.rig.root.visible = true;

      const list =
        this.settings.mode === 'deathmatch'
          ? this.mapData.spawnPoints.DM
          : bot.team === 'CT'
          ? this.mapData.spawnPoints.CT
          : this.mapData.spawnPoints.T;
      const idx = bot.team === 'CT' ? ctIdx++ : tIdx++;
      const pt = list[idx % list.length];
      bot.position.set(pt.x + (Math.random() - 0.5) * 1.4, 0, pt.z + (Math.random() - 0.5) * 1.4);
      bot.yaw = bot.team === 'CT' ? 0 : Math.PI;
      bot.rig.root.position.copy(bot.position);

      // Give bot a primary weapon based on round
      if (this.roundNumber >= 2 || this.settings.mode === 'deathmatch') {
        bot.weapon = bot.team === 'CT' ? (Math.random() > 0.2 ? 'm4a1s' : 'awp') : Math.random() > 0.2 ? 'ak47' : 'awp';
      } else {
        bot.weapon = 'deagle';
      }

      // Pick tactical site target
      bot.targetWaypointIdx = Math.floor(Math.random() * this.mapData.waypoints.length);
    }

    this.emitHud();
  }

  private spawnPlayer() {
    this.playerAlive = true;
    this.playerHp = 100;
    this.playerVel.set(0, 0, 0);
    this.isCrouching = false;
    this.isScoped = false;
    this.eyeHeight = 1.65;

    const list =
      this.settings.mode === 'deathmatch'
        ? this.mapData.spawnPoints.DM
        : this.settings.team === 'CT'
        ? this.mapData.spawnPoints.CT
        : this.mapData.spawnPoints.T;
    const pt = list[Math.floor(Math.random() * list.length)];
    this.playerPos.set(pt.x, 0, pt.z);
    this.buyZonePos.copy(pt);
    this.buyZoneActive = true;
    this.playerYaw = this.settings.team === 'CT' ? Math.PI : 0;
    this.playerPitch = 0;
    this.recoilPitch = 0;
  }

  private getCurrentWeaponId(): WeaponId {
    return this.inventory[this.currentSlot]?.id || 'knife';
  }

  private syncActiveViewmodel() {
    const activeId = this.getCurrentWeaponId();
    for (const [id, vm] of Object.entries(this.viewmodels)) {
      if (vm) vm.visible = id === activeId;
    }
    if (activeId !== 'awp') {
      this.isScoped = false;
    }
  }

  // --- Public Controls API (Touch & UI) ---

  public setMoveInput(x: number, y: number, sprint: boolean) {
    this.touchMove.x = THREE.MathUtils.clamp(x, -1, 1);
    this.touchMove.y = THREE.MathUtils.clamp(y, -1, 1);
    this.touchMove.sprint = sprint;
  }

  public addLookDelta(dx: number, dy: number) {
    if (this.paused || !this.playerAlive) return;
    const scopeScale = this.isScoped ? 0.38 : 1;
    const sens = 0.0032 * this.settings.sensitivity * scopeScale;
    this.playerYaw -= dx * sens;
    this.playerPitch = THREE.MathUtils.clamp(this.playerPitch - dy * sens, -1.42, 1.42);
  }

  public setFiring(active: boolean) {
    soundEngine.unlock();
    if (active && !this.isFiring) {
      this.fireSinglePending = true;
    }
    this.isFiring = active;
  }

  public toggleScope() {
    if (!this.playerAlive || this.paused) return;
    const w = this.getCurrentWeaponId();
    if (WEAPONS[w].hasScope) {
      this.isScoped = !this.isScoped;
      soundEngine.playHit(false);
    }
  }

  public triggerReload() {
    if (!this.playerAlive || this.isReloading) return;
    const item = this.inventory[this.currentSlot];
    if (!item) return;
    const cfg = WEAPONS[item.id];
    if (cfg.magSize === 0 || item.mag >= cfg.magSize || item.reserve <= 0) return;

    this.isReloading = true;
    this.isScoped = false;
    this.reloadTimer = cfg.reloadTimeMs / 1000;
    soundEngine.playReload();
  }

  public triggerJump() {
    if (!this.playerAlive || this.paused) return;
    if (this.onGround) {
      this.playerVel.y = 6.2;
      this.onGround = false;
    }
  }

  public toggleCrouch() {
    if (!this.playerAlive || this.paused) return;
    this.isCrouching = !this.isCrouching;
  }

  public setPlantDefuseHolding(holding: boolean) {
    soundEngine.unlock();
    this.plantDefuseHolding = holding;
  }

  public selectSlot(slot: 1 | 2 | 3 | 4 | 5) {
    if (!this.inventory[slot] || this.currentSlot === slot) return;
    this.currentSlot = slot;
    this.isReloading = false;
    this.isScoped = false;
    this.syncActiveViewmodel();
    this.emitHud();
  }

  public buyItem(item: WeaponId | 'armor'): { ok: boolean; msg: string } {
    soundEngine.unlock();
    if (!this.playerAlive) return { ok: false, msg: 'Вы мертвы в этом раунде' };
    if (!this.buyZoneActive && this.settings.mode !== 'deathmatch') {
      return { ok: false, msg: 'Вернитесь на базу для покупки' };
    }

    if (item === 'armor') {
      const cost = 650;
      if (this.playerArmor >= 100) return { ok: false, msg: 'Броня уже полная' };
      if (this.playerMoney < cost) return { ok: false, msg: 'Недостаточно средств' };
      this.playerMoney -= cost;
      this.playerArmor = 100;
      soundEngine.playReload();
      this.emitHud();
      return { ok: true, msg: 'Куплен Кевляр + Шлем' };
    }

    const cfg = WEAPONS[item];
    if (this.playerMoney < cfg.price) return { ok: false, msg: 'Недостаточно средств' };
    this.playerMoney -= cfg.price;
    this.inventory[cfg.slot] = {
      id: item,
      mag: cfg.magSize,
      reserve: cfg.reserveMax,
    };
    this.currentSlot = cfg.slot;
    this.isReloading = false;
    this.syncActiveViewmodel();
    soundEngine.playReload();
    this.emitHud();
    return { ok: true, msg: `Куплено: ${cfg.name}` };
  }

  public restartMatch() {
    this.paused = false;
    this.startNewMatch();
  }

  public setPaused(p: boolean) {
    this.paused = p;
    if (p && document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock();
    }
  }

  public setSensitivity(sens: number) {
    this.settings.sensitivity = sens;
  }

  public setSoundEnabled(enabled: boolean) {
    this.settings.soundEnabled = enabled;
    soundEngine.enabled = enabled;
  }

  public requestPointerLock() {
    soundEngine.unlock();
    try {
      this.renderer.domElement.requestPointerLock?.();
    } catch {
      // Mobile browsers don't support pointer lock; touch controls remain active
    }
  }

  // --- Events & Cleanup ---

  private onKeyDown = (e: KeyboardEvent) => {
    this.keys[e.code] = true;
    if (this.paused) return;

    if (e.code === 'Space') this.triggerJump();
    if (e.code === 'KeyR') this.triggerReload();
    if (e.code === 'KeyC' || e.code === 'ControlLeft') this.isCrouching = true;
    if (e.code === 'KeyE') this.plantDefuseHolding = true;
    if (e.code === 'Digit1') this.selectSlot(1);
    if (e.code === 'Digit2') this.selectSlot(2);
    if (e.code === 'Digit3') this.selectSlot(3);
    if (e.code === 'Digit4') this.selectSlot(4);
    if (e.code === 'Digit5') this.selectSlot(5);
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys[e.code] = false;
    if (e.code === 'KeyC' || e.code === 'ControlLeft') this.isCrouching = false;
    if (e.code === 'KeyE') this.plantDefuseHolding = false;
  };

  private onMouseMove = (e: MouseEvent) => {
    if (!this.pointerLocked || this.paused) return;
    this.addLookDelta(e.movementX, e.movementY);
  };

  private onMouseDown = (e: MouseEvent) => {
    if (!this.pointerLocked || this.paused) return;
    if (e.button === 0) this.setFiring(true);
    if (e.button === 2) this.toggleScope();
  };

  private onMouseUp = (e: MouseEvent) => {
    if (e.button === 0) this.setFiring(false);
  };

  private onPointerLockChange = () => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    if (!this.pointerLocked) this.setFiring(false);
    this.emitHud();
  };

  private onContextMenu = (e: MouseEvent) => {
    e.preventDefault();
  };

  private onResize = () => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private onWebGLContextLost = (e: Event) => {
    e.preventDefault();
    this.onContextLostCb?.();
  };

  private bindEvents() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    this.renderer.domElement.addEventListener('contextmenu', this.onContextMenu);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onWebGLContextLost);
    window.addEventListener('resize', this.onResize);
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    this.renderer.domElement.removeEventListener('contextmenu', this.onContextMenu);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onWebGLContextLost);
    window.removeEventListener('resize', this.onResize);
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }

  // --- Main Render & Simulation Loop ---

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (sync && state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private startLoop() {
    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const dt = Math.min((now - this.lastTime) / 1000, 0.05);
      this.lastTime = now;

      if (!this.paused) {
        this.update(dt, now);
      }

      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  // --- Core Simulation ---

  private update(dt: number, now: number) {
    // Visual decay
    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer -= dt;
      if (this.muzzleFlashTimer <= 0) {
        this.muzzleLight.intensity = 0;
        this.muzzleFlashMesh.visible = false;
      }
    }
    if (this.hitMarkerTimer > 0) {
      this.hitMarkerTimer -= dt;
      if (this.hitMarkerTimer <= 0) this.hitMarker = 'none';
    }
    if (this.damageFlash > 0) {
      this.damageFlash = Math.max(0, this.damageFlash - dt * 2.4);
    }
    this.recoilPitch = THREE.MathUtils.damp(this.recoilPitch, 0, 12, dt);
    this.recoilKickZ = THREE.MathUtils.damp(this.recoilKickZ, 0, 14, dt);

    // Update tracers, sparks, grenades
    this.updateEffects(dt);
    this.updateGrenades(dt);

    // Round & Match timers
    if (this.phase === 'round_end') {
      this.roundEndTimer -= dt;
      if (this.roundEndTimer <= 0) {
        if (this.ctScore >= 8 || this.tScore >= 8) {
          this.phase = 'match_end';
          this.matchWinner = this.ctScore >= 8 ? 'CT' : 'T';
          this.emitHud();
        } else {
          this.roundNumber++;
          this.startRound();
        }
      }
    } else if (this.phase === 'live' || this.phase === 'planted') {
      if (this.phase === 'live') {
        this.timeRemaining -= dt;
        if (this.timeRemaining <= 0) {
          if (this.settings.mode === 'deathmatch') {
            this.finishDeathmatch();
          } else {
            this.endRound('CT', 'Время раунда истекло');
          }
        }
      } else if (this.phase === 'planted') {
        this.bombTimeRemaining -= dt;
        this.bombBeepTimer -= dt;
        if (this.bombBeepTimer <= 0) {
          const interval = Math.max(0.14, (this.bombTimeRemaining / 35) * 0.9);
          this.bombBeepTimer = interval;
          soundEngine.playBombBeep(this.bombTimeRemaining < 8 ? 2650 : 2100);
          if (this.plantedC4Visual) {
            this.plantedC4Visual.ledMat.color.setHex(0xffffff);
            setTimeout(() => {
              this.plantedC4Visual?.ledMat.color.setHex(0xef4444);
            }, 70);
          }
        }
        if (this.bombTimeRemaining <= 0) {
          this.detonateC4();
        }
      }

      // Player update
      if (this.playerAlive) {
        this.updatePlayerMovement(dt);
        this.updatePlayerWeapon(dt, now);
        this.updatePlantDefuse(dt);
      } else if (this.settings.mode === 'deathmatch') {
        this.playerRespawnTimer -= dt;
        if (this.playerRespawnTimer <= 0) {
          this.resetPlayerLoadout(true);
          this.spawnPlayer();
        }
      }

      // Bots update
      this.updateBots(dt, now);
      this.checkRoundWinConditions();
    }

    // Smooth camera FOV for AWP scope
    const targetFov = this.isScoped && this.getCurrentWeaponId() === 'awp' ? 22 : 75;
    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 16, dt);
      this.camera.updateProjectionMatrix();
    }

    // Hide viewmodel when scoped with AWP
    this.viewmodelAnchor.visible = this.playerAlive && !(this.isScoped && this.getCurrentWeaponId() === 'awp');

    // Sync camera to player eye
    if (this.playerAlive) {
      this.camera.position.set(this.playerPos.x, this.playerPos.y + this.eyeHeight, this.playerPos.z);
      this.camera.rotation.y = this.playerYaw;
      this.camera.rotation.x = THREE.MathUtils.clamp(this.playerPitch + this.recoilPitch, -1.48, 1.48);
    } else {
      // Tactical spectator overview if dead in Defusal
      this.camera.position.set(0, 28, 32);
      this.camera.lookAt(0, 0, -8);
    }

    // Throttled HUD updates (20 Hz)
    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.05) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  private updatePlayerMovement(dt: number) {
    const weapon = WEAPONS[this.getCurrentWeaponId()];
    let moveForward = this.touchMove.y;
    let moveRight = this.touchMove.x;

    if (this.keys['KeyW'] || this.keys['ArrowUp']) moveForward += 1;
    if (this.keys['KeyS'] || this.keys['ArrowDown']) moveForward -= 1;
    if (this.keys['KeyD'] || this.keys['ArrowRight']) moveRight += 1;
    if (this.keys['KeyA'] || this.keys['ArrowLeft']) moveRight -= 1;

    const inputLen = Math.hypot(moveForward, moveRight);
    if (inputLen > 1) {
      moveForward /= inputLen;
      moveRight /= inputLen;
    }

    const baseSpeed = this.isCrouching ? 3.5 : this.isScoped ? 3.8 : 6.7;
    const speed = baseSpeed * weapon.moveSpeedMultiplier;

    const forwardX = -Math.sin(this.playerYaw);
    const forwardZ = -Math.cos(this.playerYaw);
    const rightX = Math.cos(this.playerYaw);
    const rightZ = -Math.sin(this.playerYaw);

    const wishX = (forwardX * moveForward + rightX * moveRight) * speed;
    const wishZ = (forwardZ * moveForward + rightZ * moveRight) * speed;

    this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, wishX, 14, dt);
    this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, wishZ, 14, dt);

    // Gravity
    this.playerVel.y -= 17.5 * dt;

    const radius = 0.42;
    const playerHeight = this.isCrouching ? 1.25 : 1.82;

    // Move X with collision
    const nextX = this.playerPos.x + this.playerVel.x * dt;
    if (!this.collidesWithMap(nextX, this.playerPos.y, this.playerPos.z, radius, playerHeight)) {
      this.playerPos.x = nextX;
    } else {
      this.playerVel.x = 0;
    }

    // Move Z with collision
    const nextZ = this.playerPos.z + this.playerVel.z * dt;
    if (!this.collidesWithMap(this.playerPos.x, this.playerPos.y, nextZ, radius, playerHeight)) {
      this.playerPos.z = nextZ;
    } else {
      this.playerVel.z = 0;
    }

    // Move Y & floor/crate landing
    const floorY = this.getFloorHeightAt(this.playerPos.x, this.playerPos.z, this.playerPos.y, radius);
    this.playerPos.y += this.playerVel.y * dt;
    if (this.playerPos.y <= floorY) {
      this.playerPos.y = floorY;
      this.playerVel.y = 0;
      this.onGround = true;
    } else {
      this.onGround = false;
    }

    // Crouch eye height interpolation
    const targetEye = this.isCrouching ? 1.12 : 1.65;
    this.eyeHeight = THREE.MathUtils.damp(this.eyeHeight, targetEye, 14, dt);

    // Buy zone check (within 11m of spawn)
    this.buyZoneActive =
      this.settings.mode === 'deathmatch' ||
      this.playerPos.distanceToSquared(this.buyZonePos) < 121;

    // Walk bob & footsteps
    const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
    if (this.onGround && horizSpeed > 1.2) {
      this.walkBob += dt * horizSpeed * 1.85;
      this.stepTimer -= dt;
      if (this.stepTimer <= 0 && !this.isCrouching) {
        this.stepTimer = 0.38;
        soundEngine.playFootstep();
      }
    } else {
      this.walkBob = THREE.MathUtils.damp(this.walkBob, 0, 8, dt);
    }

    // Viewmodel sway & reload animation
    const reloadTilt = this.isReloading ? Math.sin(this.reloadTimer * 7) * 0.25 - 0.35 : 0;
    const bobX = Math.cos(this.walkBob) * 0.012 * Math.min(horizSpeed / 5, 1);
    const bobY = Math.abs(Math.sin(this.walkBob)) * 0.014 * Math.min(horizSpeed / 5, 1);
    this.viewmodelAnchor.position.set(0.22 + bobX, -0.22 - bobY + (this.isReloading ? -0.06 : 0), -0.44 + this.recoilKickZ);
    this.viewmodelAnchor.rotation.set(reloadTilt + this.recoilKickZ * 1.8, 0, 0);
  }

  private collidesWithMap(x: number, feetY: number, z: number, r: number, height: number): boolean {
    if (x < -41.5 || x > 41.5 || z < -41.5 || z > 41.5) return true;
    for (const box of this.mapData.colliders) {
      if (
        x + r > box.minX &&
        x - r < box.maxX &&
        z + r > box.minZ &&
        z - r < box.maxZ &&
        feetY + height > box.minY + 0.05 &&
        feetY + 0.32 < box.maxY
      ) {
        return true;
      }
    }
    return false;
  }

  private getFloorHeightAt(x: number, z: number, feetY: number, r: number): number {
    let highest = 0;
    for (const box of this.mapData.colliders) {
      if (
        x + r > box.minX &&
        x - r < box.maxX &&
        z + r > box.minZ &&
        z - r < box.maxZ &&
        box.maxY <= feetY + 0.45 &&
        box.maxY > highest
      ) {
        highest = box.maxY;
      }
    }
    return highest;
  }

  private updatePlayerWeapon(dt: number, now: number) {
    const item = this.inventory[this.currentSlot];
    if (!item) return;
    const cfg = WEAPONS[item.id];

    if (this.isReloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        const needed = cfg.magSize - item.mag;
        const load = Math.min(needed, item.reserve);
        item.mag += load;
        item.reserve -= load;
        this.isReloading = false;
      }
      return;
    }

    const wantsFire = cfg.automatic ? this.isFiring : this.fireSinglePending;
    this.fireSinglePending = false;

    if (!wantsFire || now < this.nextFireAt) return;

    if (item.id === 'c4') {
      // C4 uses plant button
      return;
    }

    if (item.id === 'he_grenade') {
      this.throwGrenade('player', 'Вы', this.settings.team);
      delete this.inventory[4];
      this.selectSlot(this.inventory[1] ? 1 : 2);
      return;
    }

    if (cfg.magSize > 0 && item.mag <= 0) {
      this.triggerReload();
      return;
    }

    this.nextFireAt = now + cfg.fireRateMs;
    if (cfg.magSize > 0) item.mag--;

    soundEngine.playShot(item.id, 1);

    // Muzzle flash & recoil
    if (item.id !== 'knife') {
      this.muzzleLight.intensity = 3.2;
      this.muzzleFlashMesh.visible = true;
      this.muzzleFlashTimer = 0.045;
      this.recoilPitch += cfg.recoilKick;
      this.recoilKickZ = 0.08;
    } else {
      this.recoilKickZ = -0.14;
    }

    // Raycast shot from camera with dynamic spread
    const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
    const moveFactor = Math.min(horizSpeed / 6, 1);
    let spread = cfg.spreadBase + cfg.spreadMove * moveFactor;
    if (this.isCrouching) spread *= 0.65;
    if (item.id === 'awp' && !this.isScoped) spread += 0.045;

    _dir.set(0, 0, -1);
    _dir.x += (Math.random() - 0.5) * spread * 2;
    _dir.y += (Math.random() - 0.5) * spread * 2;
    _dir.normalize();
    _dir.applyEuler(this.camera.rotation);

    this.fireRayShot(
      this.camera.position,
      _dir,
      cfg.range,
      cfg.damage,
      cfg.headshotMultiplier,
      item.id,
      'player',
      'Вы',
      this.settings.team,
      true
    );

    if (cfg.magSize > 0 && item.mag === 0 && item.reserve > 0) {
      this.triggerReload();
    }
  }

  private fireRayShot(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    range: number,
    baseDamage: number,
    hsMult: number,
    weapon: WeaponId,
    attackerId: string,
    attackerName: string,
    attackerTeam: Team,
    isPlayerShot: boolean
  ) {
    _raycaster.set(origin, dir);
    _raycaster.near = 0.1;
    _raycaster.far = range;

    // Wall hit distance
    const wallHits = _raycaster.intersectObjects(this.mapData.raycastMeshes, false);
    const wallDist = wallHits.length > 0 ? wallHits[0].distance : range;

    // Bot hit meshes
    const botHits = _raycaster.intersectObjects(this.botHitMeshes, false);
    let hitBot: BotActor | null = null;
    let isHead = false;
    let hitDist = wallDist;

    for (const h of botHits) {
      if (h.distance >= wallDist) break;
      const bId = h.object.userData.botId as string;
      const bot = this.bots.find((b) => b.id === bId);
      if (bot && bot.alive && bot.team !== attackerTeam && bot.id !== attackerId) {
        hitBot = bot;
        isHead = h.object.userData.hitbox === 'head';
        hitDist = h.distance;
        break;
      }
    }

    // Check if enemy bot shot hits the player!
    let hitPlayer = false;
    if (!isPlayerShot && this.playerAlive && attackerTeam !== this.settings.team) {
      _v1.set(this.playerPos.x, this.playerPos.y + this.eyeHeight - 0.25, this.playerPos.z);
      const toPlayer = _v2.subVectors(_v1, origin);
      const proj = toPlayer.dot(dir);
      if (proj > 0 && proj < hitDist) {
        const closest = _v3.copy(origin).addScaledVector(dir, proj);
        const perpDist = closest.distanceTo(_v1);
        if (perpDist < 0.44) {
          hitPlayer = true;
          hitDist = proj;
          isHead = closest.y > this.playerPos.y + this.eyeHeight - 0.12;
        }
      }
    }

    const endPoint = _v1.copy(origin).addScaledVector(dir, hitDist);

    if (weapon !== 'knife') {
      const startPt = isPlayerShot
        ? _v2.set(0.18, -0.15, -0.7).applyMatrix4(this.camera.matrixWorld)
        : origin;
      this.spawnTracer(startPt, endPoint, isPlayerShot ? 0xfde047 : 0xfca5a5);
    }

    if (hitPlayer) {
      const dmg = Math.round(baseDamage * (isHead ? 1.8 : 0.72));
      this.damagePlayer(dmg, attackerName, attackerTeam, weapon, isHead);
    } else if (hitBot) {
      const dmg = Math.round(baseDamage * (isHead ? hsMult : 1));
      this.damageBot(hitBot, dmg, attackerId, attackerName, attackerTeam, weapon, isHead, isPlayerShot);
      this.spawnSparks(endPoint, 0xef4444, 5);
    } else if (wallHits.length > 0 && weapon !== 'knife') {
      this.spawnSparks(wallHits[0].point, 0xfbbf24, 4);
    }
  }

  private damageBot(
    bot: BotActor,
    rawDmg: number,
    attackerId: string,
    attackerName: string,
    attackerTeam: Team,
    weapon: WeaponId,
    headshot: boolean,
    isPlayerShot: boolean
  ) {
    const absorbed = Math.min(bot.armor, rawDmg * 0.3);
    bot.armor = Math.max(0, bot.armor - absorbed);
    const dmg = Math.max(1, Math.round(rawDmg - absorbed));
    bot.hp -= dmg;

    if (isPlayerShot) {
      this.hitMarker = headshot ? 'head' : 'body';
      this.hitMarkerTimer = 0.18;
      soundEngine.playHit(headshot);
      bot.spottedTimer = 3.0;
    }

    if (bot.hp <= 0) {
      bot.alive = false;
      bot.hp = 0;
      bot.deaths++;
      bot.rig.root.visible = false;
      bot.respawnTimer = 3.0;

      if (attackerId === 'player') {
        this.playerKills++;
        this.playerMoney = Math.min(16000, this.playerMoney + (weapon === 'knife' ? 1500 : 300));
      } else {
        const killerBot = this.bots.find((b) => b.id === attackerId);
        if (killerBot) killerBot.kills++;
      }

      this.pushKillFeed(attackerName, attackerTeam, bot.name, bot.team, weapon, headshot);
    }
  }

  private damagePlayer(
    rawDmg: number,
    attackerName: string,
    attackerTeam: Team,
    weapon: WeaponId,
    headshot: boolean
  ) {
    if (!this.playerAlive) return;
    const absorbed = Math.min(this.playerArmor, rawDmg * 0.35);
    this.playerArmor = Math.max(0, Math.round(this.playerArmor - absorbed));
    const dmg = Math.max(1, Math.round(rawDmg - absorbed));
    this.playerHp = Math.max(0, this.playerHp - dmg);
    this.damageFlash = 0.75;

    if (this.playerHp <= 0) {
      this.playerAlive = false;
      this.playerDeaths++;
      this.playerRespawnTimer = 3.2;
      this.isFiring = false;
      this.isScoped = false;
      this.pushKillFeed(attackerName, attackerTeam, 'Вы', this.settings.team, weapon, headshot);
    }
  }

  private pushKillFeed(
    killerName: string,
    killerTeam: Team,
    victimName: string,
    victimTeam: Team,
    weapon: WeaponId,
    headshot: boolean
  ) {
    this.killfeed = [
      {
        id: this.killCounter++,
        killerName,
        killerTeam,
        victimName,
        victimTeam,
        weapon,
        headshot,
        timestamp: performance.now(),
      },
      ...this.killfeed.slice(0, 3),
    ];
  }

  private throwGrenade(ownerId: string, ownerName: string, ownerTeam: Team) {
    const geo = new THREE.SphereGeometry(0.09, 8, 8);
    const mat = new THREE.MeshStandardMaterial({ color: 0x4b5b3e, roughness: 0.6 });
    const mesh = new THREE.Mesh(geo, mat);

    const start = this.camera.position.clone();
    _dir.set(0, 0.14, -1).normalize().applyEuler(this.camera.rotation);
    mesh.position.copy(start).addScaledVector(_dir, 0.6);
    this.scene.add(mesh);

    this.grenades.push({
      mesh,
      vel: _dir.clone().multiplyScalar(17).add(new THREE.Vector3(0, 2.5, 0)),
      fuse: 1.8,
      ownerId,
      ownerName,
      ownerTeam,
    });
    soundEngine.playShot('knife', 0.8);
  }

  private updateGrenades(dt: number) {
    for (let i = this.grenades.length - 1; i >= 0; i--) {
      const g = this.grenades[i];
      g.fuse -= dt;
      g.vel.y -= 15 * dt;

      const nx = g.mesh.position.x + g.vel.x * dt;
      const nz = g.mesh.position.z + g.vel.z * dt;
      if (this.collidesWithMap(nx, g.mesh.position.y, g.mesh.position.z, 0.12, 0.2)) {
        g.vel.x *= -0.5;
      } else {
        g.mesh.position.x = nx;
      }
      if (this.collidesWithMap(g.mesh.position.x, g.mesh.position.y, nz, 0.12, 0.2)) {
        g.vel.z *= -0.5;
      } else {
        g.mesh.position.z = nz;
      }

      const floorY = this.getFloorHeightAt(g.mesh.position.x, g.mesh.position.z, g.mesh.position.y, 0.12);
      g.mesh.position.y += g.vel.y * dt;
      if (g.mesh.position.y <= floorY + 0.1) {
        g.mesh.position.y = floorY + 0.1;
        g.vel.y *= -0.45;
        g.vel.x *= 0.72;
        g.vel.z *= 0.72;
      }

      if (g.fuse <= 0) {
        const pos = g.mesh.position.clone();
        soundEngine.playExplosion();
        this.spawnSparks(pos, 0xf97316, 18);

        // AoE damage
        const radius = 8.5;
        for (const bot of this.bots) {
          if (!bot.alive) continue;
          const d = bot.position.distanceTo(pos);
          if (d < radius && (bot.team !== g.ownerTeam || this.settings.mode === 'deathmatch')) {
            const dmg = Math.round(98 * (1 - d / radius));
            this.damageBot(bot, dmg, g.ownerId, g.ownerName, g.ownerTeam, 'he_grenade', false, g.ownerId === 'player');
          }
        }
        if (this.playerAlive) {
          const d = this.playerPos.distanceTo(pos);
          if (d < radius) {
            const dmg = Math.round(75 * (1 - d / radius));
            this.damagePlayer(dmg, g.ownerName, g.ownerTeam, 'he_grenade', false);
          }
        }

        this.scene.remove(g.mesh);
        this.grenades.splice(i, 1);
      }
    }
  }

  private getNearestBombSite(): 'A' | 'B' | null {
    for (const site of this.mapData.bombSites) {
      const dx = this.playerPos.x - site.center.x;
      const dz = this.playerPos.z - site.center.z;
      if (dx * dx + dz * dz <= site.radius * site.radius) {
        return site.id;
      }
    }
    return null;
  }

  private updatePlantDefuse(dt: number) {
    if (this.settings.mode !== 'defusal') {
      this.plantDefuseProgress = 0;
      return;
    }

    const canPlant = this.settings.team === 'T' && this.phase === 'live' && this.getNearestBombSite() !== null;
    const canDefuse =
      this.settings.team === 'CT' &&
      this.phase === 'planted' &&
      this.bombPlantedPos !== null &&
      this.playerPos.distanceTo(this.bombPlantedPos) <= 3.6;

    if (!this.plantDefuseHolding || (!canPlant && !canDefuse)) {
      this.plantDefuseProgress = 0;
      return;
    }

    const duration = canPlant ? 2.6 : 4.0;
    this.plantDefuseProgress += dt / duration;

    if (this.plantDefuseProgress >= 1) {
      this.plantDefuseProgress = 0;
      this.plantDefuseHolding = false;
      if (canPlant) {
        const siteId = this.getNearestBombSite()!;
        this.plantC4(siteId, this.playerPos.clone());
      } else if (canDefuse) {
        soundEngine.playBombBeep(2900);
        this.endRound('CT', 'Бомба C4 разминирована');
      }
    }
  }

  private plantC4(siteId: 'A' | 'B', pos: THREE.Vector3) {
    if (this.phase !== 'live') return;
    this.phase = 'planted';
    this.bombPlantedSite = siteId;
    this.bombPlantedPos = pos.clone();
    this.bombTimeRemaining = 35;
    this.bombBeepTimer = 0.2;
    delete this.inventory[5];
    if (this.currentSlot === 5) this.selectSlot(this.inventory[1] ? 1 : 2);

    this.plantedC4Visual = createPlantedC4Model();
    this.plantedC4Visual.group.position.set(pos.x, pos.y, pos.z);
    this.scene.add(this.plantedC4Visual.group);
    soundEngine.playBombBeep(2400);
  }

  private detonateC4() {
    if (this.bombPlantedPos) {
      soundEngine.playExplosion();
      this.spawnSparks(this.bombPlantedPos, 0xf97316, 28);
      if (this.playerAlive && this.playerPos.distanceTo(this.bombPlantedPos) < 22) {
        this.damagePlayer(150, 'C4', 'T', 'c4', false);
      }
      for (const bot of this.bots) {
        if (bot.alive && bot.position.distanceTo(this.bombPlantedPos) < 22) {
          bot.alive = false;
          bot.rig.root.visible = false;
        }
      }
    }
    this.endRound('T', 'Бомба C4 взорвалась');
  }

  private updateBots(dt: number, now: number) {
    const diff = this.settings.difficulty;
    const accuracySpread = diff === 'easy' ? 0.14 : diff === 'medium' ? 0.08 : 0.042;
    const reactionThreshold = diff === 'easy' ? 0.55 : diff === 'medium' ? 0.3 : 0.15;
    const fireInterval = diff === 'easy' ? 360 : diff === 'medium' ? 230 : 150;

    for (const bot of this.bots) {
      if (!bot.alive) {
        if (this.settings.mode === 'deathmatch') {
          bot.respawnTimer -= dt;
          if (bot.respawnTimer <= 0) {
            bot.alive = true;
            bot.hp = 100;
            bot.armor = 50;
            bot.rig.root.visible = true;
            const pt = this.mapData.spawnPoints.DM[Math.floor(Math.random() * this.mapData.spawnPoints.DM.length)];
            bot.position.copy(pt);
          }
        }
        continue;
      }

      if (bot.spottedTimer > 0) bot.spottedTimer -= dt;

      // Find nearest visible enemy (player or opposing bot)
      let bestTargetPos: THREE.Vector3 | null = null;
      let bestDist = 48;

      if (this.playerAlive && bot.team !== this.settings.team) {
        const dist = bot.position.distanceTo(this.playerPos);
        if (dist < bestDist && this.hasLineOfSight(bot.position, this.playerPos)) {
          bestDist = dist;
          bestTargetPos = this.playerPos;
        }
      }

      for (const other of this.bots) {
        if (!other.alive || other.team === bot.team) continue;
        const dist = bot.position.distanceTo(other.position);
        if (dist < bestDist && this.hasLineOfSight(bot.position, other.position)) {
          bestDist = dist;
          bestTargetPos = other.position;
        }
      }

      if (bestTargetPos) {
        bot.spottedTimer = Math.max(bot.spottedTimer, 0.5);
        // Face target
        const dx = bestTargetPos.x - bot.position.x;
        const dz = bestTargetPos.z - bot.position.z;
        const targetYaw = Math.atan2(dx, dz);
        bot.yaw = targetYaw;

        // Strafe during combat
        bot.strafeTimer -= dt;
        if (bot.strafeTimer <= 0) {
          bot.strafeTimer = 0.8 + Math.random() * 1.1;
          bot.strafeDir *= -1;
        }
        if (bestDist > 8) {
          const sx = Math.cos(bot.yaw) * bot.strafeDir * 2.8;
          const sz = -Math.sin(bot.yaw) * bot.strafeDir * 2.8;
          this.moveBotWithCollision(bot, sx * dt, sz * dt);
        }

        // Reaction & fire
        bot.reactionTimer += dt;
        if (bot.reactionTimer >= reactionThreshold && now >= bot.nextFireAt) {
          bot.nextFireAt = now + fireInterval;
          const botEye = _v1.set(bot.position.x, bot.position.y + 1.48, bot.position.z);
          const enemyEye = _v2.set(bestTargetPos.x, bestTargetPos.y + 1.38, bestTargetPos.z);
          const shotDir = _v3.subVectors(enemyEye, botEye).normalize();
          shotDir.x += (Math.random() - 0.5) * accuracySpread;
          shotDir.y += (Math.random() - 0.5) * accuracySpread * 0.7;
          shotDir.z += (Math.random() - 0.5) * accuracySpread;
          shotDir.normalize();

          const wCfg = WEAPONS[bot.weapon];
          soundEngine.playShot(bot.weapon, Math.max(0.12, 1 - bestDist / 45) * 0.55);
          this.fireRayShot(
            botEye,
            shotDir,
            wCfg.range,
            wCfg.damage * 0.72,
            1.6,
            bot.weapon,
            bot.id,
            bot.name,
            bot.team,
            false
          );
        }
      } else {
        bot.reactionTimer = 0;

        // Objective / Waypoint navigation
        let goal = this.mapData.waypoints[bot.targetWaypointIdx];
        if (this.phase === 'planted' && this.bombPlantedPos) {
          if (bot.team === 'CT') {
            goal = this.bombPlantedPos;
            // Defuse if near planted bomb and uncontested
            if (bot.position.distanceTo(this.bombPlantedPos) < 2.8) {
              bot.defuseProgress += dt / 4.5;
              if (bot.defuseProgress >= 1) {
                soundEngine.playBombBeep(2900);
                this.endRound('CT', `${bot.name} разминировал C4`);
                return;
              }
            }
          }
        } else if (this.settings.mode === 'defusal' && bot.team === 'T' && !this.playerAlive && this.phase === 'live') {
          // If T player died, a T bot rushes a bomb site to plant!
          const site = this.mapData.bombSites[0];
          goal = site.center;
          if (bot.position.distanceTo(site.center) < 3.5) {
            this.plantC4(site.id, bot.position.clone());
          }
        }

        const dx = goal.x - bot.position.x;
        const dz = goal.z - bot.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 2.0) {
          bot.targetWaypointIdx = Math.floor(Math.random() * this.mapData.waypoints.length);
        } else {
          bot.yaw = Math.atan2(dx, dz);
          const speed = 4.4;
          const moved = this.moveBotWithCollision(bot, (dx / dist) * speed * dt, (dz / dist) * speed * dt);
          if (!moved) {
            bot.targetWaypointIdx = Math.floor(Math.random() * this.mapData.waypoints.length);
          }
          bot.walkCycle += dt * 9;
        }
      }

      // Apply rig transforms & leg animation
      bot.rig.root.position.copy(bot.position);
      bot.rig.root.rotation.y = bot.yaw;
      const swing = bestTargetPos ? 0 : Math.sin(bot.walkCycle) * 0.45;
      bot.rig.leftLeg.rotation.x = swing;
      bot.rig.rightLeg.rotation.x = -swing;
    }
  }

  private moveBotWithCollision(bot: BotActor, dx: number, dz: number): boolean {
    let moved = false;
    if (!this.collidesWithMap(bot.position.x + dx, bot.position.y, bot.position.z, 0.42, 1.8)) {
      bot.position.x += dx;
      moved = true;
    }
    if (!this.collidesWithMap(bot.position.x, bot.position.y, bot.position.z + dz, 0.42, 1.8)) {
      bot.position.z += dz;
      moved = true;
    }
    return moved;
  }

  private hasLineOfSight(fromPos: THREE.Vector3, toPos: THREE.Vector3): boolean {
    const start = _v1.set(fromPos.x, fromPos.y + 1.5, fromPos.z);
    const end = _v2.set(toPos.x, toPos.y + 1.4, toPos.z);
    const diff = _v3.subVectors(end, start);
    const dist = diff.length();
    if (dist < 0.2) return true;
    diff.divideScalar(dist);
    _raycaster.set(start, diff);
    _raycaster.near = 0.2;
    _raycaster.far = dist;
    const hits = _raycaster.intersectObjects(this.mapData.raycastMeshes, false);
    return hits.length === 0;
  }

  private checkRoundWinConditions() {
    if (this.settings.mode !== 'defusal') return;
    const ctAlive =
      (this.settings.team === 'CT' && this.playerAlive ? 1 : 0) +
      this.bots.filter((b) => b.team === 'CT' && b.alive).length;
    const tAlive =
      (this.settings.team === 'T' && this.playerAlive ? 1 : 0) +
      this.bots.filter((b) => b.team === 'T' && b.alive).length;

    if (tAlive === 0 && this.phase === 'live') {
      this.endRound('CT', 'Все террористы устранены');
    } else if (ctAlive === 0) {
      this.endRound('T', 'Весь спецназ устранён');
    }
  }

  private endRound(winner: Team, reason: string) {
    if (this.phase === 'round_end' || this.phase === 'match_end') return;
    this.phase = 'round_end';
    this.roundWinner = winner;
    this.roundEndReason = reason;
    this.roundEndTimer = 4.0;

    if (winner === 'CT') this.ctScore++;
    else this.tScore++;

    const won = winner === this.settings.team;
    this.playerMoney = Math.min(16000, this.playerMoney + (won ? 3250 : 1400));
    soundEngine.playRoundEnd(won);
    this.emitHud();
  }

  private finishDeathmatch() {
    const playerScore = this.playerKills;
    const bestBot = [...this.bots].sort((a, b) => b.kills - a.kills)[0];
    this.phase = 'match_end';
    this.matchWinner = bestBot && bestBot.kills > playerScore ? bestBot.team : this.settings.team;
    this.roundEndReason = 'Бой насмерть завершён';
    this.emitHud();
  }

  // --- Visual Effects (Tracers & Sparks) ---

  private spawnTracer(start: THREE.Vector3, end: THREE.Vector3, colorHex: number) {
    const geo = new THREE.BufferGeometry().setFromPoints([start.clone(), end.clone()]);
    const mat = new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 0.75 });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    this.tracers.push({ line, life: 0.08, maxLife: 0.08 });
  }

  private spawnSparks(pos: THREE.Vector3, colorHex: number, count: number) {
    const geo = new THREE.BoxGeometry(0.055, 0.055, 0.055);
    const mat = new THREE.MeshBasicMaterial({ color: colorHex });
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(pos);
      this.scene.add(mesh);
      this.sparks.push({
        mesh,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 6,
          Math.random() * 4.5 + 1,
          (Math.random() - 0.5) * 6
        ),
        life: 0.28 + Math.random() * 0.15,
      });
    }
  }

  private updateEffects(dt: number) {
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const t = this.tracers[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.scene.remove(t.line);
        t.line.geometry.dispose();
        (t.line.material as THREE.Material).dispose();
        this.tracers.splice(i, 1);
      } else {
        (t.line.material as THREE.LineBasicMaterial).opacity = (t.life / t.maxLife) * 0.75;
      }
    }

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.life -= dt;
      s.vel.y -= 14 * dt;
      s.mesh.position.addScaledVector(s.vel, dt);
      if (s.life <= 0) {
        this.scene.remove(s.mesh);
        this.sparks.splice(i, 1);
      }
    }
  }

  private emitHud() {
    const ctAlive =
      (this.settings.team === 'CT' && this.playerAlive ? 1 : 0) +
      this.bots.filter((b) => b.team === 'CT' && b.alive).length;
    const tAlive =
      (this.settings.team === 'T' && this.playerAlive ? 1 : 0) +
      this.bots.filter((b) => b.team === 'T' && b.alive).length;

    const curW = this.getCurrentWeaponId();
    const cfg = WEAPONS[curW];
    const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
    const crosshairSpread = Math.min(28, 5 + horizSpeed * 1.9 + this.recoilPitch * 220);

    const scoreboard: ScoreEntry[] = [
      {
        id: 'player',
        name: 'Вы',
        team: this.settings.team,
        kills: this.playerKills,
        deaths: this.playerDeaths,
        alive: this.playerAlive,
        isPlayer: true,
      },
      ...this.bots.map((b) => ({
        id: b.id,
        name: b.name,
        team: b.team,
        kills: b.kills,
        deaths: b.deaths,
        alive: b.alive,
        isPlayer: false,
      })),
    ].sort((a, b) => b.kills - a.kills);

    this.onHudUpdate({
      hp: this.playerHp,
      armor: this.playerArmor,
      money: this.playerMoney,
      team: this.settings.team,
      mode: this.settings.mode,
      roundNumber: this.roundNumber,
      ctScore: this.ctScore,
      tScore: this.tScore,
      ctAlive,
      tAlive,
      phase: this.phase,
      timeRemaining: Math.max(0, Math.ceil(this.timeRemaining)),
      bombTimeRemaining: this.phase === 'planted' ? Math.max(0, Math.ceil(this.bombTimeRemaining)) : null,
      bombPlantedSite: this.bombPlantedSite,
      bombPlantedPos: this.bombPlantedPos ? { x: this.bombPlantedPos.x, z: this.bombPlantedPos.z } : null,
      canPlantHere:
        this.settings.mode === 'defusal' &&
        this.settings.team === 'T' &&
        this.phase === 'live' &&
        this.playerAlive
          ? this.getNearestBombSite()
          : null,
      canDefuseHere:
        this.settings.mode === 'defusal' &&
        this.settings.team === 'CT' &&
        this.phase === 'planted' &&
        this.playerAlive &&
        this.bombPlantedPos !== null &&
        this.playerPos.distanceTo(this.bombPlantedPos) <= 3.6,
      plantDefuseProgress: this.plantDefuseProgress,
      currentWeapon: curW,
      inventory: { ...this.inventory },
      isReloading: this.isReloading,
      reloadProgress: this.isReloading ? 1 - this.reloadTimer / (cfg.reloadTimeMs / 1000) : 0,
      isScoped: this.isScoped,
      isCrouching: this.isCrouching,
      crosshairSpread,
      playerX: this.playerPos.x,
      playerZ: this.playerPos.z,
      playerYaw: this.playerYaw,
      radarActors: [
        {
          id: 'player',
          x: this.playerPos.x,
          z: this.playerPos.z,
          team: this.settings.team,
          alive: this.playerAlive,
          isPlayer: true,
        },
        ...this.bots.map((b) => ({
          id: b.id,
          x: b.position.x,
          z: b.position.z,
          team: b.team,
          alive: b.alive,
          spotted: b.team === this.settings.team || b.spottedTimer > 0,
        })),
      ],
      killfeed: this.killfeed,
      scoreboard,
      roundWinner: this.roundWinner,
      roundEndReason: this.roundEndReason,
      matchWinner: this.matchWinner,
      hitMarker: this.hitMarker,
      damageFlash: this.damageFlash,
      buyZoneActive: this.buyZoneActive,
      pointerLocked: this.pointerLocked,
      playerAlive: this.playerAlive,
      respawnIn: Math.max(0, Math.ceil(this.playerRespawnTimer)),
    });
  }
}
