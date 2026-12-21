/**
 * SceneView —— three.js 场景封装入口
 *
 * 设计约定：
 * 1. 只做"装配与编排"，具体能力拆到 core/ 下，每个子模块只依赖原生 three 对象；
 * 2. 对外保留原生 scene / camera / renderer / controls，外部照常用 three.js 的 API；
 * 3. 加载器遵循 Loader.load(url, onLoad, onProgress, onError) 四参约定；
 * 4. 生命周期 start() / stop() / clear() 完整，事件通过 EventDispatcher 派发。
 *
 * 控制器统一使用 MapControls 原生行为。
 */
import * as THREE from 'three';
import TWEEN from 'three/examples/jsm/libs/tween.module'
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MapControls } from 'three/examples/jsm/controls/MapControls.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

import Object3DEvent from './utils/object3DEvent.js';
import { SceneTransition } from './utils/sceneTransition.js';
import { createParams } from './config.js';
import { createRenderer, createPostProcessing, resizePostProcessing, disposePostProcessing } from './core/RendererFactory.js';
import { LoaderHub } from './core/LoaderHub.js';
import { TextLayer } from './core/TextLayer.js';
import { DevTools } from './core/DevTools.js';
import { SceneSwitcher } from './core/SceneSwitcher.js';
import { FloorReflectionLayer, createFloorReflectShader } from './core/FloorReflection.js';

// 平移边界钳制用的临时向量（避免每帧分配）
const _panClampPrev = new THREE.Vector3();
const _panClampDiff = new THREE.Vector3();

// WGS84 长半轴（米），Web Mercator（EPSG:3857）球面墨卡托固定半径
const MERC_R = 6378137;

class SceneView {
    /**
     * @param {HTMLElement} container 渲染容器
     * @param {object} [options] 覆盖默认配置（支持深合并）
     */
    constructor(container, options = {}) {
        if (!container) throw new Error('[SceneView] container 不能为空');

        this.container = container;
        this.params = createParams(options);

        // 原生 three 对象（外部可直接使用 three.js API 操作）
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.controls = null;
        this.THREE = THREE; // @deprecated 建议外部自行 import * as THREE from 'three'

        // 灯光
        this.dirLight = null;
        this.ambLight = null;
        this.hemisphereLight = null;
        this.floor = null;
        this.floorReflection = null;
        this.floorReflectors = [];

        // 后期处理
        this.composer = null;
        this.postProcessing = null;
        this.bloomPass = null;
        this.vignettePass = null;
        this.filmPass = null;
        this.bokehPass = null;
        this.outputPass = null;
        this.smaaPass = null;
        this.outlinePass = null;
        this.gtaoPass = null;
        this.outlineSelectedObjects = [];

        // 文本层
        this.textLayer = null;
        this.render2dText = null;
        this.render3dText = null;

        // 交互 / 过渡
        this.objEvent = null;
        this.transition = null;
        this.sceneSwitcher = null;

        // 加载与动画
        this.loaderHub = null;
        this.mixers = [];
        this.mixerList = this.mixers;
        this.maxAnisotropy = 1;

        // 环境贴图
        this.lightEnvironment = null;
        this.nightEnvironment = null;
        this.environmentRT = null;
        this._environmentPromise = null;

        // 循环与回调
        this.clock = new THREE.Timer();
        this.animateCallback = null;
        this.resizeCallback = null;
        this.loadedCallback = null;
        this.environmentCallback = null;
        this.events = new THREE.EventDispatcher();
        this._running = false;
        this._disposed = false;
        this._animateLocks = 0;
        // 正在运行的补间链（用于 stopFly 主动打断）
        this._animChains = [];

        // 开发工具
        this.devTools = null;
        this.stats = null;
        this.gui = null;
        this.grid = null;
        this.directionalLightHelper = null;

        this.init();
    }

    // ==================== 生命周期 ====================

    /** 初始化：装配所有部件（顺序有依赖，勿随意调整） */
    init() {
        const params = this.params;
        const width = this.getContainerWidth();
        const height = this.getContainerHeight();

        // 1. 场景
        this.scene = new THREE.Scene();
        this.scene.environmentIntensity = params.environmentIntensity;
        this.scene.backgroundIntensity = params.backgroundIntensity;
        // 未启用环境贴图时用背景色兜底，避免黑屏
        if (!params.environment) this.scene.background = new THREE.Color(params.bgColor);

        // 2. 相机
        this.camera = new THREE.PerspectiveCamera(params.camera.fov, width / height, params.camera.near, params.camera.far);
        this.camera.position.set(0, 100, 0);
        this.camera.lookAt(0, 0, 0);

        // 3. 渲染器（环境贴图必须在 renderer 之后，PMREM 需要 GL 上下文）
        // WebGPU 需异步初始化，GL 专属能力（IBL/后期/过渡/地板反射）在 webgpu 模式下全部跳过
        this.isWebGPU = !!(params.renderer && params.renderer.type === 'webgpu');
        if (this.isWebGPU) {
            this.ready = this.initWebGPURenderer();
        } else {
            const { renderer, maxAnisotropy } = createRenderer({ container: this.container, params });
            this.renderer = renderer;
            this.maxAnisotropy = maxAnisotropy;
            this.ready = Promise.resolve(renderer);
        }

        // 4. 加载中心（GLB/FBX/HDR 共用一套 loader）
        this.loaderHub = new LoaderHub(params, {
            optimizeMaterials: (root) => this.optimizeMaterials(root),
        });
        this.mixers = this.loaderHub.mixers;
        this.mixerList = this.mixers;

        // 5. 环境贴图 + 灯光 + 控制器 + 文本 + 事件 + 雾 + 地板 + 后期 + 过渡
        if (!this.isWebGPU) this.loadEnvironment();
        this.initLight();
        if (!this.isWebGPU) this.initControls();
        this.initTextRender();
        this.initEvent();
        this.initFog();
        this.initFloor();
        if (!this.isWebGPU) {
            this.initFloorReflection();
            this.initPostProcessing();
            this.initTransition();
        }
        this.setDevelopmentMode(params.mode);

        this._bindResize();

        // 控制器依赖 renderer.domElement，必须等 WebGPU 后端就绪后再建
        if (this.isWebGPU) {
            this.ready.then(() => {
                this.initControls();
                this.resizeView();
            });
        }
    }

    /** 创建 WebGPU 渲染器（按需动态导入，避免把 webgpu 包打进所有场景） */
    async initWebGPURenderer() {
        const { createWebGPURenderer } = await import('./core/WebGPURendererFactory.js');
        const { renderer, maxAnisotropy } = await createWebGPURenderer({
            container: this.container,
            params: this.params,
        });
        // 初始化期间页面已卸载：直接把后端释放掉，避免野 canvas
        if (this._disposed) {
            renderer.dispose();
            return null;
        }
        this.renderer = renderer;
        this.maxAnisotropy = maxAnisotropy;
        this.events.dispatchEvent({ type: 'renderer', renderer });
        return renderer;
    }

    /** 启动渲染循环（内部使用 renderer.setAnimationLoop） */
    start() {
        if (this._running) return;
        this._running = true;
        // WebGPU 后端是异步初始化的，等就绪再挂循环
        Promise.resolve(this.ready).then(() => {
            if (!this._running || !this.renderer) return;
            this.renderer.setAnimationLoop((time) => this.animate(time));
        });
    }

    /** 暂停渲染循环 */
    stop() {
        this._running = false;
        if (this.renderer) this.renderer.setAnimationLoop(null);
    }

    // ==================== 环境与灯光 ====================

