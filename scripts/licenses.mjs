import {
  copyFileSync,
  readFileSync,
  readdirSync,
  writeFileSync,
  existsSync,
} from "node:fs";
copyFileSync("LICENSE", "dist/LICENSE.txt");
const packages = JSON.parse(readFileSync("package-lock.json")).packages;
const text = [
  "Third-party package notices for Phonon Studio",
  "See also phononwebsite-LICENSE.txt, inter-license.txt, font-license.txt, moyo-license.txt spglib-license.txt and crystal-palette-license.txt.",
];
for (const [dir, info] of Object.entries(packages)) {
  if (!dir || info.dev || !existsSync(dir)) continue;
  const file = readdirSync(dir).find((x) =>
    /^licen[cs]e(?:[._-].*)?$/i.test(x),
  );
  if (file)
    text.push(
      dir.split("node_modules/").at(-1) +
        " " +
        info.version +
        "\n" +
        readFileSync(dir + "/" + file, "utf8"),
    );
}
writeFileSync("dist/licenses.txt", text.join("\n\n"));
