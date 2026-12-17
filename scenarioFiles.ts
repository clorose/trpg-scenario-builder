import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import type { Plugin } from "vite";

/**
 * 깃에 안 올리는 sample/private/의 시나리오를 샘플로 보여 준다. 개발 서버에서만 돌고 배포본에는 안 들어간다.
 * 파일이 바뀌면 열려 있는 화면에 알린다.
 */
export function scenarioFiles(): Plugin {
  return {
    name: "scenario-files",
    apply: "serve",
    configureServer(server) {
      const folder = resolve(server.config.root, "sample/private");
      server.watcher.add(folder);
      for (const event of ["add", "change", "unlink"] as const) {
        server.watcher.on(event, (path) => {
          if (resolve(path, "..") === folder && path.endsWith(".json")) server.ws.send("scenario-files");
        });
      }
      server.middlewares.use("/__scenarios", (_req, res) => {
        const names = existsSync(folder) ? readdirSync(folder).filter((file) => file.endsWith(".json")) : [];
        res.setHeader("content-type", "application/json; charset=utf-8");
        res.end(JSON.stringify(names.map((file) => ({ name: file.slice(0, -5), source: readFileSync(join(folder, file), "utf8") }))));
      });
    },
  };
}
