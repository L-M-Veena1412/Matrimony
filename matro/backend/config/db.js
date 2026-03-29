const mysql = require('mysql2/promise');

let pool;

const getSslConfig = () => {
    // Railway can require SSL in some environments.
    if (process.env.MYSQL_SSL === 'true') {
        return { rejectUnauthorized: false };
    }

    return undefined;
};

const connectDB = async () => {
    try {
        pool = mysql.createPool({
            host: process.env.DB_HOST,
            port: Number(process.env.DB_PORT || 3306),
            user: process.env.DB_USER,
            password: process.env.DB_PASSWORD,
            database: process.env.DB_NAME,
            waitForConnections: true,
            connectionLimit: Number(process.env.DB_CONNECTION_LIMIT || 10),
            queueLimit: 0,
            ssl: getSslConfig(),
        });

        const connection = await pool.getConnection();
        await connection.ping();
        connection.release();

        console.log('MySQL Connected');
    } catch (error) {
        console.error(`MySQL connection error: ${error.message}`);
        process.exit(1);
    }
};

const getPool = () => {
    if (!pool) {
        throw new Error('Database pool not initialized. Call connectDB() first.');
    }

    return pool;
};

const query = async (sql, params = []) => {
    const [rows] = await getPool().execute(sql, params);
    return rows;
};

module.exports = {
    connectDB,
    getPool,
    query,
};
