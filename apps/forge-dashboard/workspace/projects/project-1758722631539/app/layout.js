export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: 'system-ui', background: '#f5f5f5' }}>{children}</body>
    </html>
  )
}