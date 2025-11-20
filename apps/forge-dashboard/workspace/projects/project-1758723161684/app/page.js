'use client'
import { useState } from 'react'

export default function ChatGPTClone() {
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)

  const sendMessage = async () => {
    if (!input.trim()) return

    const userMessage = { role: 'user', content: input }
    setMessages(prev => [...prev, userMessage])
    setInput('')
    setLoading(true)

    // Simulate AI response
    setTimeout(() => {
      const aiMessage = {
        role: 'assistant',
        content: 'This is a simulated response. In a real app, this would connect to an AI API.'
      }
      setMessages(prev => [...prev, aiMessage])
      setLoading(false)
    }, 1000)
  }

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', background: '#343541' }}>
      <div style={{ flex: 1, overflow: 'auto', padding: '20px' }}>
        {messages.map((msg, i) => (
          <div key={i} style={{
            background: msg.role === 'user' ? '#40414f' : '#343541',
            color: 'white',
            padding: '15px',
            margin: '10px 0',
            borderRadius: '5px'
          }}>
            <strong>{msg.role === 'user' ? 'You' : 'AI'}:</strong> {msg.content}
          </div>
        ))}
        {loading && <div style={{ color: '#aaa' }}>AI is thinking...</div>}
      </div>
      <div style={{ padding: '20px', borderTop: '1px solid #565869' }}>
        <div style={{ display: 'flex', gap: '10px' }}>
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && sendMessage()}
            placeholder="Send a message..."
            style={{
              flex: 1,
              padding: '10px',
              background: '#40414f',
              border: 'none',
              borderRadius: '5px',
              color: 'white'
            }}
          />
          <button
            onClick={sendMessage}
            style={{
              padding: '10px 20px',
              background: '#19c37d',
              border: 'none',
              borderRadius: '5px',
              color: 'white',
              cursor: 'pointer'
            }}
          >
            Send
          </button>
        </div>
      </div>
    </div>
  )
}