
const express = require("express");
const cors = require("cors");
const pool = require("./db");
require("dotenv").config();

const app = express();

app.use(cors());
app.use(express.json({ limit: "32kb" }));

const stickers = ["💩", "🚽", "💨", "👑", "🧻"];

app.get("/", (req, res) => {
    res.send("💩 CALLTRACKER API ONLINE");
});

app.get("/visits", async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT * FROM visits
            ORDER BY created_at DESC
            LIMIT 100
        `);

        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: "Ошибка сервера" });
    }
});

app.post("/visits", async (req, res) => {
    try {
        const {
            username,
            visit_type,
            duration,
            activity,
            description,
            photo
        } = req.body;

        if (
            typeof username !== "string" ||
            !username.trim() ||
            username.length > 30 ||
            !["big", "small", "both"].includes(visit_type) ||
            !Number.isInteger(duration) ||
            duration < 0 ||
            duration > 86400 ||
            typeof activity !== "string" ||
            activity.length > 100 ||
            typeof description !== "string" ||
            description.length > 300 ||
            !stickers.includes(photo)
        ) {
            return res.status(400).json({
                error: "Проверь введённые данные"
            });
        }

        const result = await pool.query(`
            INSERT INTO visits
            (username, visit_type, duration, activity,
             description, photo)
            VALUES ($1, $2, $3, $4, $5, $6)
            RETURNING *
        `, [
            username.trim(),
            visit_type,
            duration,
            activity,
            description,
            photo
        ]);

        res.status(201).json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: "Ошибка сервера" });
    }
});

app.get("/stats", async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT
                COUNT(*)::int AS total_visits,
                COALESCE(SUM(duration), 0)::bigint AS total_duration,
                COUNT(DISTINCT username)::int AS users
            FROM visits
        `);

        res.json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: "Ошибка сервера" });
    }
});

const PORT = process.env.PORT || 3000;

async function start() {
    await pool.query(`
        CREATE TABLE IF NOT EXISTS visits (
            id SERIAL PRIMARY KEY,
            username VARCHAR(30) NOT NULL DEFAULT 'Аноним',
            visit_type VARCHAR(50) NOT NULL,
            duration INTEGER NOT NULL,
            activity VARCHAR(100),
            description TEXT,
            photo TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    `);

    await pool.query(`
        ALTER TABLE visits
        ADD COLUMN IF NOT EXISTS username VARCHAR(30)
        NOT NULL DEFAULT 'Аноним'
    `);

    app.listen(PORT, "0.0.0.0", () => {
        console.log(`💩 CALLTRACKER ONLINE: ${PORT}`);
    });
}

start().catch(console.error);
