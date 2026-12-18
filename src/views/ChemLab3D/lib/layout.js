import { V } from './chemUtils'

export const COLS = 10
export const ROWS = 5
export const CELL = { w: 0.3, h: 0.245, d: 0.22 }
export const SHELF_T = 0.024
export const CAB = { w: COLS * CELL.w + 0.12, h: ROWS * CELL.h + 0.12 }
export const CAB_Y = 1.95
export const CAB_Z = -0.72

export const BENCH = { w: 3.4, d: 0.78, h: 0.88, z: -0.55 }
export const BENCH_TOP_T = 0.04
export const BENCH_Y = BENCH.h + BENCH_TOP_T

export const RG_CAB = { w: 0.92, h: 1.12, d: 0.26, x: 3.455, y: 1.62, z: -0.43, rows: 5, cols: 6 }

export const ROOM = { minX: -3.6, maxX: 3.6, minZ: -1.1, maxZ: 4.1, h: 3.6 }

export const CAMERA_HOME = {
  position: [-0.38, 1.86, 3.32],
  target: [0.05, 1.36, -0.24],
  fov: 62,
}

export function cellPos(col, row) {
  return V(
    -CAB.w / 2 + CELL.w * (col + 0.5) + 0.012,
    CAB_Y + CAB.h / 2 - CELL.h * (row + 1),
    CAB_Z + 0.01,
  )
}
