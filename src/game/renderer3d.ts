import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import {
  AgentRig3D,
  FirstPersonViewmodel3D,
  MAP_ATMOSPHERES,
  SIM_TO_WORLD,
  buildC4Pack3D,
  buildGrenadeMesh3D,
  buildMapGroup3D,
  buildWeaponMesh3D,
  createAgentRig3D,
  createBloodPoolTexture,
  createBloodSplatterTexture,
  createBloodStreakTexture,
  createBloodWallDripTexture,
  createFirstPersonViewmodel3D,
  createScorchDecalTexture,
  createSkyDomeTexture,
  createSoftParticleTexture,
  disposeObject3D,
} from './models3d';
import {
  resolveAgentWeaponFinishId,
  resolveInkColor,
  resolveVestColor,
} from './skins';
import {
  Agent,
  BloodDecal,
  BombState,
  BulletTracer,
  CameraViewMode,
  DeadBody,
  FireZone,
  GrenadeEntity,
  Particle,
  ShellCasing,
  SmokeCloud,
  SoundRipple,
  TacticalMap,
  Team,
  UtilityId,
  VisualSettings,
  WEAPON_INSPECT_DURATION,
  WeaponFinishId,
  WeaponId,
} from './types';
import {
  castVisibilityPolygon,
  hasLineOfSight3D,
  intersectRayMap3D,
} from './visibility';
import { WEAPONS } from './weapons';

export interface DroppedGunRender {
  x: number;
  y: number;
  z: number;
  angle: number;
  weaponId: WeaponId;
  finishColor: string | null;
  finishId?: WeaponFinishId;
}

export interface ScorchMarkRender {
  x: number;
  y: number;
  z?: number;
  radius: number;
  alpha: number;
}

export interface ShockwaveRender {
  x: number;
  y: number;
  z?: number;
  radius: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface SlashArcRender {
  x: number;
  y: number;
  z?: number;
  angle: number;
  life: number;
  maxLife: number;
}

export interface SceneRenderPayload {
  map: TacticalMap;
  agents: Agent[];
  bodies: DeadBody[];
  droppedGuns: DroppedGunRender[];
  casings: ShellCasing[];
  bloodDecals: BloodDecal[];
  scorchMarks: ScorchMarkRender[];
  tracers: BulletTracer[];
  particles: Particle[];
  shockwaves: ShockwaveRender[];
  slashArcs: SlashArcRender[];
  ripples: SoundRipple[];
  grenades: GrenadeEntity[];
  smokes: SmokeCloud[];
  fireZones: FireZone[];
  bomb: BombState;
  viewer: Agent | null;
  controlledAgentId: string | null;
  isPlaying: boolean;
  isTitle: boolean;
  camX: number;
  camY: number;
  shakeX: number;
  shakeY: number;
  cameraView: CameraViewMode;
  visualSettings: VisualSettings;
  isFfa?: boolean;
}

// Pre-allocated math helpers outside the frame loop (zero GC)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _scale = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _color = new THREE.Color();
const _ndc = new THREE.Vector2();
const _raycaster = new THREE.Raycaster();
const _aimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.95);
const _planeHit = new THREE.Vector3();

const MAX_CASINGS = 160;
const MAX_BLOOD_DECALS = 320;
const MAX_BLOOD_STREAKS = 140;
const MAX_BLOOD_WALL = 220;
const MAX_SCORCHES = 40;
const MAX_TRACERS = 96;
const MAX_PARTICLES = 420;
const MAX_RINGS = 64;
const MAX_FOG_WEDGES = 512;

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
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

export class Renderer3D {
  private container: HTMLElement;
  public readonly isSoftwareGl: boolean;
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;

  private envMap: THREE.Texture;
  private sunLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private muzzlePointLight: THREE.PointLight;
  private bombPointLight: THREE.PointLight;
  private firePointLight: THREE.PointLight;

  private skyDome: THREE.Mesh;
  private skyMat: THREE.MeshBasicMaterial;
  private skyTexture: THREE.Texture | null = null;

  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;

  private mapGroup: THREE.Group | null = null;
  private currentMapId: string | null = null;

  // Entity pools
  private agentRigs = new Map<string, AgentRig3D>();
  private bodyRigs: Array<{ rig: AgentRig3D; poolMesh: THREE.Mesh; sig: string }> = [];
  private droppedGunMeshes: Array<{ mesh: THREE.Group; key: string }> = [];
  private grenadeMeshes: Array<{ mesh: THREE.Group; type: UtilityId }> = [];
  private smokeGroups: Array<{ group: THREE.Group; puffs: THREE.Mesh[]; sig: string }> = [];
  private fireGroups: Array<{
    group: THREE.Group;
    pool: THREE.Mesh;
    flames: THREE.Mesh[];
  }> = [];
  private laserBeams: Array<{ line: THREE.Mesh; dot: THREE.Mesh }> = [];
  private slashMeshes: THREE.Mesh[] = [];
  private c4Pack: ReturnType<typeof buildC4Pack3D>;

  // Shared glossy blood & FX textures
  private bloodSplatterTex: THREE.CanvasTexture;
  private bloodWallTex: THREE.CanvasTexture;
  private bloodStreakTex: THREE.CanvasTexture;
  private bloodPoolTex: THREE.CanvasTexture;
  private scorchTex: THREE.CanvasTexture;
  private softParticleTex: THREE.CanvasTexture;

  // Ambient atmospheric dust motes
  private dustPoints: THREE.Points;
  private dustPosAttr: THREE.BufferAttribute;
  private dustPositions: Float32Array;
  private dustCount = 150;

  // Instanced pools
  private casingInstanced: THREE.InstancedMesh;
  private bloodFloorInstanced: THREE.InstancedMesh;
  private bloodStreakInstanced: THREE.InstancedMesh;
  private bloodWallInstanced: THREE.InstancedMesh;
  private scorchInstanced: THREE.InstancedMesh;
  private tracerInstanced: THREE.InstancedMesh;
  private particleInstanced: THREE.InstancedMesh;
  private ringInstanced: THREE.InstancedMesh;

  // Dynamic Fog-of-War floor veil
  private fogMesh: THREE.Mesh;
  private fogPosAttr: THREE.BufferAttribute;
  private fogPositions: Float32Array;

  // First-person camera-attached weapon viewmodel
  private viewmodel: FirstPersonViewmodel3D;
  private prevViewerYaw = 0;
  private prevViewerPitch = 0;
  private prevViewerGrounded = true;
  private prevViewerVz = 0;
  private swayLagX = 0;
  private swayLagY = 0;
  private fpsStrafeRoll = 0;
  private fpsLandingDip = 0;

  // Smoothed camera state
  private curCamPos = new THREE.Vector3(36, 17, 36);
  private curCamLook = new THREE.Vector3(36, 0.9, 25);
  private curFov = 74;
  private cameraInitialized = false;
  private lastWasFirstPerson = false;

  // Frame pacing handle for software WebGL
  private paceTimerId: number | null = null;
  private destroyed = false;

  constructor(container: HTMLElement) {
    this.container = container;
    this.isSoftwareGl = detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const dom = this.renderer.domElement;
    dom.style.position = 'absolute';
    dom.style.inset = '0';
    dom.style.width = '100%';
    dom.style.height = '100%';
    dom.style.display = 'block';
    dom.style.pointerEvents = 'none';
    this.container.appendChild(dom);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xd9cab3);
    this.scene.fog = new THREE.Fog(0xd9cab3, 90, 235);

    this.camera = new THREE.PerspectiveCamera(74, 16 / 9, 0.08, 380);
    this.scene.add(this.camera);

    this.viewmodel = createFirstPersonViewmodel3D();
    this.viewmodel.root.visible = false;
    this.camera.add(this.viewmodel.root);

    // Mandatory studio IBL environment map
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envMap;
    pmrem.dispose();

