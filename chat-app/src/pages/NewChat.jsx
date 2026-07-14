import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../supabaseClient'
import { useAuth } from '../AuthContext'

export default function NewChat() {
  const { session } = useAuth()
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [selected, setSelected] = useState([])
  const [groupName, setGroupName] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()

  async function handleSearch(e) {
    const value = e.target.value
    setQuery(value)
    if (!value.trim()) { setResults([]); return }

    const { data } = await supabase
      .from('profiles')
      .select('id, name, avatar_url')
      .ilike('name', `%${value}%`)
      .neq('id', session.user.id)
      .limit(10)
    setResults(data || [])
  }

  function toggleSelect(profile) {
    setSelected(prev =>
      prev.find(p => p.id === profile.id) ? prev.filter(p => p.id !== profile.id) : [...prev, profile]
    )
  }

  async function handleCreate() {
    console.log('Current user ID:', session?.user?.id)
    setError('')
    if (selected.length === 0) { setError('Pick at least one person'); return }
    if (selected.length > 1 && !groupName.trim()) { setError('Give your group a name'); return }

    setLoading(true)
    const type = selected.length === 1 ? 'direct' : 'group'

    const { data: chat, error: chatError } = await supabase
      .from('chats')
      .insert({ type, name: type === 'group' ? groupName.trim() : null, created_by: session.user.id })
      .select()
      .single()

    if (chatError) { setError(chatError.message); setLoading(false); return }

    const members = [session.user.id, ...selected.map(p => p.id)].map(userId => ({
      chat_id: chat.id,
      user_id: userId,
    }))

    const { error: memberError } = await supabase.from('chat_members').insert(members)
    setLoading(false)

    if (memberError) { setError(memberError.message); return }
    navigate(`/chats/${chat.id}`)
  }

  return (
    <div className="min-h-screen bg-ink px-5 py-6">
      <button onClick={() => navigate('/chats')} className="font-mono text-xs text-muted mb-4">← Back</button>
      <h1 className="font-display text-xl text-paper mb-1">Start a conversation</h1>
      <p className="font-mono text-xs text-muted mb-5">Pick one person for a direct chat, or a few for a group</p>

      {error && <p className="text-coral text-sm mb-3">{error}</p>}

      <input
        type="text" placeholder="Search by name" value={query} onChange={handleSearch}
        className="w-full bg-surface border border-white/10 rounded-lg px-3 py-2.5 mb-4 text-paper placeholder-muted font-body focus:outline-none focus:border-coral"
      />

      <ul className="mb-4">
        {results.map(p => {
          const isSelected = selected.find(s => s.id === p.id)
          return (
            <li
              key={p.id} onClick={() => toggleSelect(p)}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg cursor-pointer mb-1 ${isSelected ? 'bg-coral/20 border border-coral/40' : 'bg-surface border border-white/5'}`}
            >
              <div className="w-8 h-8 rounded-full bg-violet/20 flex items-center justify-center text-paper font-display text-xs">
                {p.name?.[0]?.toUpperCase() || '?'}
              </div>
              <span className="text-paper font-body text-sm">{p.name}</span>
            </li>
          )
        })}
      </ul>

      {selected.length > 1 && (
        <input
          type="text" placeholder="Group name" value={groupName}
          onChange={(e) => setGroupName(e.target.value)}
          className="w-full bg-surface border border-white/10 rounded-lg px-3 py-2.5 mb-4 text-paper placeholder-muted font-body focus:outline-none focus:border-coral"
        />
      )}

      <button
        onClick={handleCreate} disabled={loading}
        className="w-full bg-coral text-ink rounded-lg py-2.5 font-display font-medium hover:bg-coral/90 disabled:opacity-50 transition"
      >
        {loading ? 'Creating...' : selected.length > 1 ? 'Create group' : 'Start chat'}
      </button>
    </div>
  )
}