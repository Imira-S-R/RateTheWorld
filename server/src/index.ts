import express from "express"
import mongoose from "mongoose"
import cors from "cors"
import { Country } from "./models/CountryRatings"
import rateLimit from "express-rate-limit"
import dotenv from 'dotenv'
import IpVote from './models/IpVote';

const limiter = rateLimit({
    windowMs: 60 * 1000,
    max: 7,
    message: 'Too many votes. Please wait a minute.'
})

dotenv.config()
const app = express()
const port = "3000"

app.set("trust proxy", true);
app.use(express.json())
app.use(express.urlencoded({ extended: true }))
app.use(cors())

app.get("/api/", (req, res) => {
    res.send("Hello World!")
});

app.post("/api/rate", limiter, async (req, res) => {
    try {
        const { country, rating } = req.body;
        const numRating = Number(rating);
        const ip = process.env.NODE_ENV === 'development'
            ? `dev-${Math.random()}`
            : req.headers['x-forwarded-for']?.toString().split(',')[0].trim() || req.ip;

        if (!Number.isInteger(numRating) || numRating < 1 || numRating > 10) {
            return res.status(400).json({ error: "Invalid rating" });
        }

        if (!country || typeof country !== 'string') {
            return res.status(400).json({ error: "Invalid country" });
        }

        const exists = await Country.findOne({ name: country });
        if (!exists) {
            return res.status(400).json({ error: "Invalid country" });
        }

        const existingVote = await IpVote.findOne({ ip, country });

        if (existingVote) {
            const today = new Date();
            const votedAt = new Date(existingVote.votedAt);
            const isSameDay =
                votedAt.getFullYear() === today.getFullYear() &&
                votedAt.getMonth() === today.getMonth() &&
                votedAt.getDate() === today.getDate();

            if (isSameDay) {
                return res.status(403).json({ error: "You already voted for this country today" });
            }

            await IpVote.updateOne(
                { ip, country },
                { vote: numRating, votedAt: new Date() }
            );
        } else {
            await IpVote.create({ ip, country, vote: numRating });
        }

        console.log(req.body)

        const doc = await Country.findOneAndUpdate(
            { name: country },
            { $inc: { totalScore: numRating, voteCount: 1 } },
            { upsert: true, returnDocument: "after" }
        );

        if (!doc) {
            return res.status(500).json({ error: "Country not found" });
        }

        const average = Math.round((doc.totalScore / doc.voteCount) * 10) / 10;
        res.json({ average });

    } catch (err) {
        console.log(err);
        res.status(500).json({ error: "Failed to rate" });
    }
});

app.get("/api/ratings", async (req, res) => {
    try {
        const countries = await Country.find().sort({ voteCount: -1 });
        const ratings = countries.reduce((acc, c) => {
            acc[c.name] = {
                rating: Math.round(c.averageRating * 10) / 10,
                voteCount: c.voteCount
            }
            return acc;
        }, {} as Record<string, { rating: number, voteCount: number }>)
        res.json({ ratings });
    } catch (err) {
        res.status(500).json({ error: "Failed to fetch" })
    }
});

mongoose.connect(
    process.env.DB_URL as string
);

if (process.env.NODE_ENV !== 'production') {
    app.listen(port, () => console.log('Server on port 3000'));
}

export default app