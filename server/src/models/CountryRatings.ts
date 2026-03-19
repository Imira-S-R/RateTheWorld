import mongoose from "mongoose";

const countrySchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true },
  totalScore: { type: Number, default: 0 },
  voteCount: { type: Number, default: 0 },
  averageRating: { type: Number, default: 0 },
})

export const Country = mongoose.model("Country", countrySchema)