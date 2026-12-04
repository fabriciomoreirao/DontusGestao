import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export function prepareWorkspaceVolume(definition, apiName = "api") {
  const result = structuredClone(definition);
  const api = result.containerDefinitions.find(
    (container) => container.name === apiName,
  );
  assert.ok(api, "API container was not found.");
  const persistent = (point) =>
    !point.readOnly &&
    result.volumes?.some(
      (volume) =>
        volume.name === point.sourceVolume &&
        volume.efsVolumeConfiguration?.fileSystemId,
    );
  const target = "/app/workspace-files";
  const mounts = (api.mountPoints ||= []);
  const current = mounts.find((point) => point.containerPath === target);
  if (current && persistent(current)) return result;
  assert.ok(
    !current ||
      !result.volumes?.some(
        (volume) =>
          volume.name === current.sourceVolume && volume.efsVolumeConfiguration,
      ),
    "The existing workspace EFS mount must be writable; it will not be remapped to another volume.",
  );
  // Reuse the existing private EFS file volume; no files or permissions are removed.
  const source = ["/app/service-request-files", "/app/internal-chat-files"]
    .map((directory) =>
      mounts.find(
        (point) => point.containerPath === directory && persistent(point),
      ),
    )
    .find(Boolean);
  assert.ok(
    source,
    "Configure a writable private EFS volume before publishing workspace files.",
  );
  const replacement = {
    sourceVolume: source.sourceVolume,
    containerPath: target,
    readOnly: false,
  };
  if (current) mounts[mounts.indexOf(current)] = replacement;
  else mounts.push(replacement);
  return result;
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const file = process.argv[2] || "task-definition.json";
  const result = prepareWorkspaceVolume(
    JSON.parse(fs.readFileSync(file, "utf8")),
    process.argv[3] || "api",
  );
  fs.writeFileSync(file, JSON.stringify(result, null, 2));
  console.log("Private workspace file volume verified.");
}
