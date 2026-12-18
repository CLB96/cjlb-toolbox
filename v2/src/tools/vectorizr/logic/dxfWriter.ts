// Escritor DXF: R12 como siempre (HEADER + ENTITIES) y de 2000 en adelante con la estructura completa del formato.
import { ACADVER, type DxfDocument, type DxfPolyline, type DxfVersion } from './dxfDocument'

type Add = (code: number, value: string | number) => void

const fixed = (n: number): string => n.toFixed(6)
const drawable = (doc: DxfDocument): DxfPolyline[] => doc.polylines.filter((p) => p.points.length >= 2)

function writeR12(doc: DxfDocument): string {
  const lines: string[] = []
  const add: Add = (code, value) => { lines.push(String(code), String(value)) }
  add(0, 'SECTION'); add(2, 'HEADER')
  add(9, '$ACADVER'); add(1, ACADVER.R12)
  add(0, 'ENDSEC')
  add(0, 'SECTION'); add(2, 'ENTITIES')
  for (const poly of drawable(doc)) {
    add(0, 'POLYLINE'); add(8, poly.layer); add(66, 1); add(70, poly.closed ? 1 : 0)
    for (const pt of poly.points) {
      add(0, 'VERTEX'); add(8, poly.layer)
      add(10, fixed(pt.x)); add(20, fixed(pt.y)); add(30, '0.0')
    }
    add(0, 'SEQEND')
  }
  add(0, 'ENDSEC')
  add(0, 'EOF')
  return lines.join('\n')
}

/** Reparte handles hexadecimales únicos, como pide el formato desde R2000. */
function handleCounter() {
  let n = 0x10
  return {
    next: (): string => (n++).toString(16).toUpperCase(),
    seed: (): string => n.toString(16).toUpperCase(),
  }
}

type Handle = ReturnType<typeof handleCounter>

function tableRecord(add: Add, h: Handle, kind: string, tableHandle: string, sub: string, name: string, flags = 0): void {
  add(0, kind); add(5, h.next()); add(330, tableHandle)
  add(100, 'AcDbSymbolTableRecord'); add(100, sub)
  add(2, name); add(70, flags)
}

function beginTable(add: Add, name: string, handle: string, count: number): void {
  add(0, 'TABLE'); add(2, name); add(5, handle); add(330, '0')
  add(100, 'AcDbSymbolTable'); add(70, count)
}

function writeTables(add: Add, h: Handle, layers: string[], blockRecords: { model: string; paper: string }): void {
  add(0, 'SECTION'); add(2, 'TABLES')

  const vport = h.next()
  beginTable(add, 'VPORT', vport, 1)
  tableRecord(add, h, 'VPORT', vport, 'AcDbViewportTableRecord', '*ACTIVE')
  add(10, 0); add(20, 0); add(11, 1); add(21, 1); add(12, 0); add(22, 0); add(13, 0); add(23, 0)
  add(14, 10); add(24, 10); add(15, 10); add(25, 10); add(16, 0); add(26, 0); add(36, 1)
  add(17, 0); add(27, 0); add(37, 0); add(40, 1000); add(41, 1.5); add(42, 50)
  add(0, 'ENDTAB')

  const ltype = h.next()
  beginTable(add, 'LTYPE', ltype, 3)
  for (const [name, desc] of [['ByBlock', ''], ['ByLayer', ''], ['Continuous', 'Solid line']] as const) {
    tableRecord(add, h, 'LTYPE', ltype, 'AcDbLinetypeTableRecord', name)
    add(3, desc); add(72, 65); add(73, 0); add(40, 0)
  }
  add(0, 'ENDTAB')

  const layer = h.next()
  beginTable(add, 'LAYER', layer, layers.length)
  for (const name of layers) {
    tableRecord(add, h, 'LAYER', layer, 'AcDbLayerTableRecord', name)
    add(62, 7); add(6, 'Continuous')
  }
  add(0, 'ENDTAB')

  const style = h.next()
  beginTable(add, 'STYLE', style, 1)
  tableRecord(add, h, 'STYLE', style, 'AcDbTextStyleTableRecord', 'Standard')
  add(40, 0); add(41, 1); add(50, 0); add(71, 0); add(42, 2.5); add(3, 'txt'); add(4, '')
  add(0, 'ENDTAB')

  for (const name of ['VIEW', 'UCS']) {
    beginTable(add, name, h.next(), 0)
    add(0, 'ENDTAB')
  }

  const appid = h.next()
  beginTable(add, 'APPID', appid, 1)
  tableRecord(add, h, 'APPID', appid, 'AcDbRegAppTableRecord', 'ACAD')
  add(0, 'ENDTAB')

  const dimstyle = h.next()
  beginTable(add, 'DIMSTYLE', dimstyle, 1)
  add(100, 'AcDbDimStyleTable'); add(71, 1)
  add(0, 'DIMSTYLE'); add(105, h.next()); add(330, dimstyle)
  add(100, 'AcDbSymbolTableRecord'); add(100, 'AcDbDimStyleTableRecord'); add(2, 'Standard'); add(70, 0)
  add(0, 'ENDTAB')

  const records = h.next()
  beginTable(add, 'BLOCK_RECORD', records, 2)
  for (const [name, handle] of [['*Model_Space', blockRecords.model], ['*Paper_Space', blockRecords.paper]] as const) {
    add(0, 'BLOCK_RECORD'); add(5, handle); add(330, records)
    add(100, 'AcDbSymbolTableRecord'); add(100, 'AcDbBlockTableRecord'); add(2, name); add(70, 0); add(280, 1); add(281, 0)
  }
  add(0, 'ENDTAB')
  add(0, 'ENDSEC')
}

