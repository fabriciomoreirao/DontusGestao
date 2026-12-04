import test from "node:test";
import assert from "node:assert/strict";
import { prepareWorkspaceVolume } from "../.github/scripts/prepare-workspace-volume.mjs";
import { auditTaskDefinition } from "../.github/scripts/audit-workspace-files.mjs";
const definition = () => ({
  volumes: [
    {
      name: "requests",
      efsVolumeConfiguration: { fileSystemId: "fs-private" },
    },
  ],
  containerDefinitions: [
    {
      name: "api",
      image: "api:v1",
      environment: [{ name: "SAFE_TEST", value: "unchanged" }],
      mountPoints: [
        {
          sourceVolume: "requests",
          containerPath: "/app/service-request-files",
        },
      ],
    },
    { name: "web", image: "web:v1", mountPoints: [] },
  ],
});

test("workspace uploads and large attachment fallback receive the existing writable private EFS volume", () => {
  const source = definition(),
    result = prepareWorkspaceVolume(source);
  assert.equal(source.containerDefinitions[0].mountPoints.length, 1);
  assert.deepEqual(result.containerDefinitions[0].mountPoints[1], {
    sourceVolume: "requests",
    containerPath: "/app/workspace-files",
    readOnly: false,
  });
  assert.deepEqual(
    result.containerDefinitions[0].environment,
    source.containerDefinitions[0].environment,
  );
  assert.deepEqual(
    result.containerDefinitions[1],
    source.containerDefinitions[1],
  );
  assert.deepEqual(prepareWorkspaceVolume(result), result);
});
test("a dedicated persistent workspace volume remains unchanged", () => {
  const source = definition();
  source.volumes.push({
    name: "workspace",
    efsVolumeConfiguration: { fileSystemId: "fs-workspace" },
  });
  source.containerDefinitions[0].mountPoints.push({
    sourceVolume: "workspace",
    containerPath: "/app/workspace-files",
  });
  assert.deepEqual(prepareWorkspaceVolume(source), source);
});
test("an ephemeral mount is replaced without altering other volumes", () => {
  const source = definition();
  source.volumes.push({ name: "temporary", host: {} });
  source.containerDefinitions[0].mountPoints.push({
    sourceVolume: "temporary",
    containerPath: "/app/workspace-files",
  });
  const result = prepareWorkspaceVolume(source);
  assert.equal(result.containerDefinitions[0].mountPoints.length, 2);
  assert.equal(
    result.containerDefinitions[0].mountPoints[1].sourceVolume,
    "requests",
  );
  assert.deepEqual(result.volumes, source.volumes);
});
test("deployment stops if there is no writable private EFS mount", () => {
  const source = definition();
  source.containerDefinitions[0].mountPoints[0].readOnly = true;
  assert.throws(() => prepareWorkspaceVolume(source), /writable private EFS/);
  assert.throws(
    () => prepareWorkspaceVolume(source, "missing"),
    /API container/,
  );
  const dedicated = definition();
  dedicated.volumes.push({
    name: "readonly-workspace",
    efsVolumeConfiguration: { fileSystemId: "fs-readonly" },
  });
  dedicated.containerDefinitions[0].mountPoints.push({
    sourceVolume: "readonly-workspace",
    containerPath: "/app/workspace-files",
    readOnly: true,
  });
  assert.throws(
    () => prepareWorkspaceVolume(dedicated),
    /will not be remapped/,
  );
});

test("storage audit uses only a separate API task and leaves the live service definition unchanged", () => {
  const source = definition();
  source.family = "live-service";
  source.revision = 8;
  source.taskDefinitionArn = "live:8";
  source.containerDefinitions[0].healthCheck = {
    command: ["CMD", "curl", "/health"],
  };
  source.containerDefinitions[0].dependsOn = [
    { containerName: "web", condition: "START" },
  ];
  const result = auditTaskDefinition(source, "api", "scoped-audit");
  assert.equal(source.family, "live-service");
  assert.equal(source.containerDefinitions.length, 2);
  assert.equal(result.family, "scoped-audit");
  assert.equal(result.containerDefinitions.length, 1);
  assert.equal(result.taskDefinitionArn, undefined);
  assert.equal(result.revision, undefined);
  assert.equal(result.containerDefinitions[0].healthCheck, undefined);
  assert.equal(result.containerDefinitions[0].dependsOn, undefined);
  assert.deepEqual(result.containerDefinitions[0].entryPoint, ["dotnet"]);
  assert.deepEqual(result.containerDefinitions[0].command, [
    "Dontus.Operations.Api.dll",
    "--workspace-files-audit",
  ]);
});
