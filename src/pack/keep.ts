// Cache Storage is "best effort": when the phone runs low on space, the browser may clear it, and Sakto would
// need a connection to get Lucena back. Asking for persistent storage keeps it. Chrome answers on its own (yes
// for an installed app); Firefox may ask the person once.
type KeepApi = Partial<Pick<StorageManager, 'persist' | 'persisted'>>

/** True when the browser keeps Sakto's storage. Asks only if it doesn't yet; never throws. */
export async function askToKeep(storage: KeepApi | undefined = globalThis.navigator?.storage): Promise<boolean> {
  try {
    if (!storage?.persist) return false
    if (await storage.persisted?.()) return true
    return await storage.persist()
  } catch {
    return false
  }
}
