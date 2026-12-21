/**
 * WebGPU 渲染器工厂
 *
 * 单独成文件是为了让 three/webgpu 只被打进真正用到它的场景（动态 import 分包），
 * 其余场景仍走 build/three.module.js 的 WebGLRenderer。
 * WebGPURenderer 在没有 navigator.gpu 的环境会自动回落到 WebGL2 后端，不会黑屏。
 */
import * as THREE from 'three/webgpu';

/**
 * 创建 WebGPURenderer 并挂到容器
 * @param {{ container: HTMLElement, params: object }} options
 * @returns {Promise<{ renderer: THREE.WebGPURenderer, maxAnisotropy: number }>}
 */
export async function createWebGPURenderer({ container, params }) {
    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);
    const cfg = params.renderer || {};

    const renderer = new THREE.WebGPURenderer({
        antialias: cfg.antialias !== false,
        alpha: true,
        forceWebGL: !!cfg.forceWebGL,
    });

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, params.quality.maxPixelRatio));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;

    container.appendChild(renderer.domElement);

    // 后端（WebGPU 适配器 / WGSL 编译环境）异步就绪，之后才能 compute / render
    await renderer.init();

    return { renderer, maxAnisotropy: 1 };
}
