// clipper-lib no trae tipos: solo lo que usa offset.ts.
declare module 'clipper-lib' {
  interface IntPoint {
    X: number
    Y: number
  }
  class ClipperOffset {
    constructor(miterLimit?: number, arcTolerance?: number)
    AddPath(path: IntPoint[], joinType: number, endType: number): void
    Execute(solution: IntPoint[][], delta: number): void
  }
  const ClipperLib: {
    ClipperOffset: typeof ClipperOffset
    JoinType: { jtSquare: number; jtRound: number; jtMiter: number }
    EndType: { etClosedPolygon: number }
    Clipper: {
      Orientation(path: IntPoint[]): boolean
    }
  }
  export default ClipperLib
}
