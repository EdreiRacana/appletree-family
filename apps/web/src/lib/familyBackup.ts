'use client'

import { supabase } from './supabase'
import type { Member, Relationship } from './types'

// "Descargar todo": arma en el navegador un ZIP con el árbol, las historias,
// las fotos de los álbumes y las fotos de perfil de la familia. Las fotos se
// bajan de su URL pública; si alguna falla, se sigue y se anota en LEEME.txt.

export interface BackupStory {
  id: string
  title: string
  description: string | null
  imageUrl: string | null
  author: string | null
  createdAt: string
}
export interface BackupAlbum {
  id: string
  name: string
  photos: Array<{ id: string, url: string, caption: string | null, uploadedBy: string | null }>
}
export interface BackupData {
  familyName: string
  members: Member[]
  relationships: Relationship[]
  stories: BackupStory[]
  albums: BackupAlbum[]
}
export interface BackupProgress {
  step: 'datos' | 'fotos' | 'poster' | 'zip'
  done: number
  total: number
}

// ── Lectura desde Supabase ─────────────────────────────────────────────
type Row = Record<string, unknown>
const s = (v: unknown) => (v == null ? null : String(v))

export async function loadBackupData(treeId: string, familyName: string, members: Member[]): Promise<BackupData> {
  const [rels, acts, albs, phs] = await Promise.all([
    supabase.from('relationships').select('*').eq('tree_id', treeId),
    supabase.from('activities').select('*').eq('tree_id', treeId).order('created_at', { ascending: true }),
    supabase.from('albums').select('*').eq('tree_id', treeId).order('created_at', { ascending: true }),
    supabase.from('photos').select('*').eq('tree_id', treeId).order('created_at', { ascending: true }),
  ])
  const firstErr = rels.error || acts.error || albs.error || phs.error
  if (firstErr) throw firstErr

  const byId = new Map(members.map(m => [m.id, m]))
  const relationships: Relationship[] = ((rels.data as Row[]) || []).map(r => ({
    id: String(r.id), treeId, member1Id: String(r.member1_id), member2Id: String(r.member2_id),
    relationship: r.relationship as Relationship['relationship'], isActive: r.is_active !== false,
  }))
  const stories: BackupStory[] = ((acts.data as Row[]) || [])
    .filter(a => !String(a.description ?? '').includes('[EVDATE:'))   // eventos, no historias
    .map(a => {
      const actor = byId.get(String(a.actor_member_id ?? ''))
      return {
        id: String(a.id),
        title: s(a.title) || 'Historia familiar',
        description: (s(a.description) || '').replace(/\[EV[A-Z]+:[^\]]*\]/g, '').trim() || null,
        imageUrl: s(a.image_url),
        author: actor ? fullName(actor) : null,
        createdAt: String(a.created_at ?? ''),
      }
    })
  const photos = (phs.data as Row[]) || []
  const albums: BackupAlbum[] = ((albs.data as Row[]) || []).map(al => ({
    id: String(al.id),
    name: s(al.name) || 'Álbum',
    photos: photos.filter(p => p.album_id === al.id && p.url).map(p => ({
      id: String(p.id), url: String(p.url), caption: s(p.caption), uploadedBy: s(p.uploaded_by_name),
    })),
  }))
  return { familyName, members, relationships, stories, albums }
}

// ── Utilidades ─────────────────────────────────────────────────────────
const fullName = (m: Member) => [m.firstName, m.lastName].filter(Boolean).join(' ').trim() || 'Sin nombre'

