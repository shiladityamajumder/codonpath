/** Downloads a structure file. A name that ends in ".gz" means that we compressed it. */
export async function downloadStructure(url: string): Promise<Uint8Array<ArrayBuffer>> {
  const response = await fetch(url);
  if (!response.ok || !response.body) throw new Error(`${url} answered ${response.status}.`);
  const content = url.endsWith(".gz")
    ? new Response(response.body.pipeThrough(new DecompressionStream("gzip")))
    : response;
  return new Uint8Array(await content.arrayBuffer());
}
