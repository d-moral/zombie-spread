import pg from 'pg'

const { Pool } = pg

const isDev = process.env.DEV === 'true'

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ...(isDev ? {} : { ssl: { rejectUnauthorized: false } })
})

export default pool