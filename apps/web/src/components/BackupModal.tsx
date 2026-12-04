'use client'

import React, { useEffect, useRef, useState } from 'react'
import { X, Archive, Check, FileText, Image as ImageIcon, Users, BookOpen } from 'lucide-react'
import type { Member } from '@/lib/types'
import { buildFamilyBackup, loadBackupData, saveBlob, backupFileName, type BackupData, type BackupProgress } from '@/lib/familyBackup'

// Ventana "Descargar todo (respaldo)": arma un ZIP en el navegador con el
// árbol, historias, fotos de álbumes y fotos de perfil (Familia Plus).
export default function BackupModal({ treeId, familyName, members, demoData, onClose }: {
  treeId: string
  familyName: string
  members: Member[]
  demoData?: BackupData          // solo para pruebas locales
  onClose: () => void
}) {
  const [poster, setPoster] = useState(true)
  const [progress, setProgress] = useState<BackupProgress | null>(null)
  const [result, setResult] = useState<{ fileName: string, failed: string[], photoCount: number } | null>(null)
  const [error, setError] = useState('')
  const abortRef = useRef<AbortController | null>(null)
  const busy = !!progress && !result

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !busy) onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, busy])
  useEffect(() => () => abortRef.current?.abort(), [])

  const start = async () => {
    setError(''); setResult(null)
    const ctrl = new AbortController(); abortRef.current = ctrl
    setProgress({ step: 'datos', done: 0, total: 0 })
    try {
      const data = demoData ?? await loadBackupData(treeId, familyName, members)
      const out = await buildFamilyBackup(data, setProgress, { poster, signal: ctrl.signal })
      saveBlob(out.blob, out.fileName)
      setResult(out)
    } catch (e) {
      setProgress(null)
      if ((e as Error)?.name !== 'AbortError') setError('No se pudo preparar el respaldo. Revisa tu conexión e intenta de nuevo.')
    }
  }

  const cancel = () => { abortRef.current?.abort(); setProgress(null) }

  const label = !progress ? '' :
    progress.step === 'datos' ? 'Reuniendo el árbol y las historias…' :
    progress.step === 'fotos' ? (progress.total ? `Descargando ${progress.done} de ${progress.total} fotos…` : 'Sin fotos que descargar…') :
    progress.step === 'poster' ? 'Dibujando el póster del árbol…' : 'Armando el archivo ZIP…'
  const pct = !progress ? 0 :
    progress.step === 'datos' ? 3 :
    progress.step === 'fotos' ? 5 + (progress.total ? (progress.done / progress.total) * 80 : 80) :
    progress.step === 'poster' ? 88 : 95

  const items: Array<[React.ReactNode, string, string]> = [
    [<Users key="u" size={16} />, 'El árbol completo', 'familiares.csv (abre en Excel) y arbol.json'],
    [<BookOpen key="b" size={16} />, 'Historias', 'Cada historia en texto, con su foto'],
    [<ImageIcon key="i" size={16} />, 'Fotos de los álbumes', 'Una carpeta por álbum'],
    [<FileText key="f" size={16} />, 'Fotos de perfil', 'La foto de cada persona'],
  ]

  return (
    <div role="dialog" aria-modal="true" aria-label="Descargar todo"
      onMouseDown={e => { if (e.target === e.currentTarget && !busy) onClose() }}
      style={{
        position: 'fixed', inset: 0, zIndex: 5000, background: 'var(--glass-overlay, rgba(8,12,8,0.6))',
        backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16,
      }}>
      <div style={{
        width: 'min(560px, 100%)', maxHeight: 'calc(100vh - 32px)', overflowY: 'auto', borderRadius: 22,
        background: 'var(--glass-card-bg, rgba(22,30,22,0.92))', color: 'var(--menu-fg)',
        border: '1px solid rgba(212,175,55,0.45)', boxShadow: 'var(--panel-shadow, 0 30px 80px rgba(0,0,0,0.45))', padding: '22px 22px 20px',
        animation: 'afModalIn 0.35s cubic-bezier(0.16,1,0.3,1)',
      }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, marginBottom: 14 }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.2em', color: 'var(--accent-gold)', textTransform: 'uppercase' }}>{familyName}</div>
            <h2 style={{ margin: '2px 0 0', fontFamily: 'var(--font-display)', fontSize: 26, color: 'var(--accent-gold)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 10 }}>
              <Archive size={22} /> Descargar todo
            </h2>
            <p style={{ margin: '4px 0 0', fontSize: 13, opacity: 0.75 }}>
              Un respaldo con todos los recuerdos de la familia, para guardarlo donde quieras.
            </p>
          </div>
          <button onClick={onClose} disabled={busy} aria-label="Cerrar" style={{
            width: 32, height: 32, borderRadius: '50%', border: '1px solid var(--menu-border)', cursor: busy ? 'default' : 'pointer',
            background: 'transparent', color: 'var(--accent-gold)', display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: busy ? 0.4 : 1,
          }}><X size={16} /></button>
        </div>

        <div style={{ border: '1px solid var(--menu-border)', borderRadius: 14, overflow: 'hidden' }}>
          {items.map(([icon, title, sub], i) => (
            <div key={title} style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '10px 14px', borderTop: i ? '1px solid var(--menu-border)' : 'none' }}>
              <span style={{ color: 'var(--accent-gold)', display: 'inline-flex' }}>{icon}</span>
              <span style={{ flex: 1 }}>
                <span style={{ display: 'block', fontWeight: 700, fontSize: 13.5 }}>{title}</span>
                <span style={{ display: 'block', fontSize: 11.5, opacity: 0.65 }}>{sub}</span>
              </span>
            </div>
          ))}
        </div>

        <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 12, fontSize: 13, cursor: busy ? 'default' : 'pointer' }}>
          <input type="checkbox" checked={poster} disabled={busy} onChange={e => setPoster(e.target.checked)} style={{ accentColor: '#D4AF37', width: 16, height: 16 }} />
          Incluir también el póster del árbol (tamaño carta)
        </label>

        {progress && !result && (
          <div style={{ marginTop: 16 }} aria-live="polite">
            <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>{label}</div>
            <div style={{ height: 8, borderRadius: 999, background: 'var(--menu-active)', overflow: 'hidden' }}>
              <div style={{ width: `${pct}%`, height: '100%', background: 'linear-gradient(90deg, #B8860B, #D4AF37)', transition: 'width .3s' }} />
            </div>
            <p style={{ margin: '8px 0 0', fontSize: 11.5, opacity: 0.6 }}>No cierres esta ventana. Con muchas fotos puede tardar unos minutos.</p>
          </div>
        )}

        {result && (
          <div style={{ marginTop: 16, padding: '12px 14px', borderRadius: 14, background: 'rgba(46,125,50,0.16)', border: '1px solid rgba(46,125,50,0.5)', fontSize: 13, lineHeight: 1.5 }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', fontWeight: 700 }}><Check size={16} /> ¡Listo! Se descargó {result.fileName}</div>
            <div style={{ opacity: 0.8, marginTop: 4 }}>
              {result.failed.length
                ? `${result.failed.length} ${result.failed.length === 1 ? 'archivo no se pudo' : 'archivos no se pudieron'} descargar; la lista está en LEEME.txt dentro del ZIP.`
                : 'Todas las fotos se guardaron bien.'}
            </div>
          </div>
        )}

        {error && <div role="alert" style={{ marginTop: 12, fontSize: 13, color: '#E57373' }}>{error}</div>}

        <button onClick={busy ? cancel : result ? onClose : start} style={{
          marginTop: 18, width: '100%', padding: '14px 18px', borderRadius: 14, border: busy ? '1px solid var(--menu-border)' : 'none',
          background: busy ? 'transparent' : 'linear-gradient(135deg, #D4AF37 0%, #B8860B 100%)', color: busy ? 'var(--menu-fg)' : '#16201A',
          fontWeight: 800, fontSize: 15, cursor: 'pointer',
          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
          boxShadow: busy ? 'none' : '0 8px 22px rgba(184,134,11,0.35)',
        }}>
          {busy ? 'Cancelar' : result ? 'Cerrar' : <><Archive size={18} /> Descargar respaldo</>}
        </button>
        <p style={{ margin: '10px 0 0', fontSize: 11.5, opacity: 0.6, textAlign: 'center' }}>
          Se guarda como {backupFileName(familyName)} en tu dispositivo. Nada sale de tu familia.
        </p>
      </div>
    </div>
  )
}