    /**
     * 加载 HDR 环境贴图（HDR → PMREM 预过滤，得到物理正确的 IBL）
     * @returns {Promise<THREE.Texture|null>}
     */
    loadEnvironment() {
        const params = this.params;
        if (!params.environment) {
            return Promise.resolve(null);
        }

        this._environmentPromise = new Promise((resolve) => {
            const pmrem = new THREE.PMREMGenerator(this.renderer);
            pmrem.compileEquirectangularShader();

            const url = (params.isNight && params.nightEnvironmentUrl)
                ? params.nightEnvironmentUrl
                : params.environmentUrl;

            this.loaderHub.loadHDR(url, (texture) => {
                this.lightEnvironment = texture;
                texture.mapping = THREE.EquirectangularReflectionMapping;

                // PMREM 预过滤：按粗糙度生成正确 mip 层级，PBR 反射才准确
                const envRT = pmrem.fromEquirectangular(texture);
                this.environmentRT = envRT;
                this.scene.environment = envRT.texture;
                this.scene.environmentIntensity = params.environmentIntensity;
                if (!params.isNight) this.scene.background = texture;

                pmrem.dispose();
                if (this.environmentCallback) this.environmentCallback(envRT.texture);
                this.events.dispatchEvent({ type: 'environment', texture: envRT.texture });
                resolve(envRT.texture);
            }, () => {
                // 备用方案：立方体天空盒
                const cubeTexture = new THREE.CubeTextureLoader().load(params.fallbackCubeUrls);
                this.lightEnvironment = cubeTexture;
                this.scene.environment = cubeTexture;
                this.scene.background = cubeTexture;

                pmrem.dispose();
                if (this.environmentCallback) this.environmentCallback(cubeTexture);
                this.events.dispatchEvent({ type: 'environment', texture: cubeTexture });
                resolve(cubeTexture);
            });
        });

        return this._environmentPromise;
    }

    /** 等待渲染器与环境贴图就绪（未加载环境时立即 resolve） */
    whenReady() {
        return Promise.resolve(this.ready).then(() => this._environmentPromise || null);
    }

    /** 初始化灯光 */
    initLight() {
        const params = this.params;
        // 夜景由外部自行布光（保持原有行为）
        if (params.isNight) return;

        if (params.ambLight.enabled) {
            this.ambLight = new THREE.AmbientLight(params.ambLight.color, params.ambLight.intensity);
            this.ambLight.name = 'amb_light';
            this.scene.add(this.ambLight);
        }

        if (params.hemiLight.enabled) {
            const hemi = params.hemiLight;
            this.hemisphereLight = new THREE.HemisphereLight(hemi.skyColor, hemi.groundColor, hemi.intensity);
            this.hemisphereLight.name = 'hemisphere_light';
            this.scene.add(this.hemisphereLight);
        }

        if (params.dirLight.enabled) {
            const shadow = params.dirLight;
            const target = shadow.target || { x: 0, y: 0, z: 0 };

            this.dirLight = new THREE.DirectionalLight(shadow.color, shadow.intensity);
            this.dirLight.name = 'dir_light';
            this.dirLight.position.set(shadow.position.x, shadow.position.y, shadow.position.z);
            this.dirLight.castShadow = shadow.castShadow;

            this.dirLight.shadow.camera.left = shadow.shadowCameraLeft;
            this.dirLight.shadow.camera.right = shadow.shadowCameraRight;
            this.dirLight.shadow.camera.top = shadow.shadowCameraTop;
            this.dirLight.shadow.camera.bottom = shadow.shadowCameraBottom;
            this.dirLight.shadow.camera.near = shadow.shadowCameraNear;
            this.dirLight.shadow.camera.far = shadow.shadowCameraFar;
            this.dirLight.shadow.mapSize.width = shadow.shadowCameraMapSize.width;
            this.dirLight.shadow.mapSize.height = shadow.shadowCameraMapSize.height;
            // 下面这些只在调用方显式传了才覆盖，避免把 undefined 写进阴影参数里
            if (shadow.normalBias !== undefined) this.dirLight.shadow.normalBias = shadow.normalBias;
            if (shadow.shadowRadius !== undefined) this.dirLight.shadow.radius = shadow.shadowRadius;
            if (shadow.bias !== undefined) this.dirLight.shadow.bias = shadow.bias;
            if (shadow.blurSamples !== undefined) this.dirLight.shadow.blurSamples = shadow.blurSamples;
            if (shadow.shadowIntensity !== undefined) this.dirLight.shadow.intensity = shadow.shadowIntensity;

            this.dirLight.target.position.set(target.x, target.y, target.z);
            this.scene.add(this.dirLight);
            this.scene.add(this.dirLight.target);

            this.renderer?.shadowMap && (this.renderer.shadowMap.needsUpdate = true);
        }
    }

    /**
     * 按 control.type 装配控制器，默认 map。
     * 两者共用同一套 OrbitControls API（target / update(delta) / dispose），
     * 差别只在默认鼠标键位：
     *   map   —— 左键平移、右键旋转（地图视角习惯，默认）
     *   orbit —— 左键旋转、右键平移（物件浏览习惯，如地球、产品模型）
     * 需要别的控制器时在这里加一个 case，其余逻辑不用动。
     * @param {THREE.Camera} [camera]
     * @returns {MapControls|OrbitControls|null}
     */
    _createControls(camera) {
        if (!this.renderer) return null;
        const cam = camera || this.camera;
        const type = String(this.params.control.type || 'map').toLowerCase();
        if (type === 'orbit') {
            return new OrbitControls(cam, this.renderer.domElement);
        }
        return new MapControls(cam, this.renderer.domElement);
    }

    /** 初始化控制器（按 control.type 装配，默认 MapControls） */
    initControls() {
        if (!this.params.control.enabled || !this.renderer) return;

        this.controls = this._createControls(this.camera);
        if (!this.controls) return;
        this._applyNativeControlSettings();
        this.controls.target.set(0, 0, 0);
        this.controls.update();
    }

    /** 把 params.control 映射到控制器原生属性（MapControls / OrbitControls 字段一致） */
    _applyNativeControlSettings() {
        const c = this.params.control;
        const controls = this.controls;
        if (!controls) return;

        controls.autoRotate = c.autoRotate;
        controls.autoRotateSpeed = c.autoRotateSpeed;
        controls.enableDamping = c.enableDamping;
        controls.dampingFactor = c.dampingFactor;
        controls.minDistance = c.minDistance;
        controls.maxDistance = c.maxDistance;
        controls.minPolarAngle = c.minPolarAngle;
        controls.maxPolarAngle = c.maxPolarAngle;
        controls.enableZoom = c.enableZoom;
        controls.enablePan = c.enablePan;
        controls.zoomSpeed = c.zoomSpeed !== undefined ? c.zoomSpeed : 1.0;
    }

    /**
     * 把平移目标点夹回 control.panLimit 围成的 xyz 盒内；
     * target 被推回的差值同步平移相机，保持视角相对偏移不变。
     * 未启用 panLimit 或某轴未给边界时，该轴不限制。
     */
    _clampPanTarget() {
        const limit = this.params.control && this.params.control.panLimit;
        if (!this.controls || !limit || !limit.enabled) {
            return;
        }

        const target = this.controls.target;
        const min = limit.min || {};
        const max = limit.max || {};
        const prev = _panClampPrev.copy(target);

        const clampAxis = (key) => {
            if (min[key] === undefined) return;
            const lo = min[key];
            const hi = max[key] === undefined ? Infinity : max[key];
            target[key] = THREE.MathUtils.clamp(target[key], lo, hi);
        };
        clampAxis('x');
        clampAxis('y');
        clampAxis('z');

        // 仅当 target 被边界推回时，把同样的差值补偿给相机位置
        const diff = _panClampDiff.subVectors(target, prev);
        if (diff.lengthSq() > 0 && this.camera) this.camera.position.add(diff);
    }

