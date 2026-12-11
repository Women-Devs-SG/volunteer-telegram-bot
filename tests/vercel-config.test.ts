import { readFileSync } from 'fs';
import { describe, expect, it } from 'vitest';

const readConfig = (file: string) => JSON.parse(readFileSync(file, 'utf-8'));

describe('Vercel configs', () => {
  // A dashboard redeploy only reads vercel.json, so it must not fall behind
  it.each(['vercel.staging.json', 'vercel.production.json'])(
    'keeps vercel.json aligned with %s',
    (file) => {
      expect(readConfig('vercel.json')).toEqual(readConfig(file));
    }
  );
});
