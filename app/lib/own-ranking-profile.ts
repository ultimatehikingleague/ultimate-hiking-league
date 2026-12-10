'use client'

import { useSyncExternalStore } from 'react'
import { supabase } from './supabase'

type Association = { userId: string; hikerId: number | null }
const cacheKey = 'uhl-ranking-profile'
const noticeKey = 'uhl-ranking-profile-notice'
const listeners = new Set<() => void>()

let started = false
let owner: string | null | undefined
let association: Association | undefined
let generation = 0
let changes: BroadcastChannel | undefined

function publish(value: Association | undefined) {
  association = value
  try {
    if (value) sessionStorage.setItem(cacheKey, JSON.stringify(value))
    else sessionStorage.removeItem(cacheKey)
  } catch {
    // The in-memory cache still covers navigation when storage is unavailable.
  }
  listeners.forEach(listener => listener())
}

function cachedAssociation(userId: string): Association | undefined {
  try {
    const value: Association | null = JSON.parse(sessionStorage.getItem(cacheKey) ?? 'null')
    if (value?.userId === userId && (value.hikerId === null || Number.isSafeInteger(value.hikerId))) return value
  } catch {
    // A missing or unreadable cache does not imply a missing profile.
  }
}

let pending: { generation: number; result: Promise<number | null> } | undefined

function lookup(userId: string): Promise<number | null> {
  if (owner !== userId) return Promise.resolve(null)
  if (association?.userId === userId) return Promise.resolve(association.hikerId)
  if (pending?.generation === generation) return pending.result
  const request = generation
  const result = (async () => {
    const { data, error } = await supabase.from('hikers').select('id')
      .eq('claimed_by_user_id', userId).maybeSingle<{ id: number }>()
    if (request !== generation || owner !== userId || error) return null
    const hikerId = data?.id ?? null
    publish({ userId, hikerId })
    return hikerId
  })().finally(() => {
    if (pending?.generation === request) pending = undefined
  })
  pending = { generation: request, result }
  return result
}

function identify(userId: string | null) {
  if (owner === userId) return
  if (owner !== undefined) {
    try { sessionStorage.removeItem(noticeKey) } catch { /* Storage is optional. */ }
  }
  owner = userId
  generation++
  const cached = userId ? cachedAssociation(userId) : undefined
  publish(cached)
  // Leave the Supabase auth callback before making a request with that session.
  if (userId && !cached) window.setTimeout(() => { void lookup(userId) }, 0)
}

function start() {
  if (started) return
  started = true
  if (typeof BroadcastChannel !== 'undefined') {
    changes = new BroadcastChannel(cacheKey)
    changes.onmessage = ({ data }) => {
      if (typeof data?.userId === 'string') invalidate(data.userId, data.noticeId)
    }
  }
  supabase.auth.onAuthStateChange((_event, session) => identify(session?.user.id ?? null))
}

export function loadOwnRankingProfile(userId: string) {
  start()
  if (owner === undefined) identify(userId)
  return lookup(userId)
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  start()
  return () => { listeners.delete(listener) }
}

export function useOwnRankingProfile() {
  return useSyncExternalStore(subscribe, () => owner && association?.userId === owner ? association.hikerId : null, () => null)
}

export function rememberOwnRankingProfile(userId: string, hikerId: number | null) {
  if (owner !== undefined && owner !== userId) return
  generation++
  publish({ userId, hikerId })
}

function invalidate(userId: string, noticeId?: string) {
  if (owner !== undefined && owner !== userId) return
  if (noticeId) {
    const key = userId + ':' + noticeId
    try {
      if (sessionStorage.getItem(noticeKey) === key) return
      sessionStorage.setItem(noticeKey, key)
    } catch {
      // The notification component also detects repeated delivery in memory.
    }
  }
  generation++
  publish(undefined)
  if (owner === userId) lookup(userId)
}

export function invalidateOwnRankingProfile(userId: string, noticeId?: string) {
  invalidate(userId, noticeId)
  if (typeof BroadcastChannel === 'undefined') return
  const channel = changes ?? new BroadcastChannel(cacheKey)
  channel.postMessage({ userId, noticeId })
  if (!changes) channel.close()
}
