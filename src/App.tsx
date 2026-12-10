import { FormEvent, useEffect, useMemo, useState } from 'react'
import { createIdea, listIdeas, listResurrections, reactToIdea, resurrectIdea, subscribeToIdeas } from './services/ideas'
import { sortIdeasByNewest } from './domain/idea'
import { isSupabaseConfigured } from './lib/supabase'
import type { CreateIdeaInput, CreateResurrectionInput, Idea, ReactionType, Resurrection } from './domain/types'
import './styles.css'

export default function App() {
  const [ideas, setIdeas] = useState<Idea[]>([])
  const [resurrections, setResurrections] = useState<Resurrection[]>([])
  const [view, setView] = useState<'graveyard' | 'resurrections'>('graveyard')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [detailId, setDetailId] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [showBurialForm, setShowBurialForm] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setIsLoading(false)
      return
    }

    void refreshIdeas()
    const channel = subscribeToIdeas(() => void refreshIdeas())
    return () => {
      void channel.unsubscribe()
    }
  }, [])

  async function refreshIdeas() {
    try {
      const [nextIdeas, nextResurrections] = await Promise.all([listIdeas(), listResurrections()])
      setIdeas(sortIdeasByNewest(nextIdeas))
      setResurrections(nextResurrections)
      setError(null)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No se pudieron cargar las ideas.')
    } finally {
      setIsLoading(false)
    }
  }

  const filteredIdeas = useMemo(() => {
    const term = search.trim().toLowerCase()
    if (!term) return ideas
    return ideas.filter((idea) =>
      [idea.title, idea.epitaph, idea.causeOfDeath, idea.authorName]
        .some((value) => value.toLowerCase().includes(term)),
    )
  }, [ideas, search])

  async function handleReaction(ideaId: string, reaction: ReactionType) {
    try {
      await reactToIdea(ideaId, reaction)
      setNotice('Tu reacción ha sido depositada junto a la tumba.')
      await refreshIdeas()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No se pudo guardar la reacción.')
    }
  }

  async function handleBurial(input: CreateIdeaInput) {
    await createIdea(input)
    setShowBurialForm(false)
    setNotice('La idea ha recibido un entierro digno.')
    await refreshIdeas()
  }

  async function handleResurrection(input: CreateResurrectionInput) {
    await resurrectIdea(input)
    setSelectedId(null)
    setNotice('La idea ha vuelto a caminar entre los vivos.')
    await refreshIdeas()
  }

  const selectedIdea = ideas.find((idea) => idea.id === selectedId) ?? null

  return (
    <div className="app-shell">
      <header className="site-header">
        <a className="brand" href="/">
          <span className="brand-mark">✦</span>
          <span>Funeral de las Ideas</span>
        </a>
        <button className="button button-dark" onClick={() => setShowBurialForm(true)}>
          + Enterrar una idea
        </button>
      </header>

      <main>
        <section className="hero">
          <p className="eyebrow">Cementerio público · {ideas.length} epitafios</p>
          <h1>Algunas ideas<br /><em>merecen descansar.</em></h1>
          <p className="hero-copy">
            Un lugar para despedir los proyectos que no sobrevivieron al mundo.
            O para encontrar en ellos la chispa de algo nuevo.
          </p>
          <button className="button button-coral" onClick={() => setShowBurialForm(true)}>
            Dar sepultura a una idea <span>↗</span>
          </button>
        </section>

        {!isSupabaseConfigured && (
          <div className="status-banner warning">
            Supabase aún no está configurado. Copia tus variables en `.env.local` para activar el cementerio.
          </div>
        )}
        {error && <div className="status-banner error" role="alert">{error}</div>}
        {notice && <div className="status-banner success" role="status">{notice}<button onClick={() => setNotice(null)}>×</button></div>}

        <section className="toolbar">
          <div>
            <div className="view-tabs">
              <button className={view === 'graveyard' ? 'active' : ''} onClick={() => setView('graveyard')}>El cementerio</button>
              <button className={view === 'resurrections' ? 'active' : ''} onClick={() => setView('resurrections')}>Resurrecciones <span>{resurrections.length}</span></button>
            </div>
            <h2>{view === 'graveyard' ? 'Ideas que ya no están con nosotros' : 'Ideas que volvieron a caminar'}</h2>
          </div>
          {view === 'graveyard' && <label className="search">
            <span>⌕</span>
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar una idea..." />
          </label>}
        </section>

        {isLoading ? (
          <div className="empty-state"><span className="loader">✦</span><p>Abriendo las tumbas...</p></div>
        ) : view === 'resurrections' ? (
          <ResurrectionWall resurrections={resurrections} onOpenIdea={(ideaId) => setDetailId(ideaId)} />
        ) : filteredIdeas.length === 0 ? (
          <div className="empty-state">
            <span className="empty-cross">†</span>
            <h3>{search ? 'No encontramos esa idea' : 'El cementerio está vacío'}</h3>
            <p>{search ? 'Prueba con otra búsqueda.' : 'Sé la primera persona en dejar descansar un proyecto.'}</p>
            {!search && <button className="button button-coral" onClick={() => setShowBurialForm(true)}>Enterrar la primera idea</button>}
          </div>
        ) : (
          <section className="graveyard-grid">
            {filteredIdeas.map((idea) => (
              <IdeaCard
                key={idea.id}
                idea={idea}
                onOpen={() => setSelectedId(idea.id)}
                onReact={(reaction) => void handleReaction(idea.id, reaction)}
              />
            ))}
          </section>
        )}
      </main>

      <footer><span>Hecho para las ideas que tuvieron el valor de intentarlo.</span><span>✦ BuilderDay</span></footer>

      {showBurialForm && <BurialModal onClose={() => setShowBurialForm(false)} onSubmit={handleBurial} />}
      {detailId && ideas.find((idea) => idea.id === detailId) && (
        <IdeaDetailModal
          idea={ideas.find((idea) => idea.id === detailId)!}
          onClose={() => setDetailId(null)}
          onResurrect={() => {
            setDetailId(null)
            setSelectedId(detailId)
          }}
        />
      )}
      {selectedIdea && (
        <ResurrectionModal
          idea={selectedIdea}
          onClose={() => setSelectedId(null)}
          onSubmit={handleResurrection}
        />
      )}
    </div>
  )
}

