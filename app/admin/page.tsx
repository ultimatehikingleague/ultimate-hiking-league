'use client'

import { readEventPages } from '../lib/event-query-pages'

import DashboardEvents from './events/DashboardEvents'
import PrivateScreenshotProof from '../components/PrivateScreenshotProof'
import { privateScreenshotPaths, privateScreenshotPrefix } from '../lib/activity/screenshot-proof'
import { screenshotProofPrefix, screenshotProofUrls } from '../lib/activity/screenshot'
import { ActivityOriginal } from '../components/ActivityImportPreview'
import { eligibility } from '../lib/activity/normalize'


import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import ProfileBrandBar from '../components/ProfileBrandBar'
import GarminMonitoring from './GarminMonitoring'
import MemberMessages from './MemberMessages'
import EventReviewsTile from './EventReviewsTile'
type AdminUserRow = {
  user_id: string
  email: string | null
}

type ClaimRequest = {
  id: number
  hiker_id: number
  user_id: string
  email: string | null
  profile_name: string | null
  message: string | null
  social_link: string | null
  proof_url: string | null
  status: string | null
  created_at: string | null
  reviewed_at: string | null
  admin_note: string | null
}

type RecordSubmission = {
  id: number
  user_id: string
  hiker_id: number | null
  event_master_id: number | null
  activity_name: string
  description: string | null
  submission_type: string | null
  is_public: boolean
  activity_date: string
  distance_km: number | null
  official_distance_km: number | null
  actual_distance_km: number | null
  elapsed_time_text: string | null
  elevation_gain: number | null
  country: string | null
  location: string | null
  record_source: string | null
  proof_image_url: string
  garmin_source_key: string | null
  notes: string | null
  status: string | null
  admin_note: string | null
  created_at: string | null
  reviewed_at: string | null
}

type RecordCorrection = {
  description: string | null
  id: number
  record_id: number
  hiker_id: number
  user_id: string | null
  activity_name: string | null
  activity_date: string | null
  official_distance_km: number | null
  actual_distance_km: number | null
  proposed_time_text: string | null
  elevation_gain: number | null
  country: string | null
  location: string | null
  record_source: string | null
  notes: string | null
  admin_note: string | null
  proof_url: string | null
  status: string | null
  created_at: string | null
  reviewed_at: string | null
}

type SubmissionDraft = {
  activity_name: string
  description: string
  submission_type: string
  activity_date: string
  distance_km: string
  official_distance_km: string
  actual_distance_km: string
  elapsed_time_text: string
  elevation_gain: string
  country: string
  location: string
  record_source: string
  notes: string
  admin_note: string
}

type EventMasterMatch = {
  id: number
  slug: string
  title: string | null
  city: string | null
  country: string | null
  country_code: string | null
  event_date: string | null
}

type EventDistanceMatch = {
  id: number
  event_id: number
  distance_km: number
  label: string | null
}

type CurrentCorrectionRecord = {
  custom_description: string | null
  id: number
  distance_km: number | null
  time_text: string | null
  activity_date: string | null
  elevation_gain: number | null
  record_source: string | null
  custom_title: string | null
  custom_location: string | null
  custom_country: string | null
  event_master_id: number | null
}

