import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { connectToDatabase } from '../config/database.js';
import { UserModel } from '../models/user.model.js';
import { logger } from '../shared/logger.js';

export const TEAMS: string[] = [
  '2slow2win',
  '404-Brain-Not-Found',
  'AInstein',
  'AlphaZero',
  'BLANK',
  'buffet warriors',
  'Chicken Wings',
  'CicadaX01',
  'Cods',
  'Dark Mode',
  'Deathfire Grasp',
  'Double Chaos',
  'FAAH-007',
  'GOATS',
  'Hydra',
  'ISETCHX',
  'KHAOS',
  'Les Élites',
  'Les misérables',
  'Lions',
  'MoonHackers',
  'NIGHT SHIFT',
  'No Way Home',
  'NovaCore',
  'NPCS',
  'Orca team',
  'Overfitted',
  'Powerpuff girls',
  'R3ad',
  'Rakcha',
  'Rize',
  'Root Access',
  'Sahbek rajel',
  'Saraya',
  'SilentRoot',
  'SLA-3IK',
  'TEK-Sahrin',
  'TEK-UP tkawer',
  'The Midnight Pancakes',
  'The outliers',
  'TuniHackers',
  'Yaghorta'
];

export interface TeamCredentialRecord {
  teamNumber: number;
  teamCode: string;
  displayName: string;
  username: string;
  password: string;
}

function stripDiacritics(input: string): string {
  return input.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function toUsernameSlug(name: string): string {
  return stripDiacritics(name)
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
}

function toPasswordBase(name: string): string {
  return stripDiacritics(name).replace(/[^a-zA-Z0-9]/g, '');
}

export function loadOrGenerateCredentials(outPath: string): TeamCredentialRecord[] {
  if (fs.existsSync(outPath)) {
    const raw = fs.readFileSync(outPath, 'utf8');
    return JSON.parse(raw) as TeamCredentialRecord[];
  }

  const generated = TEAMS.map((displayName, i) => {
    const teamNumber = i + 1;
    const teamCode = `T-${String(teamNumber).padStart(2, '0')}`;
    const username = toUsernameSlug(displayName);
    const random3 = crypto.randomInt(100, 1000);
    const password = `${toPasswordBase(displayName)}${random3}`;
    return { teamNumber, teamCode, displayName, username, password };
  });

  fs.writeFileSync(outPath, JSON.stringify(generated, null, 2), 'utf8');
  return generated;
}

async function seedTeams(): Promise<void> {
  const outPath = path.resolve(process.cwd(), '..', 'team-credentials.json');
  const credentials = loadOrGenerateCredentials(outPath);

  if (process.argv.includes('--generate-only')) {
    logger.info({ count: credentials.length, outPath }, 'Generated team-credentials.json');
    process.exit(0);
  }

  await connectToDatabase();

  let created = 0;
  let updated = 0;

  for (const team of credentials) {
    const passwordHash = await bcrypt.hash(team.password, 12);
    const existing = await UserModel.findOne({ username: team.username });

    if (existing) {
      existing.displayName = team.displayName;
      existing.passwordHash = passwordHash;
      existing.role = 'TEAM';
      existing.isActive = true;
      existing.teamProfile = {
        teamCode: team.teamCode,
        defaultEmplacement: existing.teamProfile?.defaultEmplacement ?? ''
      };
      existing.tokenVersion += 1;
      await existing.save();
      updated++;
    } else {
      await UserModel.create({
        username: team.username,
        displayName: team.displayName,
        passwordHash,
        role: 'TEAM',
        isActive: true,
        teamProfile: { teamCode: team.teamCode },
        supportProfile: null,
        tokenVersion: 0,
        createdBy: null
      });
      created++;
    }
  }

  logger.info({ created, updated, total: credentials.length }, 'Seeded all teams into MongoDB Atlas');
  process.exit(0);
}

seedTeams().catch((err: unknown) => {
  logger.error({ err }, 'Failed to seed teams');
  process.exit(1);
});
