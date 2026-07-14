import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { supabase } from '../supabaseClient'

export default function Signup() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()

  async function handleSignup(e) {
    e.preventDefault()
    setError('')
    setLoading(true)

    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { name } }
    })

    setLoading(false)
    if (error) {
      setError(error.message)
    } else {
      navigate('/chats')
    }
  }

  return (
    <div className="flex items-center justify-center min-h-screen bg-ink px-4">
      <form onSubmit={handleSignup} className="bg-surface p-8 rounded-2xl shadow-xl w-full max-w-sm border border-white/5">
        <h1 className="font-display text-2xl font-medium text-paper mb-1">Create your circle</h1>
        <p className="font-mono text-xs text-muted uppercase tracking-wide mb-6">A few people, one conversation</p>

        {error && <p className="text-coral text-sm mb-4">{error}</p>}

        <input
          type="text" placeholder="Name" value={name}
          onChange={(e) => setName(e.target.value)} required
          className="w-full bg-ink/60 border border-white/10 rounded-lg px-3 py-2.5 mb-3 text-paper placeholder-muted font-body focus:outline-none focus:border-coral"
        />
        <input
          type="email" placeholder="Email" value={email}
          onChange={(e) => setEmail(e.target.value)} required
          className="w-full bg-ink/60 border border-white/10 rounded-lg px-3 py-2.5 mb-3 text-paper placeholder-muted font-body focus:outline-none focus:border-coral"
        />
        <input
          type="password" placeholder="Password" value={password}
          onChange={(e) => setPassword(e.target.value)} required minLength={6}
          className="w-full bg-ink/60 border border-white/10 rounded-lg px-3 py-2.5 mb-5 text-paper placeholder-muted font-body focus:outline-none focus:border-coral"
        />

        <button
          type="submit" disabled={loading}
          className="w-full bg-coral text-ink rounded-lg py-2.5 font-display font-medium hover:bg-coral/90 disabled:opacity-50 transition"
        >
          {loading ? 'Creating account...' : 'Sign up'}
        </button>

        <p className="font-mono text-xs text-center mt-5 text-muted">
          Already have an account? <Link to="/login" className="text-green-600">Log in</Link>
        </p>
      </form>
    </div>
  )
}