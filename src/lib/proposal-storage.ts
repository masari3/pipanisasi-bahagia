import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join, resolve, sep } from 'node:path'
import { randomUUID } from 'node:crypto'

/** Abstraksi tipis agar local disk dapat diganti adapter object storage. */
export interface ProposalStorage {
  put(bytes: Uint8Array): Promise<string>
  get(key: string): Promise<Buffer>
  delete(key: string): Promise<void>
}

const root = resolve(/*turbopackIgnore: true*/
  process.env.PROPOSAL_STORAGE_DIR ?? join(process.cwd(), '.private-uploads', 'proposal')
)

function localPath(key: string): string {
  if (!/^proposal\/[0-9a-f-]{36}\.pdf$/i.test(key)) {
    throw new Error('Kunci storage proposal tidak valid')
  }
  const path = resolve(root, key.replaceAll('/', sep))
  if (!path.startsWith(`${root}${sep}`)) throw new Error('Path storage di luar root')
  return path
}

export const proposalStorage: ProposalStorage = {
  async put(bytes) {
    const key = `proposal/${randomUUID()}.pdf`
    const path = localPath(key)
    await mkdir(resolve(path, '..'), { recursive: true })
    await writeFile(path, bytes, { flag: 'wx', mode: 0o600 })
    return key
  },
  async get(key) {
    return readFile(/*turbopackIgnore: true*/ localPath(key))
  },
  async delete(key) {
    await rm(localPath(key), { force: true })
  },
}
