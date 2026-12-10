import { createIdeaRecord, createResurrectionRecord } from '../domain/idea'
import type { CreateIdeaInput, CreateResurrectionInput, Idea, ReactionType, Resurrection } from '../domain/types'
import { supabase } from '../lib/supabase'
import { getSessionId } from '../lib/session'

function requireSupabase() {
  if (!supabase) {
    throw new Error('Supabase no está configurado. Revisa tu archivo .env.local.')
  }
  return supabase
}

export async function listIdeas(): Promise<Idea[]> {
  const client = requireSupabase()
  const { data, error } = await client
    .from('ideas')
    .select('*, reactions:reactions(reaction_type)')
    .order('buried_at', { ascending: false })

  if (error) throw error

  return (data ?? []).map((row) => {
    const reactionCounts = { love: 0, laugh: 0, sad: 0, resurrect: 0 } satisfies Record<ReactionType, number>
    for (const reaction of row.reactions ?? []) {
      if (reaction.reaction_type in reactionCounts) {
        reactionCounts[reaction.reaction_type as ReactionType] += 1
      }
    }
    return {
      id: row.id,
      title: row.title,
      epitaph: row.epitaph,
      story: row.story,
      causeOfDeath: row.cause_of_death,
      authorName: row.author_name,
      imageUrl: row.image_url,
      status: row.status,
      resurrectionCount: row.resurrection_count,
      reactionCounts,
      createdAt: row.created_at,
      buriedAt: row.buried_at,
    }
  })
}

export async function createIdea(input: CreateIdeaInput): Promise<void> {
  const client = requireSupabase()
  const record = createIdeaRecord(input)
  const imageUrl = input.imageFile ? await uploadIdeaImage(input.imageFile) : record.imageUrl
  const { error } = await client.from('ideas').insert({
    title: record.title,
    epitaph: record.epitaph,
    story: record.story,
    cause_of_death: record.causeOfDeath,
    author_name: record.authorName,
    image_url: imageUrl,
    creator_session_id: getSessionId(),
  })
  if (error) throw error
}

export async function listResurrections(): Promise<Resurrection[]> {
  const client = requireSupabase()
  const { data, error } = await client
    .from('resurrections')
    .select('id, idea_id, title, pitch, author_name, created_at, idea:ideas(title)')
    .order('created_at', { ascending: false })

  if (error) throw error

  return (data ?? []).map((row) => ({
    id: row.id,
    ideaId: row.idea_id,
    ideaTitle: Array.isArray(row.idea)
      ? (row.idea[0] as { title?: string } | undefined)?.title
      : (row.idea as { title?: string } | null)?.title,
    title: row.title,
    pitch: row.pitch,
    authorName: row.author_name,
    createdAt: row.created_at,
  }))
}

async function uploadIdeaImage(file: File): Promise<string> {
  const client = requireSupabase()
  const acceptedTypes = new Set(['image/jpeg', 'image/png', 'image/webp'])
  if (!acceptedTypes.has(file.type)) throw new Error('La imagen debe ser JPG, PNG o WebP.')
  if (file.size > 2 * 1024 * 1024) throw new Error('La imagen no puede superar los 2 MB.')
  const extension = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg'
  const path = `${getSessionId()}/${crypto.randomUUID()}.${extension}`
  const { error } = await client.storage.from('idea-images').upload(path, file, {
    cacheControl: '3600',
    upsert: false,
  })
  if (error) throw error
  return client.storage.from('idea-images').getPublicUrl(path).data.publicUrl
}

export async function resurrectIdea(input: CreateResurrectionInput): Promise<void> {
  const client = requireSupabase()
  const record = createResurrectionRecord(input)
  const { error } = await client.rpc('resurrect_idea', {
    source_idea_id: record.ideaId,
    resurrection_title: record.title,
    resurrection_pitch: record.pitch,
    resurrection_author_name: record.authorName,
    resurrection_session_id: getSessionId(),
  })
  if (error) throw error
}

export async function reactToIdea(ideaId: string, reactionType: ReactionType): Promise<void> {
  const client = requireSupabase()
  const { error } = await client.from('reactions').insert(
    {
      idea_id: ideaId,
      session_id: getSessionId(),
      reaction_type: reactionType,
    }
  )
  if (error && error.code !== '23505') throw error
}

export function subscribeToIdeas(onChange: () => void) {
  const client = requireSupabase()
  return client
    .channel('ideas-feed')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'ideas' }, onChange)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'resurrections' }, onChange)
    .subscribe()
}
