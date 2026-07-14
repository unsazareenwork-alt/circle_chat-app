const { createClient } = require('@supabase/supabase-js')

const supabaseAdmin = createClient(
  process.env.VITE_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
)

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const { action, chatId, messages, partialText } = req.body

  try {
    if (action === 'autocomplete') {
      const suggestion = await complete(
        `Continue this message naturally with just a few more words to finish the thought. Reply with ONLY the continuation text, no quotes, nothing else.\n\nMessage so far: "${partialText}"`
      )
      return res.status(200).json({ suggestion })
    }

    if (action === 'smart-reply') {
      const recent = (messages || []).slice(-6).map(m => `${m.isOwn ? 'Me' : 'Them'}: ${m.content}`).join('\n')
      const raw = await complete(
        `Based on this conversation, suggest 3 short, distinct quick replies the user could send next. Reply with ONLY a JSON array of 3 short strings, nothing else, no markdown.\n\nConversation:\n${recent}`
      )
      let suggestions = []
      try { suggestions = JSON.parse(raw) } catch { suggestions = [] }
      return res.status(200).json({ suggestions })
    }

    if (action === 'chat-reply') {
      const reply = await complete(null, messages || [])

      await supabaseAdmin.from('messages').insert({
        chat_id: chatId,
        sender_id: process.env.VITE_AI_SENDER_ID,
        content: reply,
      })

      return res.status(200).json({ ok: true })
    }

    return res.status(400).json({ error: 'Unknown action' })
  } catch (err) {
    console.error(err)
    return res.status(500).json({ error: err.message })
  }
}

async function complete(prompt, history) {
  const chatMessages = history && history.length
    ? [
        { role: 'system', content: 'You are a helpful, friendly AI assistant participating in a small group chat. Keep replies short and conversational.' },
        ...history.map(m => ({ role: m.isAI ? 'assistant' : 'user', content: m.content })),
      ]
    : [{ role: 'user', content: prompt }]

  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
    },
    body: JSON.stringify({
      model: 'openai/gpt-oss-120b',
      messages: chatMessages,
      max_tokens: 200,
      temperature: 0.7,
    }),
  })

  const data = await response.json()
  return data.choices?.[0]?.message?.content?.trim() || ''
}