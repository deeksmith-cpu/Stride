import fs from "node:fs";
import path from "node:path";
import type { Plugin } from "vite";

/**
 * Dev-only endpoint backing the in-app annotation tool.
 *
 *   GET    /__annotations  → current annotation file (or an empty doc)
 *   POST   /__annotations  → overwrite the annotation file
 *   DELETE /__annotations  → remove the annotation file
 *
 * The browser can't write to the repo, so the tool round-trips through here.
 * Never registered for `build` — this exists purely to hand design tweaks
 * back to the codebase.
 */
export function annotationsPlugin(fileName = "design-annotations.json"): Plugin {
  let filePath = "";

  return {
    name: "stride-annotations",
    apply: "serve",

    // The annotation file lives in the project root; without this, writing it
    // trips the file watcher and full-reloads the page mid-edit.
    config() {
      return { server: { watch: { ignored: [`**/${fileName}`] } } };
    },

    configureServer(server) {
      filePath = path.resolve(server.config.root, fileName);

      server.middlewares.use("/__annotations", (req, res) => {
        res.setHeader("Content-Type", "application/json");

        if (req.method === "GET") {
          if (!fs.existsSync(filePath)) {
            res.end(JSON.stringify({ annotations: [] }));
            return;
          }
          res.end(fs.readFileSync(filePath, "utf8"));
          return;
        }

        if (req.method === "DELETE") {
          if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
          res.end(JSON.stringify({ ok: true, removed: true }));
          return;
        }

        if (req.method === "POST") {
          let body = "";
          req.on("data", (chunk) => {
            body += chunk;
          });
          req.on("end", () => {
            try {
              const parsed = JSON.parse(body || "{}");
              fs.writeFileSync(filePath, `${JSON.stringify(parsed, null, 2)}\n`, "utf8");
              server.config.logger.info(
                `[annotations] wrote ${parsed.annotations?.length ?? 0} annotation(s) → ${fileName}`,
              );
              res.end(JSON.stringify({ ok: true, path: filePath }));
            } catch (err) {
              res.statusCode = 400;
              res.end(JSON.stringify({ ok: false, error: String(err) }));
            }
          });
          return;
        }

        res.statusCode = 405;
        res.end(JSON.stringify({ ok: false, error: "method not allowed" }));
      });
    },
  };
}
