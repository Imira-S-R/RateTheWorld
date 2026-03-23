// models/IpVote.ts
import mongoose, { Document, Schema } from 'mongoose';

export interface IIpVote extends Document {
  ip: string;
  country: string;
  vote: number;
  votedAt: Date;
}

const IpVoteSchema = new Schema<IIpVote>(
  {
    ip: {
      type: String,
      required: true,
    },
    country: {
      type: String,
      required: true,
    },
    vote: {
      type: Number,
      required: true,
      min: 1,
      max: 10,
    },
    votedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

IpVoteSchema.index({ ip: 1, country: 1 }, { unique: true });

IpVoteSchema.index({ ip: 1 });

export default mongoose.models.IpVote || mongoose.model<IIpVote>('IpVote', IpVoteSchema);