import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { prepareWorkspaceVolume } from "./prepare-workspace-volume.mjs";

export function auditTaskDefinition(current, apiName, family) {
  const source = prepareWorkspaceVolume(current, apiName);
  const allowed = [
    "taskRoleArn",
    "executionRoleArn",
    "networkMode",
    "volumes",
    "placementConstraints",
    "requiresCompatibilities",
    "cpu",
    "memory",
    "ephemeralStorage",
    "runtimePlatform",
  ];
  const result = Object.fromEntries(
    allowed
      .filter((key) => source[key] !== undefined)
      .map((key) => [key, source[key]]),
  );
  result.family = family;
  const api = source.containerDefinitions.find(
    (container) => container.name === apiName,
  );
  api.entryPoint = ["dotnet"];
  api.command = ["Dontus.Operations.Api.dll", "--workspace-files-audit"];
  api.workingDirectory = "/app";
  api.portMappings = [];
  api.essential = true;
  delete api.healthCheck;
  delete api.dependsOn;
  result.containerDefinitions = [api];
  return result;
}

function aws(service, operation, args = []) {
  try {
    return execFileSync(
      "aws",
      [service, operation, ...args, "--output", "json"],
      {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
        maxBuffer: 8 * 1024 * 1024,
      },
    );
  } catch (error) {
    throw new Error(
      `AWS ${service} ${operation} failed${String(error.stderr).includes("AccessDenied") ? ": AccessDenied (IAM permission required)" : ""}.`,
    );
  }
}
const json = (service, operation, args) =>
  JSON.parse(aws(service, operation, args));

async function run() {
  const cluster = process.env.ECS_CLUSTER,
    service = process.env.ECS_SERVICE,
    apiName = process.env.API_CONTAINER_NAME || "api";
  assert.ok(cluster && service, "Configure ECS_CLUSTER and ECS_SERVICE.");
  const current = json("ecs", "describe-services", [
    "--cluster",
    cluster,
    "--services",
    service,
  ]).services[0];
  const definition = json("ecs", "describe-task-definition", [
    "--task-definition",
    current.taskDefinition,
  ]).taskDefinition;
  const family = "dontus-storage-audit-" + Date.now();
  const scoped = auditTaskDefinition(definition, apiName, family);
  if (process.env.GITHUB_SHA)
    assert.ok(
      scoped.containerDefinitions[0].image.endsWith(
        ":" + process.env.GITHUB_SHA,
      ),
      "Publish this revision before auditing it.",
    );
  const definitionFile = path.resolve("storage-audit-task.json");
  const requestFile = path.resolve("storage-audit-run.json");
  let registered = "",
    taskArn = "",
    stopped = false;
  try {
    fs.writeFileSync(definitionFile, JSON.stringify(scoped));
    registered = json("ecs", "register-task-definition", [
      "--cli-input-json",
      "file://" + definitionFile,
    ]).taskDefinition.taskDefinitionArn;
    const request = {
      cluster,
      taskDefinition: registered,
      count: 1,
      networkConfiguration: current.networkConfiguration,
      startedBy: family,
    };
    if (current.capacityProviderStrategy?.length)
      request.capacityProviderStrategy = current.capacityProviderStrategy;
    else request.launchType = current.launchType || "FARGATE";
    fs.writeFileSync(requestFile, JSON.stringify(request));
    const response = json("ecs", "run-task", [
      "--cli-input-json",
      "file://" + requestFile,
    ]);
    assert.ok(
      !response.failures?.length && response.tasks?.length === 1,
      "The scoped audit task could not start.",
    );
    taskArn = response.tasks[0].taskArn;
    aws("ecs", "wait", [
      "tasks-stopped",
      "--cluster",
      cluster,
      "--tasks",
      taskArn,
    ]);
    const task = json("ecs", "describe-tasks", [
      "--cluster",
      cluster,
      "--tasks",
      taskArn,
    ]).tasks[0];
    stopped = task.lastStatus === "STOPPED";
    const api = task.containers.find((container) => container.name === apiName);
    const log = scoped.containerDefinitions[0].logConfiguration?.options;
    let reports = [];
    for (let attempt = 0; attempt < 6 && !reports.length; attempt++) {
      try {
        const stream =
          log["awslogs-stream-prefix"] +
          "/" +
          apiName +
          "/" +
          taskArn.split("/").at(-1);
        reports = json("logs", "get-log-events", [
          "--log-group-name",
          log["awslogs-group"],
          "--log-stream-name",
          stream,
        ])
          .events.map((event) => event.message)
          .filter(
            (message) =>
              message.startsWith("{") &&
              message.includes('"kind":"workspace-file-audit"'),
          );
      } catch (error) {
        if (error.message.includes("AccessDenied")) throw error;
        /* Log delivery can follow task shutdown. */
      }
      if (!reports.length)
        await new Promise((resolve) => setTimeout(resolve, 5000));
    }
    reports.forEach((report) => console.log(report));
    assert.equal(api.exitCode, 0, "The scoped storage audit failed.");
    assert.ok(
      reports.length,
      "The scoped storage audit did not return its result.",
    );
  } finally {
    if (taskArn && !stopped)
      aws("ecs", "stop-task", [
        "--cluster",
        cluster,
        "--task",
        taskArn,
        "--reason",
        "Scoped storage audit cleanup",
      ]);
    if (registered)
      aws("ecs", "deregister-task-definition", [
        "--task-definition",
        registered,
      ]);
    for (const file of [definitionFile, requestFile])
      if (fs.existsSync(file)) fs.unlinkSync(file);
  }
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  run().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
