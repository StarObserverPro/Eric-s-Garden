// Builds from two checkouts so archived dependencies never enter the main client.
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { build } from "vite";

const archive = "fb5677e14a607d3ccdc99673b7f565779d2bb3f6";
const destination = resolve("dist-compare");
const read = (root, file) => readFileSync(resolve(root, file));
const encode = (data) => Buffer.from(data).toString("base64");

async function pack(root, current) {
  const result = await build({
    root,
    // Browsers block <use href="data:...#id">, so embed the archived
    // sprite directly in its document and keep only its fragment references.
    plugins: current
      ? []
      : [
          {
            name: "embed-archived-icons",
            enforce: "pre",
            transform(code, id) {
              if (!id.endsWith("/src/ui/arithmetic-art.ts")) return;
              const marker = 'new URL("./art/arithmetic-r1/runtime.svg", import.meta.url).href';
              if (!code.includes(marker)) throw Error("Unexpected archived sprite reference");
              return code.replace(marker, '""');
            },
          },
        ],
    build: {
      write: false,
      sourcemap: false,
      assetsInlineLimit: 2_000_000,
      cssCodeSplit: false,
      modulePreload: false,
      rollupOptions: { output: { inlineDynamicImports: true } },
    },
  });
  const chunks = result.output.filter((item) => item.type === "chunk");
  if (chunks.length !== 1) throw Error("Expected a single JS entry point");
  const source = (path) => result.output.find((item) => item.fileName.endsWith(path)).source.toString();
  const icon = "data:image/svg+xml;base64," + encode(read(root, "favicon.svg"));
  const licenses = current
    ? ["public/fonts/OFL.txt", "node_modules/three/LICENSE", "public/fonts/Nunito-OFL.txt"]
    : ["node_modules/vgpu/LICENSE"];
  const attribution = licenses.map((file) => read(root, file).toString()).join("\n");
  let css = source(".css");
  if (current) {
    css = css.replaceAll(
      "/fonts/GardenRound.woff2",
      "data:font/woff2;base64," + encode(read(root, "public/fonts/GardenRound.woff2")),
    );
  }
  const js = chunks[0].code.replaceAll(/<\/script/gi, "<\\/script");
  const sprite = current
    ? ""
    : read(root, "src/ui/art/arithmetic-r1/runtime.svg")
        .toString()
        .replace(
          "<svg ",
          '<svg aria-hidden="true" style="position:absolute;width:0;height:0;overflow:hidden" ',
        );
  return source("index.html")
    .replace("<body>", () => "<body>" + sprite)
    .replace(/<link rel="manifest"[^>]*>/, "")
    .replace(/<link rel="icon"[^>]*>/, () => `<link rel="icon" href="${icon}">`)
    .replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${css}</style>`)
    .replace(/<script type="module"[^>]*><\/script>/, "")
    .replace(
      "</body>",
      () => `<script type="text/plain" id="licenses">${attribution}</script>
<script type="module">${js}</script></body>`,
    );
}

mkdirSync(destination, { recursive: true });
const current = await pack(process.cwd(), true);
writeFileSync(resolve(destination, "Eric-Garden-Three.html"), current);
if (process.argv[2]) {
  const oldRoot = resolve(process.argv[2]);
  const git = (...args) => execFileSync("git", ["-C", oldRoot, ...args], { encoding: "utf8" }).trim();
  if (git("rev-parse", "HEAD") !== archive || git("status", "--porcelain", "--untracked-files=no")) {
    throw Error("Use a clean worktree at archive/v10-vgpu, see UPGRADE_NOTES.md");
  }
  const previous = await pack(oldRoot, false);
  const page = read(process.cwd(), "scripts/compare.html")
    .toString()
    .replace("__NEW_GARDEN__", encode(current))
    .replace("__OLD_GARDEN__", encode(previous));
  writeFileSync(resolve(destination, "Eric-Garden-Compare.html"), page);
}
