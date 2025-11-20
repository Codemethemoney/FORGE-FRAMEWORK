'use client'
import { useState } from 'react'

export default function PaymentApp() {
  const [balance] = useState(2450.00)
  const [amount, setAmount] = useState('')
  const [recipient, setRecipient] = useState('')
  const [transactions] = useState([
    { id: 1, to: 'John Doe', amount: 50, date: 'Today, 2:30 PM' },
    { id: 2, to: 'Coffee Shop', amount: 5.50, date: 'Today, 11:00 AM' },
    { id: 3, to: 'Sarah Smith', amount: 125, date: 'Yesterday, 6:15 PM' }
  ])

  return (
    <div style={{
      minHeight: '100vh',
      background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
      padding: '20px'
    }}>
      <div style={{
        maxWidth: '400px',
        margin: '0 auto',
        background: 'white',
        borderRadius: '20px',
        padding: '30px',
        boxShadow: '0 20px 40px rgba(0,0,0,0.1)'
      }}>
        <h1 style={{ fontSize: '24px', fontWeight: 'bold', marginBottom: '30px' }}>
          💳 QuickPay
        </h1>

        <div style={{
          background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
          borderRadius: '15px',
          padding: '25px',
          color: 'white',
          marginBottom: '30px'
        }}>
          <div style={{ fontSize: '14px', opacity: 0.9 }}>Available Balance</div>
          <div style={{ fontSize: '36px', fontWeight: 'bold', marginTop: '10px' }}>
            ${balance.toFixed(2)}
          </div>
        </div>

        <div style={{ marginBottom: '30px' }}>
          <h3 style={{ fontSize: '16px', marginBottom: '15px' }}>Send Money</h3>
          <input
            type="text"
            placeholder="Recipient"
            value={recipient}
            onChange={(e) => setRecipient(e.target.value)}
            style={{
              width: '100%',
              padding: '12px',
              border: '2px solid #e0e0e0',
              borderRadius: '10px',
              marginBottom: '10px',
              fontSize: '16px'
            }}
          />
          <input
            type="number"
            placeholder="Amount"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            style={{
              width: '100%',
              padding: '12px',
              border: '2px solid #e0e0e0',
              borderRadius: '10px',
              marginBottom: '15px',
              fontSize: '16px'
            }}
          />
          <button
            onClick={() => {
              if (recipient && amount) {
                alert(`Sending $${amount} to ${recipient}`)
                setRecipient('')
                setAmount('')
              }
            }}
            style={{
              width: '100%',
              padding: '14px',
              background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
              color: 'white',
              border: 'none',
              borderRadius: '10px',
              fontSize: '16px',
              fontWeight: 'bold',
              cursor: 'pointer'
            }}
          >
            Send Money
          </button>
        </div>

        <div>
          <h3 style={{ fontSize: '16px', marginBottom: '15px' }}>Recent Transactions</h3>
          {transactions.map(tx => (
            <div key={tx.id} style={{
              padding: '12px',
              borderBottom: '1px solid #f0f0f0',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}>
              <div>
                <div style={{ fontWeight: '500', marginBottom: '4px' }}>{tx.to}</div>
                <div style={{ fontSize: '12px', color: '#999' }}>{tx.date}</div>
              </div>
              <div style={{
                fontWeight: 'bold',
                color: '#e74c3c',
                fontSize: '16px'
              }}>
                -${tx.amount.toFixed(2)}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}