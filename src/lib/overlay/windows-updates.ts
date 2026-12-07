type ApprovedRelease = {
  version: string;
  sha512: string;
  filename: string;
  prefix: string;
  signature?: string;
};

// Set only after verifying the Authenticode signature and hashing the exact
// signed installer. Strict release syntax rejects unsafe filenames and YAML.
export function parseApprovedRelease(value: string | undefined): ApprovedRelease | null {
  const match = value?.match(/^((?:0|[1-9][0-9]{0,5})\.(?:0|[1-9][0-9]{0,5})\.(?:0|[1-9][0-9]{0,5})):([A-Za-z0-9+/]{85}[AQgw]==)(?::([A-Za-z0-9+/]{85}[AQgw]==))?$/);
  if (!match || match[0] !== value) return null;
  const [, version, sha512, signature] = match;
  if (!version || !sha512) return null;
  const digest = sha512.slice(0, -2).replaceAll("+", "-").replaceAll("/", "_");
  return {
    version, sha512, signature,
    filename: `FORMULADOTA-Overlay-Setup-${version}.exe`,
    prefix: `updates/win-x64/${version}/${digest}/`,
  };
}

// Only the approved, same-origin filename appears in generated updater metadata.
export function releaseManifest(release: ApprovedRelease, size: number) {
  return [
    `version: ${release.version}`,
    "files:",
    `  - url: ${release.filename}`,
    `    sha512: ${release.sha512}`,
    `    size: ${size}`,
    `path: ${release.filename}`,
    `sha512: ${release.sha512}`,
    ...(release.signature ? [`releaseSignature: ${release.signature}`] : []),
    "",
  ].join("\n");
}

export function readByteRange(header: string | null, size: number): { offset: number; length: number } | null | false {
  if (header === null) return null;
  const match = /^bytes=(\d{0,16})-(\d{0,16})$/.exec(header);
  if (!match || (!match[1] && !match[2])) return false;
  const start = Number(match[1]);
  const end = Number(match[2]);
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end)) return false;
  if (!match[1]) return end > 0 ? { offset: Math.max(0, size - end), length: Math.min(end, size) } : false;
  const last = match[2] ? Math.min(end, size - 1) : size - 1;
  return start <= last ? { offset: start, length: last - start + 1 } : false;
}