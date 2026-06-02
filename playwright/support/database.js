const { Pool } = require('pg');

require('dotenv').config()

const pool = new Pool({
    user: process.env.DB_USER,
    host: process.env.DB_HOST,
    database: process.env.DB_NAME,
    password: process.env.DB_PASS,
    port: process.env.DB_PORT,
});

async function cleanupTestData() {
    const client = await pool.connect();

    try {
        await client.query('BEGIN');

        // 1. Remove links de todos os usuários alvo
        await client.query(`
            DELETE FROM links
            WHERE user_id IN (
                SELECT id FROM users WHERE email ILIKE '%@papito.dev'
            )
        `);

        // 2. Remove os próprios usuários
        const result = await client.query(`
            DELETE FROM users
            WHERE email ILIKE '%@papito.dev'
        `);

        await client.query('COMMIT');
        return result;
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Erro ao executar cleanupTestData:', error);
        throw error;
    } finally {
        client.release();
        await pool.end();
    }
}

// Executa ao rodar diretamente o script
if (require.main === module) {
    cleanupTestData()
        .then(() => process.exit(0))
        .catch(() => process.exit(1));
}

module.exports = { cleanupTestData };