import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ambienteDelServizio,
  SERVIZIO_APP,
  VARIABILI_SERVER,
  verificaCompose,
} from './composeServer';

const COMPOSE = path.join(process.cwd(), 'server', 'docker-compose.yml');

/** Un compose minimo nella forma di quello vero: due spazi, mappa per ambiente. */
const COMPOSE_MINIMO = `name: ccii

services:
  db:
    image: postgres:16-alpine
    environment:
      POSTGRES_PASSWORD: \${POSTGRES_PASSWORD}
  app:
    build:
      context: ..
    environment:
      DATABASE_URL: postgres://ccii@db:5432/ccii
      # Chiave delle copie conservate.
      CHIAVE_SERVER: \${CHIAVE_SERVER:-}
      BACKUP_DIR: \${BACKUP_DIR:-}
      ARCHIVIO_FILE_DIR: \${ARCHIVIO_FILE_DIR:-}
    volumes:
      - dati:/dati

volumes:
  database:
  dati:
`;

describe('verificaCompose', () => {
  it('il compose del repository passa tutte le variabili del server', () => {
    const esito = verificaCompose(fs.readFileSync(COMPOSE, 'utf8'), VARIABILI_SERVER);

    expect(esito.letto).toBe(true);
    expect(esito.mancanti).toEqual([]);
  });

  it('togliere CHIAVE_SERVER dal servizio app fa fallire il controllo', () => {
    const originale = fs.readFileSync(COMPOSE, 'utf8');
    const senza = originale.replace(/^ *CHIAVE_SERVER:.*\n/m, '');

    // Se il compose cambia e la riga non c'è più, questo test non deve passare
    // per il motivo sbagliato.
    expect(senza).not.toBe(originale);
    expect(verificaCompose(senza, VARIABILI_SERVER).mancanti).toEqual(['CHIAVE_SERVER']);
  });

  it('accetta il compose minimo e ne legge le chiavi', () => {
    const esito = verificaCompose(COMPOSE_MINIMO, VARIABILI_SERVER);

    expect(esito.letto).toBe(true);
    expect(esito.presenti).toEqual([
      'DATABASE_URL',
      'CHIAVE_SERVER',
      'BACKUP_DIR',
      'ARCHIVIO_FILE_DIR',
    ]);
    expect(esito.mancanti).toEqual([]);
  });

  it('elenca solo le variabili che mancano, tutte se ne mancano più di una', () => {
    const senza = COMPOSE_MINIMO.replace(/^ *CHIAVE_SERVER:.*\n/m, '').replace(
      /^ *BACKUP_DIR:.*\n/m,
      ''
    );

    expect(verificaCompose(senza, VARIABILI_SERVER).mancanti).toEqual([
      'CHIAVE_SERVER',
      'BACKUP_DIR',
    ]);
  });

  it('una variabile messa in un altro servizio non conta per app', () => {
    const testo = COMPOSE_MINIMO.replace(/^ *CHIAVE_SERVER:.*\n/m, '').replace(
      '      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}',
      '      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}\n      CHIAVE_SERVER: ${CHIAVE_SERVER:-}'
    );

    expect(ambienteDelServizio(testo.split('\n'))).not.toContain('CHIAVE_SERVER');
    expect(verificaCompose(testo, VARIABILI_SERVER).mancanti).toEqual(['CHIAVE_SERVER']);
  });

  it('legge la forma a lista (`- NOME=valore`) e ignora i commenti', () => {
    const testo = COMPOSE_MINIMO.replace(
      /^ {6}(CHIAVE_SERVER|BACKUP_DIR|ARCHIVIO_FILE_DIR):.*\n/gm,
      (riga, nome) => `      - ${nome}=\${${nome}:-}\n`
    ).replace(
      '      DATABASE_URL: postgres://ccii@db:5432/ccii',
      '      DATABASE_URL: postgres://ccii@db:5432/ccii\n      # BACKUP_DIR in un commento non è una variabile'
    );

    const esito = verificaCompose(testo, VARIABILI_SERVER);

    expect(esito.mancanti).toEqual([]);
    expect(esito.presenti).not.toContain('#');
  });

  it('regge i file con fine riga Windows', () => {
    const esito = verificaCompose(COMPOSE_MINIMO.replace(/\n/g, '\r\n'), VARIABILI_SERVER);

    expect(esito.mancanti).toEqual([]);
  });

  it('senza il servizio app lo dichiara invece di dire che manca tutto in silenzio', () => {
    const testo = COMPOSE_MINIMO.replace(/^ {2}app:$/m, '  piattaforma:');

    const esito = verificaCompose(testo, VARIABILI_SERVER);

    expect(esito.letto).toBe(false);
    expect(esito.mancanti).toEqual([...VARIABILI_SERVER]);
  });

  it('senza blocco environment nel servizio app lo dichiara', () => {
    // Il servizio legge un file `.env` invece di dichiarare le chiavi: il
    // controllo non può sapere cosa arriva al container, e non deve fingere
    // che vada tutto bene.
    const testo = `name: ccii

services:
  app:
    image: ccii-platform:locale
    env_file:
      - .env
`;

    expect(verificaCompose(testo, VARIABILI_SERVER).letto).toBe(false);
  });

  it('il servizio cercato è app, non un altro', () => {
    expect(SERVIZIO_APP).toBe('app');
    expect(ambienteDelServizio(COMPOSE_MINIMO.split('\n'))).toEqual([
      'DATABASE_URL',
      'CHIAVE_SERVER',
      'BACKUP_DIR',
      'ARCHIVIO_FILE_DIR',
    ]);
  });
});