function normalizeText(value: string | null | undefined) {
  return (value ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

function normalizeCountryInput(input: string | null | undefined) {
  const value = normalizeText(input)

  if (!value) {
    return {
      name: '',
      code: '',
    }
  }

  if (['de', 'deutschland', 'germany'].includes(value)) {
    return { name: 'deutschland', code: 'de' }
  }

  if (['ch', 'schweiz', 'switzerland', 'suisse'].includes(value)) {
    return { name: 'schweiz', code: 'ch' }
  }

  if (['at', 'osterreich', 'österreich', 'austria'].includes(value)) {
    return { name: 'osterreich', code: 'at' }
  }

  if (['es', 'spanien', 'spain'].includes(value)) {
    return { name: 'spanien', code: 'es' }
  }

  if (['fr', 'frankreich', 'france'].includes(value)) {
    return { name: 'frankreich', code: 'fr' }
  }

  if (['it', 'italien', 'italy'].includes(value)) {
    return { name: 'italien', code: 'it' }
  }

  return {
    name: value,
    code: value,
  }
}

function normalizeCountryForEvent(input: string | null | undefined) {
  const value = normalizeText(input)

  if (!value) {
    return {
      name: null,
      code: null,
    }
  }

  const countryMap: Record<string, { name: string; code: string }> = {
    de: { name: 'Deutschland', code: 'DE' },
    deutschland: { name: 'Deutschland', code: 'DE' },
    germany: { name: 'Deutschland', code: 'DE' },

    at: { name: 'Österreich', code: 'AT' },
    osterreich: { name: 'Österreich', code: 'AT' },
    österreich: { name: 'Österreich', code: 'AT' },
    austria: { name: 'Österreich', code: 'AT' },

    ch: { name: 'Schweiz', code: 'CH' },
    schweiz: { name: 'Schweiz', code: 'CH' },
    switzerland: { name: 'Schweiz', code: 'CH' },
    suisse: { name: 'Schweiz', code: 'CH' },

    fr: { name: 'Frankreich', code: 'FR' },
    frankreich: { name: 'Frankreich', code: 'FR' },
    france: { name: 'Frankreich', code: 'FR' },

    es: { name: 'Spanien', code: 'ES' },
    spanien: { name: 'Spanien', code: 'ES' },
    spain: { name: 'Spanien', code: 'ES' },

    it: { name: 'Italien', code: 'IT' },
    italien: { name: 'Italien', code: 'IT' },
    italy: { name: 'Italien', code: 'IT' },

    be: { name: 'Belgien', code: 'BE' },
    belgien: { name: 'Belgien', code: 'BE' },
    belgium: { name: 'Belgien', code: 'BE' },

    nl: { name: 'Niederlande', code: 'NL' },
    niederlande: { name: 'Niederlande', code: 'NL' },
    holland: { name: 'Niederlande', code: 'NL' },
    netherlands: { name: 'Niederlande', code: 'NL' },

    lu: { name: 'Luxemburg', code: 'LU' },
    luxemburg: { name: 'Luxemburg', code: 'LU' },
    luxembourg: { name: 'Luxemburg', code: 'LU' },

    dk: { name: 'Dänemark', code: 'DK' },
    danemark: { name: 'Dänemark', code: 'DK' },
    dänemark: { name: 'Dänemark', code: 'DK' },
    denmark: { name: 'Dänemark', code: 'DK' },

    se: { name: 'Schweden', code: 'SE' },
    schweden: { name: 'Schweden', code: 'SE' },
    sweden: { name: 'Schweden', code: 'SE' },

    no: { name: 'Norwegen', code: 'NO' },
    norwegen: { name: 'Norwegen', code: 'NO' },
    norway: { name: 'Norwegen', code: 'NO' },

    fi: { name: 'Finnland', code: 'FI' },
    finnland: { name: 'Finnland', code: 'FI' },
    finland: { name: 'Finnland', code: 'FI' },

    pl: { name: 'Polen', code: 'PL' },
    polen: { name: 'Polen', code: 'PL' },
    poland: { name: 'Polen', code: 'PL' },

    cz: { name: 'Tschechien', code: 'CZ' },
    tschechien: { name: 'Tschechien', code: 'CZ' },
    czechia: { name: 'Tschechien', code: 'CZ' },
    'czech republic': { name: 'Tschechien', code: 'CZ' },

    sk: { name: 'Slowakei', code: 'SK' },
    slowakei: { name: 'Slowakei', code: 'SK' },
    slovakia: { name: 'Slowakei', code: 'SK' },

    hu: { name: 'Ungarn', code: 'HU' },
    ungarn: { name: 'Ungarn', code: 'HU' },
    hungary: { name: 'Ungarn', code: 'HU' },

    si: { name: 'Slowenien', code: 'SI' },
    slowenien: { name: 'Slowenien', code: 'SI' },
    slovenia: { name: 'Slowenien', code: 'SI' },

    hr: { name: 'Kroatien', code: 'HR' },
    kroatien: { name: 'Kroatien', code: 'HR' },
    croatia: { name: 'Kroatien', code: 'HR' },

    pt: { name: 'Portugal', code: 'PT' },
    portugal: { name: 'Portugal', code: 'PT' },

    ie: { name: 'Irland', code: 'IE' },
    irland: { name: 'Irland', code: 'IE' },
    ireland: { name: 'Irland', code: 'IE' },

    gb: { name: 'Großbritannien', code: 'GB' },
    uk: { name: 'Großbritannien', code: 'GB' },
    grossbritannien: { name: 'Großbritannien', code: 'GB' },
    großbritannien: { name: 'Großbritannien', code: 'GB' },
    'united kingdom': { name: 'Großbritannien', code: 'GB' },
    england: { name: 'Großbritannien', code: 'GB' },

    ro: { name: 'Rumänien', code: 'RO' },
    rumanien: { name: 'Rumänien', code: 'RO' },
    rumänien: { name: 'Rumänien', code: 'RO' },
    romania: { name: 'Rumänien', code: 'RO' },

    bg: { name: 'Bulgarien', code: 'BG' },
    bulgarien: { name: 'Bulgarien', code: 'BG' },
    bulgaria: { name: 'Bulgarien', code: 'BG' },

    gr: { name: 'Griechenland', code: 'GR' },
    griechenland: { name: 'Griechenland', code: 'GR' },
    greece: { name: 'Griechenland', code: 'GR' },

    ee: { name: 'Estland', code: 'EE' },
    estland: { name: 'Estland', code: 'EE' },
    estonia: { name: 'Estland', code: 'EE' },

    lv: { name: 'Lettland', code: 'LV' },
    lettland: { name: 'Lettland', code: 'LV' },
    latvia: { name: 'Lettland', code: 'LV' },

    lt: { name: 'Litauen', code: 'LT' },
    litauen: { name: 'Litauen', code: 'LT' },
    lithuania: { name: 'Litauen', code: 'LT' },
  }

  if (countryMap[value]) {
    return countryMap[value]
  }

  return {
    name: input?.trim() || null,
    code: input?.trim().toUpperCase() || null,
  }
}

function isSameDate(a: string | null | undefined, b: string | null | undefined) {
  if (!a || !b) return false
  return a.slice(0, 10) === b.slice(0, 10)
}

async function findOrCreateEventMaster(
  draft: SubmissionDraft,
  confirmEvent?: (event: Pick<EventMasterMatch, 'title' | 'city' | 'country' | 'event_date'>) => boolean,
): Promise<{ eventMasterId: number; matched: boolean } | null> {
  const normalizedName = normalizeText(draft.activity_name)
  const normalizedLocation = getCanonicalLocation(draft.location)
  const normalizedCountryInputValue = normalizeCountryInput(draft.country)

  const existingEvents = await readEventPages<EventMasterMatch>((from, to) => supabase
    .from('events_master')
    .select('id, slug, title, city, country, country_code, event_date')
    .eq('event_date', draft.activity_date.slice(0, 10))
    .order('id')
    .range(from, to))

  const matches = existingEvents.filter((event) => {
    const eventTitle = normalizeText(event.title)
    const eventCity = getCanonicalLocation(event.city)
    const eventCountry = normalizeCountryInput(event.country)
    const eventCountryCode = normalizeText(event.country_code)

    const sameDate = isSameDate(event.event_date, draft.activity_date)

    const sameName =
      !!eventTitle &&
      !!normalizedName &&
      (eventTitle.includes(normalizedName) ||
        normalizedName.includes(eventTitle) ||
        eventTitle.split(' ').some((part) => normalizedName.includes(part)))

    const sameCountry =
      !normalizedCountryInputValue.name ||
      !eventCountry.name ||
      eventCountry.name === normalizedCountryInputValue.name ||
      eventCountry.code === normalizedCountryInputValue.code ||
      eventCountryCode === normalizedCountryInputValue.code

    const locationCompatible =
      !normalizedLocation ||
      !eventCity ||
      eventCity.includes(normalizedLocation) ||
      normalizedLocation.includes(eventCity)

    return sameDate && sameName && sameCountry && locationCompatible
  })

  const matchedEvent = (confirmEvent && matches.find(event =>
    normalizeText(event.title) === normalizedName && getCanonicalLocation(event.city) === normalizedLocation)) || matches[0]
  if (matchedEvent) {
    if (confirmEvent && !confirmEvent(matchedEvent)) return null
    return { eventMasterId: matchedEvent.id, matched: true }
  }

  if (confirmEvent && !confirmEvent({
    title: draft.activity_name, city: draft.location, country: draft.country, event_date: draft.activity_date,
  })) return null

  const slugBase = normalizeText(draft.activity_name)
    .replace(/\s+/g, '-')
    .replace(/^-+|-+$/g, '')

  const slug = `${slugBase || 'event'}-${draft.activity_date}`

  const { name: normalizedCountry, code: normalizedCountryCode } =
    normalizeCountryForEvent(draft.country)

  const { data: createdEvent, error: createEventError } = await supabase
    .from('events_master')
    .insert({
      slug,
      title: draft.activity_name.trim(),
      city: draft.location.trim() || null,
      country: normalizedCountry,
      country_code: normalizedCountryCode,
      event_date: draft.activity_date,
      brand:
        draft.submission_type === 'official_event'
          ? draft.record_source.trim() || null
          : null,
      description: null,
      deadline_text: null,
      surface: null,
      format: null,
    })
    .select('id')
    .single()

  if (createEventError || !createdEvent) {
    throw new Error(
      `Fehler beim Erstellen von events_master: ${createEventError?.message ?? 'Unbekannt'}`
    )
  }

  return { eventMasterId: createdEvent.id, matched: false }
}

async function findOrCreateEventDistance(
  eventMasterId: number,
  parsedDistance: number,
  preferExact = false,
): Promise<number> {
  const { data: existingDistances, error: existingDistancesError } = await supabase
    .from('event_distances')
    .select('id, event_id, distance_km, label')
    .eq('event_id', eventMasterId)

  if (existingDistancesError) {
    throw new Error(
      `Fehler beim Laden vorhandener Distanzen: ${existingDistancesError.message}`
    )
  }

  const distances = existingDistances as EventDistanceMatch[]
  const matchedDistance = (preferExact && distances.find(distance => Number(distance.distance_km) === parsedDistance))
    || distances.find(distance => isSameDistance(distance.distance_km, parsedDistance))

  if (matchedDistance) {
    return matchedDistance.id
  }

  const { data: createdDistance, error: createDistanceError } = await supabase
    .from('event_distances')
    .insert({
      event_id: eventMasterId,
      distance_km: parsedDistance,
      label: `${parsedDistance} km`,
    })
    .select('id')
    .single()

  if (createDistanceError || !createdDistance) {
    throw new Error(
      `Fehler beim Erstellen von event_distances: ${createDistanceError?.message ?? 'Unbekannt'}`
    )
  }

  return createdDistance.id
}

function isSameDistance(a: number, b: number) {
  return Math.abs(a - b) < 0.2
}

function getCanonicalLocation(value: string | null | undefined) {
  const normalized = normalizeText(value)

  if (!normalized) return ''

  if (['alcudia', 'palma', 'mallorca'].includes(normalized)) {
    return 'mallorca'
  }

  if (['weserbergland b n', 'weserbergland'].includes(normalized)) {
    return 'weserbergland'
  }

  return normalized
}

function formatDate(dateText: string | null) {
  if (!dateText) return '—'
  return new Date(dateText).toLocaleString('de-DE')
}

function getStatusClass(status: string | null) {
  switch (status) {
    case 'approved':
      return 'border border-emerald-400/30 bg-emerald-400/12 text-emerald-200'
    case 'rejected':
      return 'border border-red-400/30 bg-red-400/12 text-red-200'
    case 'pending':
    default:
      return 'border border-yellow-400/30 bg-yellow-400/12 text-yellow-200'
  }
}

function parseTimeTextToHours(timeText: string) {
  const value = timeText.trim()
  if (!value) return null

  const parts = value.split(':').map((part) => Number(part))
  if (parts.some((part) => Number.isNaN(part))) return null

  if (parts.length === 2) {
    const [hours, minutes] = parts
    return hours + minutes / 60
  }

  if (parts.length === 3) {
    const [hours, minutes, seconds] = parts
    return hours + minutes / 60 + seconds / 3600
  }

  return null
}

function normalizeDiffValue(value: string | number | null | undefined) {
  if (value === null || value === undefined) return ''
  return String(value).trim()
}

function renderDiffRow(
  label: string,
  currentValue: string | number | null | undefined,
  nextValue: string | number | null | undefined
) {
  const currentNormalized = normalizeDiffValue(currentValue)
  const nextNormalized = normalizeDiffValue(nextValue)

  if (currentNormalized === nextNormalized) return null

  const currentDisplay = currentNormalized || '—'
  const nextDisplay = nextNormalized || '—'

  return (
    <div className="rounded-2xl border border-white/8 bg-black/10 p-4">
      <div className="text-xs uppercase tracking-[0.18em] text-stone-500">
        {label}
      </div>

      <div className="mt-3 flex flex-col gap-2 text-sm">
        <div className="text-red-300 line-through decoration-red-400/70">
          {currentDisplay}
        </div>
        <div className="text-emerald-300">
          {nextDisplay}
        </div>
      </div>
    </div>
  )
}

function createSubmissionDraft(
  submission: RecordSubmission
): SubmissionDraft {
  return {
    activity_name: submission.activity_name ?? '',
    description: submission.description ?? '',
    submission_type: submission.submission_type ?? '',
    activity_date: submission.activity_date ?? '',
    distance_km:
      typeof submission.distance_km === 'number'
        ? String(submission.distance_km)
        : '',
    official_distance_km:
      typeof submission.official_distance_km === 'number'
        ? String(submission.official_distance_km)
        : '',
    actual_distance_km:
      typeof submission.actual_distance_km === 'number'
        ? String(submission.actual_distance_km)
        : '',
    elapsed_time_text: submission.elapsed_time_text ?? '',
    elevation_gain:
      typeof submission.elevation_gain === 'number'
        ? String(submission.elevation_gain)
        : '',
    country: submission.country ?? '',
    location: submission.location ?? '',
    record_source: submission.record_source ?? '',
    notes: submission.notes ?? '',
    admin_note: submission.admin_note ?? '',
  }
}

export default function AdminPage() {
  const [loading, setLoading] = useState(true)
  const [isAdmin, setIsAdmin] = useState(false)
  const [claims, setClaims] = useState<ClaimRequest[]>([])
  const [recordSubmissions, setRecordSubmissions] = useState<RecordSubmission[]>([])
  const [resolvedSubmissionCount, setResolvedSubmissionCount] = useState(0)
  const [recordCorrections, setRecordCorrections] = useState<RecordCorrection[]>([])
  const [currentCorrectionRecords, setCurrentCorrectionRecords] = useState<
    Record<number, CurrentCorrectionRecord>
  >({})
  const [submissionDrafts, setSubmissionDrafts] = useState<Record<number, SubmissionDraft>>({})
  const [userEmail, setUserEmail] = useState('')
  const [actionLoadingKey, setActionLoadingKey] = useState<string | null>(null)
  const [pageMessage, setPageMessage] = useState('')
  const [showResolvedClaims, setShowResolvedClaims] = useState(false)
  const [showResolvedSubmissions, setShowResolvedSubmissions] = useState(false)
  const [showResolvedCorrections, setShowResolvedCorrections] = useState(false)

  useEffect(() => {
    async function loadAdminPage() {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession()

        if (!session?.user) {
          window.location.href = '/login'
          return
        }

        setUserEmail(session.user.email ?? '')

        const { data: adminRow, error: adminError } = await supabase
          .from('admin_users')
          .select('user_id, email')
          .eq('user_id', session.user.id)
          .maybeSingle<AdminUserRow>()

        if (adminError || !adminRow) {
          setIsAdmin(false)
          setLoading(false)
          return
        }

        setIsAdmin(true)

        const [
          { data: claimRows, error: claimsError },
          { data: submissionRows, error: submissionsError },
          { data: correctionRows, error: correctionsError },
        ] = await Promise.all([
          supabase
            .from('claim_requests')
            .select(
              'id, hiker_id, user_id, email, profile_name, message, social_link, proof_url, status, created_at, reviewed_at, admin_note'
            )
            .order('created_at', { ascending: false }),
          supabase
            .from('record_submissions')
            .select(
              'id, user_id, hiker_id, event_master_id, activity_name, description, submission_type, is_public, activity_date, distance_km, official_distance_km, actual_distance_km, elapsed_time_text, elevation_gain, country, location, record_source, proof_image_url, garmin_source_key, notes, status, admin_note, created_at, reviewed_at'
            )
            .order('created_at', { ascending: false }),
                    supabase
            .from('record_corrections')
            .select(
              'id, record_id, hiker_id, user_id, activity_name, description, activity_date, official_distance_km, actual_distance_km, proposed_time_text, elevation_gain, country, location, record_source, notes, admin_note, proof_url, status, created_at, reviewed_at'
            )
            .order('created_at', { ascending: false }),
        ])

        if (!claimsError && claimRows) {
          setClaims(claimRows as ClaimRequest[])
        }

        if (!submissionsError && submissionRows) {
          const rows = submissionRows as RecordSubmission[]
          setRecordSubmissions(rows)

          const nextDrafts: Record<number, SubmissionDraft> = {}
          rows.forEach((row) => {
            nextDrafts[row.id] = createSubmissionDraft(row)
          })
          setSubmissionDrafts(nextDrafts)
        }

        const { count: resolvedSubmissionsExactCount } = await supabase
          .from('record_submissions')
          .select('*', { count: 'exact', head: true })
          .neq('status', 'pending')

        setResolvedSubmissionCount(resolvedSubmissionsExactCount ?? 0)

        if (!correctionsError && correctionRows) {
          const rows = correctionRows as RecordCorrection[]
          setRecordCorrections(rows)

          const correctionRecordIds = rows
            .map((row) => row.record_id)
            .filter((id): id is number => typeof id === 'number')
          

          if (correctionRecordIds.length > 0) {
            const { data: currentRecordRows, error: currentRecordsError } = await supabase
              .from('records')
              .select(
                'id, distance_km, time_text, activity_date, elevation_gain, record_source, custom_title, custom_location, custom_country, custom_description, event_master_id'
              )
              .in('id', correctionRecordIds)

            if (!currentRecordsError && currentRecordRows) {
              const nextMap: Record<number, CurrentCorrectionRecord> = {}

              ;(currentRecordRows as CurrentCorrectionRecord[]).forEach((row) => {
                nextMap[row.id] = row
              })
              

              setCurrentCorrectionRecords(nextMap)
            }
          }
        }

      } catch (error) {
        console.error('AdminPage load error:', error)
        setIsAdmin(false)
      } finally {
        setLoading(false)
      }
    }

    void loadAdminPage()
  }, [])

  function updateSubmissionDraft(
    id: number,
    field: keyof SubmissionDraft,
    value: string
  ) {
    setSubmissionDrafts((prev) => ({
      ...prev,
      [id]: {
        ...prev[id],
        [field]: value,
      },
    }))
  }

  async function handleApproveClaim(claim: ClaimRequest) {
    setActionLoadingKey(`claim-approve-${claim.id}`)
    setPageMessage('')
    try {
      const note = window.prompt('Optionaler Admin-Vermerk für die Genehmigung:', claim.admin_note ?? '')
      const { data: mergedCount, error } = await supabase.rpc('uhl_approve_profile_claim', { p_id: claim.id, p_note: note })
      if (error) {
        setPageMessage(`Fehler beim Genehmigen der Profilanfrage: ${error.message}`)
        return
      }
      setClaims(previous => previous.map(item => item.id === claim.id ? {
        ...item, status: 'approved', reviewed_at: new Date().toISOString(), admin_note: note?.trim() || null,
      } : item))
      setPageMessage(mergedCount > 0
        ? `Claim wurde genehmigt. ${mergedCount} Dublettenprofil(e) wurden mit dem Zielprofil zusammengeführt.`
        : 'Claim wurde genehmigt.')
    } finally {
      setActionLoadingKey(null)
    }
  }

  async function handleRejectClaim(claim: ClaimRequest) {
    setActionLoadingKey(`claim-reject-${claim.id}`)
    setPageMessage('')

    try {
      const note = window.prompt(
        'Optionaler Admin-Vermerk für die Ablehnung:',
        claim.admin_note ?? ''
      )

      const { data: updated, error: claimError } = await supabase
        .from('claim_requests')
        .update({
          status: 'rejected',
          reviewed_at: new Date().toISOString(),
          admin_note: note?.trim() ? note.trim() : null,
        })
        .eq('id', claim.id)
        .eq('status', 'pending')
        .select('id')
        .maybeSingle()

      if (claimError) {
        setPageMessage(
          `Fehler beim Aktualisieren der Claim-Anfrage: ${claimError.message}`
        )
        return
      }

      if (!updated) {
        setPageMessage('Diese Profilanfrage ist nicht mehr offen.')
        return
      }

      setClaims((prev) =>
        prev.map((item) =>
          item.id === claim.id
            ? {
                ...item,
                status: 'rejected',
                reviewed_at: new Date().toISOString(),
                admin_note: note?.trim() ? note.trim() : null,
              }
            : item
        )
      )

      setPageMessage('Claim wurde abgelehnt.')
    } catch (error: any) {
      setPageMessage(`Fehler: ${error?.message ?? 'Unbekannt'}`)
    } finally {
      setActionLoadingKey(null)
    }
  }

  async function handleApproveSubmission(submission: RecordSubmission) {
    const draft = submissionDrafts[submission.id]

    if (!draft) {
      setPageMessage('Kein Bearbeitungsstand für diese Einreichung gefunden.')
      return
    }

    setActionLoadingKey(`submission-approve-${submission.id}`)
    setPageMessage('')

    try {
      if (submission.garmin_source_key && submission.submission_type === 'private') {
        const review = {
          description: draft.description.trim() || null,
          country: draft.country.trim().toUpperCase() || null,
          location: draft.location.trim() || null,
          notes: draft.notes.trim() || null,
          admin_note: draft.admin_note.trim() || null,
          record_source: 'Garmin',
          status: 'approved',
          reviewed_at: new Date().toISOString(),
        }
        const { error } = await supabase.rpc('approve_garmin_submission', { p_id: submission.id, p_review: review })
        if (error) {
          setPageMessage(`Garmin-Einreichung konnte nicht genehmigt werden: ${error.message}`)
          return
        }
        setRecordSubmissions(prev => prev.map(item => item.id === submission.id ? { ...item, ...review } : item))
        setPageMessage('Garmin-Wanderung wurde privat genehmigt.')
        return
      }

      if (!draft.activity_date.trim()) {
        setPageMessage('Bitte fülle vor der Freigabe das Datum aus.')
        return
      }

      if (draft.submission_type === 'official_event') {
        if (
          !draft.activity_name.trim() ||
          !draft.official_distance_km.trim() ||
          !draft.actual_distance_km.trim()
        ) {
          setPageMessage(
            'Bei offiziellen Events müssen Eventname, offizielle Distanz und gelaufene Distanz ausgefüllt sein.'
          )
          return
        }
      }

      if (draft.submission_type !== 'official_event') {
        if (!(draft.actual_distance_km || draft.distance_km).trim()) {
          setPageMessage('Bitte gib eine Distanz an.')
          return
        }
      }

      const parsedDistance = Number(
        (draft.actual_distance_km || draft.distance_km).replace(',', '.')
      )
      let officialDistance: number | null = null

      if (draft.submission_type === 'official_event') {
        const parsedOfficial = Number(draft.official_distance_km.replace(',', '.'))

        if (!Number.isNaN(parsedOfficial) && parsedOfficial > 0) {
          officialDistance = parsedOfficial
        }
      }

      if (Number.isNaN(parsedDistance) || parsedDistance <= 0) {
        setPageMessage('Distanz ist ungültig.')
        return
      }

      const parsedElevation = draft.elevation_gain.trim()
        ? Number(draft.elevation_gain.replace(',', '.'))
        : null

      if (
        draft.elevation_gain.trim() &&
        (parsedElevation === null || Number.isNaN(parsedElevation))
      ) {
        setPageMessage('Höhenmeter sind ungültig.')
        return
      }

      const hasTime = !!draft.elapsed_time_text.trim()

      const timeHours = hasTime
        ? parseTimeTextToHours(draft.elapsed_time_text)
        : null

      if (hasTime && (timeHours === null || timeHours <= 0)) {
        setPageMessage(
          'Gesamtzeit ist ungültig. Bitte nutze z. B. 08:34 oder 08:34:12.'
        )
        return
      }

      const avgSpeed =
        timeHours && timeHours > 0
          ? Number((parsedDistance / timeHours).toFixed(2))
          : null

      const garminEvent = Boolean(submission.garmin_source_key)
      if (garminEvent && (draft.submission_type !== 'official_event' || officialDistance === null ||
        !Number.isFinite(officialDistance) || parsedDistance < officialDistance * 0.97)) {
        setPageMessage('Die Garmin-Aktivität muss mindestens 97% der offiziellen Eventdistanz abdecken.')
        return
      }

      let eventMasterId: number | null = null
      let eventDistanceId: number | null = null

      if (draft.submission_type === 'official_event') {
        const confirmEvent = (event: Pick<EventMasterMatch, 'title' | 'city' | 'country' | 'event_date'>) =>
          window.confirm(`Garmin-Teilnahme für „${event.title}“ in ${[event.city, event.country].filter(Boolean).join(', ') || 'Ort nicht angegeben'} am ${event.event_date} freigeben? Offizielle Distanz: ${officialDistance} km.`)
        if (submission.event_master_id) {
          eventMasterId = submission.event_master_id
          if (garminEvent) {
            const { data: event, error } = await supabase.from('events_master')
              .select('title,city,country,event_date').eq('id', eventMasterId).single()
            if (error) throw error
            if (!confirmEvent(event)) return
          }
        } else {
          const eventResult = await findOrCreateEventMaster(draft, garminEvent ? confirmEvent : undefined)
          if (!eventResult) return
          eventMasterId = eventResult.eventMasterId
        }

        eventDistanceId = await findOrCreateEventDistance(
          eventMasterId,
          officialDistance ?? parsedDistance,
          garminEvent,
        )
      }

      if (garminEvent) {
        const adminNote = draft.admin_note.trim() || null
        const { error } = await supabase.rpc('approve_garmin_event_submission', {
          p_id: submission.id, p_event_master_id: eventMasterId, p_event_distance_id: eventDistanceId,
          p_official_distance: officialDistance, p_admin_note: adminNote,
        })
        if (error) throw error

        setRecordSubmissions(prev => prev.map(item => item.id === submission.id ? {
          ...item, event_master_id: eventMasterId, status: 'approved',
          admin_note: adminNote, reviewed_at: new Date().toISOString(),
        } : item))
        setPageMessage('Die Garmin-Teilnahme wurde für die Eventrangliste freigegeben.')
        return
      }

      const record = {
        season_submission_id: submission.id,
        hiker_id: submission.hiker_id,
        is_public: submission.submission_type === 'official_event'
          ? true
          : submission.is_public,
        event_master_id: eventMasterId,
        event_distance_id: eventDistanceId,
        distance_km: parsedDistance,
        time_hours: timeHours,
        avg_speed: avgSpeed,
        activity_date: draft.activity_date,
        division: null,
        record_status: 'verified_admin_submission',
        verified: true,
        time_text: hasTime ? draft.elapsed_time_text.trim() : null,
        record_source: draft.record_source.trim() || 'user_submission',
        is_corrected: false,
        elevation_gain:
          parsedElevation !== null && !Number.isNaN(parsedElevation)
            ? parsedElevation
            : null,
        custom_title:
          draft.submission_type === 'private'
            ? draft.description.trim() || 'Private Wanderung'
            : null,
        custom_location:
          draft.submission_type === 'private'
            ? draft.location.trim() || null
            : null,
        custom_country:
          draft.submission_type === 'private'
            ? draft.country.trim() || null
            : null,
        
      }

      const review = {
        activity_name:
          draft.submission_type === 'official_event'
            ? draft.activity_name.trim()
            : 'Private Wanderung',
        description:
          draft.submission_type === 'private'
            ? draft.description.trim() || null
            : null,
        submission_type: draft.submission_type || 'private',
        activity_date: draft.activity_date,
        official_distance_km: officialDistance,
        actual_distance_km: parsedDistance,
        distance_km: parsedDistance,
        elapsed_time_text: hasTime ? draft.elapsed_time_text.trim() : null,
        elevation_gain:
          parsedElevation !== null && !Number.isNaN(parsedElevation)
            ? parsedElevation
            : null,
        country: draft.country.trim().toUpperCase() || null,
        location: draft.location.trim() || null,
        record_source: draft.record_source.trim() || null,
        notes: draft.notes.trim() || null,
        admin_note: draft.admin_note.trim() || null,
        status: 'approved',
        reviewed_at: new Date().toISOString(),
      }
      const { error: recordError } = await supabase.from('records').insert(record)
      if (recordError) {
        setPageMessage(`Fehler beim Schreiben in records: ${recordError.message}`)
        return
      }

      const { error: submissionError } = await supabase.from('record_submissions').update(review).eq('id', submission.id)

      if (submissionError) {
        setPageMessage(
          `Fehler beim Aktualisieren der Einreichung: ${submissionError.message}`
        )
        return
      }

      setRecordSubmissions((prev) =>
        prev.map((item) => item.id === submission.id
          ? { ...item, ...review }
          : item)
      )

      setPageMessage('Wanderung wurde genehmigt und in records übernommen.')
    } catch (error: any) {
      setPageMessage(`Fehler: ${error?.message ?? 'Unbekannt'}`)
    } finally {
      setActionLoadingKey(null)
    }
  }

  async function handleRejectSubmission(submission: RecordSubmission) {
    const draft = submissionDrafts[submission.id]

    if (!draft) {
      setPageMessage('Kein Bearbeitungsstand für diese Einreichung gefunden.')
      return
    }

    setActionLoadingKey(`submission-reject-${submission.id}`)
    setPageMessage('')

    try {
      const update = supabase.from('record_submissions').update({
        admin_note: draft.admin_note.trim() || null,
        status: 'rejected',
        reviewed_at: new Date().toISOString(),
      }).eq('id', submission.id)

      if (submission.garmin_source_key) update.eq('status', 'pending')
      const { error } = submission.garmin_source_key ? await update.select('id').single() : await update

      if (error) {
        setPageMessage(`Fehler beim Ablehnen der Einreichung: ${error.message}`)
        return
      }

      setRecordSubmissions((prev) =>
        prev.map((item) =>
          item.id === submission.id
            ? {
                ...item,
                admin_note: draft.admin_note.trim() || null,
                status: 'rejected',
                reviewed_at: new Date().toISOString(),
              }
            : item
        )
      )

      setPageMessage('Wanderung wurde abgelehnt.')
    } catch (error: any) {
      setPageMessage(`Fehler: ${error?.message ?? 'Unbekannt'}`)
    } finally {
      setActionLoadingKey(null)
    }
  }

    async function handleApproveCorrection(correction: RecordCorrection) {
      setActionLoadingKey(`correction-approve-${correction.id}`)
      setPageMessage('')

      try {
        const note = window.prompt(
          'Optionaler Admin-Vermerk für die Genehmigung:',
          correction.admin_note ?? ''
        )

        const { data: currentRecord, error: currentRecordError } = await supabase
          .from('records')
          .select(
            'id, event_master_id, event_distance_id, distance_km, time_text, time_hours, avg_speed, activity_date, elevation_gain, record_source, custom_title, custom_location, custom_country, garmin_verified'
          )
          .eq('id', correction.record_id)
          .single()

        if (currentRecordError || !currentRecord) {
          setPageMessage(
            `Fehler beim Laden des aktuellen Records: ${currentRecordError?.message ?? 'Unbekannt'}`
          )
          return
        }

        if (!currentRecord.garmin_verified) {
          const isOfficialEvent = !!currentRecord.event_master_id

          const nextDistance =
            !isOfficialEvent
              ? typeof correction.actual_distance_km === 'number'
                ? correction.actual_distance_km
                : currentRecord.distance_km
              : currentRecord.distance_km

          const nextTimeText = correction.proposed_time_text?.trim() || null
          const nextTimeHours = nextTimeText
            ? parseTimeTextToHours(nextTimeText)
            : null

          if (nextTimeText && (nextTimeHours === null || nextTimeHours <= 0)) {
            setPageMessage(
              'Gesamtzeit ist ungültig. Bitte nutze z. B. 08:34 oder 08:34:12.'
            )
            return
          }

          const nextAvgSpeed =
            nextDistance && nextTimeHours && nextTimeHours > 0
              ? Number((nextDistance / nextTimeHours).toFixed(2))
              : null

          const nextElevationGain =
            typeof correction.elevation_gain === 'number'
              ? correction.elevation_gain
              : currentRecord.elevation_gain

          const nextRecordSource =
            correction.record_source?.trim() || currentRecord.record_source || null

          const nextActivityDate =
            !isOfficialEvent
              ? correction.activity_date || currentRecord.activity_date || null
              : currentRecord.activity_date || null

          const nextCustomTitle =
            !isOfficialEvent
              ? correction.activity_name?.trim() || currentRecord.custom_title || null
              : currentRecord.custom_title || null

          const nextCustomLocation =
            !isOfficialEvent
              ? correction.location?.trim() || currentRecord.custom_location || null
              : currentRecord.custom_location || null

          const nextCustomCountry =
            !isOfficialEvent
              ? correction.country?.trim() || currentRecord.custom_country || null
              : currentRecord.custom_country || null

          const { error: recordError } = await supabase
            .from('records')
            .update({
              distance_km: nextDistance,
              time_text: nextTimeText,
              time_hours: nextTimeHours,
              avg_speed: nextAvgSpeed,
              activity_date: nextActivityDate,
              elevation_gain: nextElevationGain,
              record_source: nextRecordSource,
              custom_title: nextCustomTitle,
              custom_location: nextCustomLocation,
              custom_country: nextCustomCountry,
              is_corrected: true,
            })
            .eq('id', correction.record_id)

          if (recordError) {
            setPageMessage(
              `Fehler beim Aktualisieren des Records: ${recordError.message}`
            )
            return
          }
        }

        const { error: correctionError } = await supabase
          .from('record_corrections')
          .update({
            status: 'approved',
            admin_note: note?.trim() ? note.trim() : null,
            reviewed_at: new Date().toISOString(),
          })
          .eq('id', correction.id)

        if (correctionError) {
          setPageMessage(
            `Fehler beim Aktualisieren der Bearbeitung: ${correctionError.message}`
          )
          return
        }

        setRecordCorrections((prev) =>
          prev.map((item) =>
            item.id === correction.id
              ? {
                  ...item,
                  status: 'approved',
                  admin_note: note?.trim() ? note.trim() : null,
                  reviewed_at: new Date().toISOString(),
                }
              : item
          )
        )

        setPageMessage('Eintrags-Bearbeitung wurde genehmigt.')
      } catch (error: any) {
        setPageMessage(`Fehler: ${error?.message ?? 'Unbekannt'}`)
      } finally {
        setActionLoadingKey(null)
      }
    }

    async function handleRejectCorrection(correction: RecordCorrection) {
      setActionLoadingKey(`correction-reject-${correction.id}`)
      setPageMessage('')

      try {
        const note = window.prompt(
          'Optionaler Admin-Vermerk für die Ablehnung:',
          correction.admin_note ?? ''
        )

        const { error } = await supabase
          .from('record_corrections')
          .update({
            status: 'rejected',
            admin_note: note?.trim() ? note.trim() : null,
            reviewed_at: new Date().toISOString(),
          })
          .eq('id', correction.id)

        if (error) {
          setPageMessage(
            `Fehler beim Ablehnen der Bearbeitung: ${error.message}`
          )
          return
        }

        setRecordCorrections((prev) =>
          prev.map((item) =>
            item.id === correction.id
              ? {
                  ...item,
                  status: 'rejected',
                  admin_note: note?.trim() ? note.trim() : null,
                  reviewed_at: new Date().toISOString(),
                }
              : item
          )
        )

        setPageMessage('Eintrags-Bearbeitung wurde abgelehnt.')
      } catch (error: any) {
        setPageMessage(`Fehler: ${error?.message ?? 'Unbekannt'}`)
      } finally {
        setActionLoadingKey(null)
      }
    }

  const pendingClaims = useMemo(
    () => claims.filter((claim) => claim.status === 'pending'),
    [claims]
  )

  const approvedClaims = useMemo(
    () => claims.filter((claim) => claim.status === 'approved'),
    [claims]
  )

  const rejectedClaims = useMemo(
    () => claims.filter((claim) => claim.status === 'rejected'),
    [claims]
  )

  const resolvedClaims = useMemo(
    () => claims.filter((claim) => claim.status !== 'pending'),
    [claims]
  )

  const pendingSubmissions = useMemo(
    () =>
      recordSubmissions.filter((submission) => submission.status === 'pending'),
    [recordSubmissions]
  )

  const resolvedSubmissions = useMemo(
    () =>
      recordSubmissions.filter((submission) => submission.status !== 'pending'),
    [recordSubmissions]
  )

  const pendingCorrections = useMemo(
    () =>
      recordCorrections.filter((correction) => correction.status === 'pending'),
    [recordCorrections]
  )

  const resolvedCorrections = useMemo(
    () =>
      recordCorrections.filter((correction) => correction.status !== 'pending'),
    [recordCorrections]
  )

  if (loading) {
    return (
      <main className="min-h-screen bg-[#141312] px-6 py-12 text-stone-100 md:px-10">
        <div className="mx-auto max-w-6xl">
          <ProfileBrandBar />
          <div className="mt-8 rounded-[2rem] border border-white/10 bg-white/[0.04] p-8 shadow-xl shadow-black/10">
            <h1 className="text-2xl font-bold text-white">
              Admin-Bereich wird geladen…
            </h1>
            <p className="mt-3 text-stone-400">Einen Moment bitte.</p>
          </div>
        </div>
      </main>
    )
  }

  if (!isAdmin) {
    return (
      <main className="min-h-screen bg-[#141312] px-6 py-12 text-stone-100 md:px-10">
        <div className="mx-auto max-w-6xl">
          <ProfileBrandBar />
          <Link
            href="/"
            className="text-sm text-stone-400 transition hover:text-white"
          >
            ← Zurück zur Startseite
          </Link>

          <div className="mt-8 rounded-[2rem] border border-white/10 bg-white/[0.04] p-8 shadow-xl shadow-black/10">
            <h1 className="text-2xl font-bold text-white">Kein Zugriff</h1>
            <p className="mt-3 text-stone-400">
              Dieser Bereich ist nur für Admins verfügbar.
            </p>
          </div>
        </div>
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-[#141312] px-6 py-12 text-stone-100 md:px-10">
      <div className="mx-auto max-w-6xl">
        <ProfileBrandBar />

        <Link
          href="/"
          className="text-sm text-stone-400 transition hover:text-white"
        >
          ← Zurück zur Startseite
        </Link>

        <DashboardEvents />
        <GarminMonitoring />
        <MemberMessages />

        <section className="mt-8 rounded-[2rem] border border-white/10 bg-gradient-to-b from-white/[0.06] to-white/[0.03] p-6 shadow-2xl shadow-black/20 backdrop-blur-sm md:p-8">
          <div>
            <div className="text-sm font-semibold uppercase tracking-[0.24em] text-stone-400">
              Admin-Bereich
            </div>

            <h1 className="mt-2 text-4xl font-bold tracking-tight text-white md:text-5xl">
              Moderation
            </h1>

            <p className="mt-4 text-sm text-stone-400">
              Eingeloggt als{' '}
              <span className="font-semibold text-stone-200">{userEmail}</span>
            </p>

            {/* SHOP-ADMINISTRATION */}
            <div className="mt-6 flex flex-wrap gap-3">
              <EventReviewsTile />
              <Link
                href="/admin/events"
                className="inline-flex items-center gap-3 rounded-2xl border border-white/15 bg-white/5 px-6 py-4 text-sm font-semibold text-stone-100 transition hover:bg-white/10"
              >
                <span className="text-lg">↗</span>
                Veranstaltungen verwalten
              </Link>
              <Link
                href="/admin/partners"
                className="inline-flex items-center gap-3 rounded-2xl border border-white/15 bg-white/5 px-6 py-4 text-sm font-semibold text-stone-100 transition hover:bg-white/10"
              >
                <span className="text-lg">↗</span>
                Partner & Werbung
              </Link>
              <Link
                href="/admin/shop"
                className="inline-flex items-center gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-6 py-4 text-sm font-semibold text-emerald-200 transition hover:border-emerald-400/50 hover:bg-emerald-500/20"
              >
                <span className="text-lg">↗</span>
                ULTIMATE Outdoor Store verwalten
              </Link>
              {(
              <Link
                href="/admin/milestone-shop"
                className="inline-flex items-center gap-3 rounded-2xl border border-cyan-400/30 bg-cyan-400/10 px-6 py-4 text-sm font-semibold text-cyan-200 transition hover:border-cyan-400/50 hover:bg-cyan-400/20"
              >
                <span className="text-lg">↗</span>
                Milestone-Shop verwalten
              </Link>
              )}
            </div>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-4">
            <div className="rounded-2xl border border-white/8 bg-black/10 p-4">
              <div className="text-xs uppercase tracking-[0.18em] text-stone-500">
                Claims offen
              </div>
              <div className="mt-2 text-2xl font-bold text-white">
                {pendingClaims.length}
              </div>
            </div>

            <div className="rounded-2xl border border-white/8 bg-black/10 p-4">
              <div className="text-xs uppercase tracking-[0.18em] text-stone-500">
                Claims genehmigt
              </div>
              <div className="mt-2 text-2xl font-bold text-white">
                {approvedClaims.length}
              </div>
            </div>

            <div className="rounded-2xl border border-white/8 bg-black/10 p-4">
              <div className="text-xs uppercase tracking-[0.18em] text-stone-500">
                Claims abgelehnt
              </div>
              <div className="mt-2 text-2xl font-bold text-white">
                {rejectedClaims.length}
              </div>
            </div>

            <div className="rounded-2xl border border-white/8 bg-black/10 p-4">
              <div className="text-xs uppercase tracking-[0.18em] text-stone-500">
                Records offen
              </div>
              <div className="mt-2 text-2xl font-bold text-white">
                {pendingSubmissions.length}
              </div>
            </div>
          </div>

          {pageMessage ? (
            <div className="mt-6 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-stone-200">
              {pageMessage}
            </div>
          ) : null}
        </section>

        <section className="mt-10">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold text-white">
                Offene Claim-Anfragen
              </h2>
              <p className="mt-1 text-sm text-stone-400">
                Hier stehen nur noch Claims, die aktuell bearbeitet werden müssen.
              </p>
            </div>

            <div className="hidden text-xs uppercase tracking-[0.2em] text-stone-500 md:block">
              Offen
            </div>
          </div>



          <div className="space-y-4">
            {pendingClaims.length === 0 ? (
              <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-5 text-stone-400">
                Aktuell keine offenen Claim-Anfragen.
              </div>
            ) : (
              pendingClaims.map((claim) => (
                <div
                  key={claim.id}
                  className="rounded-[1.75rem] border border-white/10 bg-white/[0.04] p-5 shadow-xl shadow-black/10"
                >
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="text-sm text-stone-500">
                        Anfrage vom {formatDate(claim.created_at)}
                      </div>

                      <div className="mt-1 text-xl font-semibold text-white">
                        {claim.profile_name ?? 'Unbekanntes Profil'}
                      </div>

                      <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-stone-400">
                        <span>E-Mail: {claim.email ?? '—'}</span>
                        <span>·</span>
                        <span>Hiker-ID: {claim.hiker_id}</span>
                      </div>
                    </div>

                    <div
                      className={`inline-flex rounded-full px-3 py-1 text-xs ${getStatusClass(
                        claim.status
                      )}`}
                    >
                      {claim.status ?? 'pending'}
                    </div>
                  </div>

                  <div className="mt-5 grid gap-3 md:grid-cols-2">
                    <div className="rounded-2xl border border-white/8 bg-black/10 p-4">
                      <div className="text-xs uppercase tracking-[0.18em] text-stone-500">
                        Begründung
                      </div>
                      <div className="mt-2 text-sm leading-6 text-stone-200">
                        {claim.message ?? '—'}
                      </div>
                    </div>

                    <div className="rounded-2xl border border-white/8 bg-black/10 p-4">
                      <div className="text-xs uppercase tracking-[0.18em] text-stone-500">
                        Nachweis
                      </div>

                      <div className="mt-2 text-sm text-stone-200">
                        {claim.proof_url ? (
                          <a
                            href={claim.proof_url}
                            target="_blank"
                            rel="noreferrer"
                            className="font-medium text-white underline underline-offset-4 transition hover:text-stone-300"
                          >
                            Nachweis öffnen
                          </a>
                        ) : (
                          '—'
                        )}
                      </div>

                      {claim.social_link ? (
                        <div className="mt-4">
                          <div className="text-xs uppercase tracking-[0.18em] text-stone-500">
                            Social Link
                          </div>
                          <a
                            href={claim.social_link}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-2 inline-block text-sm font-medium text-white underline underline-offset-4 transition hover:text-stone-300"
                          >
                            Social Profil öffnen
                          </a>
                        </div>
                      ) : null}
                    </div>
                  </div>

                  {(claim.admin_note || claim.reviewed_at) && (
                    <div className="mt-4 rounded-2xl border border-white/8 bg-black/10 p-4">
                      <div className="text-xs uppercase tracking-[0.18em] text-stone-500">
                        Review-Vermerk
                      </div>

                      <div className="mt-2 text-sm text-stone-200">
                        {claim.admin_note ?? 'Kein Vermerk'}
                      </div>

                      <div className="mt-2 text-xs text-stone-500">
                        Reviewed: {formatDate(claim.reviewed_at)}
                      </div>
                    </div>
                  )}

                  <div className="mt-4 flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => handleApproveClaim(claim)}
                      disabled={actionLoadingKey === `claim-approve-${claim.id}`}
                      className="rounded-2xl border border-emerald-400/30 bg-emerald-400/12 px-4 py-2 text-sm font-medium text-emerald-200 transition hover:bg-emerald-400/18 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {actionLoadingKey === `claim-approve-${claim.id}`
                        ? 'Wird verarbeitet…'
                        : 'Genehmigen'}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleRejectClaim(claim)}
                      disabled={actionLoadingKey === `claim-reject-${claim.id}`}
                      className="rounded-2xl border border-red-400/30 bg-red-400/12 px-4 py-2 text-sm font-medium text-red-200 transition hover:bg-red-400/18 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {actionLoadingKey === `claim-reject-${claim.id}`
                        ? 'Wird verarbeitet…'
                        : 'Ablehnen'}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="mt-12">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold text-white">
                Offene Eintrags-Bearbeitungen
              </h2>
              <p className="mt-1 text-sm text-stone-400">
                Ergänzungen und Korrekturen bestehender Records prüfen.
              </p>
            </div>

            <div className="hidden text-xs uppercase tracking-[0.2em] text-stone-500 md:block">
              Offen
            </div>
          </div>

          <div className="space-y-4">
           {pendingCorrections.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-5 text-stone-400">
              Aktuell keine offenen Bearbeitungen.
            </div>
          ) : (
            pendingCorrections.map((correction) => {
              const currentRecord = currentCorrectionRecords[correction.record_id]

              return (
                <div
                  key={correction.id}
                  className="rounded-[1.75rem] border border-white/10 bg-white/[0.04] p-5 shadow-xl shadow-black/10"
                >
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="text-sm text-stone-500">
                        Eingereicht am {formatDate(correction.created_at)}
                      </div>

                      <div className="mt-1 text-xl font-semibold text-white">
                        {correction.activity_name ?? currentRecord?.custom_title ?? 'Unbekannter Eintrag'}
                      </div>

                      <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-stone-400">
                        <span>Record-ID: {correction.record_id}</span>
                        <span>·</span>
                        <span>Hiker-ID: {correction.hiker_id}</span>
                      </div>
                    </div>

                    <div
                      className={`inline-flex rounded-full px-3 py-1 text-xs ${getStatusClass(
                        correction.status
                      )}`}
                    >
                      {correction.status ?? 'pending'}
                    </div>
                  </div>

                  <div className="mt-5">
                    <div className="mb-3 text-xs uppercase tracking-[0.18em] text-stone-500">
                      Geänderte Felder
                    </div>

                    <div className="grid gap-3 md:grid-cols-2">
                      {renderDiffRow(
                        'Titel',
                        currentRecord?.custom_title,
                        correction.activity_name
                      )}

                      {renderDiffRow(
                        'Datum',
                        currentRecord?.activity_date,
                        correction.activity_date
                      )}

                      {!currentRecord?.event_master_id &&
                        renderDiffRow(
                          'Distanz',
                          currentRecord?.distance_km,
                          correction.actual_distance_km
                        )}

                      {renderDiffRow(
                        'Zeit',
                        currentRecord?.time_text,
                        correction.proposed_time_text
                      )}

                      {renderDiffRow(
                        'Höhenmeter',
                        currentRecord?.elevation_gain,
                        correction.elevation_gain
                      )}

                      {!currentRecord?.event_master_id &&
                        renderDiffRow(
                          'Land',
                          currentRecord?.custom_country,
                          correction.country
                        )}

                      {!currentRecord?.event_master_id &&
                        renderDiffRow(
                          'Ort',
                          currentRecord?.custom_location,
                          correction.location
                        )}

                      {renderDiffRow(
                        'Veranstalter',
                        currentRecord?.record_source,
                        correction.record_source
                      )}
                    </div>

                    {[
                      renderDiffRow('Titel', currentRecord?.custom_title, correction.activity_name),
                      renderDiffRow('Beschreibung', currentRecord?.custom_description, correction.description),
                      renderDiffRow('Datum', currentRecord?.activity_date, correction.activity_date),
                      !currentRecord?.event_master_id
                        ? renderDiffRow('Distanz', currentRecord?.distance_km, correction.actual_distance_km)
                        : null,
                      renderDiffRow('Zeit', currentRecord?.time_text, correction.proposed_time_text),
                      renderDiffRow('Höhenmeter', currentRecord?.elevation_gain, correction.elevation_gain),
                      !currentRecord?.event_master_id
                        ? renderDiffRow('Land', currentRecord?.custom_country, correction.country)
                        : null,
                      !currentRecord?.event_master_id
                        ? renderDiffRow('Ort', currentRecord?.custom_location, correction.location)
                        : null,
                      renderDiffRow('Veranstalter', currentRecord?.record_source, correction.record_source),
                    ].filter(Boolean).length === 0 ? (
                      <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 text-sm text-stone-400">
                        Keine inhaltlichen Änderungen erkannt.
                      </div>
                    ) : null}
                  </div>

                  <div className="mt-5 grid gap-3 md:grid-cols-2">
                    <div className="rounded-2xl border border-white/8 bg-black/10 p-4">
                      <div className="text-xs uppercase tracking-[0.18em] text-stone-500">
                        User-Notiz
                      </div>

                      <div className="mt-2 text-sm text-stone-200">
                        {correction.notes ?? '—'}
                      </div>

                      {correction.proof_url ? (
                        <div className="mt-4">
                          <a
                            href={correction.proof_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-block text-sm font-medium text-white underline underline-offset-4 transition hover:text-stone-300"
                          >
                            Nachweis öffnen
                          </a>
                        </div>
                      ) : null}
                    </div>

                    <div className="rounded-2xl border border-white/8 bg-black/10 p-4">
                      <div className="text-xs uppercase tracking-[0.18em] text-stone-500">
                        Admin-Notiz
                      </div>

                      <div className="mt-2 text-sm text-stone-200">
                        {correction.admin_note ?? '—'}
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => handleApproveCorrection(correction)}
                      disabled={actionLoadingKey === `correction-approve-${correction.id}`}
                      className="rounded-2xl border border-emerald-400/30 bg-emerald-400/12 px-4 py-2 text-sm font-medium text-emerald-200 transition hover:bg-emerald-400/18 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {actionLoadingKey === `correction-approve-${correction.id}`
                        ? 'Wird verarbeitet…'
                        : 'Genehmigen'}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleRejectCorrection(correction)}
                      disabled={actionLoadingKey === `correction-reject-${correction.id}`}
                      className="rounded-2xl border border-red-400/30 bg-red-400/12 px-4 py-2 text-sm font-medium text-red-200 transition hover:bg-red-400/18 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {actionLoadingKey === `correction-reject-${correction.id}`
                        ? 'Wird verarbeitet…'
                        : 'Ablehnen'}
                    </button>
                  </div>
                </div>
              )
            })
          )} 
          </div>
        </section>

        <section className="mt-12">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold text-white">
                Offene Wanderungs-Einreichungen
              </h2>
              <p className="mt-1 text-sm text-stone-400">
                Neue Einreichungen prüfen, anpassen und dann freigeben.
              </p>
            </div>

            <div className="hidden text-xs uppercase tracking-[0.2em] text-stone-500 md:block">
              Offen
            </div>
          </div>

          <div className="space-y-4">
            {pendingSubmissions.length === 0 ? (
              <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-5 text-stone-400">
                Aktuell keine offenen Wanderungs-Einreichungen.
              </div>
            ) : (
              pendingSubmissions.map((submission) => {
                const draft =
                  submissionDrafts[submission.id] ??
                  createSubmissionDraft(submission)

                return (
                  <div
                    key={submission.id}
                    className="rounded-[1.75rem] border border-white/10 bg-white/[0.04] p-5 shadow-xl shadow-black/10"
                  >
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                      <div className="min-w-0 flex-1">
                        <div className="text-sm text-stone-500">
                          Eingereicht am {formatDate(submission.created_at)}
                        </div>

                        <div className="mt-1 text-xl font-semibold text-white">
                          {submission.submission_type === 'official_event'
                            ? submission.activity_name
                            : submission.description || 'Private Wanderung'}
                        </div>

                        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-stone-400">
                          <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-1">
                            {submission.submission_type === 'official_event'
                              ? 'Offizielles Event'
                              : 'Private Wanderung'}
                          </span>
                        </div>

                        <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-stone-400">
                          <span>Hiker-ID: {submission.hiker_id ?? '—'}</span>
                          <span>·</span>
                          <span>User-ID: {submission.user_id}</span>
                        </div>
                      </div>

                      <div
                        className={`inline-flex rounded-full px-3 py-1 text-xs ${getStatusClass(
                          submission.status
                        )}`}
                      >
                        {submission.status ?? 'pending'}
                      </div>
                    </div>

                    <div className="mt-5 grid gap-3 md:grid-cols-2">
                      <div className="rounded-2xl border border-white/8 bg-black/10 p-4">
                        <div className="mb-3 text-xs uppercase tracking-[0.18em] text-stone-500">
                          Bearbeitbare Daten
                        </div>

                        <div className="space-y-3">
                          {submission.submission_type === 'official_event' ? (
                            <div>
                              <label className="mb-2 block text-sm text-stone-300">
                                Name des offiziellen Events
                              </label>
                              <input
                                type="text"
                                value={draft.activity_name}
                                readOnly={Boolean(submission.garmin_source_key && submission.event_master_id)}
                                onChange={(e) =>
                                  updateSubmissionDraft(
                                    submission.id,
                                    'activity_name',
                                    e.target.value
                                  )
                                }
                                className="w-full rounded-2xl border border-white/10 bg-black/15 px-4 py-3 text-sm text-white outline-none"
                              />
                            </div>
                          ) : (
                            <div>
                              <label className="mb-2 block text-sm text-stone-300">
                                Beschreibung
                              </label>
                              <input
                                type="text"
                                value={draft.description}
                                onChange={(e) =>
                                  updateSubmissionDraft(
                                    submission.id,
                                    'description',
                                    e.target.value
                                  )
                                }
                                className="w-full rounded-2xl border border-white/10 bg-black/15 px-4 py-3 text-sm text-white outline-none"
                              />
                            </div>
                          )}

                          <div className="grid gap-3 md:grid-cols-2">
                            <div>
                              <label className="mb-2 block text-sm text-stone-300">
                                Datum
                              </label>
                              <input
                                type="date"
                                value={draft.activity_date}
                                readOnly={Boolean(submission.garmin_source_key)}
                                onChange={(e) =>
                                  updateSubmissionDraft(
                                    submission.id,
                                    'activity_date',
                                    e.target.value
                                  )
                                }
                                className="w-full rounded-2xl border border-white/10 bg-black/15 px-4 py-3 text-sm text-white outline-none"
                              />
                            </div>

                            {submission.submission_type === 'official_event' ? (
                              <div className="grid gap-3 md:grid-cols-2">
                                <div>
                                  <label className="mb-2 block text-sm text-stone-300">
                                    Offizielle Distanz
                                  </label>
                                  <input
                                    type="text"
                                    value={draft.official_distance_km}
                                    onChange={(e) =>
                                      updateSubmissionDraft(
                                        submission.id,
                                        'official_distance_km',
                                        e.target.value
                                      )
                                    }
                                    className="w-full rounded-2xl border border-white/10 bg-black/15 px-4 py-3 text-sm text-white outline-none"
                                  />
                                </div>

                                <div>
                                  <label className="mb-2 block text-sm text-stone-300">
                                    Gelaufene Distanz
                                  </label>
                                  <input
                                    type="text"
                                    value={draft.actual_distance_km}
                                readOnly={Boolean(submission.garmin_source_key)}
                                    onChange={(e) =>
                                      updateSubmissionDraft(
                                        submission.id,
                                        'actual_distance_km',
                                        e.target.value
                                      )
                                    }
                                    className="w-full rounded-2xl border border-white/10 bg-black/15 px-4 py-3 text-sm text-white outline-none"
                                  />
                                </div>
                              </div>
                            ) : (
                              <div>
                                <label className="mb-2 block text-sm text-stone-300">
                                  Distanz
                                </label>
                                <input
                                  type="text"
                                  value={draft.actual_distance_km}
                                readOnly={Boolean(submission.garmin_source_key)}
                                  onChange={(e) =>
                                    updateSubmissionDraft(
                                      submission.id,
                                      'actual_distance_km',
                                      e.target.value
                                    )
                                  }
                                  className="w-full rounded-2xl border border-white/10 bg-black/15 px-4 py-3 text-sm text-white outline-none"
                                />
                              </div>
                            )}
                          </div>

                          <div className="grid gap-3 md:grid-cols-2">
                            <div>
                              <label className="mb-2 block text-sm text-stone-300">
                                Gesamtzeit
                              </label>
                              <input
                                type="text"
                                value={draft.elapsed_time_text}
                                readOnly={Boolean(submission.garmin_source_key)}
                                onChange={(e) =>
                                  updateSubmissionDraft(
                                    submission.id,
                                    'elapsed_time_text',
                                    e.target.value
                                  )
                                }
                                className="w-full rounded-2xl border border-white/10 bg-black/15 px-4 py-3 text-sm text-white outline-none"
                              />
                            </div>

                            <div>
                              <label className="mb-2 block text-sm text-stone-300">
                                Höhenmeter
                              </label>
                              <input
                                type="text"
                                value={draft.elevation_gain}
                                readOnly={Boolean(submission.garmin_source_key)}
                                onChange={(e) =>
                                  updateSubmissionDraft(
                                    submission.id,
                                    'elevation_gain',
                                    e.target.value
                                  )
                                }
                                className="w-full rounded-2xl border border-white/10 bg-black/15 px-4 py-3 text-sm text-white outline-none"
                              />
                            </div>
                          </div>

                          <div className="grid gap-3 md:grid-cols-3">
                            <div>
                              <label className="mb-2 block text-sm text-stone-300">
                                Land
                              </label>
                              <input
                                type="text"
                                value={draft.country}
                                readOnly={Boolean(submission.garmin_source_key && submission.event_master_id)}
                                onChange={(e) =>
                                  updateSubmissionDraft(
                                    submission.id,
                                    'country',
                                    e.target.value
                                  )
                                }
                                className="w-full rounded-2xl border border-white/10 bg-black/15 px-4 py-3 text-sm text-white outline-none"
                              />
                            </div>

                            <div>
                              <label className="mb-2 block text-sm text-stone-300">
                                Ort
                              </label>
                              <input
                                type="text"
                                value={draft.location}
                                readOnly={Boolean(submission.garmin_source_key && submission.event_master_id)}
                                onChange={(e) =>
                                  updateSubmissionDraft(
                                    submission.id,
                                    'location',
                                    e.target.value
                                  )
                                }
                                className="w-full rounded-2xl border border-white/10 bg-black/15 px-4 py-3 text-sm text-white outline-none"
                              />
                            </div>

                            <div>
                              <label className="mb-2 block text-sm text-stone-300">
                                Veranstalter
                              </label>
                              <input
                                type="text"
                                value={draft.record_source}
                                readOnly={Boolean(submission.garmin_source_key && (submission.submission_type === 'private' || submission.event_master_id))}
                                onChange={(e) =>
                                  updateSubmissionDraft(
                                    submission.id,
                                    'record_source',
                                    e.target.value
                                  )
                                }
                                placeholder="z. B. Ultramarsch"
                                className="w-full rounded-2xl border border-white/10 bg-black/15 px-4 py-3 text-sm text-white outline-none"
                              />
                            </div>
                          </div>

                          <div>
                            <label className="mb-2 block text-sm text-stone-300">
                              User-Notiz
                            </label>
                            <textarea
                              value={draft.notes}
                              onChange={(e) =>
                                updateSubmissionDraft(
                                  submission.id,
                                  'notes',
                                  e.target.value
                                )
                              }
                              rows={3}
                              className="w-full rounded-2xl border border-white/10 bg-black/15 px-4 py-3 text-sm text-white outline-none"
                            />
                          </div>

                          <div>
                            <label className="mb-2 block text-sm text-stone-300">
                              Admin-Notiz
                            </label>
                            <textarea
                              value={draft.admin_note}
                              onChange={(e) =>
                                updateSubmissionDraft(
                                  submission.id,
                                  'admin_note',
                                  e.target.value
                                )
                              }
                              rows={3}
                              className="w-full rounded-2xl border border-white/10 bg-black/15 px-4 py-3 text-sm text-white outline-none"
                            />
                          </div>
                        </div>
                      </div>

                      <div className="rounded-2xl border border-white/8 bg-black/10 p-4">
                        <div className="text-xs uppercase tracking-[0.18em] text-stone-500">
                          Nachweis
                        </div>

                        <div className="mt-3">
                          {eligibility(submission.actual_distance_km ?? submission.distance_km, submission.elevation_gain) === 'exception' && (
                            <p className="mb-3 font-semibold text-amber-300">Außerhalb der regulären Zulassungsgrenzen · Kulanzentscheidung möglich</p>
                          )}
                          {submission.garmin_source_key ? (
                            <p className="text-sm text-stone-300">Garmin Connect · Angaben zur Prüfung eingereicht</p>
                          ) : submission.proof_image_url?.startsWith('activity-original:') ? (
                            <ActivityOriginal id={submission.id} submission={submission} />
                          ) : submission.proof_image_url?.startsWith(privateScreenshotPrefix) ? (
                            <div className="space-y-2">
                              {privateScreenshotPaths(submission.proof_image_url, submission.user_id).map((path, index) => (
                                <PrivateScreenshotProof key={path} path={path} index={index} />
                              ))}
                            </div>
                          ) : submission.proof_image_url?.startsWith(screenshotProofPrefix) ? (
                            <ul className="space-y-2">
                              {screenshotProofUrls(submission.proof_image_url).map((url, index) => (
                                <li key={url}><a href={url} target="_blank" rel="noreferrer" className="text-sm text-white underline">
                                  Original-Screenshot {index + 1} öffnen
                                </a></li>
                              ))}
                            </ul>
                          ) : <a
                            href={submission.proof_image_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-block text-sm font-medium text-white underline underline-offset-4 transition hover:text-stone-300"
                          >
                            Nachweis öffnen
                          </a>}
                        </div>

                        {(draft.admin_note || submission.reviewed_at) && (
                          <div className="mt-6 rounded-2xl border border-white/8 bg-black/10 p-4">
                            <div className="text-xs uppercase tracking-[0.18em] text-stone-500">
                              Review-Vermerk
                            </div>

                            <div className="mt-2 text-sm text-stone-200">
                              {draft.admin_note || 'Kein Vermerk'}
                            </div>

                            <div className="mt-2 text-xs text-stone-500">
                              Reviewed: {formatDate(submission.reviewed_at)}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-3">
                      <button
                        type="button"
                        onClick={() => handleApproveSubmission(submission)}
                        disabled={
                          actionLoadingKey ===
                          `submission-approve-${submission.id}`
                        }
                        className="rounded-2xl border border-emerald-400/30 bg-emerald-400/12 px-4 py-2 text-sm font-medium text-emerald-200 transition hover:bg-emerald-400/18 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {actionLoadingKey ===
                        `submission-approve-${submission.id}`
                          ? 'Wird verarbeitet…'
                          : submission.garmin_source_key && submission.submission_type === 'private' ? 'Privat genehmigen' : 'Anpassen & genehmigen'}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleRejectSubmission(submission)}
                        disabled={
                          actionLoadingKey ===
                          `submission-reject-${submission.id}`
                        }
                        className="rounded-2xl border border-red-400/30 bg-red-400/12 px-4 py-2 text-sm font-medium text-red-200 transition hover:bg-red-400/18 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {actionLoadingKey ===
                        `submission-reject-${submission.id}`
                          ? 'Wird verarbeitet…'
                          : 'Ablehnen'}
                      </button>
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </section>

        <section className="mt-12">
          <button
            type="button"
            onClick={() => setShowResolvedClaims((prev) => !prev)}
            className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-stone-200 transition hover:bg-white/[0.06]"
          >
            {showResolvedClaims
              ? `Bearbeitete Claims ausblenden (${resolvedClaims.length})`
              : `Bearbeitete Claims anzeigen (${resolvedClaims.length})`}
          </button>

          {showResolvedClaims ? (
            <div className="mt-4 space-y-3">
              {resolvedClaims.length === 0 ? (
                <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 text-sm text-stone-400">
                  Keine bearbeiteten Claims vorhanden.
                </div>
              ) : (
                resolvedClaims.map((claim) => (
                  <div
                    key={claim.id}
                    className="rounded-2xl border border-white/10 bg-black/10 p-4"
                  >
                    <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-white">
                          {claim.profile_name ?? 'Unbekanntes Profil'}
                        </div>
                        <div className="mt-1 text-xs text-stone-500">
                          {claim.email ?? '—'} · Hiker-ID {claim.hiker_id} ·{' '}
                          {formatDate(claim.reviewed_at ?? claim.created_at)}
                        </div>
                      </div>

                      <div
                        className={`inline-flex rounded-full px-3 py-1 text-xs ${getStatusClass(
                          claim.status
                        )}`}
                      >
                        {claim.status ?? '—'}
                      </div>
                    </div>

                    {claim.admin_note ? (
                      <div className="mt-3 text-sm text-stone-300">
                        {claim.admin_note}
                      </div>
                    ) : null}
                  </div>
                ))
              )}
            </div>
          ) : null}
        </section>

        <section className="mt-8">
          <button
            type="button"
            onClick={() => setShowResolvedCorrections((prev) => !prev)}
            className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-stone-200 transition hover:bg-white/[0.06]"
          >
            {showResolvedCorrections
              ? `Bearbeitete Bearbeitungen ausblenden (${resolvedCorrections.length})`
              : `Bearbeitete Bearbeitungen anzeigen (${resolvedCorrections.length})`}
          </button>

          {showResolvedCorrections ? (
            <div className="mt-4 space-y-3">
              {resolvedCorrections.length === 0 ? (
                <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 text-sm text-stone-400">
                  Keine bearbeiteten Bearbeitungen vorhanden.
                </div>
              ) : (
                resolvedCorrections.map((correction) => (
                  <div
                    key={correction.id}
                    className="rounded-2xl border border-white/10 bg-black/10 p-4"
                  >
                    <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-white">
                          {correction.activity_name ?? 'Unbekannter Eintrag'}
                        </div>
                        <div className="mt-1 text-xs text-stone-500">
                          Record-ID {correction.record_id} ·{' '}
                          {formatDate(correction.reviewed_at ?? correction.created_at)}
                        </div>
                      </div>

                      <div
                        className={`inline-flex rounded-full px-3 py-1 text-xs ${getStatusClass(
                          correction.status
                        )}`}
                      >
                        {correction.status ?? '—'}
                      </div>
                    </div>

                    {correction.admin_note ? (
                      <div className="mt-3 text-sm text-stone-300">
                        {correction.admin_note}
                      </div>
                    ) : null}
                  </div>
                ))
              )}
            </div>
          ) : null}
        </section>

        <section className="mt-8">
          <button
            type="button"
            onClick={() => setShowResolvedSubmissions((prev) => !prev)}
            className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-stone-200 transition hover:bg-white/[0.06]"
          >
            {showResolvedSubmissions
              ? `Bearbeitete Einreichungen ausblenden (${resolvedSubmissionCount})`
              : `Bearbeitete Einreichungen anzeigen (${resolvedSubmissionCount})`}
          </button>

          {showResolvedSubmissions ? (
            <div className="mt-4 space-y-3">
              {resolvedSubmissions.length === 0 ? (
                <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 text-sm text-stone-400">
                  Keine bearbeiteten Einreichungen vorhanden.
                </div>
              ) : (
                resolvedSubmissions.map((submission) => (
                  <div
                    key={submission.id}
                    className="rounded-2xl border border-white/10 bg-black/10 p-4"
                  >
                    <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-white">
                          {submission.activity_name}
                        </div>
                        <div className="mt-1 text-xs text-stone-500">
                          Hiker-ID {submission.hiker_id ?? '—'} ·{' '}
                          {formatDate(submission.reviewed_at ?? submission.created_at)}
                        </div>
                      </div>

                      <div
                        className={`inline-flex rounded-full px-3 py-1 text-xs ${getStatusClass(
                          submission.status
                        )}`}
                      >
                        {submission.status ?? '—'}
                      </div>
                    </div>

                    {submission.admin_note ? (
                      <div className="mt-3 text-sm text-stone-300">
                        {submission.admin_note}
                      </div>
                    ) : null}
                  </div>
                ))
              )}
            </div>
          ) : null}
        </section>
      </div>
    </main>
  )
}
