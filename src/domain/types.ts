export type IdeaStatus = 'buried' | 'resurrected'

export type ReactionType = 'love' | 'laugh' | 'sad' | 'resurrect'

export interface Idea {
  id: string
  title: string
  epitaph: string
  story: string
  causeOfDeath: string
  authorName: string
  imageUrl: string | null
  status: IdeaStatus
  resurrectionCount: number
  reactionCounts: Record<ReactionType, number>
  createdAt: string
  buriedAt: string
}

export interface Resurrection {
  id: string
  ideaId: string
  ideaTitle?: string
  title: string
  pitch: string
  authorName: string
  createdAt: string
}

export interface CreateIdeaInput {
  title: string
  epitaph: string
  story: string
  causeOfDeath: string
  authorName: string
  imageUrl?: string | null
  imageFile?: File
}

export interface CreateResurrectionInput {
  ideaId: string
  title: string
  pitch: string
  authorName: string
}

export const REACTION_TYPES: ReactionType[] = ['love', 'laugh', 'sad', 'resurrect']
