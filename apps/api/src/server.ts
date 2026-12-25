import { connect } from './db.js'
import { createApp } from './app.js'
try {
  await connect()
  const port = Number(process.env.PORT || 5000)
  createApp().listen(port, process.env.BIND_HOST || '127.0.0.1', () =>
    console.log(
      'Rentora API http://localhost:' +
        port +
        '/api/v1/ready · Open http://localhost:5173/demo in development, or http://localhost:' +
        port +
        '/demo after build.',
    ),
  )
} catch (e: any) {
  console.error('Run npm run setup:demo first.', e.message)
  process.exit(1)
}