    // Sky Dome backdrop matching map horizon and zenith
    this.skyMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(290, 24, 16), this.skyMat);
    this.skyDome.renderOrder = -10;
    this.scene.add(this.skyDome);

    // 3-Point Lighting: warm directional key sun + hemisphere bounce + cool rim fill
    this.hemiLight = new THREE.HemisphereLight(0xdfeeff, 0x7c6a53, 0.58);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 1.7);
    this.sunLight.position.set(24, 48, 18);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    const d = 46;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 6;
    this.sunLight.shadow.camera.far = 135;
    this.sunLight.shadow.bias = -0.00045;
    this.sunLight.shadow.normalBias = 0.022;
    this.sunLight.shadow.radius = 2.6;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0xcfe2ff, 0.42);
    this.rimLight.position.set(-28, 22, -24);
    this.scene.add(this.rimLight);

    // Reusable dynamic accent lights
    this.muzzlePointLight = new THREE.PointLight(0xfbbf24, 0, 11, 2);
    this.scene.add(this.muzzlePointLight);
    this.bombPointLight = new THREE.PointLight(0xef4444, 0, 7, 2);
    this.scene.add(this.bombPointLight);
    this.firePointLight = new THREE.PointLight(0xf97316, 0, 15, 2);
    this.scene.add(this.firePointLight);

    // Post-processing pipeline (GPU only; software WebGL renders directly for speed)
    if (!this.isSoftwareGl) {
      const w = Math.max(1, this.container.clientWidth || window.innerWidth);
      const h = Math.max(1, this.container.clientHeight || window.innerHeight);
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(w, h),
        0.22,
        0.36,
        1.24
      );
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
    }

    // C4 Pack
    this.c4Pack = buildC4Pack3D();
    this.c4Pack.group.visible = false;
    this.scene.add(this.c4Pack.group);

    // Blood & FX textures (glossy wet crimson PBR + radial soot/dust sprites)
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.bloodSplatterTex = createBloodSplatterTexture(maxAniso);
    this.bloodWallTex = createBloodWallDripTexture(maxAniso);
    this.bloodStreakTex = createBloodStreakTexture(maxAniso);
    this.bloodPoolTex = createBloodPoolTexture(maxAniso);
    this.scorchTex = createScorchDecalTexture(maxAniso);
    this.softParticleTex = createSoftParticleTexture();

    // Floating ambient dust motes around focus area for Source-2 depth
    this.dustPositions = new Float32Array(this.dustCount * 3);
    for (let i = 0; i < this.dustCount; i++) {
      this.dustPositions[i * 3] = (((i * 73) % 100) / 100 - 0.5) * 34;
      this.dustPositions[i * 3 + 1] = 0.5 + (((i * 41) % 100) / 100) * 6.5;
      this.dustPositions[i * 3 + 2] = (((i * 97) % 100) / 100 - 0.5) * 34;
    }
    const dustGeo = new THREE.BufferGeometry();
    this.dustPosAttr = new THREE.BufferAttribute(this.dustPositions, 3);
    this.dustPosAttr.setUsage(THREE.DynamicDrawUsage);
    dustGeo.setAttribute('position', this.dustPosAttr);
    this.dustPoints = new THREE.Points(
      dustGeo,
      new THREE.PointsMaterial({
        map: this.softParticleTex,
        color: 0xfff3dc,
        size: 0.14,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
        sizeAttenuation: true,
      })
    );
    this.dustPoints.frustumCulled = false;
    this.scene.add(this.dustPoints);

    // Instanced Meshes
    this.casingInstanced = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.015, 0.015, 0.075, 6),
      new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.25, metalness: 0.9 }),
      MAX_CASINGS
    );
    this.casingInstanced.frustumCulled = false;
    this.casingInstanced.count = 0;
    this.scene.add(this.casingInstanced);

    const floorBloodGeo = new THREE.PlaneGeometry(2.15, 2.15);
    floorBloodGeo.rotateX(-Math.PI / 2);
    this.bloodFloorInstanced = new THREE.InstancedMesh(
      floorBloodGeo,
      new THREE.MeshStandardMaterial({
        map: this.bloodSplatterTex,
        color: 0xffffff,
        roughness: 0.14,
        metalness: 0.06,
        transparent: true,
        alphaTest: 0.04,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -3,
      }),
      MAX_BLOOD_DECALS
    );
    this.bloodFloorInstanced.frustumCulled = false;
    this.bloodFloorInstanced.count = 0;
    this.scene.add(this.bloodFloorInstanced);

    const streakGeo = new THREE.PlaneGeometry(2.25, 1.35);
    streakGeo.rotateX(-Math.PI / 2);
    this.bloodStreakInstanced = new THREE.InstancedMesh(
      streakGeo,
      new THREE.MeshStandardMaterial({
        map: this.bloodStreakTex,
        color: 0xffffff,
        roughness: 0.14,
        metalness: 0.06,
        transparent: true,
        alphaTest: 0.04,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
      }),
      MAX_BLOOD_STREAKS
    );
    this.bloodStreakInstanced.frustumCulled = false;
    this.bloodStreakInstanced.count = 0;
    this.scene.add(this.bloodStreakInstanced);

    const wallBloodGeo = new THREE.PlaneGeometry(2.05, 2.35);
    wallBloodGeo.translate(0, -0.34, 0);
    this.bloodWallInstanced = new THREE.InstancedMesh(
      wallBloodGeo,
      new THREE.MeshStandardMaterial({
        map: this.bloodWallTex,
        color: 0xffffff,
        roughness: 0.14,
        metalness: 0.06,
        transparent: true,
        alphaTest: 0.04,
        depthWrite: false,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -3,
      }),
      MAX_BLOOD_WALL
    );
    this.bloodWallInstanced.frustumCulled = false;
    this.bloodWallInstanced.count = 0;
    this.scene.add(this.bloodWallInstanced);

    const scorchGeo = new THREE.PlaneGeometry(2.1, 2.1);
    scorchGeo.rotateX(-Math.PI / 2);
    this.scorchInstanced = new THREE.InstancedMesh(
      scorchGeo,
      new THREE.MeshStandardMaterial({
        map: this.scorchTex,
        color: 0xffffff,
        roughness: 0.92,
        metalness: 0.0,
        transparent: true,
        alphaTest: 0.03,
        opacity: 0.88,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
      MAX_SCORCHES
    );
    this.scorchInstanced.frustumCulled = false;
    this.scorchInstanced.count = 0;
    this.scene.add(this.scorchInstanced);

    this.tracerInstanced = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.32, 1.0, 1, 6),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92 }),
      MAX_TRACERS
    );
    this.tracerInstanced.frustumCulled = false;
    this.tracerInstanced.count = 0;
    this.scene.add(this.tracerInstanced);

    this.particleInstanced = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(1, 0),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
      MAX_PARTICLES
    );
    this.particleInstanced.frustumCulled = false;
    this.particleInstanced.count = 0;
    this.scene.add(this.particleInstanced);

    const ringGeo = new THREE.RingGeometry(0.86, 1.0, 24);
    ringGeo.rotateX(-Math.PI / 2);
    this.ringInstanced = new THREE.InstancedMesh(
      ringGeo,
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
      MAX_RINGS
    );
    this.ringInstanced.frustumCulled = false;
    this.ringInstanced.count = 0;
    this.scene.add(this.ringInstanced);

    // Pre-allocated Fog-of-War floor veil mesh
    this.fogPositions = new Float32Array(MAX_FOG_WEDGES * 6 * 3);
    const fogGeo = new THREE.BufferGeometry();
    this.fogPosAttr = new THREE.BufferAttribute(this.fogPositions, 3);
    this.fogPosAttr.setUsage(THREE.DynamicDrawUsage);
    fogGeo.setAttribute('position', this.fogPosAttr);
    fogGeo.setDrawRange(0, 0);
    this.fogMesh = new THREE.Mesh(
      fogGeo,
      new THREE.MeshBasicMaterial({
        color: 0x090c12,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -6,
        side: THREE.DoubleSide,
      })
    );
    this.fogMesh.frustumCulled = false;
    this.fogMesh.renderOrder = 2;
    this.scene.add(this.fogMesh);
  }

  public resize(width: number, height: number, dpr: number): void {
    const w = Math.max(1, Math.floor(width));
    const h = Math.max(1, Math.floor(height));
    const effDpr = this.isSoftwareGl ? 1 : Math.min(dpr, 2);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(effDpr);
    this.renderer.setSize(w, h, false);
    if (this.composer) {
      this.composer.setPixelRatio(effDpr);
      this.composer.setSize(w, h);
    }
    if (this.bloomPass) {
      this.bloomPass.resolution.set(w, h);
    }
  }

  public precompile(): void {
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  public screenToWorldAim(
    clientX: number,
    clientY: number,
    aimPlaneHeight = 0.95
  ): { x: number; y: number } | null {
    const rect = this.container.getBoundingClientRect();
    const w = rect.width || window.innerWidth;
    const h = rect.height || window.innerHeight;
    if (w <= 0 || h <= 0) return null;

    _ndc.set(
      ((clientX - rect.left) / w) * 2 - 1,
      -(((clientY - rect.top) / h) * 2 - 1)
    );
    _aimPlane.constant = -aimPlaneHeight;
    _raycaster.setFromCamera(_ndc, this.camera);
    if (_raycaster.ray.intersectPlane(_aimPlane, _planeHit)) {
      return {
        x: _planeHit.x / SIM_TO_WORLD,
        y: _planeHit.z / SIM_TO_WORLD,
      };
    }
    return null;
  }

  public worldToScreen(
    simX: number,
    simY: number,
    worldElevation = 0.95
  ): { x: number; y: number } {
    const rect = this.container.getBoundingClientRect();
    const w = rect.width || window.innerWidth;
    const h = rect.height || window.innerHeight;
    _v1.set(simX * SIM_TO_WORLD, worldElevation, simY * SIM_TO_WORLD);
    _v1.project(this.camera);
    return {
      x: rect.left + (_v1.x * 0.5 + 0.5) * w,
      y: rect.top + (-_v1.y * 0.5 + 0.5) * h,
    };
  }

  public scheduleNextFrame(tick: (now: number) => void): void {
    if (this.destroyed) return;
    if (!this.isSoftwareGl) {
      this.paceTimerId = requestAnimationFrame(tick);
      return;
    }
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.destroyed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.paceTimerId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.paceTimerId = window.setTimeout(() => tick(performance.now()), 80);
      }
    };
    this.paceTimerId = window.setTimeout(poll, 5);
  }

  public clearScheduledFrame(): void {
    if (this.paceTimerId !== null) {
      cancelAnimationFrame(this.paceTimerId);
      clearTimeout(this.paceTimerId);
      this.paceTimerId = null;
    }
  }

  private ensureMap(map: TacticalMap): void {
    if (this.currentMapId === map.id && this.mapGroup) return;
    this.currentMapId = map.id;
    if (this.mapGroup) {
      this.scene.remove(this.mapGroup);
      disposeObject3D(this.mapGroup);
      this.mapGroup = null;
    }

    const anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    this.mapGroup = buildMapGroup3D(map, anisotropy);
    this.scene.add(this.mapGroup);

    const atm = MAP_ATMOSPHERES[map.id];
    (this.scene.background as THREE.Color).setHex(atm.skyColor);
    const fog = this.scene.fog as THREE.Fog;
    fog.color.setHex(atm.skyColor);
    fog.near = atm.fogNear;
    fog.far = atm.fogFar;

    this.sunLight.color.setHex(atm.sunColor);
    this.sunLight.intensity = atm.sunIntensity;
    this.hemiLight.color.setHex(atm.hemiSky);
    this.hemiLight.groundColor.setHex(atm.hemiGround);

    if (this.skyTexture) {
      this.skyTexture.dispose();
      this.skyTexture = null;
    }
    this.skyTexture = createSkyDomeTexture(map.id);
    this.skyMat.map = this.skyTexture;
    this.skyMat.needsUpdate = true;
  }

  private updateCamera3D(payload: SceneRenderPayload, dt: number): void {
    const isFps =
      payload.isPlaying &&
      payload.cameraView === 'first_person' &&
      Boolean(payload.viewer);

    if (isFps && payload.viewer) {
      const v = payload.viewer;
      const wepId = this.getAgentActiveWeaponId(v);
      const def = WEAPONS[wepId];
      const speed = Math.hypot(v.vx, v.vy);
      const nowSec = performance.now() * 0.001;

      // Landing compression dip when feet hit the ground
      if (v.grounded && !this.prevViewerGrounded && this.prevViewerVz < -1.5) {
        this.fpsLandingDip = Math.min(0.11, Math.abs(this.prevViewerVz) * 0.016);
      }
      this.prevViewerGrounded = v.grounded;
      this.prevViewerVz = v.vz ?? 0;
      this.fpsLandingDip = THREE.MathUtils.damp(this.fpsLandingDip, 0, 14, dt);

      // Subtle lateral banking tilt when strafing left/right
      const rightX = -Math.sin(v.aimAngle);
      const rightY = Math.cos(v.aimAngle);
      const strafeVel = v.vx * rightX + v.vy * rightY;
      const targetRoll = v.alive && v.grounded
        ? THREE.MathUtils.clamp(-strafeVel * 0.00011, -0.022, 0.022)
        : 0;
      this.fpsStrafeRoll = THREE.MathUtils.damp(this.fpsStrafeRoll, targetRoll, 11, dt);

      // Organic footstep bob + subtle idle breathing sway
      const bobAmp = v.alive && v.grounded ? Math.min(1, speed / 180) * 0.044 : 0;
      const idleBreath = v.alive && speed < 25 ? Math.sin(nowSec * 1.85) * 0.007 : 0;
      const walkBobY = Math.sin(v.walkPhase * 2.0) * bobAmp;
      const eyeHeight = v.alive
        ? 1.56 + walkBobY + idleBreath - this.fpsLandingDip
        : 1.1;

      const shakeWorldX = payload.shakeX * SIM_TO_WORLD * 0.16;
      const shakeWorldY = payload.shakeY * SIM_TO_WORLD * 0.16;
      const eyeX = v.x * SIM_TO_WORLD + shakeWorldX;
      const eyeY = v.z + eyeHeight + shakeWorldY * 0.6;
      const eyeZ = v.y * SIM_TO_WORLD + shakeWorldY * 0.4;

      const recoilLift = v.recoilKickVisual * 0.0085;
      const pitch = THREE.MathUtils.clamp(v.aimPitch + recoilLift + idleBreath * 0.15, -1.22, 1.22);
      const yaw = v.aimAngle;
      const cosP = Math.cos(pitch);
      const fx = cosP * Math.cos(yaw);
      const fy = Math.sin(pitch);
      const fz = cosP * Math.sin(yaw);

      const moveFovBoost = v.scoped ? 0 : Math.min(1.8, (speed / 220) * 1.8);
      const desiredFov = v.scoped
        ? def.category === 'sniper'
          ? 28
          : 46
        : 74 + moveFovBoost;

      if (!this.lastWasFirstPerson || !this.cameraInitialized) {
        this.curFov = desiredFov;
        this.cameraInitialized = true;
      } else {
        this.curFov = THREE.MathUtils.damp(this.curFov, desiredFov, 15, dt);
      }
      this.lastWasFirstPerson = true;

      if (Math.abs(this.camera.fov - this.curFov) > 0.02 || Math.abs(this.camera.near - 0.1) > 0.01) {
        this.camera.fov = this.curFov;
        this.camera.near = 0.1;
        this.camera.updateProjectionMatrix();
      }

      this.curCamPos.set(eyeX, eyeY, eyeZ);
      this.curCamLook.set(eyeX + fx * 12, eyeY + fy * 12, eyeZ + fz * 12);
      this.camera.position.copy(this.curCamPos);
      this.camera.lookAt(this.curCamLook);
      if (Math.abs(this.fpsStrafeRoll) > 0.0001) {
        this.camera.rotateZ(this.fpsStrafeRoll);
      }

      this.sunLight.position.set(eyeX + 22, 40 + v.z, eyeZ + 18);
      this.sunLight.target.position.set(eyeX, v.z, eyeZ);
      this.sunLight.target.updateMatrixWorld();
      return;
    }

    this.fpsStrafeRoll = 0;
    this.fpsLandingDip = 0;
    const focusX = payload.camX * SIM_TO_WORLD;
    const focusZ = payload.camY * SIM_TO_WORLD;
    const focusElev = payload.viewer?.z ?? 0;
    const isLow = payload.cameraView === 'action';
    const isScoped = Boolean(payload.viewer?.scoped);

    let desiredPosX = focusX;
    let desiredPosY = focusElev + (isLow ? 11.8 : 21.2);
    let desiredPosZ = focusZ + (isLow ? 13.6 : 14.8);
    let desiredLookX = focusX;
    let desiredLookY = focusElev + 0.85;
    let desiredLookZ = focusZ - (isLow ? 1.2 : 0.3);
    let desiredFov = isLow ? 48 : 44;

    if (payload.isTitle) {
      const t = performance.now() * 0.00018;
      desiredPosX = focusX + Math.sin(t) * 10;
      desiredPosY = 17.5;
      desiredPosZ = focusZ + 19.5;
      desiredLookX = focusX;
      desiredLookY = 1.0;
      desiredLookZ = focusZ;
      desiredFov = 46;
    } else if (isScoped) {
      desiredPosY = focusElev + (isLow ? 14.4 : 24.5);
      desiredPosZ = focusZ + (isLow ? 16.0 : 17.2);
      desiredFov = 42;
    }

    if (!this.cameraInitialized || this.lastWasFirstPerson) {
      this.curCamPos.set(desiredPosX, desiredPosY, desiredPosZ);
      this.curCamLook.set(desiredLookX, desiredLookY, desiredLookZ);
      this.curFov = desiredFov;
      this.cameraInitialized = true;
    } else {
      const lambda = 12;
      this.curCamPos.x = THREE.MathUtils.damp(this.curCamPos.x, desiredPosX, lambda, dt);
      this.curCamPos.y = THREE.MathUtils.damp(this.curCamPos.y, desiredPosY, lambda, dt);
      this.curCamPos.z = THREE.MathUtils.damp(this.curCamPos.z, desiredPosZ, lambda, dt);
      this.curCamLook.x = THREE.MathUtils.damp(this.curCamLook.x, desiredLookX, lambda, dt);
      this.curCamLook.y = THREE.MathUtils.damp(this.curCamLook.y, desiredLookY, lambda, dt);
      this.curCamLook.z = THREE.MathUtils.damp(this.curCamLook.z, desiredLookZ, lambda, dt);
      this.curFov = THREE.MathUtils.damp(this.curFov, desiredFov, 9, dt);
    }
    this.lastWasFirstPerson = false;

    if (Math.abs(this.camera.fov - this.curFov) > 0.02 || Math.abs(this.camera.near - 0.45) > 0.01) {
      this.camera.fov = this.curFov;
      this.camera.near = 0.45;
      this.camera.updateProjectionMatrix();
    }

    const shakeWorldX = payload.shakeX * SIM_TO_WORLD;
    const shakeWorldZ = payload.shakeY * SIM_TO_WORLD;
    this.camera.position.set(
      this.curCamPos.x + shakeWorldX,
      this.curCamPos.y,
      this.curCamPos.z + shakeWorldZ
    );
    this.camera.lookAt(
      this.curCamLook.x + shakeWorldX * 0.5,
      this.curCamLook.y,
      this.curCamLook.z + shakeWorldZ * 0.5
    );

    // Move directional sun shadow frustum smoothly around camera focus
    this.sunLight.position.set(
      this.curCamLook.x + 22,
      40,
      this.curCamLook.z + 18
    );
    this.sunLight.target.position.set(this.curCamLook.x, 0, this.curCamLook.z);
    this.sunLight.target.updateMatrixWorld();
  }

  private syncFirstPersonViewmodel(payload: SceneRenderPayload, dt: number): void {
    const v = payload.viewer;
    const isFps =
      payload.isPlaying &&
      payload.cameraView === 'first_person' &&
      Boolean(v && v.alive);

    if (!isFps || !v) {
      this.viewmodel.root.visible = false;
      return;
    }

    const wepId = this.getAgentActiveWeaponId(v);
    const def = WEAPONS[wepId];
    if (v.scoped && def.category === 'sniper') {
      this.viewmodel.root.visible = false;
      return;
    }

    this.viewmodel.root.visible = true;
    this.viewmodel.inkMat.color.set(resolveInkColor(v.skin));
    this.viewmodel.sleeveMat.color.set(resolveVestColor(v.skin, v.team));

    const finishId = resolveAgentWeaponFinishId(v.skin, wepId);
    const wepKey = `${wepId}_${finishId}`;
    if (this.viewmodel.currentWeaponKey !== wepKey) {
      if (this.viewmodel.weaponGroup) {
        this.viewmodel.weaponMount.remove(this.viewmodel.weaponGroup);
        disposeObject3D(this.viewmodel.weaponGroup);
      }
      this.viewmodel.weaponGroup = buildWeaponMesh3D(wepId, finishId);
      this.viewmodel.weaponMount.add(this.viewmodel.weaponGroup);
      this.viewmodel.currentWeaponKey = wepKey;
    }

    // Hide left support arm on single-handed knife or pistols (except when left hand reloads pistol)
    const isKnife = wepId === 'knife';
    const isPistol = def.category === 'pistol';
    this.viewmodel.leftArmGroup.visible = !isKnife && (!isPistol || v.reloading);

    // Look lag sway
    let dYaw = v.aimAngle - this.prevViewerYaw;
    while (dYaw > Math.PI) dYaw -= Math.PI * 2;
    while (dYaw < -Math.PI) dYaw += Math.PI * 2;
    const dPitch = v.aimPitch - this.prevViewerPitch;
    this.prevViewerYaw = v.aimAngle;
    this.prevViewerPitch = v.aimPitch;

    this.swayLagX = THREE.MathUtils.damp(
      this.swayLagX,
      THREE.MathUtils.clamp(-dYaw * 0.35, -0.055, 0.055),
      12,
      dt
    );
    this.swayLagY = THREE.MathUtils.damp(
      this.swayLagY,
      THREE.MathUtils.clamp(-dPitch * 0.35, -0.045, 0.045),
      12,
      dt
    );

    const speed = Math.hypot(v.vx, v.vy);
    const bobAmp = v.grounded ? Math.min(1, speed / 180) : 0;
    const bobX = Math.cos(v.walkPhase) * 0.017 * bobAmp;
    const bobY = Math.abs(Math.sin(v.walkPhase)) * -0.019 * bobAmp;
    const breathY = speed < 25 ? Math.sin(performance.now() * 0.0019) * 0.0035 : 0;

    const baseX = v.scoped
      ? 0.04
      : isKnife
      ? 0.19
      : wepId === 'dualies'
      ? 0.15
      : 0.22;
    const baseY = v.scoped ? -0.17 : isKnife ? -0.23 : -0.22;
    const baseZ = v.scoped ? -0.32 : isPistol ? -0.36 : -0.35;

    this.viewmodel.swayGroup.position.set(
      baseX + bobX + this.swayLagX,
      baseY + bobY + this.swayLagY + breathY - this.fpsLandingDip * 0.45,
      baseZ
    );
    this.viewmodel.swayGroup.rotation.z = this.fpsStrafeRoll * 1.4;

    const wepParts = this.viewmodel.weaponGroup?.userData as
      | { magGroup?: THREE.Group; boltGroup?: THREE.Group }
      | undefined;
    const magGroup = wepParts?.magGroup;
    const boltGroup = wepParts?.boltGroup;

    // Reset arm & weapon sub-part transforms before applying active pose
    this.viewmodel.leftArmGroup.position.set(0, 0, 0);
    this.viewmodel.leftArmGroup.rotation.set(0, 0, 0);
    this.viewmodel.rightArmGroup.position.set(0, 0, 0);
    this.viewmodel.rightArmGroup.rotation.set(0, 0, 0);
    if (magGroup) {
      magGroup.visible = true;
      magGroup.position.set(0, 0, 0);
      magGroup.rotation.set(0, 0, 0);
    }
    if (boltGroup) {
      boltGroup.position.set(0, 0, 0);
      boltGroup.rotation.set(0, 0, 0);
    }

    const smoothstep = (e0: number, e1: number, x: number): number => {
      const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
      return t * t * (3 - 2 * t);
    };
    const pulse = (a: number, mid: number, b: number, x: number): number =>
      x <= mid ? smoothstep(a, mid, x) : 1 - smoothstep(mid, b, x);

    // Recoil kick, multi-stage mechanical reload, knife swing, & weapon inspection animation
    const kickFrac = Math.min(1, v.recoilKickVisual / 7);
    const inspectRemaining = v.inspectTimer ?? 0;

    if (v.reloading && !isKnife) {
      const p = Math.max(
        0,
        Math.min(1, 1 - v.reloadTimer / Math.max(0.1, def.reloadTime))
      );
      const env = smoothstep(0.0, 0.14, p) * (1 - smoothstep(0.86, 1.0, p));

      this.viewmodel.weaponMount.position.set(0, 0, 0);
      this.viewmodel.weaponMount.rotation.set(0, Math.PI / 2, 0);

      if (wepId === 'r8') {
        // Revolver: tilt left, swing out cylinder, drop/feed speedloader, snap shut
        const cylOut =
          smoothstep(0.14, 0.28, p) * (1 - smoothstep(0.76, 0.9, p));
        const feedWave = pulse(0.38, 0.56, 0.74, p);
        const snapWave = pulse(0.78, 0.84, 0.92, p);

        this.viewmodel.actionGroup.position.set(
          -0.06 * env,
          0.02 * env - 0.03 * snapWave,
          0.02 * env
        );
        this.viewmodel.actionGroup.rotation.set(
          -0.18 * env + 0.14 * snapWave,
          0.36 * env,
          -0.62 * env + 0.42 * snapWave
        );
        this.viewmodel.leftArmGroup.position.set(
          -0.03 * feedWave,
          -0.04 + 0.08 * feedWave,
          -0.04 * feedWave
        );
        this.viewmodel.leftArmGroup.rotation.set(0.3 * feedWave, 0, -0.22 * feedWave);

        if (boltGroup) {
          boltGroup.position.z = -0.056 * cylOut;
          boltGroup.position.y = -0.014 * cylOut;
          boltGroup.rotation.x = cylOut * p * Math.PI * 3.0;
        }
      } else if (isPistol) {
        // Semi/auto pistols: inward cant, eject mag, feed fresh mag with left hand, rack slide
        const ejectT = smoothstep(0.14, 0.42, p);
        const insertT = smoothstep(0.46, 0.70, p);
        const seatBump = pulse(0.67, 0.72, 0.78, p);
        const slideRack = pulse(0.74, 0.82, 0.92, p);

        this.viewmodel.actionGroup.position.set(
          -0.055 * env,
          -0.035 * env + 0.024 * seatBump,
          0.025 * env - 0.025 * slideRack
        );
        this.viewmodel.actionGroup.rotation.set(
          0.22 * env + 0.09 * seatBump + 0.08 * slideRack,
          0.32 * env,
          0.38 * env - 0.12 * slideRack
        );

        const armReach =
          smoothstep(0.30, 0.48, p) * (1 - smoothstep(0.70, 0.88, p));
        this.viewmodel.leftArmGroup.position.set(
          0.04 * armReach - 0.02 * slideRack,
          -0.12 + 0.13 * armReach + 0.06 * slideRack,
          0.06 - 0.06 * armReach
        );
        this.viewmodel.leftArmGroup.rotation.set(
          0.22 * armReach,
          -0.15 * armReach,
          0.18 * armReach
        );

        if (magGroup) {
          magGroup.visible = p < 0.38 || p >= 0.46;
          const dropAmt = p < 0.42 ? ejectT : 1 - insertT;
          magGroup.position.y = -0.26 * dropAmt;
          magGroup.position.x = -0.055 * dropAmt;
        }
        if (boltGroup) {
          boltGroup.position.x = -0.072 * slideRack;
        }
      } else if (
        wepId === 'nova' ||
        wepId === 'sawedoff' ||
        wepId === 'xm1014'
      ) {
        // Tube shotguns: cant receiver to expose loading port, 3 shell thumb-inserts, rack pump/bolt
        const shellCycle =
          p >= 0.16 && p <= 0.7
            ? Math.sin(((p - 0.16) / 0.54) * Math.PI * 3) * 0.5 + 0.5
            : 0;
        const shellActive =
          smoothstep(0.14, 0.22, p) * (1 - smoothstep(0.66, 0.74, p));
        const shellThrust = shellCycle * shellActive;
        const pumpRack = pulse(0.72, 0.82, 0.94, p);

        this.viewmodel.actionGroup.position.set(
          -0.065 * env,
          -0.04 * env + 0.015 * shellThrust,
          0.02 * env - 0.02 * pumpRack
        );
        this.viewmodel.actionGroup.rotation.set(
          0.16 * env + 0.06 * shellThrust + 0.08 * pumpRack,
          0.24 * env,
          -0.64 * env + 0.38 * pumpRack
        );

        this.viewmodel.leftArmGroup.position.set(
          0.04 * shellActive,
          -0.05 * shellActive + 0.065 * shellThrust,
          0.03 * shellActive - 0.07 * pumpRack
        );
        this.viewmodel.leftArmGroup.rotation.set(
          0.24 * shellThrust,
          0,
          -0.18 * shellActive
        );

        if (boltGroup) {
          boltGroup.position.x = -0.105 * pumpRack;
        }
      } else {
        // Rifles, SMGs, LMGs, MAG-7, Snipers: cant gun, drop/pull mag, insert fresh mag, rack bolt
        const ejectT = smoothstep(0.15, 0.41, p);
        const insertT = smoothstep(0.47, 0.7, p);
        const seatBump = pulse(0.67, 0.72, 0.78, p);
        const boltRack = pulse(0.73, 0.82, 0.93, p);
        const magOffset = p < 0.44 ? ejectT : 1 - insertT;

        this.viewmodel.actionGroup.position.set(
          -0.055 * env,
          -0.05 * env + 0.028 * seatBump,
          0.025 * env - 0.022 * boltRack
        );
        this.viewmodel.actionGroup.rotation.set(
          0.14 * env + 0.11 * seatBump + 0.07 * boltRack,
          0.25 * env,
          -0.38 * env + 0.14 * boltRack
        );

        const magReach =
          smoothstep(0.12, 0.24, p) * (1 - smoothstep(0.68, 0.76, p));
        this.viewmodel.leftArmGroup.position.set(
          0.02 * magReach - 0.03 * boltRack,
          -0.18 * magOffset * magReach + 0.065 * boltRack,
          0.05 * magOffset * magReach - 0.05 * boltRack
        );
        this.viewmodel.leftArmGroup.rotation.set(
          -0.25 * magOffset * magReach + 0.32 * boltRack,
          0.1 * magReach,
          -0.14 * magReach
        );

        if (magGroup) {
          magGroup.visible = p < 0.39 || p >= 0.47;
          if (wepId === 'p90') {
            // P90 top-mounted horizontal 50rd magazine lifts UPWARD
            magGroup.position.y = 0.17 * magOffset;
            magGroup.position.z = -0.05 * magOffset;
            magGroup.rotation.x = -0.18 * magOffset;
          } else {
            magGroup.position.y = -0.25 * magOffset;
            magGroup.rotation.z = -0.2 * magOffset;
          }
        }
        if (boltGroup) {
          boltGroup.position.x = -0.095 * boltRack;
        }
      }
    } else if (inspectRemaining > 0 && !v.reloading && !v.scoped) {
      const p = 1 - Math.max(0, Math.min(1, inspectRemaining / WEAPON_INSPECT_DURATION));
      const env = smoothstep(0.0, 0.16, p) * (1 - smoothstep(0.8, 1.0, p));
      const flip = Math.sin(smoothstep(0.24, 0.82, p) * Math.PI);

      if (isKnife) {
        this.viewmodel.actionGroup.position.set(
          -0.085 * env,
          0.065 * env,
          -0.025 * env
        );
        this.viewmodel.actionGroup.rotation.set(
          -0.18 + 0.34 * env + 0.16 * flip * env,
          0.2 + 0.82 * env,
          -0.25 - 0.35 * env + 0.85 * flip * env
        );
        this.viewmodel.weaponMount.position.set(0, 0.015 * env, 0);
        this.viewmodel.weaponMount.rotation.set(
          0.55 * flip * env,
          Math.PI / 2 + 0.25 * flip * env,
          -0.25 * env
        );
      } else if (isPistol) {
        const sideRoll = smoothstep(0.22, 0.46, p) * (1 - smoothstep(0.52, 0.68, p));
        const oppRoll = smoothstep(0.46, 0.66, p) * (1 - smoothstep(0.76, 0.94, p));
        this.viewmodel.actionGroup.position.set(
          -0.11 * env,
          0.055 * env,
          -0.03 * env
        );
        this.viewmodel.actionGroup.rotation.set(
          (0.16 + 0.08 * flip) * env,
          (0.96 - 0.14 * flip) * env,
          (-0.18 - 0.26 * sideRoll + 0.22 * oppRoll) * env
        );
        this.viewmodel.weaponMount.position.set(0, 0.01 * env, 0);
        this.viewmodel.weaponMount.rotation.set(
          (-0.55 * sideRoll + 0.78 * oppRoll) * env,
          Math.PI / 2,
          0.12 * env
        );
      } else {
        const showLeft = smoothstep(0.16, 0.38, p) * (1 - smoothstep(0.48, 0.64, p));
        const showRight = smoothstep(0.46, 0.66, p) * (1 - smoothstep(0.76, 0.94, p));
        this.viewmodel.actionGroup.position.set(
          -0.125 * env,
          0.045 * env,
          -0.05 * env
        );
        this.viewmodel.actionGroup.rotation.set(
          (0.12 + 0.12 * flip) * env,
          (0.86 + 0.12 * Math.sin(p * Math.PI)) * env,
          (-0.22 * showLeft + 0.34 * showRight) * env
        );
        this.viewmodel.weaponMount.position.set(0, 0.012 * env, 0.015 * env);
        this.viewmodel.weaponMount.rotation.set(
          (-0.36 * showLeft + 0.68 * showRight) * env,
          Math.PI / 2,
          0.08 * env
        );
      }
    } else {
      this.viewmodel.weaponMount.position.set(0, 0, 0);
      this.viewmodel.weaponMount.rotation.set(0, Math.PI / 2, 0);

      if (isKnife) {
        const slashSwing = kickFrac;
        this.viewmodel.actionGroup.position.set(
          -slashSwing * 0.15,
          -slashSwing * 0.04,
          -slashSwing * 0.14
        );
        this.viewmodel.actionGroup.rotation.set(
          -0.18 - slashSwing * 0.55,
          0.2 + slashSwing * 0.75,
          -0.25 + slashSwing * 0.6
        );
      } else {
        this.viewmodel.actionGroup.position.set(
          0,
          0,
          kickFrac * 0.055
        );
        this.viewmodel.actionGroup.rotation.set(
          kickFrac * 0.14,
          0,
          0
        );
      }
    }

    if (v.muzzleFlashTimer > 0 && !isKnife && !def.silenced) {
      this.viewmodel.muzzleFlash.visible = true;
      this.viewmodel.muzzleFlash.position.x = def.barrelLength * SIM_TO_WORLD + 0.04;
      const fs =
        def.category === 'sniper' || def.category === 'shotgun' ? 1.2 : 0.85;
      this.viewmodel.muzzleFlash.scale.setScalar(fs);
      this.viewmodel.muzzleFlash.rotation.x += 0.9;
    } else {
      this.viewmodel.muzzleFlash.visible = false;
    }
  }

  private getAgentActiveWeaponId(a: Agent): WeaponId {
    if (a.activeSlot === 'primary' && a.primary) return a.primary.weaponId;
    if (a.activeSlot === 'melee') return 'knife';
    return a.pistol.weaponId;
  }

  private syncAgents(payload: SceneRenderPayload): void {
    const activeIds = new Set<string>();
    let bestFlashDist = Infinity;
    let muzzleLightActive = false;

    for (const a of payload.agents) {
      activeIds.add(a.id);
      const skinSig = JSON.stringify(a.skin ?? { team: a.team });
      let rig = this.agentRigs.get(a.id);
      if (!rig || rig.skinKey !== skinSig) {
        if (rig) {
          this.scene.remove(rig.root);
          disposeObject3D(rig.root);
        }
        rig = createAgentRig3D(a.team, a.skin, false);
        this.agentRigs.set(a.id, rig);
        this.scene.add(rig.root);
      }

      if (!a.alive) {
        rig.root.visible = false;
        continue;
      }

      const isSelfFirstPerson =
        payload.isPlaying &&
        payload.cameraView === 'first_person' &&
        payload.viewer?.id === a.id;

      const isVisible =
        !isSelfFirstPerson &&
        (payload.isTitle ||
          !payload.viewer ||
          (!payload.isFfa && a.team === payload.viewer.team) ||
          hasLineOfSight3D(
            payload.viewer.x,
            payload.viewer.y,
            (payload.viewer.z ?? 0) + 1.56,
            a.x,
            a.y,
            (a.z ?? 0) + 1.35,
            payload.map,
            payload.smokes,
            false
          ) ||
          hasLineOfSight3D(
            payload.viewer.x,
            payload.viewer.y,
            (payload.viewer.z ?? 0) + 1.56,
            a.x,
            a.y,
            (a.z ?? 0) + 0.72,
            payload.map,
            payload.smokes,
            false
          ));

      rig.root.visible = isVisible;
      if (!isVisible) {
        if (isSelfFirstPerson && a.muzzleFlashTimer > 0) {
          const wepId = this.getAgentActiveWeaponId(a);
          const wepDef = WEAPONS[wepId];
          if (wepId !== 'knife' && !wepDef.silenced) {
            muzzleLightActive = true;
            this.muzzlePointLight.position.set(
              (a.x + Math.cos(a.aimAngle) * wepDef.barrelLength) * SIM_TO_WORLD,
              (a.z ?? 0) + 1.4,
              (a.y + Math.sin(a.aimAngle) * wepDef.barrelLength) * SIM_TO_WORLD
            );
            this.muzzlePointLight.intensity = 6.5;
          }
        }
        continue;
      }

      const elev = a.z ?? 0;
      rig.root.position.set(a.x * SIM_TO_WORLD, elev, a.y * SIM_TO_WORLD);
      rig.playerRing.visible = payload.isPlaying && a.id === payload.controlledAgentId;

      // Orient entire character toward aimAngle (local +X -> (cos, 0, sin))
      rig.hips.rotation.y = -a.aimAngle;

      // Natural phase-offset breathing & combat stance even when holding angles
      const timeSec = performance.now() * 0.001;
      const phaseOffset = (rig.root.userData.phaseOffset as number | undefined) ?? 0;
      const breathWave = Math.sin(timeSec * 1.9 + phaseOffset);
      const speed = a.onLadder ? Math.abs(a.vz) * 90 : Math.hypot(a.vx, a.vy);
      const moveRatio = Math.min(1, speed / 150);
      const idleFactor = 1 - moveRatio;
      const strideAmp = moveRatio * 0.58;
      const swing = Math.sin(a.walkPhase) * strideAmp;

      // Subtle athletic knee stance when stationary + expressive gait swing when running
      const stanceSplit = 0.08 * idleFactor;
      rig.legLPivot.rotation.z = swing + stanceSplit;
      rig.legRPivot.rotation.z = -swing - stanceSplit;

      // Anatomical backward knee bend during push-off & knee-lift when sprinting/climbing
      rig.kneeLPivot.rotation.z =
        -Math.max(0, -swing) * 1.12 - (a.onLadder ? 0.35 : 0.11 * moveRatio + 0.05 * idleFactor);
      rig.kneeRPivot.rotation.z =
        -Math.max(0, swing) * 1.12 - (a.onLadder ? 0.35 : 0.11 * moveRatio + 0.05 * idleFactor);

      // Subtle vertical hip bounce during stride + calm chest breathing lift when standing
      rig.hips.position.y =
        0.77 +
        Math.abs(Math.sin(a.walkPhase)) * 0.03 * moveRatio +
        breathWave * 0.007 * idleFactor;

      // Velocity projected onto agent's local right vector for natural strafe lean
      const strafeVel = -Math.sin(a.aimAngle) * a.vx + Math.cos(a.aimAngle) * a.vy;
      const strafeLean = THREE.MathUtils.clamp((strafeVel / 180) * 0.095, -0.095, 0.095);
      const forwardVel = Math.cos(a.aimAngle) * a.vx + Math.sin(a.aimAngle) * a.vy;
      const forwardLean = THREE.MathUtils.clamp((forwardVel / 180) * 0.06, -0.04, 0.075);

      // Upper-body aim pitch + recoil shoulder punch + breathing swell + counter-rotation
      const recoilKick = Math.min(0.14, a.recoilKickVisual * 0.018);
      rig.aimPivot.rotation.x = strafeLean;
      rig.aimPivot.rotation.z = THREE.MathUtils.clamp(
        a.aimPitch * 0.54 + recoilKick - forwardLean + breathWave * 0.014 * idleFactor,
        -0.44,
        0.46
      );
      rig.aimPivot.rotation.y =
        Math.sin(a.walkPhase) * 0.062 * moveRatio +
        Math.sin(timeSec * 0.85 + phaseOffset) * 0.025 * idleFactor;

      // Lifelike tactical head tracking & subtle scanning sway
      rig.headGroup.rotation.z = THREE.MathUtils.clamp(
        a.aimPitch * 0.28 + breathWave * 0.015 * idleFactor,
        -0.28,
        0.28
      );
      rig.headGroup.rotation.y =
        Math.sin(timeSec * 1.15 + phaseOffset * 1.7) * 0.09 * idleFactor;

      // Hit flash feedback on ink material
      if (a.hitFlashTimer > 0) {
        rig.inkMat.color.set(
          payload.visualSettings.blood === 'off' ? '#fde047' : '#ef4444'
        );
      } else {
        rig.inkMat.color.set(resolveInkColor(a.skin));
      }

      rig.c4Backpack.visible = a.hasBomb;

      // Swap 3D weapon model if weapon or finish changed
      const wepId = this.getAgentActiveWeaponId(a);
      const finishId = resolveAgentWeaponFinishId(a.skin, wepId);
      const wepKey = `${wepId}_${finishId}`;
      if (rig.currentWeaponKey !== wepKey) {
        if (rig.weaponGroup) {
          rig.weaponMount.remove(rig.weaponGroup);
          disposeObject3D(rig.weaponGroup);
        }
        rig.weaponGroup = buildWeaponMesh3D(wepId, finishId);
        rig.weaponMount.add(rig.weaponGroup);
        rig.currentWeaponKey = wepKey;
      }

      const wepDef = WEAPONS[wepId];
      const agentWepParts = rig.weaponGroup?.userData as
        | { magGroup?: THREE.Group; boltGroup?: THREE.Group }
        | undefined;
      const agentMag = agentWepParts?.magGroup;
      const agentBolt = agentWepParts?.boltGroup;
      if (agentMag) {
        agentMag.visible = true;
        agentMag.position.set(0, 0, 0);
        agentMag.rotation.set(0, 0, 0);
      }
      if (agentBolt) {
        agentBolt.position.set(0, 0, 0);
        agentBolt.rotation.set(0, 0, 0);
      }

      // Recoil kickback, third-person reload animation & inspect pose
      rig.weaponMount.position.set(0.32 - a.recoilKickVisual * 0.012, 0.04, 0.03);
      if (a.reloading && wepId !== 'knife') {
        const rp = Math.max(
          0,
          Math.min(1, 1 - a.reloadTimer / Math.max(0.1, wepDef.reloadTime))
        );
        const env = Math.sin(rp * Math.PI);
        const reach = rp < 0.42 ? rp / 0.42 : rp < 0.72 ? (0.72 - rp) / 0.3 : 0;
        const rack = rp > 0.72 && rp < 0.94 ? Math.sin(((rp - 0.72) / 0.22) * Math.PI) : 0;

        rig.weaponMount.rotation.set(-0.32 * env, 0.22 * env, 0.18 * env);
        rig.weaponMount.position.y = 0.04 - 0.05 * env;
        rig.armLPivot.rotation.set(0.25 * env, 0.15 * env, -0.35 * reach + 0.25 * rack);
        rig.elbowLPivot.rotation.set(0, 0, -0.45 * reach + 0.3 * rack);

        if (agentMag) {
          agentMag.visible = rp < 0.39 || rp >= 0.47;
          if (wepId === 'p90') {
            agentMag.position.y = 0.16 * reach;
          } else {
            agentMag.position.y = -0.22 * reach;
          }
        }
        if (agentBolt) {
          agentBolt.position.x = -0.09 * rack;
        }
      } else {
        rig.armLPivot.rotation.set(0, 0, 0);
        rig.elbowLPivot.rotation.set(0, 0, 0);
        if ((a.inspectTimer ?? 0) > 0 && !a.scoped) {
          const ip = 1 - Math.max(0, Math.min(1, (a.inspectTimer ?? 0) / WEAPON_INSPECT_DURATION));
          const wave = Math.sin(ip * Math.PI);
          rig.weaponMount.rotation.set(0.45 * Math.sin(ip * Math.PI * 2) * wave, 0.35 * wave, 0.22 * wave);
        } else {
          rig.weaponMount.rotation.set(0, 0, 0);
        }
      }

      // 3D muzzle flash
      if (a.muzzleFlashTimer > 0 && wepId !== 'knife' && !wepDef.silenced) {
        rig.muzzleFlash.visible = true;
        rig.muzzleFlash.position.x = wepDef.barrelLength * SIM_TO_WORLD + 0.04;
        const flashScale =
          wepDef.category === 'sniper' || wepDef.category === 'shotgun' ? 1.35 : 0.95;
        rig.muzzleFlash.scale.setScalar(flashScale);
        rig.muzzleFlash.rotation.x += 0.7;

        const dFocus = Math.hypot(a.x - payload.camX, a.y - payload.camY);
        if (dFocus < bestFlashDist) {
          bestFlashDist = dFocus;
          muzzleLightActive = true;
          this.muzzlePointLight.position.set(
            (a.x + Math.cos(a.aimAngle) * wepDef.barrelLength) * SIM_TO_WORLD,
            (a.z ?? 0) + 1.15,
            (a.y + Math.sin(a.aimAngle) * wepDef.barrelLength) * SIM_TO_WORLD
          );
          this.muzzlePointLight.intensity = 6.5;
        }
      } else {
        rig.muzzleFlash.visible = false;
      }

      // Status rings above head
      rig.reloadRing.visible = a.reloading;
      if (a.reloading) {
        rig.reloadRing.rotation.z += 0.14;
      }
      rig.blindRing.visible = a.flashBlindTimer > 0.35;
      if (rig.callsignSprite) {
        rig.callsignSprite.visible = payload.isPlaying && a.isPlayer;
      }
    }

    if (!muzzleLightActive) {
      this.muzzlePointLight.intensity = 0;
    }

    // Remove stale agent rigs (e.g. team size changed)
    for (const [id, rig] of this.agentRigs.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(rig.root);
        disposeObject3D(rig.root);
        this.agentRigs.delete(id);
      }
    }
  }

  private syncBodies(payload: SceneRenderPayload): void {
    const showBlood = payload.visualSettings.blood !== 'off';

    // Trim excess pooled rigs
    while (this.bodyRigs.length > payload.bodies.length) {
      const removed = this.bodyRigs.pop()!;
      this.scene.remove(removed.rig.root);
      this.scene.remove(removed.poolMesh);
      disposeObject3D(removed.rig.root);
      removed.poolMesh.geometry.dispose();
      (removed.poolMesh.material as THREE.Material).dispose();
    }

    for (let i = 0; i < payload.bodies.length; i++) {
      const b = payload.bodies[i];
      const sig = `${b.team}_${JSON.stringify(b.skin ?? {})}_${b.headshot ? 1 : 0}`;
      let entry = this.bodyRigs[i];
      if (!entry || entry.sig !== sig) {
        if (entry) {
          this.scene.remove(entry.rig.root);
          this.scene.remove(entry.poolMesh);
          disposeObject3D(entry.rig.root);
          entry.poolMesh.geometry.dispose();
          (entry.poolMesh.material as THREE.Material).dispose();
        }
        const rig = createAgentRig3D(b.team, b.skin, true);
        rig.weaponMount.visible = false;
        const poolGeo = new THREE.PlaneGeometry(2.2, 2.2);
        poolGeo.rotateX(-Math.PI / 2);
        const poolMesh = new THREE.Mesh(
          poolGeo,
          new THREE.MeshStandardMaterial({
            map: this.bloodPoolTex,
            color: 0xffffff,
            roughness: 0.12,
            metalness: 0.06,
            transparent: true,
            alphaTest: 0.03,
            depthWrite: false,
            polygonOffset: true,
            polygonOffsetFactor: -5,
          })
        );
        this.scene.add(rig.root);
        this.scene.add(poolMesh);
        entry = { rig, poolMesh, sig };
        this.bodyRigs[i] = entry;
      }

      const { rig, poolMesh } = entry;
      rig.root.position.set(b.x * SIM_TO_WORLD, b.hipY, b.y * SIM_TO_WORLD);
      rig.hips.rotation.order = 'YXZ';
      rig.hips.rotation.y = -b.angle;
      rig.hips.rotation.z = b.pitch;
      rig.hips.rotation.x = b.roll;

      // Ground-clamped natural joint kinematics (prevents floor clipping & zombie arms)
      const upSign = b.pitch >= 0 ? 1 : -1;
      const flatness = Math.min(1, Math.abs(b.pitch) / 1.15);

      rig.aimPivot.rotation.z = THREE.MathUtils.clamp(
        b.limbs.spine.angle * 0.42,
        -0.42,
        0.42
      );

      // Legs splay sideways along floor and never dip below ground plane
      rig.legLPivot.rotation.x = Math.max(0.08, Math.abs(b.limbs.legL.angle) * 0.44);
      rig.legRPivot.rotation.x = -Math.max(0.08, Math.abs(b.limbs.legR.angle) * 0.44);
      let legLZ = b.limbs.legL.angle * 0.55;
      let legRZ = b.limbs.legR.angle * 0.55;
      if (flatness > 0.35) {
        const minZ = 0.04 * flatness;
        if (legLZ * upSign < minZ) legLZ = upSign * minZ;
        if (legRZ * upSign < minZ) legRZ = upSign * minZ;
      }
      rig.legLPivot.rotation.z = THREE.MathUtils.clamp(legLZ, -1.1, 1.1);
      rig.legRPivot.rotation.z = THREE.MathUtils.clamp(legRZ, -1.1, 1.1);

      // Knees bend anatomically (-Z): allow deep bend face-down, prevent backward hyperextension face-up
      const thighLiftL = Math.max(0, legLZ * upSign);
      const thighLiftR = Math.max(0, legRZ * upSign);
      if (upSign > 0) {
        rig.kneeLPivot.rotation.z = THREE.MathUtils.clamp(
          b.limbs.kneeL.angle * 0.45,
          -thighLiftL * 0.9,
          0.18
        );
        rig.kneeRPivot.rotation.z = THREE.MathUtils.clamp(
          b.limbs.kneeR.angle * 0.45,
          -thighLiftR * 0.9,
          0.18
        );
      } else {
        rig.kneeLPivot.rotation.z = THREE.MathUtils.clamp(
          -Math.abs(b.limbs.kneeL.angle) * 0.72,
          -0.95,
          0
        );
        rig.kneeRPivot.rotation.z = THREE.MathUtils.clamp(
          -Math.abs(b.limbs.kneeR.angle) * 0.72,
          -0.95,
          0
        );
      }

      // Arms hang downward in rest space (-Y) -> splay outward horizontally along floor
      rig.armLPivot.rotation.x = 0.48 + Math.abs(b.limbs.armL.angle) * 0.62;
      rig.armRPivot.rotation.x = -(0.48 + Math.abs(b.limbs.armR.angle) * 0.62);
      let armLZ = b.limbs.armL.angle * 0.42;
      let armRZ = b.limbs.armR.angle * 0.42;
      if (flatness > 0.35) {
        const minArmZ = 0.06 * flatness;
        if (armLZ * upSign < minArmZ) armLZ = upSign * minArmZ;
        if (armRZ * upSign < minArmZ) armRZ = upSign * minArmZ;
      }
      rig.armLPivot.rotation.z = THREE.MathUtils.clamp(armLZ, -1.0, 1.0);
      rig.armRPivot.rotation.z = THREE.MathUtils.clamp(armRZ, -1.0, 1.0);
      rig.armLPivot.rotation.y = b.limbs.armL.angle * 0.25;
      rig.armRPivot.rotation.y = -b.limbs.armR.angle * 0.25;

      rig.elbowLPivot.rotation.x = 0.22 + Math.abs(b.limbs.elbowL.angle) * 0.55;
      rig.elbowRPivot.rotation.x = -(0.22 + Math.abs(b.limbs.elbowR.angle) * 0.55);
      rig.elbowLPivot.rotation.z = upSign * (0.14 + Math.min(0.4, Math.abs(b.limbs.elbowL.angle) * 0.3));
      rig.elbowRPivot.rotation.z = upSign * (0.14 + Math.min(0.4, Math.abs(b.limbs.elbowR.angle) * 0.3));

      rig.headGroup.rotation.z = THREE.MathUtils.clamp(b.limbs.head.angle * 0.42, -0.45, 0.45);
      rig.headGroup.rotation.y = THREE.MathUtils.clamp(b.limbs.head.angle * 0.38, -0.55, 0.55);

      if (showBlood && b.poolRadius > 0.5) {
        poolMesh.visible = true;
        poolMesh.position.set(b.x * SIM_TO_WORLD, (b.floorZ ?? 0) + 0.044, b.y * SIM_TO_WORLD);
        const pr = b.poolRadius * SIM_TO_WORLD;
        poolMesh.scale.set(pr * 1.28, 1, pr * 0.96);
        poolMesh.rotation.y = -b.angle;
      } else {
        poolMesh.visible = false;
      }
    }
  }

  private syncDroppedGuns(guns: DroppedGunRender[]): void {
    while (this.droppedGunMeshes.length > guns.length) {
      const rem = this.droppedGunMeshes.pop()!;
      this.scene.remove(rem.mesh);
      disposeObject3D(rem.mesh);
    }

    for (let i = 0; i < guns.length; i++) {
      const g = guns[i];
      const finishInput = g.finishId ?? g.finishColor;
      const key = `${g.weaponId}_${finishInput ?? 'std'}`;
      let entry = this.droppedGunMeshes[i];
      if (!entry || entry.key !== key) {
        if (entry) {
          this.scene.remove(entry.mesh);
          disposeObject3D(entry.mesh);
        }
        const mesh = buildWeaponMesh3D(g.weaponId, finishInput);
        this.scene.add(mesh);
        entry = { mesh, key };
        this.droppedGunMeshes[i] = entry;
      }
      entry.mesh.position.set(
        g.x * SIM_TO_WORLD,
        0.07 + g.z * SIM_TO_WORLD,
        g.y * SIM_TO_WORLD
      );
      entry.mesh.rotation.order = 'YXZ';
      entry.mesh.rotation.y = -g.angle;
      entry.mesh.rotation.x = Math.PI * 0.5;
    }
  }

  private syncInstancedArrays(payload: SceneRenderPayload): void {
    // 1. Casings
    const casCount = Math.min(MAX_CASINGS, payload.casings.length);
    this.casingInstanced.count = casCount;
    for (let i = 0; i < casCount; i++) {
      const c = payload.casings[i];
      _v1.set(c.x * SIM_TO_WORLD, (c.z ?? 0) + 0.032, c.y * SIM_TO_WORLD);
      _euler.set(c.rx ?? Math.PI * 0.5, c.rot, c.rz ?? 0);
      _quat.setFromEuler(_euler);
      _scale.set(1, 1, 1);
      _mat4.compose(_v1, _quat, _scale);
      this.casingInstanced.setMatrixAt(i, _mat4);
    }
    if (casCount > 0) this.casingInstanced.instanceMatrix.needsUpdate = true;

    // 2. Scorch marks
    const scCount = Math.min(MAX_SCORCHES, payload.scorchMarks.length);
    this.scorchInstanced.count = scCount;
    for (let i = 0; i < scCount; i++) {
      const sm = payload.scorchMarks[i];
      _v1.set(sm.x * SIM_TO_WORLD, (sm.z ?? 0) + 0.02 + (i % 5) * 0.001, sm.y * SIM_TO_WORLD);
      _quat.setFromAxisAngle(_up, (sm.x + sm.y) * 0.07);
      const r = sm.radius * SIM_TO_WORLD;
      _scale.set(r, 1, r);
      _mat4.compose(_v1, _quat, _scale);
      this.scorchInstanced.setMatrixAt(i, _mat4);
    }
    if (scCount > 0) this.scorchInstanced.instanceMatrix.needsUpdate = true;

    // 3. Blood decals (floor splatters, floor drag streaks, and dripping vertical wall splatters)
    const showBlood = payload.visualSettings.blood !== 'off';
    let floorIdx = 0;
    let streakIdx = 0;
    let wallIdx = 0;
    if (showBlood) {
      for (let i = 0; i < payload.bloodDecals.length; i++) {
        const d = payload.bloodDecals[i];
        const r = d.radius * SIM_TO_WORLD;
        if (d.kind === 'wall') {
          if (wallIdx >= MAX_BLOOD_WALL) continue;
          const nx = d.nx ?? 0;
          const ny = d.ny ?? 0;
          const nz = d.nz ?? 0;
          const layerOff = 0.028 + (wallIdx % 10) * 0.0025;
          _v1.set(
            d.x * SIM_TO_WORLD + nx * layerOff,
            (d.z ?? 0.9) + nz * layerOff,
            d.y * SIM_TO_WORLD + ny * layerOff
          );
          if (Math.abs(nz) < 0.85) {
            // Keep +Y strictly world UP on all vertical walls so drips always flow down
            _quat.setFromAxisAngle(_up, Math.atan2(nx, ny));
            _scale.set(r, r * Math.max(1, d.stretch * 0.9), 1);
          } else {
            _euler.set(nz > 0 ? -Math.PI / 2 : Math.PI / 2, -d.angle, 0);
            _quat.setFromEuler(_euler);
            _scale.set(r * d.stretch, r, 1);
          }
          _mat4.compose(_v1, _quat, _scale);
          this.bloodWallInstanced.setMatrixAt(wallIdx, _mat4);
          _color.set(wallIdx % 3 === 0 ? '#ffffff' : wallIdx % 3 === 1 ? '#f0d8d8' : '#e2c5c5');
          this.bloodWallInstanced.setColorAt(wallIdx, _color);
          wallIdx++;
        } else if (d.kind === 'streak') {
          if (streakIdx >= MAX_BLOOD_STREAKS) continue;
          _v1.set(
            d.x * SIM_TO_WORLD,
            (d.z ?? 0) + 0.036 + (streakIdx % 6) * 0.001,
            d.y * SIM_TO_WORLD
          );
          _quat.setFromAxisAngle(_up, -d.angle);
          _scale.set(r * d.stretch, 1, r);
          _mat4.compose(_v1, _quat, _scale);
          this.bloodStreakInstanced.setMatrixAt(streakIdx, _mat4);
          _color.set(streakIdx % 2 === 0 ? '#ffffff' : '#ebd0d0');
          this.bloodStreakInstanced.setColorAt(streakIdx, _color);
          streakIdx++;
        } else {
          if (floorIdx >= MAX_BLOOD_DECALS) continue;
          _v1.set(
            d.x * SIM_TO_WORLD,
            (d.z ?? 0) + 0.025 + (floorIdx % 8) * 0.0012,
            d.y * SIM_TO_WORLD
          );
          _quat.setFromAxisAngle(_up, -d.angle);
          _scale.set(r * d.stretch, 1, r);
          _mat4.compose(_v1, _quat, _scale);
          this.bloodFloorInstanced.setMatrixAt(floorIdx, _mat4);
          _color.set(floorIdx % 3 === 0 ? '#ffffff' : floorIdx % 3 === 1 ? '#f2d9d9' : '#dfc2c2');
          this.bloodFloorInstanced.setColorAt(floorIdx, _color);
          floorIdx++;
        }
      }
    }

    this.bloodFloorInstanced.count = floorIdx;
    if (floorIdx > 0) {
      this.bloodFloorInstanced.instanceMatrix.needsUpdate = true;
      if (this.bloodFloorInstanced.instanceColor) this.bloodFloorInstanced.instanceColor.needsUpdate = true;
    }

    this.bloodStreakInstanced.count = streakIdx;
    if (streakIdx > 0) {
      this.bloodStreakInstanced.instanceMatrix.needsUpdate = true;
      if (this.bloodStreakInstanced.instanceColor) this.bloodStreakInstanced.instanceColor.needsUpdate = true;
    }

    this.bloodWallInstanced.count = wallIdx;
    if (wallIdx > 0) {
      this.bloodWallInstanced.instanceMatrix.needsUpdate = true;
      if (this.bloodWallInstanced.instanceColor) this.bloodWallInstanced.instanceColor.needsUpdate = true;
    }

    // 4. Bullet Tracers
    const trCount = Math.min(MAX_TRACERS, payload.tracers.length);
    this.tracerInstanced.count = trCount;
    for (let i = 0; i < trCount; i++) {
      const t = payload.tracers[i];
      _v1.set(t.x1 * SIM_TO_WORLD, t.h1 ?? 0.96, t.y1 * SIM_TO_WORLD);
      _v2.set(t.x2 * SIM_TO_WORLD, t.h2 ?? 0.96, t.y2 * SIM_TO_WORLD);
      _dir.subVectors(_v2, _v1);
      const len = Math.max(0.01, _dir.length());
      _dir.divideScalar(len);
      _v3.addVectors(_v1, _v2).multiplyScalar(0.5);
      _quat.setFromUnitVectors(_up, _dir);
      const thickness = (t.isSniper ? 0.068 : 0.036) * Math.max(0.28, t.life / t.maxLife);
      _scale.set(thickness, len, thickness);
      _mat4.compose(_v3, _quat, _scale);
      this.tracerInstanced.setMatrixAt(i, _mat4);
      _color.setRGB(
        t.isSniper ? 1.55 : 1.48,
        t.isSniper ? 1.52 : 1.32,
        t.isSniper ? 1.4 : 0.62
      );
      this.tracerInstanced.setColorAt(i, _color);
    }
    if (trCount > 0) {
      this.tracerInstanced.instanceMatrix.needsUpdate = true;
      if (this.tracerInstanced.instanceColor) {
        this.tracerInstanced.instanceColor.needsUpdate = true;
      }
    }

    // 5. Particles
    const pCount = Math.min(MAX_PARTICLES, payload.particles.length);
    this.particleInstanced.count = pCount;
    for (let i = 0; i < pCount; i++) {
      const p = payload.particles[i];
      const frac = Math.max(0.15, p.life / p.maxLife);
      const elev =
        p.vz !== undefined
          ? (p.z ?? 0) + (p.kind === 'blood' ? 0.04 : 0.14)
          : (p.z ?? 0) + 0.25 + (1 - frac) * 0.9;
      _v1.set(p.x * SIM_TO_WORLD, elev, p.y * SIM_TO_WORLD);
      _quat.identity();
      const s = p.size * SIM_TO_WORLD * 1.35 * (p.kind === 'blood' ? Math.max(0.45, frac) : frac);
      _scale.set(s, s, s);
      _mat4.compose(_v1, _quat, _scale);
      this.particleInstanced.setMatrixAt(i, _mat4);
      _color.set(p.color.startsWith('rgba') ? '#cbd5e1' : p.color);
      this.particleInstanced.setColorAt(i, _color);
    }
    if (pCount > 0) {
      this.particleInstanced.instanceMatrix.needsUpdate = true;
      if (this.particleInstanced.instanceColor) {
        this.particleInstanced.instanceColor.needsUpdate = true;
      }
    }

    // 6. Shockwaves & Sound Ripples
    let rIdx = 0;
    for (let i = 0; i < payload.shockwaves.length && rIdx < MAX_RINGS; i++) {
      const sw = payload.shockwaves[i];
      const r = Math.max(0.2, sw.radius * SIM_TO_WORLD);
      _v1.set(sw.x * SIM_TO_WORLD, (sw.z ?? 0) + 0.045, sw.y * SIM_TO_WORLD);
      _quat.identity();
      _scale.set(r, 1, r);
      _mat4.compose(_v1, _quat, _scale);
      this.ringInstanced.setMatrixAt(rIdx, _mat4);
      _color.set(sw.color);
      this.ringInstanced.setColorAt(rIdx, _color);
      rIdx++;
    }
    for (let i = 0; i < payload.ripples.length && rIdx < MAX_RINGS; i++) {
      const rp = payload.ripples[i];
      const r = Math.max(0.2, rp.radius * SIM_TO_WORLD);
      _v1.set(rp.x * SIM_TO_WORLD, (rp.z ?? 0) + 0.032, rp.y * SIM_TO_WORLD);
      _quat.identity();
      _scale.set(r, 1, r);
      _mat4.compose(_v1, _quat, _scale);
      this.ringInstanced.setMatrixAt(rIdx, _mat4);
      _color.set(rp.color.startsWith('rgba') ? '#e2e8f0' : rp.color);
      this.ringInstanced.setColorAt(rIdx, _color);
      rIdx++;
    }
    this.ringInstanced.count = rIdx;
    if (rIdx > 0) {
      this.ringInstanced.instanceMatrix.needsUpdate = true;
      if (this.ringInstanced.instanceColor) {
        this.ringInstanced.instanceColor.needsUpdate = true;
      }
    }
  }

  private syncUtilityAndCombatFX(payload: SceneRenderPayload): void {
    // Bomb C4
    const bombZ = payload.bomb.z ?? 0;
    if (payload.bomb.status === 'dropped' || payload.bomb.status === 'planted') {
      this.c4Pack.group.visible = true;
      this.c4Pack.group.position.set(
        payload.bomb.x * SIM_TO_WORLD,
        bombZ,
        payload.bomb.y * SIM_TO_WORLD
      );
      if (payload.bomb.status === 'planted') {
        const pulse = (Math.sin(performance.now() * 0.015) + 1) * 0.5;
        this.c4Pack.ledMat.emissiveIntensity = 0.6 + pulse * 2.2;
        this.c4Pack.haloMesh.visible = true;
        this.c4Pack.haloMesh.scale.setScalar(1 + pulse * 0.65);
        this.bombPointLight.position.set(
          payload.bomb.x * SIM_TO_WORLD,
          bombZ + 0.6,
          payload.bomb.y * SIM_TO_WORLD
        );
        this.bombPointLight.intensity = 1.5 + pulse * 2.5;
      } else {
        this.c4Pack.ledMat.emissiveIntensity = 0.4;
        this.c4Pack.haloMesh.visible = false;
        this.bombPointLight.intensity = 0;
      }
    } else {
      this.c4Pack.group.visible = false;
      this.bombPointLight.intensity = 0;
    }

    // Grenades
    while (this.grenadeMeshes.length > payload.grenades.length) {
      const rem = this.grenadeMeshes.pop()!;
      this.scene.remove(rem.mesh);
      disposeObject3D(rem.mesh);
    }
    for (let i = 0; i < payload.grenades.length; i++) {
      const g = payload.grenades[i];
      let entry = this.grenadeMeshes[i];
      if (!entry || entry.type !== g.type) {
        if (entry) {
          this.scene.remove(entry.mesh);
          disposeObject3D(entry.mesh);
        }
        const mesh = buildGrenadeMesh3D(g.type);
        this.scene.add(mesh);
        entry = { mesh, type: g.type };
        this.grenadeMeshes[i] = entry;
      }
      const arc = g.z !== undefined ? 0 : Math.abs(Math.sin(g.fuseTimer * 4.5)) * 0.35;
      entry.mesh.position.set(
        g.x * SIM_TO_WORLD,
        Math.max(0.06, (g.z ?? 0) + 0.06 + arc),
        g.y * SIM_TO_WORLD
      );
      entry.mesh.rotation.x += 0.14;
      entry.mesh.rotation.z += 0.11;
    }

    // Volumetric Smoke Clouds
    while (this.smokeGroups.length > payload.smokes.length) {
      const rem = this.smokeGroups.pop()!;
      this.scene.remove(rem.group);
      disposeObject3D(rem.group);
    }
    for (let i = 0; i < payload.smokes.length; i++) {
      const s = payload.smokes[i];
      const sig = `${s.puffs.length}_${Math.round(s.x)}_${Math.round(s.y)}`;
      let entry = this.smokeGroups[i];
      if (!entry || entry.sig !== sig) {
        if (entry) {
          this.scene.remove(entry.group);
          disposeObject3D(entry.group);
        }
        const group = new THREE.Group();
        const puffs: THREE.Mesh[] = [];
        for (let idx = 0; idx < s.puffs.length; idx++) {
          const p = s.puffs[idx];
          const shade = p.shade / 255;
          const puffMat = new THREE.MeshStandardMaterial({
            color: new THREE.Color(shade, shade + 0.02, shade + 0.04),
            roughness: 0.95,
            metalness: 0.0,
            transparent: true,
            opacity: 0.84,
            depthWrite: false,
          });
          const r = p.r * SIM_TO_WORLD;
          const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), puffMat);
          puff.position.set(
            p.dx * SIM_TO_WORLD,
            1.15 + (idx % 3) * 0.48,
            p.dy * SIM_TO_WORLD
          );
          group.add(puff);
          puffs.push(puff);
        }
        this.scene.add(group);
        entry = { group, puffs, sig };
        this.smokeGroups[i] = entry;
      }
      entry.group.position.set(s.x * SIM_TO_WORLD, s.z ?? 0, s.y * SIM_TO_WORLD);
      const fade = Math.min(1, s.life / 1.8);
      for (let pi = 0; pi < entry.puffs.length; pi++) {
        const puff = entry.puffs[pi];
        (puff.material as THREE.MeshStandardMaterial).opacity = 0.86 * fade;
        puff.rotation.y += (pi % 2 === 0 ? 0.004 : -0.003);
        const swell = 1 + Math.sin(performance.now() * 0.0014 + pi * 1.3) * 0.045;
        puff.scale.setScalar(swell);
      }
    }

    // Molotov / Incendiary Fire Pools
    while (this.fireGroups.length > payload.fireZones.length) {
      const rem = this.fireGroups.pop()!;
      this.scene.remove(rem.group);
      disposeObject3D(rem.group);
    }
    const now = performance.now();
    for (let i = 0; i < payload.fireZones.length; i++) {
      const fz = payload.fireZones[i];
      let entry = this.fireGroups[i];
      if (!entry) {
        const group = new THREE.Group();
        const poolGeo = new THREE.CircleGeometry(1, 20);
        poolGeo.rotateX(-Math.PI / 2);
        const pool = new THREE.Mesh(
          poolGeo,
          new THREE.MeshBasicMaterial({
            map: this.softParticleTex,
            color: 0xff6b1a,
            transparent: true,
            opacity: 0.72,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            polygonOffset: true,
            polygonOffsetFactor: -5,
          })
        );
        const flames: THREE.Mesh[] = [];
        for (let f = 0; f < 8; f++) {
          const ang = (f / 8) * Math.PI * 2;
          const dist = 0.65 + (f % 3) * 0.55;
          const cone = new THREE.Mesh(
            new THREE.ConeGeometry(0.28 + (f % 2) * 0.1, 1.05, 5),
            new THREE.MeshBasicMaterial({
              color: f % 3 === 0 ? 0xfef9c3 : f % 2 === 0 ? 0xfef08a : 0xf97316,
              transparent: true,
              opacity: 0.78,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            })
          );
          cone.position.set(Math.cos(ang) * dist, 0.45, Math.sin(ang) * dist);
          group.add(cone);
          flames.push(cone);
        }
        group.add(pool);
        this.scene.add(group);
        entry = { group, pool, flames };
        this.fireGroups[i] = entry;
      }

      const fade = Math.min(1, fz.life / 1.2);
      const pulse = 1 + Math.sin(now * 0.012 + fz.x) * 0.07;
      const r = fz.radius * SIM_TO_WORLD * pulse;
      entry.group.position.set(fz.x * SIM_TO_WORLD, (fz.z ?? 0) + 0.048, fz.y * SIM_TO_WORLD);
      entry.pool.scale.set(r, 1, r);
      (entry.pool.material as THREE.MeshBasicMaterial).opacity = 0.72 * fade;
      for (let f = 0; f < entry.flames.length; f++) {
        const cone = entry.flames[f];
        const flicker = 0.72 + Math.sin(now * 0.02 + f * 2.1) * 0.34;
        cone.scale.set(1, flicker * fade, 1);
        cone.rotation.y += 0.03;
        (cone.material as THREE.MeshBasicMaterial).opacity = 0.78 * fade;
      }
    }

    // Dynamic warm fire / explosion fill light near camera focus
    let bestFireDist = Infinity;
    let fireActive = false;
    for (const fz of payload.fireZones) {
      const dFire = Math.hypot(fz.x - payload.camX, fz.y - payload.camY);
      if (dFire < bestFireDist) {
        bestFireDist = dFire;
        fireActive = true;
        this.firePointLight.position.set(
          fz.x * SIM_TO_WORLD,
          (fz.z ?? 0) + 0.85,
          fz.y * SIM_TO_WORLD
        );
        this.firePointLight.intensity =
          (3.2 + Math.sin(now * 0.02 + fz.x) * 0.8) * Math.min(1, fz.life / 1.2);
      }
    }
    if (!fireActive && payload.shockwaves.length > 0) {
      const sw = payload.shockwaves[0];
      const frac = Math.max(0, sw.life / sw.maxLife);
      if (frac > 0.1) {
        fireActive = true;
        this.firePointLight.position.set(
          sw.x * SIM_TO_WORLD,
          (sw.z ?? 0) + 1.1,
          sw.y * SIM_TO_WORLD
        );
        this.firePointLight.intensity = 7.5 * frac;
      }
    }
    if (!fireActive) {
      this.firePointLight.intensity = 0;
    }

    // Scoped Laser Sights
    let laserIdx = 0;
    for (const a of payload.agents) {
      if (!a.alive || !a.scoped) continue;
      const isVisible =
        payload.isTitle ||
        !payload.viewer ||
        (!payload.isFfa && a.team === payload.viewer.team) ||
        hasLineOfSight3D(
          payload.viewer.x,
          payload.viewer.y,
          (payload.viewer.z ?? 0) + 1.56,
          a.x,
          a.y,
          (a.z ?? 0) + 1.35,
          payload.map,
          payload.smokes,
          false
        );
      if (!isVisible) continue;

      const wepId = this.getAgentActiveWeaponId(a);
      const def = WEAPONS[wepId];
      const dx = Math.cos(a.aimAngle);
      const dy = Math.sin(a.aimAngle);
      const startZ = (a.z ?? 0) + 1.15;
      const tanP = Math.tan(a.aimPitch) * SIM_TO_WORLD;
      const hit3d = intersectRayMap3D(a.x, a.y, startZ, dx, dy, tanP, 820, payload.map);
      const endX = hit3d ? hit3d.x : a.x + dx * 820;
      const endY = hit3d ? hit3d.y : a.y + dy * 820;
      const endZ = hit3d ? hit3d.z : startZ + tanP * 820;
      const startOffset = hit3d ? Math.min(def.barrelLength, hit3d.dist2D * 0.7) : def.barrelLength;
      const startX = a.x + dx * startOffset;
      const startY = a.y + dy * startOffset;

      if (!this.laserBeams[laserIdx]) {
        const line = new THREE.Mesh(
          new THREE.CylinderGeometry(0.014, 0.014, 1, 6),
          new THREE.MeshBasicMaterial({
            color: 0x38bdf8,
            transparent: true,
            opacity: 0.42,
          })
        );
        const dot = new THREE.Mesh(
          new THREE.SphereGeometry(0.06, 8, 8),
          new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
        );
        this.scene.add(line, dot);
        this.laserBeams[laserIdx] = { line, dot };
      }
      const beam = this.laserBeams[laserIdx];
      const hex = a.team === 'CT' ? 0x38bdf8 : 0xef4444;
      (beam.line.material as THREE.MeshBasicMaterial).color.setHex(hex);
      (beam.dot.material as THREE.MeshBasicMaterial).color.setHex(hex);

      _v1.set(startX * SIM_TO_WORLD, startZ, startY * SIM_TO_WORLD);
      _v2.set(endX * SIM_TO_WORLD, Math.max(0.04, endZ), endY * SIM_TO_WORLD);
      _dir.subVectors(_v2, _v1);
      const len = Math.max(0.05, _dir.length());
      _dir.divideScalar(len);
      beam.line.position.addVectors(_v1, _v2).multiplyScalar(0.5);
      beam.line.quaternion.setFromUnitVectors(_up, _dir);
      beam.line.scale.set(1, len, 1);
      beam.line.visible = true;

      beam.dot.position.copy(_v2);
      beam.dot.visible = true;
      laserIdx++;
    }
    for (let i = laserIdx; i < this.laserBeams.length; i++) {
      this.laserBeams[i].line.visible = false;
      this.laserBeams[i].dot.visible = false;
    }

    // Knife Slash Arcs
    while (this.slashMeshes.length < payload.slashArcs.length) {
      const m = new THREE.Mesh(
        new THREE.RingGeometry(0.75, 1.12, 14, 1, -0.85, 1.7),
        new THREE.MeshBasicMaterial({
          color: 0xe2e8f0,
          transparent: true,
          opacity: 0.85,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      m.rotation.x = -Math.PI / 2;
      this.scene.add(m);
      this.slashMeshes.push(m);
    }
    for (let i = 0; i < this.slashMeshes.length; i++) {
      const m = this.slashMeshes[i];
      if (i < payload.slashArcs.length) {
        const sa = payload.slashArcs[i];
        m.visible = true;
        m.position.set(sa.x * SIM_TO_WORLD, (sa.z ?? 0) + 1.05, sa.y * SIM_TO_WORLD);
        m.rotation.z = -sa.angle;
        (m.material as THREE.MeshBasicMaterial).opacity =
          Math.max(0, sa.life / sa.maxLife) * 0.9;
      } else {
        m.visible = false;
      }
    }
  }

  private syncFogOfWar(payload: SceneRenderPayload): void {
    if (
      payload.isTitle ||
      !payload.viewer ||
      payload.cameraView === 'first_person'
    ) {
      this.fogMesh.visible = false;
      return;
    }
    const viewerZ = payload.viewer.z ?? 0;
    const poly = castVisibilityPolygon(
      payload.viewer.x,
      payload.viewer.y,
      payload.map.walls,
      2200,
      viewerZ
    );
    if (poly.length < 3) {
      this.fogMesh.visible = false;
      return;
    }

    this.fogMesh.visible = true;
    const ox = payload.viewer.x * SIM_TO_WORLD;
    const oz = payload.viewer.y * SIM_TO_WORLD;
    const fogY = viewerZ + 0.056;
    const outerRadius = 185;
    const count = Math.min(poly.length, MAX_FOG_WEDGES);
    const pos = this.fogPositions;
    let ptr = 0;

    for (let i = 0; i < count; i++) {
      const p0 = poly[i];
      const p1 = poly[(i + 1) % poly.length];

      const x0 = p0.x * SIM_TO_WORLD;
      const z0 = p0.y * SIM_TO_WORLD;
      const x1 = p1.x * SIM_TO_WORLD;
      const z1 = p1.y * SIM_TO_WORLD;

      let d0x = x0 - ox;
      let d0z = z0 - oz;
      const len0 = Math.hypot(d0x, d0z) || 1;
      d0x /= len0;
      d0z /= len0;

      let d1x = x1 - ox;
      let d1z = z1 - oz;
      const len1 = Math.hypot(d1x, d1z) || 1;
      d1x /= len1;
      d1z /= len1;

      const ox0 = ox + d0x * outerRadius;
      const oz0 = oz + d0z * outerRadius;
      const ox1 = ox + d1x * outerRadius;
      const oz1 = oz + d1z * outerRadius;

      // Tri 1: p0 -> out0 -> out1
      pos[ptr++] = x0; pos[ptr++] = fogY; pos[ptr++] = z0;
      pos[ptr++] = ox0; pos[ptr++] = fogY; pos[ptr++] = oz0;
      pos[ptr++] = ox1; pos[ptr++] = fogY; pos[ptr++] = oz1;

      // Tri 2: p0 -> out1 -> p1
      pos[ptr++] = x0; pos[ptr++] = fogY; pos[ptr++] = z0;
      pos[ptr++] = ox1; pos[ptr++] = fogY; pos[ptr++] = oz1;
      pos[ptr++] = x1; pos[ptr++] = fogY; pos[ptr++] = z1;
    }

    this.fogPosAttr.needsUpdate = true;
    this.fogMesh.geometry.setDrawRange(0, count * 6);
  }

  public render(payload: SceneRenderPayload, dt: number): void {
    this.ensureMap(payload.map);
    this.updateCamera3D(payload, dt);
    this.skyDome.position.set(this.camera.position.x, 0, this.camera.position.z);

    // Gently animate floating ambient dust motes relative to focus area (zero allocations)
    const fx = this.curCamLook.x;
    const fy = this.curCamLook.y;
    const fz = this.curCamLook.z;
    const step = Math.min(0.05, dt);
    for (let i = 0; i < this.dustCount; i++) {
      const idx = i * 3;
      let px = this.dustPositions[idx] + Math.sin(i + performance.now() * 0.0004) * step * 0.35;
      let py = this.dustPositions[idx + 1] + step * 0.09;
      let pz = this.dustPositions[idx + 2] + Math.cos(i + performance.now() * 0.00035) * step * 0.3;
      if (px - fx > 18) px -= 36;
      else if (px - fx < -18) px += 36;
      if (pz - fz > 18) pz -= 36;
      else if (pz - fz < -18) pz += 36;
      if (py - fy > 6.5 || py < 0.25) py = Math.max(0.4, fy - 0.8 + ((i * 19) % 50) * 0.11);
      this.dustPositions[idx] = px;
      this.dustPositions[idx + 1] = py;
      this.dustPositions[idx + 2] = pz;
    }
    this.dustPosAttr.needsUpdate = true;

    this.syncFirstPersonViewmodel(payload, dt);
    this.syncAgents(payload);
    this.syncBodies(payload);
    this.syncDroppedGuns(payload.droppedGuns);
    this.syncInstancedArrays(payload);
    this.syncUtilityAndCombatFX(payload);
    this.syncFogOfWar(payload);
    if (this.composer && !this.isSoftwareGl) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  public dispose(): void {
    this.destroyed = true;
    this.clearScheduledFrame();

    if (this.mapGroup) {
      disposeObject3D(this.mapGroup);
      this.mapGroup = null;
    }
    for (const rig of this.agentRigs.values()) {
      disposeObject3D(rig.root);
    }
    this.agentRigs.clear();
    for (const entry of this.bodyRigs) {
      disposeObject3D(entry.rig.root);
      entry.poolMesh.geometry.dispose();
      (entry.poolMesh.material as THREE.Material).dispose();
    }
    this.bodyRigs = [];
    for (const g of this.droppedGunMeshes) disposeObject3D(g.mesh);
    for (const g of this.grenadeMeshes) disposeObject3D(g.mesh);
    for (const s of this.smokeGroups) disposeObject3D(s.group);
    for (const f of this.fireGroups) disposeObject3D(f.group);
    for (const b of this.laserBeams) {
      b.line.geometry.dispose();
      (b.line.material as THREE.Material).dispose();
      b.dot.geometry.dispose();
      (b.dot.material as THREE.Material).dispose();
    }
    for (const m of this.slashMeshes) {
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
    disposeObject3D(this.c4Pack.group);
    disposeObject3D(this.viewmodel.root);

    this.skyDome.geometry.dispose();
    this.skyMat.dispose();
    if (this.skyTexture) {
      this.skyTexture.dispose();
      this.skyTexture = null;
    }

    this.bloodSplatterTex.dispose();
    this.bloodWallTex.dispose();
    this.bloodStreakTex.dispose();
    this.bloodPoolTex.dispose();
    this.scorchTex.dispose();
    this.softParticleTex.dispose();

    this.dustPoints.geometry.dispose();
    (this.dustPoints.material as THREE.Material).dispose();

    this.casingInstanced.geometry.dispose();
    (this.casingInstanced.material as THREE.Material).dispose();
    this.bloodFloorInstanced.geometry.dispose();
    (this.bloodFloorInstanced.material as THREE.Material).dispose();
    this.bloodStreakInstanced.geometry.dispose();
    (this.bloodStreakInstanced.material as THREE.Material).dispose();
    this.bloodWallInstanced.geometry.dispose();
    (this.bloodWallInstanced.material as THREE.Material).dispose();
    this.scorchInstanced.geometry.dispose();
    (this.scorchInstanced.material as THREE.Material).dispose();
    this.tracerInstanced.geometry.dispose();
    (this.tracerInstanced.material as THREE.Material).dispose();
    this.particleInstanced.geometry.dispose();
    (this.particleInstanced.material as THREE.Material).dispose();
    this.ringInstanced.geometry.dispose();
    (this.ringInstanced.material as THREE.Material).dispose();
    this.fogMesh.geometry.dispose();
    (this.fogMesh.material as THREE.Material).dispose();

    this.bloomPass?.dispose();
    this.composer?.dispose();
    this.envMap.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
