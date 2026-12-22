const { Pool } = require('pg');

// Database connection
module.exports = new Pool({
    connectionTimeoutMillis: 3000,
    user: process.env.DB_USER || 'ceph_hub_app',
    host: process.env.DB_HOST || 'localhost',
    database: process.env.DB_NAME || 'ceph_hub',
    password: process.env.DB_PASSWORD,
    port: parseInt(process.env.DB_PORT || '5432'),
});