    /**
     * 用新的相机重建控制器（切场景后若换了相机调用）
     * @param {THREE.Camera} newCamera
     * @param {THREE.Vector3} [targetPoint]
     */
    updateControls(newCamera, targetPoint) {
        if (!this.params.control.enabled || !this.renderer) return;

        if (this.controls) {
            this.controls.dispose();
            this.controls = null;
        }

        this.controls = this._createControls(newCamera || this.camera);
        this._applyNativeControlSettings();

        if (targetPoint) this.controls.target.copy(targetPoint);
        else this.controls.target.set(0, 0, 0);

        this.controls.update();
    }

    // ==================== 场景部件 ====================

    /** 初始化迷雾 */
    initFog() {
        const fog = this.params.fog;
        if (!fog.enabled) return;

        const color = this.params.isNight ? 0x222222 : fog.color;
        if (fog.type === 'FogExp2') {
            this.scene.fog = new THREE.FogExp2(color, fog.density);
        } else {
            this.scene.fog = new THREE.Fog(color, fog.near, fog.far);
        }
    }

    /** 初始化地面（默认关闭，开启时受光且接收阴影） */
    initFloor() {
        const floor = this.params.floor;
        if (!floor.enabled) return;

        const geometry = new THREE.BoxGeometry(floor.width, floor.depth, floor.height);
        const material = new THREE.MeshStandardMaterial({
            color: floor.color,
            roughness: floor.roughness,
            metalness: floor.metalness,
        });
        this.floor = new THREE.Mesh(geometry, material);
        this.floor.name = floor.name || 'scene_floor';
        this.floor.position.y = -floor.depth / 2;
        this.floor.receiveShadow = floor.receiveShadow;
        this.scene.add(this.floor);
    }

    /** 初始化地板反射层管理器（此时不挂任何反射面，等模型加载完再调 add） */
    initFloorReflection() {
        if (this.floorReflection) return;
        this.floorReflection = new FloorReflectionLayer(() => this.params.floorReflection);
        // 共享同一个数组引用，外部可随时读 this.floorReflectors 排查
        this.floorReflectors = this.floorReflection.items;
    }

    /**
     * 给单块地板叠加反射层（原地板保留受光材质）
     * @param {THREE.Mesh} mesh 名称/位置由模型决定，通常就是名为"地面反射"的那块
     * @param {object} [options] 覆盖 params.floorReflection
     * @returns {Reflector|null}
     */
    addFloorReflection(mesh, options) {
        if (!this.floorReflection) this.initFloorReflection();
        return this.floorReflection.add(mesh, options);
    }

    /**
     * 给一块或多块地板叠加反射层（直接传入目标 Mesh，封装不再按名称在模型树里匹配）
     * @param {THREE.Mesh|THREE.Mesh[]} meshes 地板网格，单个或数组
     * @param {object} [options] 覆盖 params.floorReflection
     * @returns {Reflector[]}
     */
    addFloorReflections(meshes, options) {
        if (!this.floorReflection) this.initFloorReflection();
        return this.floorReflection.addList(meshes, options);
    }

    /** 移除并释放所有地板反射层（切场景/重新加载模型前可手动调） */
    removeFloorReflections() {
        if (!this.floorReflection) return;
        this.floorReflection.dispose();
        this.floorReflectors = this.floorReflection.items;
    }

    /**
     * 生成地板反射 shader（给需要自定义 Reflector 的高级用法留的入口）
     * @param {object} [options]
     * @returns {{ name: string, uniforms: object, vertexShader: string, fragmentShader: string }}
     */
    createFloorReflectShader(options) {
        return createFloorReflectShader(
            Object.assign({}, this.params.floorReflection, options || {})
        );
    }

    /** 初始化后期处理管线 */
    initPostProcessing() {
        if (!this.params.postProcessing.enabled || !this.renderer) return;

        const context = createPostProcessing({
            renderer: this.renderer,
            scene: this.scene,
            camera: this.camera,
            params: this.params,
            width: this.getContainerWidth(),
            height: this.getContainerHeight(),
        });

        this.postProcessing = context;
        this.composer = context.composer;
        this.gtaoPass = context.gtaoPass;
        this.bloomPass = context.bloomPass;
        this.smaaPass = context.smaaPass;
        this.vignettePass = context.vignettePass;
        this.filmPass = context.filmPass;
        this.bokehPass = context.bokehPass;
        this.outlinePass = context.outlinePass;
        this.outputPass = context.outputPass;
    }

    /** 初始化文本渲染层 */
    initTextRender() {
        if (this.textLayer) return;
        this.textLayer = new TextLayer(this.container);
        this.render2dText = this.textLayer.render2d;
        this.render3dText = this.textLayer.render3d;
    }

    /**
     * 创建文本
     * @param {object} options 见 TextLayer.create
     * @returns {THREE.Object3D|Promise<THREE.Mesh|null>|null}
     */
    createText(options = {}) {
        if (!this.textLayer) this.initTextRender();
        return this.textLayer.create(options);
    }

    /** 初始化物体拾取事件 */
    initEvent() {
        this.objEvent = new Object3DEvent(this.container, this.scene, this.camera, false);
    }

    /** 初始化场景过渡 */
    initTransition() {
        this.transition = new SceneTransition(this.renderer, this.composer, {
            width: this.getContainerWidth(),
            height: this.getContainerHeight(),
            duration: 1.5,
            type: 0,
        });
        this.transition.setCurrentScene(this.scene, this.camera);

        this.sceneSwitcher = new SceneSwitcher(this);
        this.sceneSwitcher.bindTransition();
    }

    // ==================== 场景切换 ====================

    /**
     * 用当前 SceneView 的资源建一个兄弟场景：背景、环境贴图直接复用，
     * 灯光按当前配置复制一份并支持覆盖，切换后仍走同一套后处理管线
     * @param {object} [opts] name / background / environment / fog / dirLight / hemiLight / ambLight
     * @returns {THREE.Scene} 新场景，灯组引用挂在 scene.userData 上
     */
    createSiblingScene(opts = {}) {
        const src = this.scene;
        const params = this.params;
        const scene = new THREE.Scene();
        scene.name = opts.name || 'sibling-scene';

        // 背景与环境贴图按引用共享，不重建 PMREM、不重新上传
        scene.background = opts.background !== undefined ? opts.background : src.background;
        scene.backgroundIntensity = src.backgroundIntensity;
        scene.backgroundBlurriness = src.backgroundBlurriness;
        scene.environment = opts.environment !== undefined ? opts.environment : src.environment;
        scene.environmentIntensity = src.environmentIntensity;

        // 雾：传 { color, near, far } / { color, density } 就新建一套，否则沿用主场景那口
        if (opts.fog) {
            const f = opts.fog;
            scene.fog = f.type === 'FogExp2'
                ? new THREE.FogExp2(f.color, f.density)
                : new THREE.Fog(f.color, f.near, f.far);
        } else {
            scene.fog = src.fog;
        }

        if (params.ambLight && params.ambLight.enabled) {
            const a = opts.ambLight || {};
            const amb = new THREE.AmbientLight(
                a.color != null ? a.color : params.ambLight.color,
                a.intensity != null ? a.intensity : params.ambLight.intensity
            );
            amb.name = 'amb_light';
            scene.add(amb);
            scene.userData.ambLight = amb;
        }

        if (params.hemiLight && params.hemiLight.enabled) {
            const h = opts.hemiLight || {};
            const hemi = new THREE.HemisphereLight(
                h.skyColor != null ? h.skyColor : params.hemiLight.skyColor,
                h.groundColor != null ? h.groundColor : params.hemiLight.groundColor,
                h.intensity != null ? h.intensity : params.hemiLight.intensity
            );
            hemi.name = 'hemisphere_light';
            scene.add(hemi);
            scene.userData.hemiLight = hemi;
        }

        if (params.dirLight && params.dirLight.enabled) {
            const d = opts.dirLight || {};
            const base = params.dirLight;
            const dir = new THREE.DirectionalLight(
                d.color != null ? d.color : base.color,
                d.intensity != null ? d.intensity : base.intensity
            );
            dir.name = 'dir_light';
            const pos = d.position || base.position;
            dir.position.set(pos.x, pos.y, pos.z);
            dir.castShadow = d.castShadow != null ? d.castShadow : base.castShadow;

            const cam = dir.shadow.camera;
            const span = d.shadowSpan;
            if (span != null) {
                cam.left = -span;
                cam.right = span;
                cam.top = span;
                cam.bottom = -span;
            } else {
                cam.left = d.shadowCameraLeft != null ? d.shadowCameraLeft : base.shadowCameraLeft;
                cam.right = d.shadowCameraRight != null ? d.shadowCameraRight : base.shadowCameraRight;
                cam.top = d.shadowCameraTop != null ? d.shadowCameraTop : base.shadowCameraTop;
                cam.bottom = d.shadowCameraBottom != null ? d.shadowCameraBottom : base.shadowCameraBottom;
            }
            cam.near = d.shadowCameraNear != null ? d.shadowCameraNear : base.shadowCameraNear;
            cam.far = d.shadowCameraFar != null ? d.shadowCameraFar : base.shadowCameraFar;
            cam.updateProjectionMatrix();

            const mapSize = d.shadowMapSize || { width: base.shadowCameraMapSize.width, height: base.shadowCameraMapSize.height };
            dir.shadow.mapSize.set(mapSize.width, mapSize.height);
            if (d.bias != null) dir.shadow.bias = d.bias;
            if (d.normalBias != null) dir.shadow.normalBias = d.normalBias;
            if (d.shadowRadius != null) dir.shadow.radius = d.shadowRadius;

            const target = d.target || { x: 0, y: 0, z: 0 };
            dir.target.position.set(target.x, target.y, target.z);
            scene.add(dir);
            scene.add(dir.target);
            scene.userData.dirLight = dir;
        }

        return scene;
    }

