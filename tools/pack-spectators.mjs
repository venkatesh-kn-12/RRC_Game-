// Run after the Blender study. These pilot exports have no runtime imports.
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'

const cache = fileURLToPath(new URL('../artifacts/fans/', import.meta.url))
const output = fileURLToPath(new URL('../assets/spielberg-fans/', import.meta.url))
const levels = [['low',800,512], ['medium',2000,1024], ['high',4000,1024], ['ultra',8000,2048]]

function inspect(file, limit) {
  const buf = readFileSync(file)
  const end = 20 + buf.readUInt32LE(12)
  const doc = JSON.parse(buf.toString('utf8',20,end))
  const parts = doc.meshes.flatMap(mesh => mesh.primitives)
  const triangles = parts.reduce((sum,p) => sum + doc.accessors[p.indices].count / 3,0)
  // gltfpack removes unused UVs from solid-colour seams.
  const skinned = p => {
    const m = doc.materials[p.material]
    const textured = m.pbrMetallicRoughness?.baseColorTexture || m.normalTexture || m.occlusionTexture
    return p.attributes.JOINTS_0 != null && p.attributes.WEIGHTS_0 != null &&
      (!textured || p.attributes.TEXCOORD_0 != null)
  }
  if (doc.skins?.length !== 1 || doc.skins[0].joints.length !== 52 ||
      doc.animations?.length !== 1 || !parts.every(skinned) ||
      doc.nodes.some(n => n.mesh != null && n.skin !== 0)) {
    throw Error(file + ' missing animation, skin or UVs')
  }
  const [clip] = doc.animations
  const seconds = Math.max(...clip.samplers.map(s => doc.accessors[s.input].max[0]))
  if (!Number.isFinite(seconds) || seconds < 1 || clip.channels.length < 10) {
    throw Error(file + ' invalid motion ' + seconds)
  }
  if (limit) {
    for (const ext of ['EXT_meshopt_compression','KHR_texture_basisu']) {
      if (!doc.extensionsUsed?.includes(ext)) throw Error(file + ' missing ' + ext)
    }
    if (!doc.images?.length) throw Error(file + ' missing images')
    for (const image of doc.images) {
      const offset = end + 8 + (doc.bufferViews[image.bufferView].byteOffset ?? 0)
      const size = Math.max(buf.readUInt32LE(offset+20),buf.readUInt32LE(offset+24))
      if (image.mimeType !== 'image/ktx2' || !size || size > limit) {
        throw Error(file + ' invalid texture ' + size)
      }
    }
  }
  return { triangles, bytes:buf.length, seconds, materials:doc.materials.length }
}

function pack() {
  mkdirSync(output, {recursive:true})
  const report = {}
  for (const person of ['arun','imani','luca']) {
    const file = join(cache,person+'.glb')
    const original = inspect(file)
    report[person] = { original }
    for (const [level,target,limit] of levels) {
      const dest = join(output,person+'-'+level+'.glb')
      if (!process.argv.includes('--check')) {
        // gltfpack rounds separately for each material island. Leave space
        // for small islands and allow more geometric error in distant seats.
        const ratio = target * (level === 'low' ? .93 : .985) / original.triangles
        execFileSync(process.env.GLTFPACK || 'gltfpack',[
          '-i',file,'-o',dest,'-cc','-kn','-km','-vpf','-vtf','-af','30',
          '-tc','-tu','normal','-tq','3','-tj','3','-tl',String(limit),
          '-si',String(Math.min(1,ratio)),'-sa','-se',level === 'low' ? '0.15' : '0.08','-sv'
        ], { stdio:'pipe', windowsHide:true })
      }
      const info = inspect(dest,limit)
      if (Math.abs(info.seconds-original.seconds) > 0.08 || info.triangles > target ||
          info.triangles < target * .5) throw Error(dest + ' ' + JSON.stringify(info))
      report[person][level] = {target,limit,...info}
    }
  }
  writeFileSync(join(cache,'levels.json'),JSON.stringify(report,null,2)+'\n')
}

try {
  pack()
  console.log('PASS')
} catch (error) {
  console.error('FAIL',error.stderr?.toString().trim().slice(-320) || error.message)
  process.exitCode = 1
}
