// A small in-memory CacheStorage, enough for the pack store.
export class FakeCache {
  map = new Map<string, Response>()
  async match(req: RequestInfo | URL) {
    return this.map.get(String(req instanceof Request ? req.url : req))?.clone()
  }
  async put(req: RequestInfo | URL, res: Response) {
    this.map.set(String(req instanceof Request ? req.url : req), res)
  }
  async delete(req: RequestInfo | URL) {
    return this.map.delete(String(req instanceof Request ? req.url : req))
  }
  async keys() {
    return [...this.map.keys()].map((u) => new Request(u))
  }
}
export class FakeCaches {
  store = new Map<string, FakeCache>()
  async open(name: string) {
    if (!this.store.has(name)) this.store.set(name, new FakeCache())
    return this.store.get(name)!
  }
  async has(name: string) {
    return this.store.has(name)
  }
  async delete(name: string) {
    return this.store.delete(name)
  }
  async keys() {
    return [...this.store.keys()]
  }
}
