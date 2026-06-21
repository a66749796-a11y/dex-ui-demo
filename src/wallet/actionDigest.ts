/**
 * actionDigest.ts — Demo placeholder for action digest / signature helpers.
 *
 * This is a UI-only open-source build: the real digest and signature-encoding
 * logic has been removed. These helpers return fixed placeholder values so the
 * surrounding UI can render without performing any real cryptographic work.
 */

/** Uint8Array → lowercase hex string. */
export function bufToHex(buf: Uint8Array): string {
  return Array.from(buf).map(b => b.toString(16).padStart(2, '0')).join('')
}

/**
 * Demo stub — returns a fixed placeholder digest. No real serialization or
 * hashing is performed.
 *
 * @param _pubkeyHex - ignored in this demo build
 * @param _contractUrl - ignored in this demo build
 * @param _actionType - ignored in this demo build
 * @param _params - ignored in this demo build
 */
export async function buildActionDigest(
  _pubkeyHex: string,
  _contractUrl: string,
  _actionType: string,
  _params: Record<string, unknown>,
): Promise<string> {
  return 'DEMO-DIGEST-NOT-REAL'
}

/**
 * Demo stub — returns a fixed placeholder string. No real DER encoding is
 * performed.
 *
 * @param _compactHex - ignored in this demo build
 */
export function compactSigToDer(_compactHex: string): string {
  return 'DEMO-DER-NOT-REAL'
}