function ResurrectionWall({ resurrections, onOpenIdea }: { resurrections: Resurrection[]; onOpenIdea: (ideaId: string) => void }) {
  if (!resurrections.length) return <div className="empty-state"><span className="empty-cross">☼</span><h3>Aún no hay resurrecciones</h3><p>La primera solución puede salir de ti.</p></div>
  return <section className="resurrection-wall">
    {resurrections.map((resurrection) => (
      <article className="resurrection-card" key={resurrection.id}>
        <p className="section-kicker">Una segunda oportunidad para</p>
        <button className="source-idea" onClick={() => onOpenIdea(resurrection.ideaId)}>“{resurrection.ideaTitle || 'Idea enterrada'}” ↗</button>
        <h3>{resurrection.title}</h3>
        <p>{resurrection.pitch}</p>
        <footer><span>Propuesta por {resurrection.authorName}</span><span>{new Date(resurrection.createdAt).toLocaleDateString('es-ES')}</span></footer>
      </article>
    ))}
  </section>
}

function IdeaDetailModal({ idea, onClose, onResurrect }: { idea: Idea; onClose: () => void; onResurrect: () => void }) {
  return <Modal title="La sepultura" subtitle={`Una historia que alguien decidió rescatar.`} onClose={onClose}>
    <div className="detail-tomb">
      {idea.imageUrl && <img className="detail-image" src={idea.imageUrl} alt="" />}
      <p className="card-author">Aquí yace la idea de {idea.authorName}</p>
      <h3>{idea.title}</h3>
      <p className="epitaph">“{idea.epitaph}”</p>
      <div className="tombstone-line" />
      <p className="cause"><span>Causa de muerte:</span> {idea.causeOfDeath}</p>
    </div>
    <div className="detail-story">
      <p className="section-kicker">Su historia</p>
      <p>{idea.story}</p>
    </div>
    <div className="modal-actions">
      <button className="button button-light" onClick={onClose}>Cerrar</button>
      {idea.status === 'buried' && <button className="button button-coral" onClick={onResurrect}>Resucitar idea</button>}
    </div>
  </Modal>
}

function IdeaCard({ idea, onOpen, onReact }: {
  idea: Idea
  onOpen: () => void
  onReact: (reaction: ReactionType) => void
}) {
  return (
    <article className={`idea-card ${idea.status === 'resurrected' ? 'is-resurrected' : ''}`}>
      <div className="card-topline"><span>✦ {idea.status === 'resurrected' ? 'RESUCITADA' : 'IDEA Nº ' + idea.id.slice(0, 4).toUpperCase()}</span><span>{new Date(idea.buriedAt).toLocaleDateString('es-ES')}</span></div>
      <div className="tombstone">
        {idea.imageUrl && <img className="grave-image" src={idea.imageUrl} alt="" />}
        <div className="tombstone-icon">{idea.status === 'resurrected' ? '☼' : '✝'}</div>
        <p className="card-author">Aquí yace la idea de {idea.authorName}</p>
        <h3>{idea.title}</h3>
        <p className="epitaph">“{idea.epitaph}”</p>
        <div className="tombstone-line" />
        <p className="cause"><span>Causa de muerte:</span> {idea.causeOfDeath}</p>
      </div>
      <p className="story-preview">{idea.story}</p>
      <div className="card-actions">
        <div className="reactions">
          <button onClick={() => onReact('love')} aria-label="Me encanta">♡ {idea.reactionCounts.love}</button>
          <button onClick={() => onReact('sad')} aria-label="Qué pena">☹ {idea.reactionCounts.sad}</button>
          <button onClick={() => onReact('laugh')} aria-label="Me hace gracia">♧ {idea.reactionCounts.laugh}</button>
        </div>
        {idea.status === 'buried' ? (
          <button className="resurrect-link" onClick={onOpen}>Resucitar ↗</button>
        ) : (
          <span className="resurrected-label">Resucitada × {idea.resurrectionCount}</span>
        )}
      </div>
    </article>
  )
}

