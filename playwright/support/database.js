const { Pool } = require('pg');
const { ulid } = require('ulid');
const bcrypt = require('bcrypt');
const { faker } = require('@faker-js/faker');
const fs = require('fs');
const path = require('path');

require('dotenv').config();

const pool = new Pool({
    user: process.env.DB_USER,
    host: process.env.DB_HOST,
    database: process.env.DB_NAME,
    password: process.env.DB_PASS,
    port: process.env.DB_PORT,
});

async function insertTestUsers() {
    const client = await pool.connect();

    try {
        const TOTAL_USERS = 4000;
        const BATCH_SIZE = 100;
        const RAW_PASSWORD = 'pwd123';
        const hashedPassword = await bcrypt.hash(RAW_PASSWORD, 10);

        console.log(`Senha criptografada. Inserindo ${TOTAL_USERS} usuários em lotes de ${BATCH_SIZE}...`);

        const csvRows = ['name,email,password'];

        await client.query('BEGIN');

        for (let i = 0; i < TOTAL_USERS; i += BATCH_SIZE) {
            const batchCount = Math.min(BATCH_SIZE, TOTAL_USERS - i);

            const values = [];
            const placeholders = [];

            for (let j = 0; j < batchCount; j++) {
                const idx = j * 4;
                const firstName = faker.person.firstName();
                const lastName = faker.person.lastName();
                const username = faker.internet
                    .username({ firstName, lastName })
                    .toLowerCase()
                    .replace(/[^a-z0-9_]/g, '_');

                const uniqueSuffix = `${Date.now()}${Math.random().toString(36).slice(2, 6)}`;
                const email = `${username}_${uniqueSuffix}@papito.dev`;
                const name = `${firstName} ${lastName}`;

                values.push(ulid(), email, hashedPassword, name);
                placeholders.push(
                    `($${idx + 1}, $${idx + 2}, $${idx + 3}, $${idx + 4})`
                );

                csvRows.push(`"${name}","${email}","${RAW_PASSWORD}"`);
            }

            await client.query(
                `INSERT INTO users (id, email, password, name)
                 VALUES ${placeholders.join(', ')}`,
                values
            );

            console.log(`Inseridos ${Math.min(i + BATCH_SIZE, TOTAL_USERS)} / ${TOTAL_USERS}`);
        }

        await client.query('COMMIT');
        console.log('✅ Seed concluído com sucesso!');

        const csvPath = path.resolve(__dirname, 'users.csv');
        fs.writeFileSync(csvPath, csvRows.join('\n'), 'utf-8');
        console.log(`📄 CSV gerado em: ${csvPath}`);

    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Erro ao executar insertTestUsers:', error);
        throw error;
    } finally {
        client.release();
        await pool.end();
    }
}

if (require.main === module) {
    insertTestUsers()
        .then(() => console.log('Concluído!'))
        .catch(err => console.error(err))
        .finally(() => process.exit());
}

module.exports = { insertTestUsers };