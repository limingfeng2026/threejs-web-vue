import views from './views'

export default {
  common: {
    appName: 'Three.js Showcase',
    search: 'Search projects / tags',
    about: 'About',
    themeToDark: 'Switch to dark',
    themeToLight: 'Switch to light',
    language: 'Change language',
    back: 'Back',
    copy: 'Copy',
    copied: 'Copied',
    collapse: 'Collapse notes',
    expand: 'Expand notes'
  },
  nav: {
    all: 'All scenes',
    threeScene: '3D Scene',
    carScene: 'Car Demo',
    mapThree: 'Water Map',
    earthScene: 'Earth Screen',
    cityMap: 'Changsha POIs',
    acsThree: 'Access Twin',
    about: 'About',
    warehouse: 'Warehouse',
    monitor: 'Devices',
    alarm: 'Alarms',
    setting: 'Settings'
  },
  categories: {
    scene: { title: 'Scene & Model', en: 'Scene & Model', desc: 'Scene building, GLB/OBJ loading, materials, lighting and camera control' },
    library: { title: 'Model Library', en: 'Model Library', desc: 'External model intake and size reduction: Draco for geometry, WebP for textures. Same triangles, a tenth of the bytes' },
    geo: { title: 'Geo & Data', en: 'Geo & Data', desc: 'Mercator projection, lat/lng conversion, markers and fly lines' },
    fx: { title: 'Shader & Particles', en: 'Shader & Particles', desc: 'Distance fields, sweeps, particles and post effects, one case per effect' }
  },
  projects: {
    threeScene: {
      title: 'Smart Warehouse 3D',
      desc: 'Warehouse park visualization: model loading, indoor/outdoor scene switching, floor reflection and post-processing.',
    },
    carScene: {
      title: 'Car Material Demo',
      desc: 'PBR sports car: clear-coat body, polished wheels, transmissive glass and wheel spin animation.',
    },
    mapThree: {
      title: 'Shenzhen Water 3D Map',
      desc: 'Terrain plus GeoJSON parcel outlines, marker halos and region labels.',
    },
    cityMap: {
      title: 'Changsha City POIs',
      desc: 'Five Changsha POIs placed by Web Mercator projection, linked by converging fly lines.',
    },
    earthScene: {
      title: 'Earth Dashboard',
      desc: 'Double-shell globe: atmosphere glow, city light pillars, fly lines and satellite tracks.',
    },
    acsThree: {
      title: 'Access Control 3D',
      desc: 'Office GLB with access-device labels, card-swipe door animation and multi-view switching.',
    },
    assetThree: {
      title: 'Office Asset 3D',
      desc: 'Twin towers outside, then fly into the 19th floor: GLB towers, satellite ground, context massing, region hotspots and asset list.',
    },
    rocketScene: {
      title: 'Rocket Launch · Earth Orbit',
      desc: 'Long March 2F stage breakdown, ignition and stage separation, 1:1 Earth and live rumble.',
    },
    fxFloor: {
      title: 'Shader · Hex Sweep',
      desc: 'Hexagonal floor sweep, radar ripples and a linear scan band: three distance-field takes on one floor material.',
    },
    fxBuilding: {
      title: 'Shader · Facade Wavefront',
      desc: 'A whole block merged into one mesh: height-based gradient with buildings revealed from the center.',
    },
    inkLandscape: {
      title: 'Autumn River Sketch',
      desc: 'A light-ochre ink landscape: receding mountains fade layer by layer, the river is left largely blank, and the near bank holds white walls, dark tiles and a red-leaved autumn tree with a canopied boat.',
    },
    inkOrange: {
      title: 'Orange Isle in Ink',
      desc: 'An ink landscape modelled from a satellite view of the Xiang River: an S-curved channel, a long narrow isle, Yuelu ridges on the west bank, and a far gorge dissolving into mist.',
    },
    modelLibrary: {
      title: 'Model Library · Showcase',
      desc: 'Twenty million triangles delivered in 6MB: Draco for geometry, WebP for textures, not a single detail dropped, auto-framed with a slow turntable.',
    },
    chemLab: {
      title: '3D Chemistry Lab',
      desc: 'A Blender-built lab with draggable apparatus, gravity, shattering, particle flames and reagent reactions.',
    },
    boids: {
      title: 'Emergence · Boid Flock',
      desc: '8,192 particles simulated entirely in a WebGPU compute shader, obeying only alignment, cohesion and separation: no leader, yet the flock swirls and splits on its own.',
    },
    chemo: {
      title: 'Stigmergy · Ant Trails',
      desc: '4,096 ants that never see each other react only to pheromone on the ground: carriers reinforce the trail, searchers follow it. No global plan, yet main highways emerge by themselves.',
    },
    clusters: {
      title: 'Emergence · Threshold Clustering',
      desc: 'Each particle does one thing: push when too close, pull a little when a bit farther, ignore the rest. Nobody orders a queue, yet hex lattices and bands appear.'
    },
    automata: {
      title: 'Emergence · Excitable Waves',
      desc: '16k cells only talk to four neighbours and need a rest before firing again. Target waves, spirals and colliding pairs all grow on their own.'
    },
    slime: {
      title: 'Emergence · Physarum Roads',
      desc: '9,000 particles only smell three directions ahead. Trunk roads get trampled thicker while detours fade away — with no map at all.'
    }
  },
  tags: {
    sceneBuild: 'Scene Building',
    glbModel: 'GLB Loading',
    modelLoad: 'Model Loading',
    warehouse: 'Smart Warehouse',
    pbr: 'PBR Material',
    shaderColor: 'Shader Recolor',
    material: 'Material',
    lighting: 'Lighting',
    accessTwin: 'Access Twin',
    asset: 'Asset Management',
    trackDemo: 'Track Demo',
    gradeSplit: 'Stage Separation',
    flame: 'Exhaust Flame',
    map: 'Map',
    geoJson: 'GeoJSON',
    latLng: 'Lat/Lng Math',
    mercator: 'Mercator',
    mapTiles: 'Map Tiles',
    marker: 'Markers',
    flyLine: 'Fly Lines',
    globe: 'Sphere Earth',
    lightPillar: 'Light Pillars',
    earth: 'Earth',
    floorSweep: 'Floor Sweep',
    hexGrid: 'Hex Grid',
    ripple: 'Ripple',
    scanBand: 'Scan Band',
    distanceField: 'Distance Field',
    gradient: 'Facade Gradient',
    wavefront: 'Wavefront Reveal',
    emergent: 'Emergent Behaviour',
    inkArt: 'Ink landscape',
    modelLibrary: 'Model Library',
    particle: 'Particle System'
  },
  projectList: {
    title: 'All Scenes',
    subtitle: 'Showing {count} scenes grouped by Three.js category; click a card to open it in a new tab.',
    empty: 'No scene matches “{kw}”. Try another keyword.',
    enter: 'Open →'
  },
  categoryMenu: {
    tip: '{count} scenes and counting'
  },
  about: {
    heroTitle: 'Three.js Showcase',
    heroSub:
      'A set of 3D scenes built with Vue 3 and the native Three.js API: warehouse park, car materials, water map, spherical earth, city POIs, access-control twin, rocket… and more are on the way. Below is what this stack actually uses and what each part is responsible for.',
    stack: [
      {
        title: 'Framework & UI',
        items: [
          {
            name: 'Vue 3.5 · Composition API',
            desc: 'Every page uses <script setup> with ref / computed / watch; logic is split into functional blocks instead of mixed Options API code.'
          },
          {
            name: 'Element Plus 2.14 + icons',
            desc: 'Cards, menus, drawers and tags come from Element Plus; theme colors, radii and spacing are driven by SCSS and CSS variables rather than overriding component internals.'
          },
          {
            name: 'Vue Router 4 · hash mode',
            desc: 'GitHub Pages has no SPA fallback, so refreshing /city-map would 404; every route therefore uses #/ hashes. Scene pages carry a scene meta flag for full-screen rendering and hiding the header.'
          }
        ]
      },
      {
        title: '3D Rendering',
        items: [
          {
            name: 'Three.js r187 (native API)',
            desc: 'Geometry, PBR materials, shaders and post passes are built directly on three.js without any wrapper library, pinned at 0.187.'
          },
          {
            name: 'SceneView (in-project wrapper)',
            desc: 'One place for renderer, scene switching, post pipeline, floor reflection, text layer and lat/lng projection; all seven scenes share this entry and pages may not create their own renderer or render loop.'
          },
          {
            name: 'Post-processing chain',
            desc: 'EffectComposer chains Render → GTAO → Bloom → SMAA → Vignette → Film → Bokeh → Outline → Output; the GTAO radius is in world units and tuned per scene scale.'
          },
          {
            name: 'GLSL shaders and procedural assets',
            desc: 'Exhaust plume, atmospheric glow with Fresnel rim, sky dome, asphalt and cloud sprites are all shaders; rocket markings, flags and cloud textures are drawn on canvas without external images.'
          },
          {
            name: 'Models and interaction',
            desc: 'GLTF / GLB / OBJ loading with Draco support, TWEEN camera and value tweens, OrbitControls, raycast picking with outline highlight and CSS2D labels.'
          }
        ]
      },
      {
        title: 'Engineering & Performance',
        items: [
          {
            name: 'Vite 8',
            desc: 'On-demand dev compilation and HMR; build:pages uses --base=/threejs-web-vue/ to produce a sub-path bundle that ships straight to GitHub Pages.'
          },
          {
            name: 'Layered SCSS',
            desc: 'Variables, themes (light/dark) and component styles live in separate files; scoped styles plus :deep handle Element Plus internals without global leakage.'
          },
          {
            name: 'Performance trade-offs',
            desc: 'Pixel ratio capped at 2, shadow maps tiered per scene, GTAO disabled to save VRAM, near plane adapted for depth precision at distance, sprites replacing cross quads to cut draw calls.'
          },
          {
            name: 'Web Audio synthesis',
            desc: 'Ignition rumble and flame roar are synthesized live from oscillators and noise, attenuated by viewing distance, with zero audio files loaded.'
          }
        ]
      }
    ]
  },
  ...views
}
