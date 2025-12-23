#!/usr/bin/env node

/**
 * Password Reset Utility for Ceph Hub
 * Usage: node reset-password.js <username> <new_password>
 */

const bcrypt = require('bcryptjs');
const { Pool } = require('pg');

const pool = new Pool({
    user: 'postgres',
    host: 'localhost',
    database: 'ceph_hub',
    password: 'postgres',
    port: 5432,
});

async function resetPassword(username, password) {
    if (!username || !password) {
        console.error('Usage: node reset-password.js <username> <new_password>');
        process.exit(1);
    }

    try {
        // Generate new hash
        const hash = bcrypt.hashSync(password, 10);
        console.log(`Generated hash for password: ${hash}`);

        // Update database
        const result = await pool.query(
            'UPDATE tenants SET password_hash = $1 WHERE id = $2 RETURNING id, name, role',
            [hash, username]
        );

        if (result.rows.length === 0) {
            console.error(`❌ User '${username}' not found in database`);
            process.exit(1);
        }

        const user = result.rows[0];
        console.log(`\n✅ Password updated successfully!`);
        console.log(`   User: ${user.name} (${user.id})`);
        console.log(`   Role: ${user.role}`);
        console.log(`   New password: ${password}`);

        // Verify the hash works
        const verify = bcrypt.compareSync(password, hash);
        console.log(`   Hash verification: ${verify ? '✅ PASS' : '❌ FAIL'}`);

        await pool.end();
    } catch (error) {
        console.error('❌ Error:', error.message);
        process.exit(1);
    }
}

// Get command line arguments
const username = process.argv[2];
const password = process.argv[3];

resetPassword(username, password);
