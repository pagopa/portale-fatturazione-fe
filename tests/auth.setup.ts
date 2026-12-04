import { test as setup } from '@playwright/test';
import fs from 'fs';
import path from 'path';
import { globalStatePFEnte } from './utils/ente/sessioneEnte';
import { globalStatePFAdmin } from './utils/admin/sessioneAdmin';

const authFile = path.join(__dirname, "playwright/.auth/user.json");
const adminAuthFile = path.join(__dirname, "playwright/.auth/admin.json");

// Sessione scritta direttamente nello storageState: nessuna chiamata al backend reale (vedi CLAUDE.md).
// I test mockano tutte le API tramite tests/fixtures.ts, quindi token e nonce fittizi sono sufficienti.
const writeStorageState = (file: string, globalState: unknown) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify({
    cookies: [],
    origins: [{
      origin: "http://localhost:3000",
      localStorage: [{ name: "globalStatePF", value: JSON.stringify(globalState) }],
    }],
  }, null, 2));
};

setup('authenticate', async () => {
  writeStorageState(authFile, globalStatePFEnte());
});

setup('authenticate admin', async () => {
  writeStorageState(adminAuthFile, globalStatePFAdmin());
});
