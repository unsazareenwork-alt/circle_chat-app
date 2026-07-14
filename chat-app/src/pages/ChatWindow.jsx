import { useEffect, useRef, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { supabase } from '../supabaseClient'
import { useAuth } from '../AuthContext'

const AI_SENDER_ID = import.meta.env.VITE_AI_SENDER_ID

async function callAI(body) {
  const res = await fetch('/api/ai', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  return res.json()
}

export default function ChatWindow() {
  const { chatId } = useParams()
  const { session } = useAuth()
  const navigate = useNavigate()
  const [chat, setChat] = useState(null)
  const [messages, setMessages] = useState([])
  const [text, setText] = useState('')
  const [loading, setLoading] = useState(true)
  const [typingUsers, setTypingUsers] = useState([])
  const [suggestions, setSuggestions] = useState([])
  const [autocomplete, setAutocomplete] = useState('')
  const bottomRef = useRef(null)
  const typingTimeout = useRef(null)
  const autocompleteTimeout = useRef(null)
  const presenceChannelRef = useRef(null)
  const messagesRef = useRef([])

  useEffect(() => {
    messagesRef.current = messages
  }, [messages])

  useEffect(() => {
    fetchChat()
    fetchMessages()

    const msgChannel = supabase
      .channel(`chat:${chatId}`)
      .on('postgres_changes', {
        event: 'INSERT', schema: 'public', table: 'messages', filter: `chat_id=eq.${chatId}`
      }, (payload) => {
        setMessages((prev) => [...prev, payload.new])
        if (payload.new.sender_id !== session.user.id) {
          fetchSmartReplies([...messagesRef.current, payload.new])
        } else {
          setSuggestions([])
        }
      })
      .subscribe()

    const presenceChannel = supabase.channel(`presence:${chatId}`, {
      config: { presence: { key: session.user.id } }
    })
    presenceChannel
      .on('presence', { event: 'sync' }, () => {
        const state = presenceChannel.presenceState()
        const others = Object.entries(state)
          .filter(([key]) => key !== session.user.id)
          .map(([, metas]) => metas[0])
          .filter((m) => m?.typing)
          .map((m) => m.name)
        setTypingUsers(others)
      })
      .subscribe()
    presenceChannelRef.current = presenceChannel

    return () => {
      supabase.removeChannel(msgChannel)
      supabase.removeChannel(presenceChannel)
    }
  }, [chatId])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  async function fetchChat() {
    const { data } = await supabase
      .from('chats')
      .select('id, type, name, chat_members(user_id, profiles(id, name))')
      .eq('id', chatId)
      .single()
    setChat(data)
  }

  async function fetchMessages() {
    setLoading(true)
    const { data } = await supabase
      .from('messages')
      .select('id, content, sender_id, created_at')
      .eq('chat_id', chatId)
      .order('created_at', { ascending: true })
    setMessages(data || [])
    setLoading(false)
  }

  async function fetchSmartReplies(history) {
    const formatted = history.slice(-6).map(m => ({
      content: m.content,
      isOwn: m.sender_id === session.user.id,
    }))
    const { suggestions } = await callAI({ action: 'smart-reply', messages: formatted })
    setSuggestions(suggestions || [])
  }

  function handleTextChange(value) {
    setText(value)
    setSuggestions([])

    presenceChannelRef.current?.track({ typing: true, name: session.user.user_metadata?.name || 'Someone' })
    clearTimeout(typingTimeout.current)
    typingTimeout.current = setTimeout(() => {
      presenceChannelRef.current?.track({ typing: false })
    }, 1500)

    clearTimeout(autocompleteTimeout.current)
    setAutocomplete('')
    if (value.trim().split(' ').length >= 3) {
      autocompleteTimeout.current = setTimeout(async () => {
        try {
          const { suggestion } = await callAI({ action: 'autocomplete', partialText: value })
          setAutocomplete(suggestion || '')
        } catch (err) {
          console.error('autocomplete error:', err)
        }
      }, 700)
    }
  }

  function acceptAutocomplete() {
    if (!autocomplete) return
    setText((prev) => `${prev} ${autocomplete}`.trim())
    setAutocomplete('')
  }

  async function sendMessage(content) {
    if (!content.trim()) return
    setText('')
    setSuggestions([])
    setAutocomplete('')
    presenceChannelRef.current?.track({ typing: false })

    const { error } = await supabase.from('messages').insert({
      chat_id: chatId,
      sender_id: session.user.id,
      content: content.trim(),
    })
    if (error) { console.error(error.message); return }

    if (content.toLowerCase().includes('@ai')) {
      const formatted = [...messagesRef.current, { content, sender_id: session.user.id }]
        .slice(-10)
        .map(m => ({ content: m.content, isAI: m.sender_id === AI_SENDER_ID }))
      callAI({ action: 'chat-reply', chatId, messages: formatted })
    }
  }

  function handleSubmit(e) {
    e.preventDefault()
    sendMessage(text)
  }

  function handleKeyDown(e) {
    if (e.key === 'Tab' && autocomplete) {
      e.preventDefault()
      acceptAutocomplete()
    }
  }

  function chatTitle() {
    if (!chat) return ''
    if (chat.type === 'group') return chat.name || 'Unnamed group'
    const other = chat.chat_members.find(cm => cm.user_id !== session.user.id)
    return other?.profiles?.name || 'Unknown'
  }

  function senderName(senderId) {
    if (!chat) return ''
    const member = chat.chat_members.find(cm => cm.user_id === senderId)
    return member?.profiles?.name || 'Unknown'
  }

  return (
    <div className="min-h-screen flex flex-col bg-ink">
      <header className="flex flex-col gap-0.5 px-5 py-4 border-b border-white/5">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate('/chats')} className="font-mono text-xs text-muted">←</button>
          <h1 className="font-display text-lg text-paper">{chatTitle()}</h1>
        </div>
        {typingUsers.length > 0 && (
          <p className="font-mono text-[10px] text-violet ml-7">{typingUsers.join(', ')} typing...</p>
        )}
      </header>

      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
        {loading ? (
          <p className="text-center text-muted font-mono text-sm mt-10">Loading...</p>
        ) : messages.length === 0 ? (
          <p className="text-center text-muted font-mono text-sm mt-10">No messages yet — say hi, or try @ai</p>
        ) : (
          messages.map((m) => {
            const isOwn = m.sender_id === session.user.id
            const isAI = m.sender_id === AI_SENDER_ID
            return (
              <div key={m.id} className={`flex flex-col ${isOwn ? 'items-end' : 'items-start'}`}>
                {!isOwn && (
                  <span className="font-mono text-[10px] text-muted mb-1 ml-1">
                    {isAI ? 'AI Assistant' : (chat?.type === 'group' ? senderName(m.sender_id) : '')}
                  </span>
                )}
                <div className={`max-w-[75%] px-4 py-2 rounded-2xl font-body text-sm ${
                  isOwn ? 'bg-coral text-ink' : isAI ? 'bg-violet/20 border border-violet/40 text-paper' : 'bg-surface text-paper'
                }`}>
                  {m.content}
                </div>
                <span className="font-mono text-[10px] text-muted mt-1">
                  {new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            )
          })
        )}
        <div ref={bottomRef} />
      </div>

      {suggestions.length > 0 && (
        <div className="flex gap-2 px-5 pb-2 flex-wrap">
          {suggestions.map((s, i) => (
            <button
              key={i}
              onClick={() => sendMessage(s)}
              className="font-body text-xs text-paper bg-surface border border-violet/30 rounded-full px-3 py-1.5 hover:border-violet"
            >
              {s}
            </button>
          ))}
        </div>
      )}

      {autocomplete && (
        <p className="px-5 pb-1 font-mono text-[11px] text-muted">
          Press Tab to add: <span className="text-violet">{autocomplete}</span>
        </p>
      )}

      <form onSubmit={handleSubmit} className="flex items-center gap-2 px-5 py-4 border-t border-white/5">
        <input
          type="text" value={text}
          onChange={(e) => handleTextChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Type a message, or @ai to ask the assistant"
          className="flex-1 bg-surface border border-white/10 rounded-lg px-3 py-2.5 text-paper placeholder-muted font-body focus:outline-none focus:border-coral"
        />
        <button
          type="submit"
          className="bg-coral text-ink rounded-lg px-4 py-2.5 font-display font-medium hover:bg-coral/90 transition"
        >
          Send
        </button>
      </form>
    </div>
  )
}