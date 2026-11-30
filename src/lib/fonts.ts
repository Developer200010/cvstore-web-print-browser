import fs from "node:fs";
import os from "node:os";
import path from "node:path";

/**
 * Proof and print rendering happens through librsvg, which resolves fonts with
 * fontconfig. Print servers rarely ship fonts, and a missing font means a
 * silent, text-less proof — so the four faces the platform needs are bundled in
 * assets/fonts and a fontconfig file is generated at runtime pointing at them.
 *
 * DejaVu Sans / Serif / Mono (Bitstream Vera licence, see assets/fonts/NOTICE.txt).
 */

let configured = false;

const ALIASES: [string, string][] = [
  ["Helvetica", "DejaVu Sans"],
  ["Arial", "DejaVu Sans"],
  ["sans-serif", "DejaVu Sans"],
  ["Georgia", "DejaVu Serif"],
  ["Times New Roman", "DejaVu Serif"],
  ["serif", "DejaVu Serif"],
  ["Courier New", "DejaVu Sans Mono"],
  ["monospace", "DejaVu Sans Mono"],
  ["ui-monospace", "DejaVu Sans Mono"],
];

export function ensureFontsConfig(): void {
  if (configured) return;
  configured = true;

  const fontDir = process.env.DH_FONT_DIR ?? path.join(process.cwd(), "assets", "fonts");
  if (!fs.existsSync(fontDir)) {
    console.warn(`[fonts] no font directory at ${fontDir} — proofs may render without text`);
    return;
  }

  const cacheDir = path.join(os.tmpdir(), "dh-fontconfig-cache");
  const confPath = path.join(os.tmpdir(), "dh-fonts.conf");
  fs.mkdirSync(cacheDir, { recursive: true });

  const aliases = ALIASES.map(
    ([from, to]) => `  <match target="pattern">
    <test qual="any" name="family"><string>${from}</string></test>
    <edit name="family" mode="assign" binding="same"><string>${to}</string></edit>
  </match>`,
  ).join("\n");

  const xml = `<?xml version="1.0"?>
<!DOCTYPE fontconfig SYSTEM "urn:fontconfig:fonts.dtd">
<fontconfig>
  <dir>${fontDir}</dir>
  <cachedir>${cacheDir}</cachedir>
${aliases}
  <match target="pattern">
    <test qual="any" name="weight"><int>800</int></test>
    <edit name="weight" mode="assign"><const>bold</const></edit>
  </match>
</fontconfig>
`;

  fs.writeFileSync(confPath, xml);
  process.env.FONTCONFIG_FILE = confPath;
}
