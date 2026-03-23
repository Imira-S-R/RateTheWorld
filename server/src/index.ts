import express from "express"
import mongoose from "mongoose"
import cors from "cors"
import { Country } from "./models/CountryRatings"
import rateLimit from "express-rate-limit"
import dotenv from 'dotenv'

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

        if (rating > 10 || rating < 1) {
            return
        }

        console.log("BODY:", req.body);

        const doc = await Country.findOneAndUpdate(
            { name: country },
            { $inc: { totalScore: rating, voteCount: 1 } },
            { upsert: true, returnDocument: "after" }
        );

        doc.averageRating = doc.totalScore / doc.voteCount;
        await doc.save()

        res.json({ average: Math.round(doc.averageRating * 10) / 10 })
    } catch (err) {
        console.log(err);
        res.status(500).json({ error: "Failed to rate" })
    }
})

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