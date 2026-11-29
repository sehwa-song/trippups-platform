import { useEffect, useState } from 'react'
import { collection, doc, onSnapshot, runTransaction, serverTimestamp, type Timestamp } from 'firebase/firestore'
import { travelDb } from './firebaseClient'
import type { Destination } from './destinations'

export type Decision = 'interested' | 'dismissed'
export type TravelChoice = {
  decision: Decision | 'removed'
  destination: Destination
  description: string
  updatedAt: Timestamp | null
}

type TravelState = { uid: string; choices?: TravelChoice[]; error?: boolean }
const emptyChoices: TravelChoice[] = []

export function useTravelChoices(uid: string | undefined) {
  const [snapshot, setSnapshot] = useState<TravelState>()

  useEffect(() => {
    if (!uid || !travelDb) {
      setSnapshot(undefined)
      return
    }
    let active = true
    const update = (fields: Partial<TravelState>) => {
      if (active) setSnapshot((previous) => ({ ...(previous?.uid === uid ? previous : { uid }), ...fields }))
    }
    const reportError = () => update({ error: true })
    const subscription = { includeMetadataChanges: true }
    const stopChoices = onSnapshot(collection(travelDb, 'users', uid, 'travelChoices'), subscription, (result) => {
      if (!result.metadata.fromCache) update({ choices: result.docs.map((item) => item.data() as TravelChoice) })
    }, reportError)
    return () => {
      active = false
      stopChoices()
    }
  }, [uid])

  const current = snapshot?.uid === uid ? snapshot : undefined
  return {
    choices: current?.choices ?? emptyChoices,
    loading: Boolean(uid && !current?.error && !current?.choices),
    error: Boolean(current?.error),
  }
}

export async function recordChoice(uid: string, destination: Destination, description: string, decision: Decision) {
  if (!travelDb) throw new Error('Firestore is unavailable')
  const reference = doc(travelDb, 'users', uid, 'travelChoices', destination.id)
  await runTransaction(travelDb, async (transaction) => {
    const current = await transaction.get(reference)
    if (current.exists()) return
    transaction.set(reference, { destination, description, decision, createdAt: serverTimestamp(), updatedAt: serverTimestamp() })
  })
}

export async function removeSavedDestination(uid: string, destinationId: string) {
  if (!travelDb) throw new Error('Firestore is unavailable')
  const reference = doc(travelDb, 'users', uid, 'travelChoices', destinationId)
  await runTransaction(travelDb, async (transaction) => {
    const current = await transaction.get(reference)
    if (current.data()?.decision !== 'interested') return
    transaction.update(reference, { decision: 'removed', updatedAt: serverTimestamp() })
  })
}