    /**
     * 一站式切场景：过渡 + 主引用 + pass 重绑 + GTAO + 拾取场景
     * @param {object} options 见 SceneSwitcher.switchScene
     * @returns {Promise<boolean>}
     */
    switchScene(options) {
        if (!this.sceneSwitcher) return Promise.resolve(false);
        return this.sceneSwitcher.switchScene(options);
    }

    /**
     * 兼容旧接口：仅同步 scene/camera 与相关部件（不做过渡动画）
     * @param {THREE.Scene} newScene
     * @param {THREE.Camera} newCamera
     */
    updatePostProcessingScene(newScene, newCamera) {
        if (!this.sceneSwitcher) return;
        this.sceneSwitcher.sync(newScene, newCamera);
    }

    // ==================== 渲染循环 ====================

    /** 单帧渲染（start() 会自动调用；也可外部手动驱动） */
    animate(time) {
        // Timer 必须先 update 再 getDelta，否则 delta 恒为 0
        this.clock.update(time);
        const delta = this.clock.getDelta();

        // Stats 由 DevTools 统一驱动，保留 this.stats 兼容引用
        if (this.devTools) this.devTools.update();
        else if (this.stats) this.stats.update();

        // 位移动画锁定期间跳过控制器 update，避免它每帧反推 spherical、回写朝向，
        // 与补间直接写相机位置互相覆盖造成视角抖动
        if (this.controls && this._animateLocks === 0) {
            this.controls.update(delta);
            this._clampPanTarget();
        }

        TWEEN.update(time === undefined ? performance.now() : time);

        if (this.loaderHub) this.loaderHub.updateMixers(delta);

        if (this.transition && this.transition.isTransitioning) {
            this.transition.update(performance.now());
            this.transition.preRender();
        }
        // 过渡期间关闭 AO：TransitionPass 输出不含深度/法线，AO 会算错
        // 过渡结束后按配置意图恢复，不能无条件打开 —— 现在所有 pass 都是常驻装配，
        // 配了 gtao:false 的页面照样有 gtaoPass 实例
        if (this.gtaoPass) {
            const wantAO = this.gtaoPass.userData ? this.gtaoPass.userData.enabledByConfig !== false : true;
            this.gtaoPass.enabled = wantAO && !(this.transition && this.transition.isTransitioning);
        }

        // 动态近裁面：大尺度场景拖远后深度精度会崩，按观测距离把 near 推上去
        this._syncDynamicNear();

        if (this.composer) {
            this.composer.render();
        } else if (this.renderer) {
            this.renderer.render(this.scene, this.camera);
        }

        if (this.textLayer) this.textLayer.render(this.scene, this.camera);

        if (this.animateCallback) this.animateCallback(delta);
    }

    // ==================== 尺寸 ====================

    getContainerWidth() {
        return Math.max(this.container.clientWidth, 1);
    }

    getContainerHeight() {
        return Math.max(this.container.clientHeight, 1);
    }

    /** 窗口/容器尺寸变化 */
    resizeView() {
        const width = this.getContainerWidth();
        const height = this.getContainerHeight();
        const pixelRatio = Math.min(window.devicePixelRatio, this.params.quality.maxPixelRatio);

        if (this.camera) {
            this.camera.aspect = width / height;
            this.camera.updateProjectionMatrix();
        }

        if (this.renderer) {
            this.renderer.setPixelRatio(pixelRatio);
            this.renderer.setSize(width, height);
        }

        if (this.textLayer) this.textLayer.resize(width, height);

        resizePostProcessing(this.postProcessing, width, height, pixelRatio);

        if (this.transition) this.transition.resize(width, height);

        if (this.resizeCallback) this.resizeCallback();
        if (this.objEvent) this.objEvent.resize();
    }

    /** 绑定 resize（debounce，避免拖拽窗口时 GPU 资源反复重建） */
    _bindResize() {
        this._resizeTimer = null;
        this._resizeHandler = () => {
            if (this._resizeTimer) clearTimeout(this._resizeTimer);
            this._resizeTimer = setTimeout(() => this.resizeView(), 100);
        };
        window.addEventListener('resize', this._resizeHandler);
    }

    // ==================== 加载器 ====================

