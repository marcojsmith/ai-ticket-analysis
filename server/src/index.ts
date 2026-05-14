import Fastify from 'fastify'
import cors from '@fastify/cors'
import multipart from '@fastify/multipart'
import { analyzeRoutes } from './routes/analyze.js'

const server = Fastify({ logger: true })

async function start() {
  await server.register(cors, { origin: 'http://localhost:5173' })
  await server.register(multipart, { limits: { fileSize: 50 * 1024 * 1024 } }) // 50MB
  await server.register(analyzeRoutes)

  server.get('/api/health', async () => {
    return { ok: true }
  })

  try {
    await server.listen({ port: 3001 })
  } catch (err) {
    server.log.error(err)
    process.exit(1)
  }
}

start()
