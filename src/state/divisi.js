/*
 * The five teams. Order, folder names and check times match Google Drive
 * (01 PERSIAPAN … 05 OMPRENGAN) and the Apps Script in apps-script/Code.gs.
 */
import { S } from './settings.js';

export const DIVISI = [
  { id: 'persiapan', name: 'Persiapan', folder: '01 PERSIAPAN', check: '01:00' },
  { id: 'pengolahan', name: 'Pengolahan', folder: '02 PENGOLAHAN', check: '06:00' },
  { id: 'pemorsian', name: 'Pemorsian', folder: '03 PEMORSIAN', check: '09:00' },
  { id: 'distribusi', name: 'Distribusi', folder: '04 DISTRIBUSI', check: '14:00' },
  { id: 'ompreng', name: 'Ompreng', folder: '05 OMPRENGAN', check: '19:00' }
];

export const divisiById = (id) => DIVISI.find((d) => d.id === id) || null;

/* the team chosen on this phone, or null */
export const currentDivisi = () => divisiById(S.divisi);
