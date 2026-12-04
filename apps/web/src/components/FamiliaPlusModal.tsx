'use client'

import React, { useEffect, useState } from 'react'
import { X, Check, Sparkles, Image as ImageIcon, Download, GitMerge, Archive, Crown, Lock, BookOpen } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { PLUS_PRICES, FOUNDERS_OFFER, FREE_PHOTO_LIMIT, daysLeft, notifyPlanChanged, useFamilyPlan, type PlusReason } from '@/lib/familyPlan'

const fmt = (n: number) => `$${n.toLocaleString('es-MX')}`
const longDate = (iso: string) => new Date(iso).toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' })

// Ventana "Familia Plus": qué incluye, estado del plan y botón de pago (Stripe).
export default function FamiliaPlusModal({ treeId, familyName, reason, thanks, onClose }: {
  treeId: string
  familyName: string
  reason: PlusReason
  thanks?: boolean
  onClose: () => void
}) {
  const { plan, reload } = useFamilyPlan(treeId)
  const [choice, setChoice] = useState<'anual' | 'mensual'>('anual')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  // Al volver de pagar, el aviso de Stripe puede tardar unos segundos.
  useEffect(() => {
    if (!thanks) return
    const ids = [3000, 8000, 15000].map(ms => setTimeout(() => { void reload(); notifyPlanChanged() }, ms))
    return () => ids.forEach(clearTimeout)
  }, [thanks, reload])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !busy) onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, busy])

  const pay = async () => {
    setBusy(true); setError('')
    const { data, error: err } = await supabase.functions.invoke('create-checkout', { body: { treeId, plan: choice } })
    if (err || !data?.url) {
      let msg = (data as { error?: string } | null)?.error || ''
      try { msg = msg || (await (err as { context?: Response })?.context?.json())?.error || '' } catch { /* sin detalle */ }
      setBusy(false)
      setError(msg === 'PAGOS_NO_CONFIGURADOS' || !msg
        ? 'Los pagos todavía no están activados. Muy pronto podrás activar Familia Plus.'
        : msg)
      return
    }
    window.location.href = data.url
  }

  const paid = plan?.paid_until && daysLeft(plan.paid_until) > 0
  const trial = !paid && plan?.trial_until && daysLeft(plan.trial_until) > 0
  const used = plan?.photos_used ?? 0
  const limit = plan?.photos_limit ?? FREE_PHOTO_LIMIT

  const reasonText: Record<string, string> = {
    fotos: `Su familia ya guardó ${limit} fotos, el máximo del plan gratis. Con Familia Plus pueden seguir guardando recuerdos sin límite.`,
    poster: 'El póster grande A3 para enmarcar es parte de Familia Plus. El tamaño Carta sigue siendo gratis.',
    respaldo: 'Descargar todo (un ZIP con el árbol, historias y todas las fotos) es parte de Familia Plus, para que nunca se pierdan los recuerdos.',
    libro: 'El Libro familiar en PDF, con la historia y los recuerdos de cada persona, es parte de Familia Plus.',
  }

  const features: Array<{ icon: React.ReactNode, title: string, free: string, plus: string }> = [
    { icon: <ImageIcon size={16} />, title: 'Fotos y recuerdos', free: `Hasta ${FREE_PHOTO_LIMIT} fotos`, plus: 'Sin límite' },
    { icon: <Download size={16} />, title: 'Póster del árbol', free: 'Tamaño Carta', plus: 'Carta y A3 para enmarcar' },
    { icon: <Archive size={16} />, title: 'Descargar todo (respaldo ZIP)', free: '—', plus: 'Incluido' },
    { icon: <BookOpen size={16} />, title: 'Libro familiar en PDF', free: '—', plus: 'Incluido' },
    { icon: <GitMerge size={16} />, title: 'Unir familias', free: 'Incluido', plus: 'Incluido' },
    { icon: <Archive size={16} />, title: 'Árbol, chats, historias, cumpleaños', free: 'Incluido', plus: 'Incluido' },
    { icon: <Crown size={16} />, title: 'Insignia "Familia fundadora"', free: '—', plus: FOUNDERS_OFFER ? 'Si te unes en el lanzamiento' : '—' },
  ]

  const planCard = (id: 'anual' | 'mensual') => {
    const active = choice === id
    const anual = id === 'anual'
    return (
      <button key={id} onClick={() => setChoice(id)} aria-pressed={active} style={{
        flex: 1, minWidth: 220, textAlign: 'left', padding: '14px 16px', borderRadius: 16, cursor: 'pointer', position: 'relative',
        border: active ? '2px solid #D4AF37' : '1px solid var(--menu-border)',
        background: active ? 'linear-gradient(160deg, rgba(212,175,55,0.16), rgba(212,175,55,0.04))' : 'transparent', color: 'var(--menu-fg)',
      }}>
        {anual && <span style={{ position: 'absolute', top: -10, right: 12, background: '#D4AF37', color: '#16201A', fontSize: 10.5, fontWeight: 800, padding: '3px 9px', borderRadius: 999, letterSpacing: '0.06em' }}>RECOMENDADO</span>}
        <div style={{ fontWeight: 800, fontSize: 14 }}>{anual ? 'Anual' : 'Mensual'}</div>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginTop: 4 }}>
          <span style={{ fontFamily: 'var(--font-display)', fontSize: 30, fontWeight: 700, color: 'var(--accent-gold)' }}>
            {fmt(anual ? (FOUNDERS_OFFER ? PLUS_PRICES.fundadores : PLUS_PRICES.anual) : PLUS_PRICES.mensual)}
          </span>
          <span style={{ fontSize: 12.5, opacity: 0.7 }}>{anual ? (FOUNDERS_OFFER ? 'el primer año' : 'al año') : 'al mes'}</span>
          {anual && FOUNDERS_OFFER && <span style={{ fontSize: 13, opacity: 0.55, textDecoration: 'line-through' }}>{fmt(PLUS_PRICES.anual)}</span>}
        </div>
        <div style={{ fontSize: 12, opacity: 0.72, marginTop: 4, lineHeight: 1.45 }}>
          {anual
            ? <>Menos de {fmt(Math.ceil((FOUNDERS_OFFER ? PLUS_PRICES.fundadores : PLUS_PRICES.anual) / 12))} al mes · Tarjeta u <b>OXXO</b>{FOUNDERS_OFFER ? ' · Precio de lanzamiento' : ''}</>
            : <>Tarjeta · Cancela cuando quieras</>}
        </div>
      </button>
    )
  }

  return (
    <div role="dialog" aria-modal="true" aria-label="Familia Plus"
      onMouseDown={e => { if (e.target === e.currentTarget && !busy) onClose() }}
      style={{
        position: 'fixed', inset: 0, zIndex: 5200, background: 'var(--glass-overlay, rgba(8,12,8,0.6))',
        backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16,
      }}>
      <div style={{
        width: 'min(680px, 100%)', maxHeight: 'calc(100vh - 32px)', overflowY: 'auto', borderRadius: 24,
        background: 'var(--glass-card-bg, rgba(22,30,22,0.94))', color: 'var(--menu-fg)',
        border: '1px solid rgba(212,175,55,0.45)', boxShadow: '0 30px 80px rgba(0,0,0,0.45)', padding: '24px 24px 20px',
        animation: 'afModalIn 0.35s cubic-bezier(0.16,1,0.3,1)',
      }}>
        <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.2em', color: 'var(--accent-gold)', textTransform: 'uppercase' }}>{familyName}</div>
            <h2 style={{ margin: '2px 0 0', fontFamily: 'var(--font-display)', fontSize: 30, fontWeight: 600, color: 'var(--accent-gold)', display: 'flex', alignItems: 'center', gap: 10 }}>
              <Sparkles size={24} /> Familia Plus
            </h2>
            <p style={{ margin: '4px 0 0', fontSize: 13.5, opacity: 0.8 }}>Una persona lo activa y <b>toda la familia</b> lo disfruta.</p>
          </div>
          <button onClick={onClose} disabled={busy} aria-label="Cerrar" style={{
            width: 32, height: 32, borderRadius: '50%', border: '1px solid var(--menu-border)', cursor: 'pointer',
            background: 'transparent', color: 'var(--accent-gold)', display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}><X size={16} /></button>
        </div>

        {/* Estado */}
        {thanks ? (
          <div style={banner('#2E7D32')}>
            <Check size={18} /> <span><b>¡Gracias!</b> {paid ? `Familia Plus está activa hasta el ${longDate(plan!.paid_until!)}.` : 'Estamos confirmando tu pago; en unos momentos Familia Plus quedará activa. Si pagaste en OXXO, se activa cuando se acredite el pago.'}</span>
          </div>
        ) : paid ? (
          <div style={banner('#B8860B')}>
            <Crown size={18} /> <span>Tu familia ya tiene <b>Familia Plus</b> hasta el {longDate(plan!.paid_until!)}{plan?.founding ? ' · Familia fundadora ✦' : ''}.</span>
          </div>
        ) : trial ? (
          <div style={banner('#B8860B')}>
            <Sparkles size={18} /> <span>Están probando <b>Familia Plus gratis</b>: quedan {daysLeft(plan!.trial_until)} {daysLeft(plan!.trial_until) === 1 ? 'día' : 'días'}. Actívenlo para no perder los beneficios.</span>
          </div>
        ) : reason && reasonText[reason] ? (
          <div style={banner('#B8860B')}><Lock size={18} /> <span>{reasonText[reason]}</span></div>
        ) : null}

        {/* Comparación */}
        <div style={{ marginTop: 16, border: '1px solid var(--menu-border)', borderRadius: 16, overflow: 'hidden' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr 1fr', fontSize: 11, fontWeight: 800, letterSpacing: '0.12em', textTransform: 'uppercase', background: 'var(--menu-active)' }}>
            <div style={cell}>Incluye</div><div style={cell}>Gratis</div><div style={{ ...cell, color: 'var(--accent-gold)' }}>Plus ✦</div>
          </div>
          {features.map(f => (
            <div key={f.title} style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr 1fr', fontSize: 13, borderTop: '1px solid var(--menu-border)' }}>
              <div style={{ ...cell, display: 'flex', gap: 8, alignItems: 'center', fontWeight: 600 }}><span style={{ color: 'var(--accent-gold)', display: 'inline-flex' }}>{f.icon}</span>{f.title}</div>
              <div style={{ ...cell, opacity: 0.75 }}>{f.free}</div>
              <div style={{ ...cell, fontWeight: 700 }}>{f.plus}</div>
            </div>
          ))}
        </div>
        {!plan?.is_plus && plan && (
          <div style={{ marginTop: 10, fontSize: 12, opacity: 0.75 }}>
            Fotos usadas: <b>{used}</b> de {limit}
            <div style={{ height: 6, borderRadius: 999, background: 'var(--menu-border)', marginTop: 5, overflow: 'hidden' }}>
              <div style={{ width: `${Math.min(100, (used / limit) * 100)}%`, height: '100%', background: used >= limit ? '#E57373' : '#D4AF37' }} />
            </div>
          </div>
        )}

        {!paid && (
          <>
            <div style={{ display: 'flex', gap: 12, marginTop: 20, flexWrap: 'wrap' }}>
              {planCard('anual')}
              {planCard('mensual')}
            </div>
            {error && <div style={{ marginTop: 12, fontSize: 13, color: '#E57373' }}>{error}</div>}
            <button onClick={() => void pay()} disabled={busy} style={{
              marginTop: 16, width: '100%', padding: '15px 18px', borderRadius: 14, border: 'none',
              background: 'linear-gradient(135deg, #E2C15A 0%, #D4AF37 45%, #B8860B 100%)', color: '#16201A',
              fontWeight: 800, fontSize: 15.5, cursor: busy ? 'wait' : 'pointer', opacity: busy ? 0.7 : 1,
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, boxShadow: '0 10px 26px rgba(184,134,11,0.4)',
            }}>
              <Sparkles size={18} /> {busy ? 'Abriendo pago seguro…' : `Activar Familia Plus ${choice === 'anual' ? 'anual' : 'mensual'}`}
            </button>
            <p style={{ margin: '10px 0 0', fontSize: 11.5, opacity: 0.6, textAlign: 'center', lineHeight: 1.5 }}>
              Pago seguro con Stripe. No guardamos los datos de tu tarjeta. El plan cubre a todos en {familyName}.
            </p>
          </>
        )}
      </div>
    </div>
  )
}

const cell: React.CSSProperties = { padding: '10px 12px' }
const banner = (c: string): React.CSSProperties => ({
  marginTop: 14, padding: '11px 14px', borderRadius: 14, display: 'flex', gap: 10, alignItems: 'center', fontSize: 13.5, lineHeight: 1.45,
  border: `1px solid ${c}88`, background: `${c}1f`,
})
