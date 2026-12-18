// Per-page copy, grouped by page name; keys mirror t('xxx.yyy') in the views
export default {
  chemLab3d: {
    loadingModel: 'Loading apparatus models {n}/{total}',
    title: '3D Chemistry Lab',
    subtitle: 'Cabinet → bench → reactions',
    searchApparatus: 'Search apparatus: flask / condenser / stand',
    searchPlaceholder: 'Search apparatus / reagents…',
    resetView: 'Reset view',
    walkHint: 'WASD / arrow keys to move; drag empty space to look',
    touchHint: 'Use the left pad to move; drag the right side to look',
    webglUnsupported: 'WebGL2 is not supported in this browser. Please open the 3D lab in your system browser.',
    moveForward: 'Move forward',
    moveBack: 'Move backward',
    moveLeft: 'Move left',
    moveRight: 'Move right',
    remove: 'Remove from bench',
    cancel: 'Clear selection',
    reagentTitle: 'Reagent shelf',
    reagentDesc: 'Drag onto a vessel — beakers, tubes and flasks hold the most',
    searchReagent: 'Search reagent: HCl / litmus / zinc',
    noReagent: 'No matching reagent',
    catAll: 'All',
    selectedOne: 'Selected {a}',
    dropOut: 'Drop it on the bench to keep it',
    dropped: 'Placed on bench: {name}',
    broken: '{name} shattered after a hard fall',
    notVessel: '{name} is not a vessel, nothing can be poured in',
    full: 'Already full — pour something out first',
    added: 'Added {rg} into {name}',
    dragTip: 'Drag {name} onto a vessel',
    missVessel: 'Missed the vessel — drop it on a beaker, tube or flask'
  },
  sceneLoading: {
    title: 'Loading scene',
    status: 'Preparing render resources'
  },
  threeScene: {
    loadingTitle: 'Loading scene assets',
    loadingStatus: 'Loading models and textures · Precompiling scene'
  },
  carScene: {
    loadingTitle: 'Loading car model',
    loadingStatus: 'Loading assets · Calibrating paint and lighting',
    body: 'Body',
    background: 'Backdrop',
    driveStart: 'Start driving',
    driveStop: 'Stop driving',
    colors: {
      lavaRed: 'Lava Red',
      pearlWhite: 'Pearl White',
      obsidian: 'Obsidian Black',
      silver: 'Metallic Silver',
      spaceGray: 'Space Gray',
      glacierBlue: 'Glacier Blue',
      sapphire: 'Sapphire',
      emerald: 'Emerald',
      lemon: 'Lemon Yellow',
      orange: 'Vivid Orange',
      titanium: 'Titanium',
      neonCyan: 'Neon Cyan'
    },
    bgColors: {
      coolBlue: 'Cool Blue',
      deepGray: 'Deep Gray'
    }
  },
  fxFloor: {
    title: 'Floor Shader Trio',
    collapse: 'Collapse notes',
    expand: 'Expand notes',
    docSub:
      'One transparent plane and one <code>ShaderMaterial</code> produce three floor effects from distance fields. Switching modes only changes <code>uMode</code>; grid, band and colors are uniforms.',
    docPoint1:
      '<b>Hex distance field</b>: two <code>mod</code> calls find the nearest cell center, <code>hexDist</code> draws the cell edges, and <code>fwidth</code> keeps lines about one pixel wide at any depth.',
    docPoint2:
      '<b>Band from radius</b>: the hex sweep is a ring, the scan band is a straight strip; both cut with <code>smoothstep</code> and boost with an HDR multiplier.',
    docPoint3:
      '<b>Additive blending</b>: light is added over a dark base rather than painting translucent color, so fog only fades alpha instead of washing the distance out.',
    docPoint4:
      '<b>World space</b>: the distance field uses world xz from <code>position</code>, so moving or rotating the plane does not drag the texture along.',
    uniformTitle: 'Shader uniforms',
    speed: 'Speed',
    hexSize: 'Hex edge',
    lineWidth: 'Line width',
    honeyOpacity: 'Hex opacity',
    bandWidth: 'Sweep width',
    gridColor: 'Grid color',
    bandColor: 'Band color',
    bloomTitle: 'Post · Bloom pass',
    bloomHint:
      'Turning this off is the same as setting <code>UnrealBloomPass.enabled</code> to false: the scene falls back to SMAA plus vignette with no bloom.',
    strength: 'Strength',
    radius: 'Radius',
    threshold: 'Threshold',
    codeHint: 'Full JS source, copy into a project and run; values follow the sliders above',
    promptHint: 'Describes how this shader is written, ready to feed to an AI for reuse',
    tabs: { param: 'Params', glsl: 'Shader code', prompt: 'AI prompt' },
    modes: {
      hex: {
        title: 'Hex Sweep',
        en: 'Hex Sweep',
        tip: 'A hex distance field draws cell edges while a radial band pushes outward from the center, widening and brightening lines as it passes.'
      },
      radar: {
        title: 'Radar Rings',
        en: 'Radar Rings',
        tip: 'Concentric rings expand every 26 units; a sawtooth phase gives each crest a tail while grid lines dim into the background.'
      },
      scan: {
        title: 'Scan Band',
        en: 'Scan Band',
        tip: 'A straight band sweeps back and forth along X, lifting grid lines inside it with HDR so it reads like a searchlight over the floor.'
      }
    }
  },
  fxBuilding: {
    title: 'Facade Gradient · Wavefront Reveal',
    docSub:
      'A whole city block is merged into one mesh with a single <code>ShaderMaterial</code>. On entry the buildings are revealed once from nothing, then the persistent sweep and rising glow take over without looping.',
    docPoint1:
      '<b>Per-building height normalization</b>: the vertex shader uses <code>aBuildH</code> to squeeze <code>position.y</code> into 0–1 so short and tall blocks share the same gradient ratio.',
    docPoint2:
      '<b>One-shot reveal</b>: <code>uReveal</code> travels from 0 to 1 only, alpha outside the radius goes to zero; at 1 it sets <code>uWaveOn = 0</code> and stays fully visible.',
    docPoint3:
      '<b>Sweep + rise</b>: the sweep is a bright ring in world XZ that lights only faces pointing at it via world normals; the rise is a Gaussian band along each building’s own height.',
    docPoint4:
      '<b>Single draw call</b>: geometry is merged on the CPU, each building only adds a few attributes, so thousands of blocks still hold their frame rate.',
    gradTitle: 'Gradient & shape',
    gradPow: 'Gradient curve',
    topEdge: 'Rooftop rim',
    heightScale: 'Height scale',
    bottomColor: 'Base color',
    topColor: 'Top color',
    waveTitle: 'Wavefront reveal (once)',
    replay: 'Replay',
    waveHint: 'Plays once on entry; press Replay to watch it again. It will not loop by itself.',
    revealDur: 'Reveal duration',
    waveBand: 'Wave softness',
    waveGlow: 'Wave glow',
    waveColor: 'Wave color',
    sweepTitle: 'Sweep + rising glow',
    sweepSpeed: 'Sweep speed',
    sweepWidth: 'Sweep width',
    sweepIntensity: 'Sweep intensity',
    sweepColor: 'Sweep color',
    riseSpeed: 'Rise speed',
    riseWidth: 'Band width',
    riseIntensity: 'Glow intensity',
    riseColor: 'Glow color',
    bloomTitle: 'Post · Bloom pass',
    bloomHint:
      'Turning this off is <code>UnrealBloomPass.enabled = false</code>; the bright edges of the wavefront and glow become noticeably harder.',
    strength: 'Strength',
    radius: 'Radius',
    threshold: 'Threshold',
    codeHint: 'Full JS source, copy into a project and run; values follow the sliders above',
    promptHint: 'Describes how this shader is written, ready to feed to an AI for reuse',
    tabs: { param: 'Params', glsl: 'Shader code', prompt: 'AI prompt' }
  },
  mapThree: {
    loadingTitle: 'Loading park scene',
    loadingStatus: 'Loading model assets · placing markers and effects',
    types: { plant: 'Water plant', quality: 'Water treatment plant', pump: 'Pump station' },
    areas: {
      baoan: "Bao'an",
      guangming: 'Guangming',
      longhua: 'Longhua',
      longgang: 'Longgang',
      pingshan: 'Pingshan',
      dapeng: 'Dapeng New District',
      nanshan: 'Nanshan',
      futian: 'Futian',
      luohu: 'Luohu',
      yantian: 'Yantian'
    },
    metrics: {
      supply: 'Supply today',
      turbidity: 'Outlet turbidity',
      chlorine: 'Residual chlorine',
      ph: 'pH value',
      treated: 'Treated today',
      cod: 'Effluent COD',
      ammonia: 'Effluent ammonia',
      outflow: 'Effluent flow',
      current: 'Running current',
      pressure: 'Outlet pressure',
      lifted: 'Cumulative lifted',
      status: 'Equipment status',
      normal: 'Normal'
    }
  },
  earthScene: {
    tabIn: 'Inbound',
    tabOut: 'Outbound',
    colNo: 'Flight',
    colFrom: 'From',
    colTo: 'To',
    colDepart: 'Depart',
    colArrive: 'Arrive',
    empty: 'No flights',
    themes: {
      'cyan-green': 'Ice cyan green',
      'cyan-blue': 'Ice cyan blue',
      purple: 'Tech purple',
      amber: 'Amber orange'
    }
  },
  acsThree: {
    toDay: 'Switch to day',
    toNight: 'Switch to night',
    dayMode: 'Day mode',
    nightMode: 'Night mode',
    playTrack: 'Play track',
    stopTrack: 'Stop track',
    startRoam: 'Start roaming',
    stopRoam: 'Stop roaming',
    overview: 'Top view',
    room: 'Room {room}',
    rfid: 'Room {room} RFID reader',
    loadingTitle: 'Access Control Digital Twin',
    loadingStatus: 'Loading access-control scene assets'
  },
  cityMap: {
    loadingTitle: 'Loading Changsha city model',
    loadingStatus: 'Loading tile basemap · building blocks and metro lines',
    headerTitle: "Changsha's Top 10 Attractions",
    headerSub: 'Popularity rank · real thumbnails · grade/score/ticket · converging flight lines',
    darkBg: 'Dark basemap',
    satBg: 'Satellite basemap',
    score: 'Score {n}',
    comments: '{n} reviews',
    features: 'Highlights',
    plays: 'Things to do',
    foods: 'Food picks',
    addr: 'Address: {addr}',
    metroTitle: 'Metro lines'
  },
  assetThree: {
    fullscreen: 'Fullscreen',
    exitFullscreen: 'Exit fullscreen',
    pathTool: 'Path tool',
    pathTip: 'Left click to pick points, drag to orbit the camera',
    pathCount: '{n} points picked',
    undo: 'Undo',
    clear: 'Clear',
    hideLine: 'Hide line',
    showLine: 'Show line',
    exportJson: 'Export JSON',
    loadingTitle: 'Asset Management',
    loadingText: 'Loading models',
    loadFail: 'Failed to load the scene',
    pathEmpty: 'No points picked yet',
    pathExported: '{n} points exported, JSON printed to the console',
    hud: {
      title: 'Office Asset Digital Twin',
      subtitle: 'ASSET DIGITAL TWIN · 19F',
      live: 'Live',
      assets: 'Total assets',
      piece: 'pcs',
      idle: 'Idle assets',
      occupancy: 'In service',
      occupancyNote: 'in use / total',
      byType: 'By asset type',
      byRegion: 'Assets by area',
      regionRank: 'Area ranking',
      online: 'Online',
      regionUnit: 'Areas'
    }
  },
  assetList: {
    searchPlaceholder: 'Search code / name / user',
    code: 'Asset code',
    user: 'User',
    empty: 'No assets in this area',
    emptySearch: 'No matching assets'
  },
  rocketScene: {
    title: 'Shenzhou Spacecraft · Launch Vehicle',
    sub: 'Stage breakdown · ignition and liftoff · exhaust plume',
    tagStage1: 'Core stage 1',
    tagBoosters: '4 boosters',
    tagFairing: 'Fairing',
    tagTower: 'Launch escape tower',
    altitude: 'Altitude',
    overview: 'Globe',
    overviewOn: 'Globe view',
    sound: '🔊 Sound',
    muted: '🔇 Muted',
    scaleTitle: 'Scale',
    earthDia: 'Earth diameter',
    sceneUnit: 'Scene unit',
    rocketLen: 'Rocket length',
    scaleRatio: 'Scale ratio',
    times: '219k×',
    scaleNote: 'Earth is modeled at true 1:1 scale; the rocket is enlarged so you can see it.',
    launchCenter: 'Launch center',
    ignite: 'Ignite',
    reset: 'Reset',
    hintOverview: 'Globe: drag to orbit the polar axis · wheel to zoom · pitch is clamped so you cannot flip over the South Pole · camera changes fly.',
    hintClose: 'Close-up: drag to orbit the rocket · wheel to zoom · the camera tracks the flight after ignition; press Reset or Globe to return.',
    timelineErr: 'Timeline: {msg}',
    markers: {
      liftoff: 'Liftoff',
      tower: 'Escape tower',
      booster: 'Boosters',
      stage1: 'Stage 1',
      fairing: 'Fairing',
      seco: 'SECO',
      orbit: 'Orbit'
    },
    stages: {
      idle: 'Awaiting launch',
      ignite: 'Ignition · building thrust',
      flight1: 'First-stage flight',
      flightAlt: 'Liftoff · first-stage flight · {alt} km',
      afterTower: 'After escape tower jettison',
      towerSep: 'Escape tower jettison · {alt} km',
      afterBooster: 'After booster separation',
      boosterSep: 'Booster separation · {alt} km',
      afterStage1: 'After stage-1 separation · second-stage ignition',
      stage1Sep: 'Stage-1 separation · second-stage ignition · {alt} km',
      afterFairing: 'After fairing jettison · second-stage flight',
      fairingSep: 'Fairing jettison · {alt} km',
      seco: 'Second-stage cutoff',
      sepOrbit: 'Spacecraft separation · in orbit at {a} km (later raised to {b} km)',
      sepDeploy: 'Spacecraft separation · deploying solar arrays',
      onOrbit: 'In orbit',
      onOrbitDeploy: 'In orbit · solar arrays deployed'
    }
  }
}