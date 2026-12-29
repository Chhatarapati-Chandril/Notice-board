// A required browser check is green only if every selected test actually ran.
export default class RequiredBrowserChecks {
  onBegin(_config, suite) {
    this.tests = suite.allTests();
  }
  onEnd(result) {
    if (
      !this.tests?.length ||
      this.tests.some(
        (t) =>
          t.expectedStatus !== "passed" ||
          !t.results.length ||
          !t.results.every((r) => r.status === "passed"),
      )
    ) {
      return { status: "failed" };
    }
    return { status: result.status };
  }
}
