import "dotenv/config";
import mysql from "mysql2/promise";

async function testConnection() {
    let connection;

    try {
        if (!process.env.DATABASE_URL) {
            throw new Error("DATABASE_URL is missing from environment.");
        }

        const url = new URL(process.env.DATABASE_URL);

        connection = await mysql.createConnection({
            host: url.hostname,
            port: Number(url.port || 3306),
            user: decodeURIComponent(url.username),
            password: decodeURIComponent(url.password),
            database: decodeURIComponent(url.pathname.slice(1)),
            connectTimeout: 10000
        });

        const [rows] = await connection.query(
            "SELECT DATABASE() AS database_name, CURRENT_USER() AS database_user"
        );

        console.log("MySQL connection successful.");
        console.log("Database:", rows[0].database_name);
        console.log("User:", rows[0].database_user);
    } catch (error) {
        console.error("MySQL connection failed:", error.code || error.message);
        process.exitCode = 1;
    } finally {
        if (connection) {
            await connection.end();
        }
    }
}

testConnection();
