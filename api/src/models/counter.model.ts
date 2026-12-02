import mongoose, { Schema } from 'mongoose';

export interface CounterDoc {
  _id: string;
  seq: number;
}

const counterSchema = new Schema<CounterDoc>(
  {
    _id: { type: String, required: true },
    seq: { type: Number, required: true }
  },
  {
    collection: 'counters'
  }
);

export const CounterModel =
  (mongoose.models.Counter as mongoose.Model<CounterDoc> | undefined) ??
  mongoose.model<CounterDoc>('Counter', counterSchema);

export async function getNextTicketNumber(): Promise<number> {
  const doc = await CounterModel.findOneAndUpdate(
    { _id: 'ticketNumber' },
    { $inc: { seq: 1 } },
    {
      upsert: true,
      new: true
    }
  ).lean();

  return 1000 + (doc?.seq ?? 1);
}