function BurialModal({ onClose, onSubmit }: { onClose: () => void; onSubmit: (input: CreateIdeaInput) => Promise<void> }) {
  const [form, setForm] = useState<CreateIdeaInput>({ title: '', epitaph: '', story: '', causeOfDeath: '', authorName: '' })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [imageName, setImageName] = useState('')

  async function submit(event: FormEvent) {
    event.preventDefault()
    setSaving(true)
    try { await onSubmit(form) } catch (reason) { setError(reason instanceof Error ? reason.message : 'No se pudo enterrar la idea.') } finally { setSaving(false) }
  }

  return <Modal title="Dar sepultura a una idea" subtitle="Cuéntanos qué fue, qué soñó ser y por qué no llegó a vivir." onClose={onClose}>
    <form onSubmit={submit} className="form">
      <Field label="Nombre de la idea" value={form.title} placeholder="La app que iba a cambiarlo todo" onChange={(value) => setForm({ ...form, title: value })} />
      <Field label="Epitafio" value={form.epitaph} placeholder="Llegó tarde al mercado, pero llegó con estilo." onChange={(value) => setForm({ ...form, epitaph: value })} />
      <Field label="La historia" value={form.story} placeholder="¿Qué era? ¿Qué pasó? ¿Quién la dejó morir?" multiline onChange={(value) => setForm({ ...form, story: value })} />
      <div className="form-row">
        <Field label="Causa de muerte" value={form.causeOfDeath} placeholder="Falta de tiempo" onChange={(value) => setForm({ ...form, causeOfDeath: value })} />
        <Field label="Tu nombre" value={form.authorName} placeholder="Anónimo" onChange={(value) => setForm({ ...form, authorName: value })} />
      </div>
      <label className="field file-field"><span>Una foto (opcional)</span><input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => { const file = event.target.files?.[0]; if (file) { setForm({ ...form, imageFile: file }); setImageName(file.name) } }} /><small>{imageName || 'JPG, PNG o WebP · máximo recomendado: 2 MB'}</small></label>
      {error && <p className="form-error">{error}</p>}
      <div className="modal-actions"><button type="button" className="button button-light" onClick={onClose}>Cancelar</button><button disabled={saving} className="button button-coral">{saving ? 'Cavando...' : 'Enterrar idea'}</button></div>
    </form>
  </Modal>
}

function ResurrectionModal({ idea, onClose, onSubmit }: { idea: Idea; onClose: () => void; onSubmit: (input: CreateResurrectionInput) => Promise<void> }) {
  const [form, setForm] = useState({ title: '', pitch: '', authorName: '' })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  async function submit(event: FormEvent) {
    event.preventDefault()
    setSaving(true)
    try { await onSubmit({ ...form, ideaId: idea.id }) } catch (reason) { setError(reason instanceof Error ? reason.message : 'No se pudo resucitar la idea.') } finally { setSaving(false) }
  }
  return <Modal title="Resucitar una idea" subtitle={`“${idea.title}” aún tiene algo de vida.`} onClose={onClose}>
    <form onSubmit={submit} className="form">
      <Field label="Nuevo nombre" value={form.title} placeholder="Su segunda oportunidad" onChange={(value) => setForm({ ...form, title: value })} />
      <Field label="¿Cómo la salvarías?" value={form.pitch} placeholder="La convertiría en..." multiline onChange={(value) => setForm({ ...form, pitch: value })} />
      <Field label="Tu nombre" value={form.authorName} placeholder="Anónimo" onChange={(value) => setForm({ ...form, authorName: value })} />
      {error && <p className="form-error">{error}</p>}
      <div className="modal-actions"><button type="button" className="button button-light" onClick={onClose}>Dejarla descansar</button><button disabled={saving} className="button button-coral">{saving ? 'Invocando...' : 'Resucitar idea'}</button></div>
    </form>
  </Modal>
}

function Field({ label, value, placeholder, multiline, onChange }: { label: string; value: string; placeholder: string; multiline?: boolean; onChange: (value: string) => void }) {
  const control = multiline
    ? <textarea required value={value} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} />
    : <input required value={value} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} />
  return <label className="field"><span>{label}</span>{control}</label>
}

function Modal({ title, subtitle, onClose, children }: { title: string; subtitle: string; onClose: () => void; children: React.ReactNode }) {
  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
    <section className="modal" role="dialog" aria-modal="true" aria-label={title}>
      <button className="modal-close" onClick={onClose} aria-label="Cerrar">×</button>
      <p className="section-kicker">Nueva ceremonia</p><h2>{title}</h2><p className="modal-subtitle">{subtitle}</p>{children}
    </section>
  </div>
}
