import mongoose from 'mongoose';

const { Schema, model } = mongoose;

/**
 * One attempt at a game stage, started by the server. A reward is only paid for a run that the server
 * started, that lasted long enough, and that has not been used before. Old runs delete themselves after a day.
 */
const gameRunSchema = new Schema({
  customer: { type: Schema.Types.ObjectId, ref: 'MallCustomer', required: true, index: true },
  game: { type: String, required: true },
  stage: { type: Number, required: true },
  startedAt: { type: Date, default: Date.now, expires: 60 * 60 * 24 },
  finishedAt: { type: Date, default: null },
});

export const GameRun = model('GameRun', gameRunSchema);