    /**
     * 材质/贴图质量优化：各向异性、抖动、环境反射强度
     * @param {THREE.Object3D} root
     */
    optimizeMaterials(root) {
        if (!root) return;
        const quality = this.params.quality;

        root.traverse((child) => {
            if (!child.isMesh) return;
            const materials = Array.isArray(child.material) ? child.material : [child.material];

            for (const material of materials) {
                if (!material) continue;

                // 各向异性过滤：让倾斜视角下的贴图保持清晰（地板/墙面提升明显）
                if (quality.anisotropy && this.maxAnisotropy > 1) {
                    const keys = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'alphaMap'];
                    for (const key of keys) {
                        const texture = material[key];
                        if (texture && texture.isTexture) {
                            texture.anisotropy = this.maxAnisotropy;
                            texture.needsUpdate = true;
                        }
                    }
                }

                if (quality.dithering && 'dithering' in material) {
                    material.dithering = true;
                }

                if (material.isMeshStandardMaterial || material.isMeshPhysicalMaterial) {
                    material.envMapIntensity = quality.envMapIntensity;
                }
            }
        });
    }

    /**
     * 加载 GLB / GLTF
     * @param {string} url
     * @param {(gltf: object) => void} callback
     * @param {(xhr, progress) => void} [progressCallback]
     * @param {(error) => void} [errorCallback]
     */
    glbModelLoader(url, callback, progressCallback, errorCallback) {
        this.loaderHub.loadGLB(url, callback, progressCallback, errorCallback);
    }

    /** loadGLB 别名（与 three.js Loader 命名习惯一致） */
    loadGLB(url, onLoad, onProgress, onError) {
        this.glbModelLoader(url, onLoad, onProgress, onError);
    }

    /**
     * 加载 FBX
     * @param {string} url
     * @param {(fbx, mixer) => void} callback
     * @param {(xhr, progress) => void} [progressCallback]
     * @param {{ texturePath?: string, enableShadow?: boolean, autoPlay?: boolean }} [options]
     * @param {(error) => void} [errorCallback]
     */
    fbxModelLoader(url, callback, progressCallback, options = {}, errorCallback) {
        // 容错：第四个参数直接传函数时视为 errorCallback
        if (typeof options === 'function') {
            errorCallback = options;
            options = {};
        }
        this.loaderHub.loadFBX(url, callback, progressCallback, errorCallback, options);
    }

    /** loadFBX 别名 */
    loadFBX(url, onLoad, onProgress, onError, options) {
        this.fbxModelLoader(url, onLoad, onProgress, options, onError);
    }

    // ==================== 位移动画 ====================

    /**
     * 物体位移/旋转动画（支持多段关键帧链）
     * @param {object} target 被修改的对象（Vector3 / Euler 等）
     * @param {object|object[]} positions 单点或多段关键点
     * @param {number} [duration] 每段时长（毫秒），不传则按距离估算
     * @param {(target: object) => void} [onUpdate] 每帧回调
     * @param {(t: number) => number} [easing] 缓动函数，默认线性匀速；传 TWEEN.Easing.Cubic.Out 等可做出车/急停手感
     * @returns {Promise<void>}
     */
    async thingAnimate(target, positions, duration, onUpdate, easing) {
        const points = Array.isArray(positions) ? positions : [positions];
        const ease = typeof easing === 'function' ? easing : TWEEN.Easing.Linear.None;

        this._animateLocks += 1;
        if (this.controls) this.controls.enabled = false;

        // 被补间的是相机位置时，飞行期间手动维持朝向对准目标点（控制器 update 已跳过）
        const cameraRef = this.camera;
        const isCameraPos = !!(cameraRef && target === cameraRef.position);
        const lookTarget = this.controls ? this.controls.target : null;

        try {
            await new Promise((resolve) => {
                let previous = null;
                const chain = { target, tweens: [], resolve, finished: false };
                if (!this._animChains) this._animChains = [];
                this._animChains.push(chain);
                for (const point of points) {
                    const segmentDuration = this._resolveDuration(target, point, duration);
                    const tween = new TWEEN.Tween(target)
                        .to(point, segmentDuration)
                        .easing(ease);
                    chain.tweens.push(tween);

                    tween.onUpdate(() => {
                        if (typeof onUpdate === 'function') onUpdate(target);
                        if (isCameraPos && lookTarget && cameraRef) cameraRef.lookAt(lookTarget);
                    });
                    if (previous) previous.chain(tween);
                    else tween.start();

                    previous = tween;
                }
                const finish = () => {
                    if (chain.finished) return;
                    chain.finished = true;
                    const idx = this._animChains ? this._animChains.indexOf(chain) : -1;
                    if (idx > -1) this._animChains.splice(idx, 1);
                    resolve();
                };
                if (previous) previous.onComplete(finish);
                else finish();
            });
        } finally {
            this._animateLocks = Math.max(0, this._animateLocks - 1);
            if (this.controls) {
                // 落地后先让控制器按最终相机位置重建内部状态，再放开交互
                this.controls.update();
                if (this._animateLocks === 0) this.controls.enabled = true;
            }
        }
    }

    /**
     * 主动打断正在运行的补间链
     * @param {object} [target] 只打断该对象上的补间（如 camera.position）；不传则全部打断
     * @returns {number} 被打断的链数
     */
    stopFly(target) {
        const list = this._animChains || [];
        let stopped = 0;
        for (let i = list.length - 1; i >= 0; i--) {
            const chain = list[i];
            if (target && chain.target !== target) continue;
            chain.tweens.forEach((tw) => { try { tw.stop(); } catch (e) { /* 忽略已结束的 tween */ } });
            if (chain.finished) continue;
            chain.finished = true;
            list.splice(i, 1);
            chain.resolve();
            stopped++;
        }
        return stopped;
    }

    /**
     * 切换渲染相机（漫游 / 跟随视角用）
     * 不能只写 this.camera：开了后处理时渲染走 composer 里的 RenderPass，
     * 它构造时就把旧相机存了下来，不一起换的话画面永远停在旧机位
     * @param {THREE.Camera} cam
     */
    setCamera(cam) {
        if (!cam) return;
        this.camera = cam;
        const pp = this.postProcessing;
        if (pp) {
            if (pp.renderPass) pp.renderPass.camera = cam;
            if (pp.gtaoPass) pp.gtaoPass.camera = cam;
        }
    }

    /**
     * 动态近裁面：near = clamp(相机到 controls.target 的距离 × ratio, min, max)。
     * 大场景（地球、星空）拖远以后 near 固定 0.05 会让深度缓冲只剩几百米精度，
     * 地球本体/云壳/经纬网互相抢像素；跟着距离走就始终能分出层差。
     * 变化幅度小于 threshold 时不重算投影矩阵，正常拖拽几秒才重算一次，开销可忽略。
     * 由 camera.dynamicNear.enabled 控制，默认关闭。
     */
    _syncDynamicNear() {
        const cfg = this.params.camera && this.params.camera.dynamicNear;
        if (!cfg || !cfg.enabled || !this.camera) return;
        const aim = this.controls && this.controls.target ? this.controls.target : null;
        if (!aim) return;
        const d = this.camera.position.distanceTo(aim);
        const near = THREE.MathUtils.clamp(d * cfg.ratio, cfg.min, cfg.max);
        if (this._dynNear > 0 && Math.abs(near - this._dynNear) / near < cfg.threshold) return;
        this._dynNear = near;
        this.setCameraClip(near);
    }

    /**
     * 动态改相机的近/远裁面（近裁面随观察距离调整时用）。
     * near 越大深度精度越好，但近处物体会被裁掉；far 要盖住场景最远的壳（天穹/星空）。
     * 改完必须重算投影矩阵，这里一并处理。
     * @param {number} [near] 近裁面，不传则保持当前值
     * @param {number} [far] 远裁面，不传则保持当前值
     */
    setCameraClip(near, far) {
        if (!this.camera) return;
        if (typeof near === 'number' && near > 0) this.camera.near = near;
        if (typeof far === 'number' && far > 0) this.camera.far = far;
        this.camera.updateProjectionMatrix();
    }

    /**
     * flyTo 别名（相机或物体飞行，easing 不传则线性匀速）
     * @param {object} target 被补间对象，通常是 camera.position
     * @param {object|object[]} positions 单点或多段关键点
     * @param {number} [duration] 每段时长（毫秒），不传按距离估算
     * @param {(target: object) => void} [onUpdate] 每帧回调
     * @param {(t: number) => number} [easing] 缓动函数，如 TWEEN.Easing.Cubic.Out
     */
    flyTo(target, positions, duration, onUpdate, easing) {
        return this.thingAnimate(target, positions, duration, onUpdate, easing);
    }

    /**
     * 按距离估算时长：每单位 250ms，夹在 1500~2500ms
     * @returns {number}
     */
    _resolveDuration(start, end, duration) {
        if (duration) return duration;
        const from = new THREE.Vector3(start.x, start.y, start.z);
        const to = new THREE.Vector3(end.x, end.y, end.z);
        return THREE.MathUtils.clamp(Math.floor(from.distanceTo(to)) * 250, 1500, 2500);
    }

    /**
     * 生成一个按距离换算时长的 Tween
     * @returns {TWEEN.Tween}
     */
    getTweenBySpeed(start, end, duration) {
        const segmentDuration = this._resolveDuration(start, end, duration);
        return new TWEEN.Tween(start, true).to(end, segmentDuration).easing(TWEEN.Easing.Linear.None);
    }

    // ==================== 描边 ====================

    /** 设置描边对象 */
    setOutlineObjects(objects) {
        if (!this.outlinePass) return;
        this.outlineSelectedObjects = Array.isArray(objects) ? objects : [objects];
        this.outlinePass.selectedObjects = this.outlineSelectedObjects;
    }

    /** 清除描边 */
    clearOutline() {
        if (!this.outlinePass) return;
        this.outlineSelectedObjects = [];
        this.outlinePass.selectedObjects = [];
    }

    // ==================== 地理投影（Web Mercator / EPSG:3857） ====================

    /**
     * 经纬度 → 墨卡托米制坐标
     * @param {number} lng 经度
     * @param {number} lat 纬度
     * @returns {{ x: number, y: number }}
     */
    projectMercator(lng, lat) {
        const lngRad = (lng * Math.PI) / 180;
        const latRad = (lat * Math.PI) / 180;
        return {
            x: MERC_R * lngRad,
            y: MERC_R * Math.log(Math.tan(Math.PI / 4 + latRad / 2)),
        };
    }

    /**
     * 经纬度 → 相对投影中心的场景平面坐标（x/y 同系数保形）
     * @param {number} lng 经度
     * @param {number} lat 纬度
     * @returns {{ x: number, y: number }}
     */
    projectPlane(lng, lat) {
        const [centerLng, centerLat] = this.params.geo.center;
        const scale = this.params.geo.worldScale;
        const p = this.projectMercator(lng, lat);
        const o = this.projectMercator(centerLng, centerLat);
        return { x: (p.x - o.x) * scale, y: (p.y - o.y) * scale };
    }

    /**
     * 沿点列生成一条"有宽度的平面线"（ribbon 带状面）
     *
     * 线几何（Line / LineSegments）在 WebGL 里宽度永远只能是 1px，想要看得见的路带、边界光带、
     * 扫描光，都得把它做成面。这里沿中心线在水平面内做法线偏移，直接生成一条躺在地面上的三角带：
     * - 带宽是**世界单位**（跟着场景缩放），不是屏幕像素；
     * - UV 的 u 取**累计弧长占比**（不是顶点序号），贴流动光时能保证沿线匀速，不会被密集顶点挤成一坨；
     * - 带子法线朝 +Y（正面朝上），适合俯视地图。
     *
     * @param {Array<THREE.Vector3|{x:number,y:number}>} points 中心线点列，至少 2 个点；
     *        传 Vector3 时取 x / z，传平面点 {x,y} 时把 y 当作 z 用
     * @param {number} width 带宽，世界单位（如 0.3 表示总宽 0.3，不是像素）
     * @param {boolean} [closed=false] 是否闭合：true 时首尾自动相接（首尾重复的点会先去重），
     *        适合城市边界、环线这类绕一圈的轮廓；false 为开放折线
     * @param {number|null} [y=0] 带子所在高度：给数字表示整条带压在同一高度（贴地用，建议 0.02 防 z-fighting）；
     *        给 null 表示沿用每个点自身的 y，跟随三维轨迹起伏（楼层里画巡更路线就用这种）
     * @returns {THREE.BufferGeometry|null} 带状几何；点数不足时返回 null
     */
    ribbonGeometry(points, width, closed = false, y = 0) {
        const list = Array.isArray(points) ? points : [];
        if (list.length < 2) return null;

        const is3D = (p) => typeof p.z === 'number';
        const getX = (p) => (typeof p.x === 'number' ? p.x : 0);
        const getZ = (p) => (typeof p.z === 'number' ? p.z : (typeof p.y === 'number' ? p.y : 0));
        const getY = (p) => (is3D(p) && typeof p.y === 'number' ? p.y : 0);
        const fixedY = typeof y === 'number' && !Number.isNaN(y) ? y : null;
        const almostSame = (a, b) => Math.hypot(getX(a) - getX(b), getZ(a) - getZ(b)) < 1e-6;

        let n = list.length;
        // 闭合环的首尾一般是同一个点，先去重，最后由收口行补回来
        if (closed && n > 2 && almostSame(list[0], list[n - 1])) n -= 1;
        if (n < 2) return null;

        const half = width * 0.5;
        const rows = closed ? n + 1 : n;
        const positions = new Float32Array(rows * 6);   // 每个点两个顶点（中心线两侧各一个）
        const uvs = new Float32Array(rows * 4);
        const indices = [];

        // 各段长度与总长，用来算 u
        const segLength = [];
        let total = 0;
        const segCount = closed ? n : n - 1;
        for (let i = 0; i < segCount; i++) {
            const a = list[i];
            const b = list[(i + 1) % n];
            const d = Math.hypot(getX(b) - getX(a), getZ(b) - getZ(a));
            segLength.push(d);
            total += d;
        }
        if (total <= 0) return null;

        let acc = 0;
        for (let i = 0; i < n; i++) {
            const p = list[i];
            // 端点用相邻点兜一下，中间点用前后点求切线
            const prev = list[closed ? (i - 1 + n) % n : Math.max(0, i - 1)];
            const next = list[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
            const tx = getX(next) - getX(prev);
            const tz = getZ(next) - getZ(prev);
            const len = Math.hypot(tx, tz) || 1;
            // 水平面内垂直于切线的法线
            const nx = -tz / len;
            const nz = tx / len;
            positions.set([getX(p) + nx * half, fixedY === null ? getY(p) : fixedY, getZ(p) + nz * half], i * 6);
            positions.set([getX(p) - nx * half, fixedY === null ? getY(p) : fixedY, getZ(p) - nz * half], i * 6 + 3);
            const u = acc / total;
            uvs.set([u, 0, u, 1], i * 4);
            acc += segLength[i] || 0;
        }

        if (closed) {
            // 收口行：位置和法线照抄第 0 行，只把 u 拉到 1；
            // 否则最后一格的 u 会从 ~0.99 插值回 0，贴流光时接缝处会断一截
            for (let c = 0; c < 6; c++) positions[n * 6 + c] = positions[c];
            uvs.set([1, 0, 1, 1], n * 4);
        }

        // 相邻两列拼成四边形，绕序保证法线朝 +Y
        for (let i = 0; i < (closed ? n : n - 1); i++) {
            const a = i * 2;
            indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
        }

        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
        geo.setIndex(indices);
        geo.computeVertexNormals();
        return geo;
    }

    /**
     * 球面扁带：沿经纬度环在球面上生成一条有宽度的三角带
     *
     * 球面边界、经纬网用 Line 画永远只有 1px，想要看得见就得做成面。这里对每个中心点
     * 沿球面切向的侧向法线偏移 ±width/2，再把顶点归一化回球面，保证带宽处处一致；
     * uv.x 取**累计弧长占比**（流光沿线匀速，不会被密集顶点挤成一坨），uv.y 是横向 0/1。
     *
     * @param {Array<[number, number]>} ring 经纬度点列 [lng, lat]
     * @param {number} radius 球半径
     * @param {number} width 带宽，世界单位
     * @param {boolean} [closed=true] 是否闭合环（首尾自动相接）
     * @returns {THREE.BufferGeometry|null} 点数不足或带宽非法时返回 null
     */
    sphereRibbonGeometry(ring, radius, width, closed = true, maxSeg = 0.35) {
        const list = Array.isArray(ring) ? ring : [];
        if (list.length < 2 || !(width > 0)) return null;

        const toVec = ([lng, lat]) => {
            const phi = ((90 - lat) * Math.PI) / 180;
            const theta = ((90 + lng) * Math.PI) / 180;
            return new THREE.Vector3().setFromSpherical(new THREE.Spherical(radius, phi, theta));
        };

        // 闭合环的首尾一般是同一个点，先去重，最后由收口行补回
        const base = list.slice();
        if (closed && base.length > 2 && toVec(base[0]).distanceTo(toVec(base[base.length - 1])) < 1e-6) base.pop();
        if (base.length < 2) return null;

        // 重采样：球面两点之间是弦，段太长时带子会一段段切进球体、看着像断裂
        const dense = [];
        const segCount = closed ? base.length : base.length - 1;
        for (let i = 0; i < segCount; i++) {
            const a = base[i];
            const b = base[(i + 1) % base.length];
            let dlng = b[0] - a[0];
            if (dlng > 180) dlng -= 360;
            if (dlng < -180) dlng += 360;
            const steps = Math.max(1, Math.ceil(toVec(a).distanceTo(toVec(b)) / Math.max(maxSeg, 1e-3)));
            for (let k = 0; k < steps; k++) {
                const t = k / steps;
                dense.push([a[0] + dlng * t, a[1] + (b[1] - a[1]) * t]);
            }
        }
        if (!closed) dense.push(base[base.length - 1]);

        const n = dense.length;
        if (n < 2) return null;
        const pts = [];
        for (let i = 0; i < n; i++) pts.push(toVec(dense[i]));

        const segLength = [];
        let total = 0;
        for (let i = 0; i < (closed ? n : n - 1); i++) {
            const d = pts[i].distanceTo(pts[(i + 1) % n]);
            segLength.push(d);
            total += d;
        }
        if (total <= 0) return null;

        const half = width * 0.5;
        const rows = closed ? n + 1 : n;
        const positions = new Float32Array(rows * 6);
        const uvs = new Float32Array(rows * 4);
        const indices = [];

        let acc = 0;
        for (let i = 0; i < n; i++) {
            const p = pts[i];
            const prev = pts[closed ? (i - 1 + n) % n : Math.max(0, i - 1)];
            const next = pts[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
            const normal = p.clone().normalize();
            // 切线：前后点差向量投到切平面
            const tangent = next.clone().sub(prev);
            tangent.sub(normal.clone().multiplyScalar(tangent.dot(normal)));
            if (tangent.lengthSq() < 1e-12) tangent.set(0, 1, 0).cross(normal);
            tangent.normalize();
            // 侧向：切平面内垂直于切线，两端各自回到球面上
            const side = new THREE.Vector3().crossVectors(normal, tangent).normalize().multiplyScalar(half);
            const pa = p.clone().add(side).normalize().multiplyScalar(radius);
            const pb = p.clone().sub(side).normalize().multiplyScalar(radius);
            positions.set([pa.x, pa.y, pa.z], i * 6);
            positions.set([pb.x, pb.y, pb.z], i * 6 + 3);
            const u = acc / total;
            uvs.set([u, 0, u, 1], i * 4);
            acc += segLength[i] || 0;
        }

        if (closed) {
            // 收口行照抄第 0 行，只把 u 拉到 1，避免流光在接缝处断一截
            for (let c = 0; c < 6; c++) positions[n * 6 + c] = positions[c];
            uvs.set([1, 0, 1, 1], n * 4);
        }

        for (let i = 0; i < (closed ? n : n - 1); i++) {
            const a = i * 2;
            indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
        }

        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
        geo.setIndex(indices);
        geo.computeVertexNormals();
        return geo;
    }

    /**
     * 经纬度 → 场景三维坐标（世界 z 取负平面 y）
     * @param {number} lng 经度
     * @param {number} lat 纬度
     * @param {number} [height=5.5] 离地高度
     * @returns {THREE.Vector3}
     */
    projectToScene(lng, lat, height = 5.5) {
        const { x, y } = this.projectPlane(lng, lat);
        return new THREE.Vector3(x, height, -y);
    }

    /**
     * GCJ-02（高德/腾讯火星坐标）→ WGS84（OSM / Esri 底图坐标系）
     *
     * 高德、腾讯、百度（BD09 除外）POI 给的都是 GCJ-02，而本组件底图按 WGS84 投影；
     * 长沙一带两者固定差 东约 540m / 南约 380m，不换算的话整条线路会压在城市东南侧。
     *
     * @param {number} lng GCJ-02 经度
     * @param {number} lat GCJ-02 纬度
     * @returns {[number, number]} [lng, lat] WGS84 经纬度
     */
    gcj02ToWgs84(lng, lat) {
        const PI = Math.PI;
        const A = 6378245.0;
        const EE = 0.00669342162296594323;
        const tLat = (x, y) => {
            let r = -100 + 2 * x + 3 * y + 0.2 * y * y + 0.1 * x * y + 0.2 * Math.sqrt(Math.abs(x));
            r += ((20 * Math.sin(6 * x * PI) + 20 * Math.sin(2 * x * PI)) * 2) / 3;
            r += ((20 * Math.sin(y * PI) + 40 * Math.sin((y / 3) * PI)) * 2) / 3;
            r += ((160 * Math.sin((y / 12) * PI) + 320 * Math.sin((y * PI) / 30)) * 2) / 3;
            return r;
        };
        const tLon = (x, y) => {
            let r = 300 + x + 2 * y + 0.1 * x * x + 0.1 * x * y + 0.1 * Math.sqrt(Math.abs(x));
            r += ((20 * Math.sin(6 * x * PI) + 20 * Math.sin(2 * x * PI)) * 2) / 3;
            r += ((20 * Math.sin(x * PI) + 40 * Math.sin((x / 3) * PI)) * 2) / 3;
            r += ((150 * Math.sin((x / 12) * PI) + 300 * Math.sin((x / 30) * PI)) * 2) / 3;
            return r;
        };
        // WGS84 → GCJ-02 的正算（内部用）
        const wgs2gcj = (lon, lt) => {
            let dLat = tLat(lon - 105, lt - 35);
            let dLon = tLon(lon - 105, lt - 35);
            const rad = (lt / 180) * PI;
            let magic = Math.sin(rad);
            magic = 1 - EE * magic * magic;
            const sqrtMagic = Math.sqrt(magic);
            dLat = (dLat * 180) / (((A * (1 - EE)) / (magic * sqrtMagic)) * PI);
            dLon = (dLon * 180) / ((A / sqrtMagic) * Math.cos(rad) * PI);
            return [lon + dLon, lt + dLat];
        };
        // 反解：迭代 3 次即收敛到厘米级
        let wl = lng;
        let wa = lat;
        for (let i = 0; i < 3; i++) {
            const [gl, ga] = wgs2gcj(wl, wa);
            wl -= gl - lng;
            wa -= ga - lat;
        }
        return [wl, wa];
    }

    // ==================== 导出 ====================

    /** 模型居中（y 取包围盒底部） */
    setCenter(model) {
        const box = new THREE.Box3().setFromObject(model);
        const center = box.getCenter(new THREE.Vector3());
        center.y = box.min.y;
        model.position.sub(center);
    }

    /**
     * 导出前预处理：克隆 + 强制三角化 + 关闭线框
     * @param {THREE.Object3D} root
     * @returns {{ object: THREE.Object3D, cleanup: () => void }}
     */
    _prepareForExport(root) {
        const clone = root.clone(true);
        const createdGeometries = [];
        const clonedMaterials = [];

        clone.traverse((child) => {
            if (!child.isMesh) return;

            if (child.geometry) {
                // indexed → non-indexed → 合并重复顶点，确保是标准 TRIANGLES
                let processed = child.geometry;
                if (processed.index) processed = processed.toNonIndexed();
                processed = mergeVertices(processed);
                processed.computeVertexNormals();
                child.geometry = processed;
                createdGeometries.push(processed);
            }

            if (child.material) {
                // 克隆材质再改 wireframe，避免污染原场景材质
                if (Array.isArray(child.material)) {
                    child.material = child.material.map((material) => {
                        const next = material.clone();
                        next.wireframe = false;
                        clonedMaterials.push(next);
                        return next;
                    });
                } else {
                    child.material = child.material.clone();
                    child.material.wireframe = false;
                    clonedMaterials.push(child.material);
                }
            }
        });

        const cleanup = () => {
            for (const geometry of createdGeometries) geometry.dispose();
            for (const material of clonedMaterials) material.dispose();
        };

        return { object: clone, cleanup };
    }

    /**
     * 导出指定模型
     * @param {THREE.Object3D} object
     * @param {'gltf'|'glb'} [format]
     * @param {string} [fileName]
     */
    exportModel(object, format = 'gltf', fileName = 'model') {
        if (!object) {
            console.warn('exportModel: 未指定导出对象');
            return;
        }

        const exporter = new GLTFExporter();
        const { object: preparedObject, cleanup } = this._prepareForExport(object);
        const options = {
            binary: format === 'glb',
            animations: true,
            framesPerSecond: 30,
            includeCustomProperties: true,
        };

        exporter.parse(
            preparedObject,
            (result) => {
                cleanup();

                const ext = format === 'glb' ? 'glb' : 'gltf';
                const mimeType = format === 'glb' ? 'model/gltf-binary' : 'model/gltf+json';
                const blob = new Blob(
                    [format === 'glb' ? result : JSON.stringify(result)],
                    { type: mimeType }
                );
                this._downloadBlob(blob, `${fileName}.${ext}`);
                console.log(`导出成功: ${fileName}.${ext}`);
            },
            (error) => {
                cleanup();
                console.error('导出失败:', error);
            },
            options
        );
    }

    /** exportGLTF 别名 */
    exportGLTF(object, format, fileName) {
        this.exportModel(object, format, fileName);
    }

    /** 导出整个场景 */
    exportScene(format = 'gltf', fileName = 'scene') {
        this.exportModel(this.scene, format, fileName);
    }

    /** 按名称查找并导出 */
    exportModelByName(name, format = 'gltf', fileName) {
        const target = this.scene.getObjectByName(name);
        if (!target) {
            console.warn(`exportModelByName: 未找到名为 "${name}" 的对象`);
            return;
        }
        this.exportModel(target, format, fileName || name);
    }

    /** 下载 Blob */
    _downloadBlob(blob, fileName) {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    }

    // ==================== 开发工具 ====================

    /**
     * 开发模式
     * @param {''|'development'|{stats?:boolean,gui?:boolean,helper?:boolean,grid?:boolean}} mode
     */
    setDevelopmentMode(mode) {
        if (!mode) return;
        if (!this.devTools) this.devTools = new DevTools(this);

        if (mode === 'development' || mode === true) {
            this.initStats();
            this.initGUI();
            this.initHelper();
            this.initGrid(1000, 100);
            return;
        }
        if (typeof mode === 'object') {
            if (mode.stats) this.initStats();
            if (mode.gui) this.initGUI();
            if (mode.helper) this.initHelper();
            if (mode.grid) this.initGrid(20, 40);
        }
    }

    initStats() {
        if (!this.devTools) this.devTools = new DevTools(this);
        this.devTools.initStats();
        this.stats = this.devTools.stats;
    }

    initGUI() {
        if (!this.devTools) this.devTools = new DevTools(this);
        this.devTools.initGUI();
        this.gui = this.devTools.gui;
    }

    initHelper() {
        if (!this.devTools) this.devTools = new DevTools(this);
        this.devTools.initHelper();
        this.directionalLightHelper = this.devTools.directionalLightHelper;
    }

    initGrid(size, divisions) {
        if (!this.devTools) this.devTools = new DevTools(this);
        this.devTools.initGrid(size, divisions);
        this.grid = this.devTools.grid;
    }

    /** 给模型加材质面板 */
    addGuiMesh(mesh) {
        if (!this.devTools) return;
        this.devTools.addGuiMesh(mesh);
    }

    // ==================== 事件 ====================

    /** three.js 风格事件订阅 */
    addEventListener(type, listener) {
        this.events.addEventListener(type, listener);
        return this;
    }

    removeEventListener(type, listener) {
        this.events.removeEventListener(type, listener);
        return this;
    }

    dispatchEvent(event) {
        this.events.dispatchEvent(event);
        return this;
    }

    // ==================== 销毁 ====================

    /** 清理场景与所有 GPU 资源 */
    clear() {
        this.stop();
        this._disposed = true;

        if (this._resizeTimer) {
            clearTimeout(this._resizeTimer);
            this._resizeTimer = null;
        }
        if (this._resizeHandler) {
            window.removeEventListener('resize', this._resizeHandler);
            this._resizeHandler = null;
        }

        if (this.devTools) {
            this.devTools.dispose();
            this.devTools = null;
        }
        this.stats = null;
        this.gui = null;
        this.grid = null;
        this.directionalLightHelper = null;

        if (this.objEvent) {
            if (typeof this.objEvent.dispose === 'function') this.objEvent.dispose();
            else this.objEvent.clear();
            this.objEvent = null;
        }

        if (this.transition) {
            this.transition.dispose();
            this.transition = null;
        }
        this.sceneSwitcher = null;

        // 地板反射层（内部持有 WebGLRenderTarget，必须在场景遍历释放前处理）
        if (this.floorReflection) {
            this.floorReflection.dispose();
            this.floorReflection = null;
        }
        this.floorReflectors = [];

        // 场景内的几何体与材质
        if (this.scene) {
            this.scene.traverse((child) => {
                if (!child.isMesh) return;
                if (child.geometry) child.geometry.dispose();
                if (child.material) {
                    if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
                    else child.material.dispose();
                }
            });
            this.scene.clear();
        }

        // 环境贴图与 PMREM 渲染目标
        if (this.environmentRT) {
            this.environmentRT.dispose();
            this.environmentRT = null;
        }
        if (this.lightEnvironment && typeof this.lightEnvironment.dispose === 'function') {
            this.lightEnvironment.dispose();
        }
        this.lightEnvironment = null;
        this.nightEnvironment = null;
        this._environmentPromise = null;

        // 后期处理
        disposePostProcessing(this.postProcessing);
        this.postProcessing = null;
        this.composer = null;
        this.gtaoPass = null;
        this.bloomPass = null;
        this.smaaPass = null;
        this.vignettePass = null;
        this.filmPass = null;
        this.bokehPass = null;
        this.outlinePass = null;
        this.outputPass = null;
        this.outlineSelectedObjects = [];

        // 控制器
        if (this.controls) {
            this.controls.dispose();
            this.controls = null;
        }

        // 文本层
        if (this.textLayer) {
            this.textLayer.dispose();
            this.textLayer = null;
        }
        this.render2dText = null;
        this.render3dText = null;

        // 加载中心
        if (this.loaderHub) {
            this.loaderHub.dispose();
            this.loaderHub = null;
        }
        this.mixers = [];
        this.mixerList = this.mixers;

        // 渲染器
        if (this.renderer) {
            this.renderer.dispose();
            if (this.renderer.domElement && this.renderer.domElement.parentNode) {
                this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
            }
            this.renderer = null;
        }

        this.scene = null;
        this.camera = null;
        this.dirLight = null;
        this.ambLight = null;
        this.hemisphereLight = null;
        this.floor = null;
        this.animateCallback = null;
        this.resizeCallback = null;
        this.loadedCallback = null;
        this.environmentCallback = null;
        this.events = null;
    }

    /** dispose 别名 */
    dispose() {
        this.clear();
    }
}

export default SceneView;

