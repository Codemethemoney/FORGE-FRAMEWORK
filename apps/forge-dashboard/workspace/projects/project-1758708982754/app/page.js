'use client'
import { useState } from 'react'

export default function SocialNetwork() {
  const [posts] = useState([
    { id: 1, author: 'John Doe', content: 'Just built an amazing app with FORGE!', likes: 12, time: '2h ago' },
    { id: 2, author: 'Jane Smith', content: 'AI is revolutionizing software development', likes: 45, time: '4h ago' },
    { id: 3, author: 'Tech News', content: 'Breaking: New framework generates apps from natural language', likes: 128, time: '6h ago' }
  ])
  const [newPost, setNewPost] = useState('')

  return (
    <div style={{ minHeight: '100vh', background: '#f0f2f5' }}>
      <header style={{ background: 'white', padding: '15px', borderBottom: '1px solid #ddd' }}>
        <div style={{ maxWidth: '600px', margin: '0 auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h1 style={{ margin: 0, color: '#1da1f2' }}>Social Network</h1>
          <nav style={{ display: 'flex', gap: '20px' }}>
            <button style={{ background: 'none', border: 'none', cursor: 'pointer', fontWeight: 'bold' }}>Home</button>
            <button style={{ background: 'none', border: 'none', cursor: 'pointer' }}>Explore</button>
            <button style={{ background: 'none', border: 'none', cursor: 'pointer' }}>Profile</button>
          </nav>
        </div>
      </header>

      <main style={{ maxWidth: '600px', margin: '20px auto', padding: '0 20px' }}>
        <div style={{ background: 'white', padding: '20px', borderRadius: '10px', marginBottom: '20px' }}>
          <textarea
            value={newPost}
            onChange={(e) => setNewPost(e.target.value)}
            placeholder="What's happening?"
            style={{
              width: '100%',
              padding: '10px',
              border: '1px solid #ddd',
              borderRadius: '5px',
              fontSize: '16px',
              resize: 'none',
              minHeight: '100px',
              boxSizing: 'border-box'
            }}
          />
          <button style={{
            marginTop: '10px',
            padding: '10px 20px',
            background: '#1da1f2',
            color: 'white',
            border: 'none',
            borderRadius: '20px',
            cursor: 'pointer',
            fontWeight: 'bold'
          }}>
            Post
          </button>
        </div>

        {posts.map(post => (
          <div key={post.id} style={{
            background: 'white',
            padding: '20px',
            borderRadius: '10px',
            marginBottom: '10px'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', marginBottom: '10px' }}>
              <div style={{
                width: '40px',
                height: '40px',
                borderRadius: '50%',
                background: '#1da1f2',
                marginRight: '10px'
              }} />
              <div>
                <div style={{ fontWeight: 'bold' }}>{post.author}</div>
                <div style={{ fontSize: '12px', color: '#666' }}>{post.time}</div>
              </div>
            </div>
            <p style={{ margin: '10px 0' }}>{post.content}</p>
            <div style={{ display: 'flex', gap: '20px', color: '#666' }}>
              <button style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
                ❤️ {post.likes}
              </button>
              <button style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
                💬 Reply
              </button>
              <button style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
                🔄 Share
              </button>
            </div>
          </div>
        ))}
      </main>
    </div>
  )
}