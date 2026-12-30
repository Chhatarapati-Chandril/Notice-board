export const categories = [
  { id: 1, name: "Academics" },
  { id: 2, name: "Examination Cell" },
  { id: 3, name: "Technical Society" },
  { id: 4, name: "Training and Placement Cell" },
];
export const notices = [
  [21, "Course registration for the spring semester", 1],
  [20, "End-semester examination seating plan", 2],
  [19, "Open call for student research projects", 3],
  [18, "Summer internship orientation", 4],
  [17, "Revised library hours during examinations", 2],
  [16, "Course elective choices for semester VI", 1],
  [15, "Project demonstration day: submission guidelines", 3],
  [14, "Career preparation workshop", 4],
  [13, "Course timetable consultation", 1],
  [12, "Supplementary examination timetable", 2],
  [11, "Departmental reading group", 1],
].map(([id, title, cat], i) => ({
  id,
  title,
  category: categories.find((c) => c.id === cat),
  created_at: `2026-12-${String(26 - i).padStart(2, "0")}T08:00:00Z`,
}));
export const archived = {
  ...notices[2],
  id: 1,
  title: "Previous semester project schedule",
  created_at: "2025-10-01T08:00:00Z",
};
const apiPath = "**/api/v1/**";
const json = (route, data, status = 200) =>
  route.fulfill({ status, json: { data } });
export async function fixture(
  page,
  { fail = false, emptyCollections = [] } = {},
) {
  const calls = [];
  await page.route(apiPath, async (route) => {
    const url = new URL(route.request().url()),
      p = url.searchParams;
    calls.push(url);
    if (url.pathname.endsWith("/categories")) return json(route, categories);
    if (url.pathname.match(/\/notices\/\d+$/)) {
      const row = [...notices, archived].find(
        (n) => n.id === +url.pathname.split("/").pop(),
      );
      if (!row) return json(route, null, 404);
      return json(route, {
        ...row,
        content:
          "Registration opens through the campus office.\nPlease review the attached schedule.",
        audience: "PUBLIC",
        files: [
          {
            original_name: "Semester schedule.pdf",
            file_url: "https://example.org/semester.pdf",
          },
        ],
      });
    }
    if (url.pathname.endsWith("/notices")) {
      if (fail) {
        fail = false;
        return json(route, null, 503);
      }
      const tab = p.get("tab");
      let rows =
        tab === "old"
          ? [archived]
          : tab === "saved"
            ? [...notices, archived].filter((n) =>
                p.get("ids").split(",").includes(String(n.id)),
              )
            : notices;
      if (emptyCollections.includes(tab)) rows = [];
      if (p.has("search"))
        rows = rows.filter((n) =>
          n.title.toLowerCase().includes(p.get("search").toLowerCase()),
        );
      if (p.has("categoryId"))
        rows = rows.filter(
          (n) => String(n.category.id) === p.get("categoryId"),
        );
      if (p.has("from"))
        rows = rows.filter(
          (n) => Date.parse(n.created_at) >= Date.parse(p.get("from")),
        );
      if (p.has("to"))
        rows = rows.filter(
          (n) => Date.parse(n.created_at) <= Date.parse(p.get("to")),
        );
      const limit = Number(p.get("limit")),
        pageNum = Number(p.get("page"));
      return json(route, {
        items: rows.slice((pageNum - 1) * limit, pageNum * limit),
        pagination: {
          totalItems: rows.length,
          totalPages: Math.ceil(rows.length / limit),
          page: pageNum,
          limit,
        },
      });
    }
    return json(route, null, 404);
  });
  return calls;
}
