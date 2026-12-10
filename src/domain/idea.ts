import type {
  CreateIdeaInput,
  CreateResurrectionInput,
  Idea,
  IdeaStatus,
  Resurrection,
} from './types'

const MAX_TITLE_LENGTH = 100
const MAX_EPITAPH_LENGTH = 180
const MAX_STORY_LENGTH = 2_000
const MAX_CAUSE_LENGTH = 80
const MAX_AUTHOR_LENGTH = 50
const MAX_PITCH_LENGTH = 1_000

function requiredText(value: string, field: string, maxLength: number): string {
  const normalized = value.trim()
  if (!normalized) throw new Error(`${field} es obligatorio`)
  if (normalized.length > maxLength) {
    throw new Error(`${field} no puede superar los ${maxLength} caracteres`)
  }
  return normalized
}

export function validateIdeaInput(input: CreateIdeaInput): CreateIdeaInput {
  return {
    title: requiredText(input.title, 'El título', MAX_TITLE_LENGTH),
    epitaph: requiredText(input.epitaph, 'El epitafio', MAX_EPITAPH_LENGTH),
    story: requiredText(input.story, 'La historia', MAX_STORY_LENGTH),
    causeOfDeath: requiredText(input.causeOfDeath, 'La causa de muerte', MAX_CAUSE_LENGTH),
    authorName: requiredText(input.authorName, 'El nombre', MAX_AUTHOR_LENGTH),
    imageUrl: input.imageUrl?.trim() || null,
  }
}

export function validateResurrectionInput(input: CreateResurrectionInput): CreateResurrectionInput {
  return {
    ideaId: requiredText(input.ideaId, 'El identificador de la idea', 100),
    title: requiredText(input.title, 'El título de la resurrección', MAX_TITLE_LENGTH),
    pitch: requiredText(input.pitch, 'La propuesta', MAX_PITCH_LENGTH),
    authorName: requiredText(input.authorName, 'El nombre', MAX_AUTHOR_LENGTH),
  }
}

export function createIdeaRecord(input: CreateIdeaInput, now = new Date()): Omit<Idea, 'id' | 'reactionCounts'> {
  const valid = validateIdeaInput(input)
  return {
    title: valid.title,
    epitaph: valid.epitaph,
    story: valid.story,
    causeOfDeath: valid.causeOfDeath,
    authorName: valid.authorName,
    imageUrl: valid.imageUrl ?? null,
    status: 'buried',
    resurrectionCount: 0,
    createdAt: now.toISOString(),
    buriedAt: now.toISOString(),
  }
}

export function createResurrectionRecord(
  input: CreateResurrectionInput,
  now = new Date(),
): Omit<Resurrection, 'id'> {
  return {
    ...validateResurrectionInput(input),
    createdAt: now.toISOString(),
  }
}

export function canResurrect(idea: Pick<Idea, 'status'>): boolean {
  return idea.status === 'buried'
}

export function markAsResurrected(idea: Pick<Idea, 'status'>): IdeaStatus {
  if (!canResurrect(idea)) {
    throw new Error('Esta idea ya ha sido resucitada')
  }
  return 'resurrected'
}

export function sortIdeasByNewest(ideas: Idea[]): Idea[] {
  return [...ideas].sort(
    (a, b) => new Date(b.buriedAt).getTime() - new Date(a.buriedAt).getTime(),
  )
}
