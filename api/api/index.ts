import type { Request, Response } from 'express';
import { createApp } from '../src/app.js';
import { connectToDatabase } from '../src/config/database.js';

const app = createApp();

export default async function handler(req: Request, res: Response): Promise<void> {
  if (req.method !== 'OPTIONS') {
    await connectToDatabase();
  }
  app(req, res);
}
