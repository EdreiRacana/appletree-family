'use client'

import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabase'

// Familia Plus: precios que se muestran (el cobro real lo define Stripe).
export const PLUS_PRICES = {
  anual: 899,          // MXN por año
  mensual: 99,         // MXN por mes
  fundadores: 599,     // MXN el primer año (oferta de lanzamiento)
}
export const FOUNDERS_OFFER = true
export const FREE_PHOTO_LIMIT = 200

export interface FamilyPlan {
  is_plus: boolean
  paid_until: string | null
  trial_until: string | null
  plan_kind: 'anual' | 'mensual' | null
  founding: boolean
  photos_used: number
  photos_limit: number
}

const OPEN_EVENT = 'open-familia-plus'
const CHANGED_EVENT = 'family-plan-changed'

export type PlusReason = 'fotos' | 'poster' | 'respaldo' | 'libro' | 'menu' | null

// Abre la ventana de Familia Plus desde cualquier parte de la app.
export function openFamiliaPlus(reason: PlusReason = 'menu') {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: reason }))
}
export function onOpenFamiliaPlus(cb: (reason: PlusReason) => void) {
  const h = (e: Event) => cb(((e as CustomEvent).detail ?? 'menu') as PlusReason)
  window.addEventListener(OPEN_EVENT, h)
  return () => window.removeEventListener(OPEN_EVENT, h)
}
export function notifyPlanChanged() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(CHANGED_EVENT))
}

export const isPhotoLimitError = (e: unknown) =>
  !!e && /LIMITE_FOTOS_GRATIS/.test(String((e as { message?: string }).message ?? e))

export function daysLeft(iso: string | null | undefined): number {
  if (!iso) return 0
  return Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000))
}

export function useFamilyPlan(treeId: string | null | undefined) {
  const [plan, setPlan] = useState<FamilyPlan | null>(null)
  const load = useCallback(async () => {
    if (!treeId) { setPlan(null); return }
    const { data, error } = await supabase.rpc('family_plan', { p_tree: treeId })
    // Sin la migración 025 todavía: todo se comporta como Plus (sin candados).
    if (error) { setPlan({ is_plus: true, paid_until: null, trial_until: null, plan_kind: null, founding: false, photos_used: 0, photos_limit: FREE_PHOTO_LIMIT }); return }
    setPlan((data as FamilyPlan) ?? null)
  }, [treeId])
  useEffect(() => {
    void load()
    window.addEventListener(CHANGED_EVENT, load)
    return () => window.removeEventListener(CHANGED_EVENT, load)
  }, [load])
  return { plan, reload: load }
}
