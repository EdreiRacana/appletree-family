'use client'

import React, { useEffect, useMemo, useRef, useState } from 'react'
import { X, Download, BookOpen } from 'lucide-react'
import type { Member, Relationship } from '@/lib/types'
import { supabase } from '@/lib/supabase'
import { renderBookCover, buildFamilyBook, bookFileName, bookPeople, type BookStory } from '@/lib/familyBook'
import { useFamilyPlan, openFamiliaPlus } from '@/lib/familyPlan'

// Ventana "Libro familiar": vista previa de la portada, opciones y descarga
// del PDF (portada, índice, árbol y una página por persona con sus recuerdos).
// Si se pasan `relationships`/`stories` no se consultan (página de prueba).
export default function LibroModal({ treeId, familyName, members, relationships, stories, onClose }: {
  treeId?: string
  familyName: string
  members: Member[]
  relationships?: Relationship[]
  stories?: BookStory[]
  onClose: () => void
}) {
  const [preview, setPreview] = useState<string | null>(null)
  const [includeDeceased, setIncludeDeceased] = useState(true)
  const [includeStories, setIncludeStories] = useState(true)
  const [rels, setRels] = useState<Relationship[] | null>(relationships ?? null)
  const [memories, setMemories] = useState<BookStory[] | null>(stories ?? null)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState('')
  const [error, setError] = useState('')
  const alive = useRef(true)
  const { plan } = useFamilyPlan(treeId)
  const locked = plan !== null && !plan.is_plus

  useEffect(() => () => { alive.current = false }, [])

  useEffect(() => {
    renderBookCover(familyName, 0.22)
      .then(c => { if (alive.current) setPreview(c.toDataURL('image/jpeg', 0.85)) })
      .catch(() => {})
  }, [familyName])

  // Relaciones y recuerdos del árbol actual.
  useEffect(() => {
    if (!treeId || (relationships && stories)) return
    if (!relationships) {
      supabase.from('relationships').select('*').eq('tree_id', treeId).then(({ data }) => {
        if (!alive.current) return
        setRels(((data || []) as Array<Record<string, unknown>>).map(r => ({
          id: String(r.id), treeId: String(r.tree_id), member1Id: String(r.member1_id), member2Id: String(r.member2_id),
          relationship: r.relationship as Relationship['relationship'], isActive: r.is_active !== false,
        })))
      })
    }
    if (!stories) {
      supabase.from('activities')
        .select('title, description, image_url, created_at, actor_member_id')
        .eq('tree_id', treeId)
        .not('actor_member_id', 'is', null)
        .order('created_at', { ascending: true })
        .limit(2000)
        .then(({ data }) => {
          if (!alive.current) return
          setMemories(((data || []) as Array<{ title: string, description: string | null, image_url: string | null, created_at: string, actor_member_id: string }>)
            .filter(a => !(a.description || '').includes('[EVDATE:'))
            .map(a => ({ memberId: a.actor_member_id, title: a.title, text: a.description, imageUrl: a.image_url, createdAt: a.created_at })))
        })
    }
  }, [treeId, relationships, stories])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !busy) onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, busy])

  const people = useMemo(() => bookPeople(members, includeDeceased), [members, includeDeceased])
  const storyCount = useMemo(() => {
    const ids = new Set(people.map(p => p.id))
    return (memories ?? []).filter(s => ids.has(s.memberId)).length
  }, [people, memories])
  const deceasedCount = members.filter(m => m.dateOfDeath).length
  const ready = rels !== null && memories !== null

  const download = async () => {
    if (locked) { onClose(); openFamiliaPlus('libro'); return }
    setBusy(true); setError(''); setProgress('Empezando…')
    try {
      const blob = await buildFamilyBook({
        members, relationships: rels ?? [], familyName, stories: memories ?? [],
        includeDeceased, includeStories, onProgress: m => { if (alive.current) setProgress(m) },
      })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = bookFileName(familyName)
      document.body.appendChild(a); a.click(); a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 10000)
    } catch (e) {
      console.error('Libro familiar:', e)
      if (alive.current) setError('No se pudo crear el libro. Intenta de nuevo.')
    } finally {
      if (alive.current) { setBusy(false); setProgress('') }
    }
  }

  const toggle = (on: boolean, set: (v: boolean) => void, title: string, sub: string, disabled = false) => (
    <button onClick={() => set(!on)} aria-pressed={on} disabled={disabled || busy} style={{
      flex: 1, minWidth: 200, display: 'flex', gap: 10, alignItems: 'center', textAlign: 'left', padding: '10px 12px', borderRadius: 12,
      cursor: disabled ? 'default' : 'pointer', opacity: disabled ? 0.5 : 1,
      border: on ? '1.5px solid var(--accent-gold)' : '1px solid var(--menu-border)',
      background: on ? 'var(--menu-active)' : 'transparent', color: 'var(--menu-fg)',
    }}>
      <span aria-hidden style={{
        width: 20, height: 20, borderRadius: 6, flexShrink: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        border: '1.5px solid var(--accent-gold)', background: on ? 'var(--accent-gold)' : 'transparent', color: '#16201A', fontSize: 13, fontWeight: 900,
      }}>{on ? '✓' : ''}</span>
      <span>
        <span style={{ display: 'block', fontWeight: 700, fontSize: 13.5 }}>{title}</span>
        <span style={{ display: 'block', fontSize: 11.5, opacity: 0.65 }}>{sub}</span>
      </span>
    </button>
  )

  return (
    <div role="dialog" aria-modal="true" aria-label="Libro familiar"
      onMouseDown={e => { if (e.target === e.currentTarget && !busy) onClose() }}
      style={{
        position: 'fixed', inset: 0, zIndex: 5000, background: 'var(--glass-overlay, rgba(8,12,8,0.6))',
        backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16,
      }}>
      <div style={{
        width: 'min(720px, 100%)', maxHeight: 'calc(100vh - 32px)', overflowY: 'auto', borderRadius: 22,
        background: 'var(--glass-card-bg, rgba(22,30,22,0.92))', color: 'var(--menu-fg)',
        border: '1px solid var(--menu-border)', boxShadow: 'var(--panel-shadow)', padding: '22px 22px 20px',
        animation: 'afModalIn 0.35s cubic-bezier(0.16,1,0.3,1)',
      }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, marginBottom: 14 }}>
          <div style={{ flex: 1 }}>
            <h2 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 26, color: 'var(--accent-gold)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 10 }}>
              <BookOpen size={22} /> Libro familiar
              {plan && !plan.is_plus && <span style={{ fontSize: 11, fontWeight: 800, fontFamily: 'inherit', letterSpacing: '0.08em' }}>✦ PLUS</span>}
            </h2>
            <p style={{ margin: '4px 0 0', fontSize: 13, opacity: 0.75 }}>
              La historia de tu familia en un PDF elegante para imprimir o regalar.
            </p>
          </div>
          <button onClick={onClose} disabled={busy} aria-label="Cerrar" style={{
            width: 32, height: 32, borderRadius: '50%', border: '1px solid var(--menu-border)', cursor: 'pointer',
            background: 'transparent', color: 'var(--accent-gold)', display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}><X size={16} /></button>
        </div>

        <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{
            width: 'min(230px, 100%)', margin: '0 auto', aspectRatio: '8.5 / 11', borderRadius: 6, overflow: 'hidden',
            background: '#F7EEDA', boxShadow: '0 14px 34px rgba(0,0,0,0.4), 6px 0 0 -2px #E9DBB8, 10px 0 0 -4px #DCC9A0',
            position: 'relative', flexShrink: 0,
          }}>
            {preview
              ? <img src={preview} alt="Portada del libro" style={{ width: '100%', height: '100%', display: 'block', objectFit: 'cover' }} />
              : <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#8B6508', fontSize: 12.5 }}>
                  <span style={{ width: 16, height: 16, border: '2px solid currentColor', borderTopColor: 'transparent', borderRadius: '50%', animation: 'afSpin 0.8s linear infinite', marginRight: 8 }} />
                  Portada…
                </div>}
          </div>
          <div style={{ flex: 1, minWidth: 240 }}>
            <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--accent-gold)', marginBottom: 8 }}>Qué incluye</div>
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, lineHeight: 1.65, opacity: 0.88 }}>
              <li>Portada e índice</li>
              <li>El árbol completo en estilo pergamino</li>
              <li>Una página por persona: foto, fechas, padres, pareja, hijos y biografía</li>
              <li>Sus recuerdos e historias con fotos</li>
            </ul>
            <div style={{ marginTop: 12, fontSize: 12.5, opacity: 0.75 }}>
              {people.length} {people.length === 1 ? 'persona' : 'personas'}
              {includeStories && ready ? ` · ${storyCount} ${storyCount === 1 ? 'recuerdo' : 'recuerdos'}` : ''} · Tamaño carta
            </div>
          </div>
        </div>

        <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--accent-gold)', margin: '18px 0 8px' }}>Opciones</div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {toggle(includeDeceased, setIncludeDeceased, 'Incluir a quienes partieron', deceasedCount ? `${deceasedCount} en memoria` : 'Nadie en memoria', deceasedCount === 0)}
          {toggle(includeStories, setIncludeStories, 'Incluir historias', 'Recuerdos con sus fotos')}
        </div>

        {error && <div style={{ marginTop: 12, fontSize: 13, color: '#E57373' }}>{error}</div>}

        <button onClick={() => void download()} disabled={busy || (!ready && !locked) || people.length === 0} style={{
          marginTop: 18, width: '100%', padding: '14px 18px', borderRadius: 14, border: 'none',
          background: 'linear-gradient(135deg, #D4AF37 0%, #B8860B 100%)', color: '#16201A',
          fontWeight: 800, fontSize: 15, cursor: busy ? 'wait' : 'pointer', opacity: busy || (!ready && !locked) ? 0.7 : 1,
          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
          boxShadow: '0 8px 22px rgba(184,134,11,0.35)',
        }}>
          {busy
            ? <><span style={{ width: 16, height: 16, border: '2px solid currentColor', borderTopColor: 'transparent', borderRadius: '50%', animation: 'afSpin 0.8s linear infinite' }} /> {progress || 'Creando el libro…'}</>
            : locked ? <><span aria-hidden>✦</span> Desbloquear con Familia Plus</>
            : !ready ? <>Cargando recuerdos…</>
            : <><Download size={18} /> Descargar libro (PDF)</>}
        </button>
        <p style={{ margin: '10px 0 0', fontSize: 11.5, opacity: 0.6, textAlign: 'center' }}>
          Se crea en tu dispositivo y puede tardar un poco si hay muchas fotos. Imprímelo en casa o llévalo a una imprenta.
        </p>
      </div>
    </div>
  )
}
