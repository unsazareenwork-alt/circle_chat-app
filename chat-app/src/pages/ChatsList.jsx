import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../supabaseClient'
import { useAuth } from '../AuthContext'

export default function ChatsList() {
  const { session } = useAuth()
  const [chats, setChats] = useState([])
  const [loading, setLoading] = useState(true)
  const navigate = useNavigate()

  useEffect(() => { fetchChats() }, [])

  async function fetchChats() {
    setLoading(true)
    const { data, error } = await supabase
      .from('chat_members')
      .select('chat:chats(id, type, name, created_at, chat_members(user_id, profiles(id, name, avatar_url)))')
      .eq('user_id', session.user.id)

    if (!error && data) {
      const list = data
        .map(row => row.chat)
        .filter(Boolean)
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
      setChats(list)
    }
    setLoading(false)
  }

  function getOtherMembers(chat) {
    return chat.chat_members.map(cm => cm.profiles).filter(p => p && p.id !== session.user.id)
  }

  function chatTitle(chat) {
    if (chat.type === 'group') return chat.name || 'Unnamed group'
    return getOtherMembers(chat)[0]?.name || 'Unknown'
  }

  async function handleLogout() {
    await supabase.auth.signOut()
  }

  return (
    <div className="min-h-screen bg-ink">
      <header className="flex items-center justify-between px-5 py-4 border-b border-white/5">
        <h1 className="font-display text-xl text-paper">Circles</h1>
        <div className="flex items-center gap-3">
          <button onClick={() => navigate('/chats/new')} className="bg-coral text-ink font-display text-sm font-medium px-3 py-1.5 rounded-lg hover:bg-coral/90">
            New chat
          </button>
          <button onClick={handleLogout} className="font-mono text-xs text-muted hover:text-paper">
            Log out
          </button>
        </div>
      </header>

      {loading ? (
        <p className="text-center text-muted font-mono text-sm mt-10">Loading...</p>
      ) : chats.length === 0 ? (
        <div className="text-center mt-16 px-6">
          <p className="text-paper font-display text-lg mb-1">No conversations yet</p>
          <p className="text-muted font-mono text-xs">Start one to see it here</p>
        </div>
      ) : (
        <ul>
          {chats.map(chat => {
            const others = getOtherMembers(chat)
            return (
              <li
                key={chat.id}
                onClick={() => navigate(`/chats/${chat.id}`)}
                className="flex items-center gap-4 px-5 py-3 hover:bg-surface cursor-pointer border-b border-white/5"
              >
                <AvatarCluster members={others} />
                <div className="flex-1 min-w-0">
                  <p className="text-paper font-display text-sm truncate">{chatTitle(chat)}</p>
                  <p className="text-muted font-mono text-xs truncate">
                    {chat.type === 'group' ? `${others.length + 1} members` : 'Tap to chat'}
                  </p>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

function AvatarCluster({ members }) {
  const shown = members.slice(0, 3)
  return (
    <div className="relative w-12 h-10 flex-shrink-0">
      {shown.map((m, i) => (
        <div
          key={m.id}
          className="absolute top-0 w-9 h-9 rounded-full bg-violet/20 border-2 border-ink flex items-center justify-center text-paper font-display text-xs"
          style={{ left: `${i * 14}px`, zIndex: shown.length - i }}
        >
          {m.name?.[0]?.toUpperCase() || '?'}
        </div>
      ))}
    </div>
  )
}