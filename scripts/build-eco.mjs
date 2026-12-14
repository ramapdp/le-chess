// Membangun public/eco.json dan public/eco-lines.json dari data/eco/*.tsv. Hasilnya dikomit, jadi build aplikasi tidak butuh skrip ini.
// Mengimpor berkas .ts langsung: butuh Node 22.18+ / 23.6+ (type stripping bawaan).
import { readFileSync, writeFileSync } from 'node:fs'
import { buildEco, buildLines, parseTsv } from '../src/features/openings/lib/buildEco.ts'

const rows = [...'abcde'].flatMap((v) => parseTsv(readFileSync(`data/eco/${v}.tsv`, 'utf8')))
const eco = buildEco(rows)
writeFileSync('public/eco.json', JSON.stringify(eco) + '\n')
writeFileSync('public/eco-lines.json', JSON.stringify(buildLines(rows)) + '\n')
console.log(`build-eco: ${rows.length} baris -> ${Object.keys(eco.positions).length} posisi (eco.json), ${rows.length} jalur (eco-lines.json)`)