// Nombre de archivo seguro (sin acentos raros ni símbolos prohibidos en Windows).
export function safeName(name: string, max = 60): string {
  const clean = (name || '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[\\/:*?"<>|#%{}~&]+/g, ' ')
    .replace(/[^\x20-\x7E]+/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\.+$/, '')
  return (clean || 'sin-nombre').slice(0, max).trim().replace(/ /g, '-')
}

// Evita dos archivos con el mismo nombre dentro de una carpeta.
function uniquer() {
  const used = new Set<string>()
  return (base: string, ext: string) => {
    let name = `${base}${ext}`, i = 2
    while (used.has(name.toLowerCase())) name = `${base}-${i++}${ext}`
    used.add(name.toLowerCase())
    return name
  }
}

const today = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const fmtDate = (iso: string | null | undefined) => {
  if (!iso) return ''
  const d = new Date(iso.length === 10 ? `${iso}T12:00:00` : iso)
  return isNaN(d.getTime()) ? iso : d.toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' })
}

export function backupFileName(familyName: string) {
  const base = safeName(familyName.replace(/^familia\s+/i, ''), 40)
  return `Familia-${base}-${today()}.zip`
}

function extFrom(url: string, type: string | null): string {
  const t = (type || '').toLowerCase()
  if (t.includes('png')) return '.png'
  if (t.includes('webp')) return '.webp'
  if (t.includes('gif')) return '.gif'
  if (t.includes('heic')) return '.heic'
  if (t.includes('jpeg') || t.includes('jpg')) return '.jpg'
  const m = url.split('?')[0].match(/\.(jpe?g|png|webp|gif|heic)$/i)
  return m ? `.${m[1].toLowerCase().replace('jpeg', 'jpg')}` : '.jpg'
}

const csvCell = (v: unknown) => {
  const t = v == null ? '' : String(v)
  return /[",\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t
}

const REL_ES: Record<string, string> = {
  parent: 'padre/madre', child: 'hijo/hija', spouse: 'pareja', sibling: 'hermano/hermana',
  grandparent: 'abuelo/abuela', grandchild: 'nieto/nieta', uncle_aunt: 'tío/tía', nephew_niece: 'sobrino/sobrina',
  cousin: 'primo/prima', step_parent: 'padrastro/madrastra', step_child: 'hijastro/hijastra',
  adoptive_parent: 'padre/madre adoptivo', adopted_child: 'hijo/hija adoptivo', other: 'otro',
}

// ── Construcción del ZIP ───────────────────────────────────────────────
export async function buildFamilyBackup(
  data: BackupData,
  onProgress: (p: BackupProgress) => void,
  opts: { poster?: boolean, signal?: AbortSignal } = {},
): Promise<{ blob: Blob, fileName: string, failed: string[], photoCount: number }> {
  const { zipSync, strToU8 } = await import('fflate')
  const files: Record<string, Uint8Array | [Uint8Array, { level: 0 }]> = {}
  const enc = new TextEncoder()
  const txt = (t: string) => enc.encode('﻿' + t.replace(/\r?\n/g, '\r\n'))   // acentos y saltos de línea que Windows entiende
  const failed: string[] = []
  const byId = new Map(data.members.map(m => [m.id, m]))

  // 1) Árbol en JSON y CSV
  const persons = data.members.map(m => ({
    id: m.id,
    nombre: m.firstName || '',
    apellidos: m.lastName || '',
    apellido_de_soltera: m.maidenName || null,
    apodo: m.nickname || null,
    sexo: m.gender === 'male' ? 'hombre' : m.gender === 'female' ? 'mujer' : m.gender ? 'otro' : null,
    nacimiento: m.dateOfBirth || null,
    fallecimiento: m.dateOfDeath || null,
    lugar_de_nacimiento: m.birthPlace || null,
    ocupacion: m.occupation || null,
    biografia: m.biography || null,
    padres: (m.parents || []).map(id => byId.get(id)).filter((p): p is Member => !!p).map(fullName),
    parejas: (m.spouses || []).map(id => byId.get(id)).filter((p): p is Member => !!p).map(fullName),
    foto_de_perfil: m.avatarUrl || null,
  }))
  const relaciones = data.relationships.map(r => ({
    persona_1: byId.get(r.member1Id) ? fullName(byId.get(r.member1Id)!) : r.member1Id,
    relacion: REL_ES[r.relationship] || r.relationship,
    persona_2: byId.get(r.member2Id) ? fullName(byId.get(r.member2Id)!) : r.member2Id,
    activa: r.isActive,
  }))
  files['arbol.json'] = strToU8(JSON.stringify({
    familia: data.familyName,
    generado: new Date().toISOString(),
    personas: persons,
    relaciones,
  }, null, 2))

  const head = ['Nombre', 'Apellidos', 'Nacimiento', 'Fallecimiento', 'Lugar de nacimiento', 'Ocupación', 'Padres']
  const rows = data.members.map(m => [
    m.firstName, m.lastName, m.dateOfBirth, m.dateOfDeath, m.birthPlace, m.occupation,
    (m.parents || []).map(id => byId.get(id)).filter((p): p is Member => !!p).map(fullName).join(' y '),
  ])
  files['familiares.csv'] = enc.encode('﻿' + [head, ...rows].map(r => r.map(csvCell).join(',')).join('\r\n'))

  // 2) Lista de descargas (fotos de historias, álbumes y perfiles)
  type Job = { url: string, folder: string, base: string, label: string, onDone?: (name: string) => void }
  const jobs: Job[] = []

  const storyNames = uniquer()
  const storyTexts: Array<{ base: string, story: BackupStory, photo: string | null }> = []
  for (const st of data.stories) {
    const base = storyNames(safeName(st.title, 50), '').replace(/\.$/, '')
    const entry = { base, story: st, photo: null as string | null }
    storyTexts.push(entry)
    if (st.imageUrl) jobs.push({ url: st.imageUrl, folder: 'historias/', base, label: `foto de la historia "${st.title}"`, onDone: n => { entry.photo = n } })
  }

  const albumNames = uniquer()
  for (const al of data.albums) {
    const folder = `fotos/${albumNames(safeName(al.name, 50), '')}/`
    al.photos.forEach((p, i) => {
      const base = p.caption ? `${String(i + 1).padStart(3, '0')}-${safeName(p.caption, 40)}` : `foto-${String(i + 1).padStart(3, '0')}`
      jobs.push({ url: p.url, folder, base, label: `foto ${i + 1} del álbum "${al.name}"` })
    })
  }

  const profileNames = uniquer()
  for (const m of data.members) {
    if (!m.avatarUrl) continue
    jobs.push({ url: m.avatarUrl, folder: 'fichas/', base: profileNames(safeName(fullName(m), 50), ''), label: `foto de perfil de ${fullName(m)}` })
  }

  // 3) Descargar, de 4 en 4
  const total = jobs.length
  let done = 0
  onProgress({ step: 'fotos', done, total })
  const used = new Set<string>()
  const runJob = async (j: Job) => {
    try {
      if (opts.signal?.aborted) throw new Error('cancelado')
      const res = await fetch(j.url, { signal: opts.signal })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const buf = new Uint8Array(await res.arrayBuffer())
      if (!buf.length) throw new Error('vacía')
      const ext = extFrom(j.url, res.headers.get('content-type'))
      let name = `${j.folder}${j.base}${ext}`, n = 2
      while (used.has(name.toLowerCase())) name = `${j.folder}${j.base}-${n++}${ext}`
      used.add(name.toLowerCase())
      files[name] = [buf, { level: 0 }]   // las fotos ya vienen comprimidas
      j.onDone?.(name.slice(j.folder.length))
    } catch {
      if (opts.signal?.aborted) throw new DOMException('Cancelado', 'AbortError')
      failed.push(`${j.label} (${j.url})`)
    } finally {
      done++
      onProgress({ step: 'fotos', done, total })
    }
  }
  let next = 0
  await Promise.all(Array.from({ length: Math.min(4, jobs.length) }, async () => {
    while (next < jobs.length) await runJob(jobs[next++])
  }))
  if (opts.signal?.aborted) throw new DOMException('Cancelado', 'AbortError')

  // 4) Historias en texto
  for (const { base, story, photo } of storyTexts) {
    files[`historias/${base}.txt`] = txt([
      story.title,
      '='.repeat(Math.min(60, story.title.length || 10)),
      `Fecha: ${fmtDate(story.createdAt)}`,
      `Autor: ${story.author || 'Un familiar'}`,
      photo ? `Foto: ${photo}` : '',
      '',
      story.description || '(sin texto)',
      '',
    ].filter((l, i) => l !== '' || i > 4).join('\n'))
  }

  // 5) Póster tamaño carta (opcional)
  let posterOk = false
  if (opts.poster && data.members.length) {
    onProgress({ step: 'poster', done: 0, total: 1 })
    try {
      const { renderPoster } = await import('./poster')
      const canvas = await renderPoster({ members: data.members, relationships: data.relationships, familyName: data.familyName, style: 'noche', size: 'carta' })
      const blob = await new Promise<Blob | null>(r => canvas.toBlob(r, 'image/jpeg', 0.9))
      if (blob) { files['poster.jpg'] = [new Uint8Array(await blob.arrayBuffer()), { level: 0 }]; posterOk = true }
    } catch { failed.push('póster del árbol (no se pudo dibujar)') }
  }

  // 6) LEEME.txt
  const photoCount = total - failed.filter(f => !f.startsWith('póster')).length
  files['LEEME.txt'] = txt([
    `RESPALDO DE ${data.familyName.toUpperCase()}`,
    `Hecho con AppleFamily Tree (applefamilytree.com) el ${fmtDate(new Date().toISOString())}.`,
    '',
    'Este archivo guarda los recuerdos de su familia para que nunca se pierdan.',
    'Guárdenlo en una memoria USB, en la nube o en otra computadora.',
    '',
    'QUÉ CONTIENE',
    '------------',
    `- familiares.csv  -> Lista de las ${data.members.length} personas del árbol. Se abre con Excel o Google Sheets.`,
    '- arbol.json      -> El árbol completo (personas y relaciones) en un formato que otros programas pueden leer.',
    `- historias/      -> ${data.stories.length} historias, cada una en un archivo de texto (título, fecha, autor y texto) con su foto si tiene.`,
    `- fotos/          -> Las fotos de los ${data.albums.length} álbumes, una carpeta por álbum.`,
    '- fichas/         -> La foto de perfil de cada persona.',
    posterOk ? '- poster.jpg      -> El póster del árbol tamaño carta, listo para imprimir.' : '',
    '',
    `Fotos guardadas: ${photoCount} de ${total}.`,
    '',
    failed.length
      ? ['FOTOS QUE NO SE PUDIERON DESCARGAR', '----------------------------------',
        'Estas fotos siguen en la app, pero no se pudieron copiar en este respaldo.',
        'Pueden intentar de nuevo más tarde:', ...failed.map(f => `- ${f}`)].join('\n')
      : 'Todas las fotos se descargaron bien.',
    '',
  ].filter((l, i, a) => !(l === '' && a[i - 1] === '')).join('\n'))

  // 7) Comprimir
  onProgress({ step: 'zip', done: 0, total: 1 })
  await new Promise(r => setTimeout(r, 30))   // deja pintar el mensaje
  const zipped = zipSync(files, { level: 6 })
  const blob = new Blob([zipped as BlobPart], { type: 'application/zip' })
  return { blob, fileName: backupFileName(data.familyName), failed, photoCount }
}

export function saveBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}