function writeBlocks(add: Add, h: Handle, blockRecords: { model: string; paper: string }): void {
  add(0, 'SECTION'); add(2, 'BLOCKS')
  for (const [name, owner] of [['*Model_Space', blockRecords.model], ['*Paper_Space', blockRecords.paper]] as const) {
    add(0, 'BLOCK'); add(5, h.next()); add(330, owner)
    add(100, 'AcDbEntity'); add(8, '0'); add(100, 'AcDbBlockBegin')
    add(2, name); add(70, 0); add(10, 0); add(20, 0); add(30, 0); add(3, name); add(1, '')
    add(0, 'ENDBLK'); add(5, h.next()); add(330, owner)
    add(100, 'AcDbEntity'); add(8, '0'); add(100, 'AcDbBlockEnd')
  }
  add(0, 'ENDSEC')
}

function writeModern(doc: DxfDocument, version: DxfVersion): string {
  const h = handleCounter()
  const polylines = drawable(doc)
  const layers = ['0', ...new Set(polylines.map((p) => p.layer).filter((l) => l !== '0'))]
  const blockRecords = { model: h.next(), paper: h.next() }

  const body: string[] = []
  const add: Add = (code, value) => { body.push(String(code), String(value)) }

  add(0, 'SECTION'); add(2, 'CLASSES'); add(0, 'ENDSEC')
  writeTables(add, h, layers, blockRecords)
  writeBlocks(add, h, blockRecords)

  add(0, 'SECTION'); add(2, 'ENTITIES')
  for (const poly of polylines) {
    add(0, 'LWPOLYLINE'); add(5, h.next()); add(330, blockRecords.model)
    add(100, 'AcDbEntity'); add(8, poly.layer)
    add(100, 'AcDbPolyline'); add(90, poly.points.length); add(70, poly.closed ? 1 : 0); add(43, 0)
    for (const pt of poly.points) { add(10, fixed(pt.x)); add(20, fixed(pt.y)) }
  }
  add(0, 'ENDSEC')

  const root = h.next()
  const groups = h.next()
  add(0, 'SECTION'); add(2, 'OBJECTS')
  add(0, 'DICTIONARY'); add(5, root); add(330, '0'); add(100, 'AcDbDictionary'); add(281, 1); add(3, 'ACAD_GROUP'); add(350, groups)
  add(0, 'DICTIONARY'); add(5, groups); add(330, root); add(100, 'AcDbDictionary'); add(281, 1)
  add(0, 'ENDSEC')
  add(0, 'EOF')

  const head: string[] = []
  const addHead: Add = (code, value) => { head.push(String(code), String(value)) }
  addHead(0, 'SECTION'); addHead(2, 'HEADER')
  addHead(9, '$ACADVER'); addHead(1, ACADVER[version])
  addHead(9, '$HANDSEED'); addHead(5, h.seed())
  addHead(9, '$INSUNITS'); addHead(70, 4)
  addHead(9, '$DWGCODEPAGE'); addHead(3, 'ANSI_1252')
  addHead(0, 'ENDSEC')
  return [...head, ...body].join('\n')
}

/** Texto DXF del documento en la versión pedida. */
export function writeDxf(doc: DxfDocument, version: DxfVersion): string {
  return version === 'R12' ? writeR12(doc) : writeModern(doc, version)
}
