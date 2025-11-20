export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: 'system-ui', background: '#f7f9fa' }}>{children}</body>
    </html>
  )
}