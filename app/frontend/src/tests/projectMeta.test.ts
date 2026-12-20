afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

test("points the default project links to Agentic Orbit while retaining Docker Hub", async () => {
  for (const key of ["VITE_GITHUB_URL", "VITE_GITHUB_ISSUES_URL", "VITE_DOCKERHUB_URL", "VITE_SUPPORT_URL"]) {
    vi.stubEnv(key, undefined);
  }
  const { projectMeta } = await import("../lib/projectMeta");
  const repository = "https://github.com/Agentic-Orbit/yealink-contacts-ui";
  expect(projectMeta.repositoryUrl).toBe(repository);
  expect(projectMeta.issuesUrl).toBe(repository + "/issues");
  expect(projectMeta.supportUrl).toBe(repository + "/blob/main/SUPPORT.md");
  expect(projectMeta.dockerHubUrl).toBe("https://hub.docker.com/r/mrragga/yealink-contacts-ui");
});

test("allows a custom project URL", async () => {
  vi.stubEnv("VITE_GITHUB_URL", "https://example.invalid/repo");
  const { projectMeta } = await import("../lib/projectMeta");
  expect(projectMeta.repositoryUrl).toBe("https://example.invalid/repo");
});
