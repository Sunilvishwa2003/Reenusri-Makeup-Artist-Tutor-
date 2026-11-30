import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { after, before, test } from "node:test";
import axe from "axe-core";
import { chromium, firefox, webkit } from "playwright";
import { seedCatalogue } from "../helpers/catalogue.mjs";
import { startFixture } from "../helpers/fixture.mjs";

const routes = ["/", "/about", "/services", "/services/qa-studio-makeup", "/portfolio", "/courses", "/courses/qa-studio-course", "/testimonials", "/booking", "/contact"];
const widths = [320, 375, 390, 414, 768, 1024, 1280, 1440, 1920];
const directory = "test-results/browser";
let fixture;

before(async () => {
  await mkdir(directory, { recursive: true });
  fixture = await startFixture({ seed: seedCatalogue });
});
after(async () => { await fixture?.close(); });

async function withBrowser(engine, run) {
  const browser = await engine.launch();
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    const page = await context.newPage();
    page.setDefaultTimeout(12_000);
    try {
      await run(page, path => page.goto(fixture.app + path), browser);
    } catch (error) {
      const headings = await page.getByRole("heading", { level: 1 }).allTextContents();
      const alerts = await page.getByRole("alert").allTextContents();
      throw new Error(`${new URL(page.url()).pathname} — ${headings.join(", ")} ${alerts.join(", ")}`, { cause: error });
    }
  } finally {
    await browser.close();
  }
}

for (const [name, engine] of Object.entries({ chromium, firefox, webkit })) {
  test(name + " public navigation, populated routes, images, and responsive layout", async () => {
    await withBrowser(engine, async (page, go, browser) => {
      const titles = new Set();
      const errors = [];
      const securityViolations = [];
      await page.exposeFunction("recordPolicyViolation", directive => securityViolations.push(directive));
      await page.addInitScript(() => {
        window.addEventListener("securitypolicyviolation", event => window.recordPolicyViolation(event.violatedDirective));
      });
      page.on("pageerror", error => errors.push(error.message));
      for (const route of routes) {
        assert.equal((await go(route)).status(), 200, route);
        await page.locator("main h1").waitFor();
        assert.equal(await page.locator("main h1").count(), 1, route);
        titles.add(await page.title());
        const nav = page.getByRole("navigation", { name: "Primary" });
        assert.equal(await nav.locator('[aria-current="page"]').count(), 1, route);
        if (route === "/services") {
          const cover = page.getByRole("img", { name: "Synthetic colour panel", exact: true });
          assert.equal(await cover.getAttribute("loading"), "eager");
          assert.equal(await cover.getAttribute("fetchpriority"), "high");
        }
        if (["/", "/services", "/portfolio", "/courses", "/booking"].includes(route)) {
          for (const width of widths) {
            await page.setViewportSize({ width, height: 900 });
            assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 0, route + " at " + width);
            if (width === 320 || width === 1440) {
              if (route === "/") {
                const hero = page.getByRole("img", { name: /Illustrative bridal model/ });
                assert.ok(await hero.evaluate(img => img.decode().then(() => img.naturalWidth > 0)));
              }
              await page.screenshot({ path: directory + "/" + name + "-" + (route.slice(1) || "home") + "-" + width + ".png" });
            }
          }
          await page.setViewportSize({ width: 1440, height: 900 });
        }
      }
      assert.equal(titles.size, routes.length);
      for (const path of ["/missing", "/component-preview", "/services/qa-hidden-service", "/courses/qa-hidden-course"]) {
        assert.equal((await go(path)).status(), 404, path);
      }
      await go("/portfolio");
      const open = page.getByRole("button", { name: /Open image preview for QA Approved Photo/ });
      await open.locator("img").evaluate(img => img.decode());
      await open.press("Enter");
      await page.getByRole("dialog").waitFor();
      await page.keyboard.press("Escape");
      await page.getByRole("dialog").waitFor({ state: "hidden" });
      assert.equal(await open.evaluate(element => element === document.activeElement), true);
      await go("/");
      const skip = page.getByRole("link", { name: "Skip to main content" });
      // The WebKit runner uses the platform's default link-tabbing preference.
      if (name === "webkit") await skip.focus();
      else await page.keyboard.press("Tab");
      assert.equal(await skip.evaluate(element => element === document.activeElement), true);
      await page.keyboard.press("Enter");
      assert.equal(new URL(page.url()).hash, "#main-content");
      assert.deepEqual(errors, []);
      assert.deepEqual(securityViolations, []);
      const touch = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
      const mobile = await touch.newPage();
      await mobile.goto(fixture.app);
      const toggle = mobile.getByRole("button", { name: "Open menu" });
      await toggle.tap();
      await mobile.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Services", exact: true }).tap();
      await mobile.waitForURL("**/services");
      assert.equal(await toggle.getAttribute("aria-expanded"), "false");
      assert.equal(await mobile.getByRole("link", { name: "Book Appointment", exact: true }).first().getAttribute("href"), "/booking");
    });
  });
}

test("publication metadata, private headers, and scoped media reads", async () => {
  for (const route of routes) {
    const response = await fetch(fixture.app + route);
    assert.equal(response.status, 200, route);
    const html = await response.text();
    const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
    assert.equal(canonical ? new URL(canonical).href : undefined, new URL(route, "https://qa.example.invalid").href, route);
    assert.match(html, /<meta name="description" content="[^"]+/);
    assert.match(html, /<meta property="og:title" content="[^"]+/);
  }
  const sitemap = await (await fetch(fixture.app + "/sitemap.xml")).text();
  for (const route of routes) assert.ok(sitemap.includes("https://qa.example.invalid" + route + "</loc>"), route);
  assert.doesNotMatch(sitemap, /hidden|\/admin|component-preview/);
  const robots = await (await fetch(fixture.app + "/robots.txt")).text();
  assert.match(robots, /Disallow: \/admin/);
  assert.match(robots, /Sitemap: https:\/\/qa\.example\.invalid\/sitemap\.xml/);
  for (const route of ["/admin", "/admin/login", "/api/admin/notifications"]) {
    const response = await fetch(fixture.app + route, { redirect: "manual" });
    assert.match(response.headers.get("cache-control"), /no-store/);
    assert.equal(response.headers.get("x-robots-tag"), "noindex, nofollow");
    assert.equal(response.headers.get("x-content-type-options"), "nosniff");
    assert.equal(response.headers.get("x-frame-options"), "DENY");
    assert.match(response.headers.get("content-security-policy"), /frame-ancestors 'none'/);
    assert.equal(response.headers.has("x-powered-by"), false);
  }
  const start = fixture.requests.length;
  await fetch(fixture.app + "/services/qa-studio-makeup");
  const assets = fixture.requests.slice(start).filter(request => request.table === "media_assets");
  assert.ok(assets.length);
  assert.ok(assets.every(({ query }) => new URLSearchParams(query).get("path")?.startsWith("in.")), JSON.stringify(assets));
});

test("policy publication and database health use the production HTML and HTTP routes", async () => {
  const privacy = await fetch(fixture.app + "/privacy-policy");
  assert.equal(privacy.status, 200);
  assert.match(await privacy.text(), /Synthetic QA policy text/);
  const unpublished = await fetch(fixture.app + "/booking-policy");
  assert.equal(unpublished.status, 200);
  assert.match(await unpublished.text(), /content="noindex, nofollow"/);
  const sitemap = await (await fetch(fixture.app + "/sitemap.xml")).text();
  assert.match(sitemap, /\/privacy-policy<\/loc>/);
  assert.doesNotMatch(sitemap, /\/booking-policy|\/terms-and-conditions/);
  const health = await fetch(fixture.app + "/api/health");
  assert.equal(health.status, 200);
  assert.equal(health.headers.get("cache-control"), "no-store");
  assert.deepEqual(await health.json(), { status: "ok" });
  fixture.failure.siteSettings = true;
  try {
    const unavailable = await fetch(fixture.app + "/api/health");
    assert.equal(unavailable.status, 503);
    assert.deepEqual(await unavailable.json(), { status: "unavailable" });
  } finally {
    fixture.failure.siteSettings = false;
  }
});

test("administrator permissions, reset request, and CMS navigation", async () => {
  await withBrowser(chromium, async (page, go) => {
    for (const path of ["/admin/bookings", "/admin/calendar", "/admin/profile", "/admin/settings/notifications", "/admin/services/new"]) {
      await go(path);
      assert.equal(new URL(page.url()).pathname, "/admin/login", path);
    }
    assert.equal((await fetch(fixture.app + "/api/admin/notifications")).status, 401);
    assert.equal((await fetch(fixture.app + "/api/cron/notifications", { method: "POST" })).status, 401);
    assert.equal((await fetch(fixture.app + "/api/webhooks/resend", { method: "POST", body: "{}" })).status, 401);
    assert.equal((await fetch(fixture.app + "/api/webhooks/whatsapp", { method: "POST", body: "{}" })).status, 401);
    await go("/admin/reset-password");
    await page.getByLabel("Email address").fill(fixture.adminEmail);
    await page.getByRole("button", { name: /reset link/i }).click();
    await page.getByText("If the account is eligible, a reset link will arrive by email.").waitFor();
    await go("/admin/login");
    await page.getByLabel("Email address").fill(fixture.adminEmail);
    await page.getByLabel("Password", { exact: true }).fill("invalid-fixture-password");
    const signIn = page.getByRole("button", { name: "Sign in", exact: true });
    await signIn.click();
    await page.getByText(/credentials could not be verified/).waitFor();
    async function login() {
      await page.getByLabel("Email address").fill(fixture.adminEmail);
      await page.getByLabel("Password", { exact: true }).fill(fixture.adminPassword);
      await signIn.click();
      await page.getByRole("heading", { name: "Overview", exact: true }).waitFor();
    }
    await login();
    const auth = (await page.context().cookies()).find(cookie => cookie.name.startsWith("sb-") && cookie.name.includes("-auth-token"));
    assert.ok(auth?.httpOnly && auth.secure && auth.sameSite === "Lax", "production cookie options");
    for (const path of ["services", "categories", "artists", "courses", "gallery", "packages", "testimonials", "faqs", "homepage", "settings", "bookings", "enquiries", "notifications"]) {
      const route = "/admin/" + path;
      const response = await page.request.get(fixture.app + route);
      assert.equal(response.status(), 200, path);
      assert.equal(new URL(response.url()).pathname, route);
      assert.match(await response.text(), /id="cms-main"/, path);
    }
    await go("/admin/services/new");
    await page.getByLabel("Service name").fill("QA CMS Text Service");
    await page.getByLabel("URL slug").fill("qa-cms-text-service");
    await page.getByLabel("Publication", { exact: true }).selectOption("published");
    const save = page.getByRole("button", { name: "Save changes", exact: true });
    async function saveService() {
      const posted = page.waitForResponse(response => response.request().method() === "POST");
      await save.click();
      assert.equal(await (await posted).finished(), null);
      await page.getByText("Changes saved.", { exact: true }).waitFor();
    }
    await saveService();
    assert.match(await (await fetch(fixture.app + "/services/qa-cms-text-service")).text(), /QA CMS Text Service/);
    assert.match(await (await fetch(fixture.app + "/sitemap.xml")).text(), /qa-cms-text-service/);
    await page.getByLabel("Publication", { exact: true }).selectOption("draft");
    await saveService();
    assert.equal((await fixture.db.query("select publication_status from services where slug='qa-cms-text-service'")).rows[0].publication_status, "draft");
    assert.equal((await fetch(fixture.app + "/services/qa-cms-text-service")).status, 404);
    assert.doesNotMatch(await (await fetch(fixture.app + "/sitemap.xml")).text(), /qa-cms-text-service/);
    for (const route of ["calendar", "bookings", "gallery/new"]) {
      await go("/admin/" + route);
      await page.locator("#cms-main h1").waitFor();
      for (const width of widths) {
        await page.setViewportSize({ width, height: 900 });
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        assert.equal(overflow, 0, route + " at " + width);
        if (width === 320 || width === 1440) {
          await page.screenshot({ path: directory + "/chromium-admin-" + route.replaceAll("/", "-") + "-" + width + ".png" });
        }
      }
    }
    await page.getByRole("button", { name: "Collapse sidebar" }).click();
    await page.getByRole("button", { name: "Expand sidebar" }).click();
    await page.setViewportSize({ width: 390, height: 844 });
    const mobileMenu = page.getByRole("button", { name: "CMS menu" });
    await mobileMenu.click();
    assert.equal(await mobileMenu.getAttribute("aria-expanded"), "true");
    await mobileMenu.press("Escape");
    assert.equal(await mobileMenu.getAttribute("aria-expanded"), "false");
    await page.locator("summary").filter({ hasText: "QA Editor" }).click();
    await page.getByRole("button", { name: "Sign out", exact: true }).click();
    await page.waitForURL("**/admin/login");
    await go("/admin/profile");
    assert.equal(new URL(page.url()).pathname, "/admin/login");
    await login();
    await fixture.db.query("update admin_profiles set is_active=false where id=$1", [fixture.adminId]);
    try {
      await go("/admin/bookings");
      assert.equal(new URL(page.url()).pathname, "/admin/login");
    } finally {
      await fixture.db.query("update admin_profiles set is_active=true where id=$1", [fixture.adminId]);
    }
  });
});

test("booking preselection, validation and retry persist one pending request", async () => {
  await withBrowser(chromium, async (page, go) => {
    await go("/booking?service=qa-hidden-service");
    await page.getByText(/That service is currently unavailable/).waitFor();
    await go("/booking?service=qa-studio-makeup");
    assert.ok(await page.getByRole("checkbox", { name: "QA Studio Makeup" }).isChecked());
    const proceed = page.getByRole("button", { name: "Continue", exact: true });
    await proceed.press("Enter");
    const event = page.getByRole("heading", { name: "Event details" });
    await event.waitFor();
    assert.equal(await event.evaluate(node => node === document.activeElement), true);
    await page.getByLabel("Event type", { exact: true }).selectOption("Wedding");
    await page.getByLabel("Event date").fill(new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10));
    await page.getByLabel("Preferred makeup start time (optional)").fill("10:00");
    await page.getByLabel("Number of people", { exact: true }).fill("2");
    await page.getByLabel("City or area").fill("QA Studio Area");
    await proceed.click();
    await page.getByLabel("Full name").fill("QA Booking Browser");
    await page.getByLabel("Mobile number").fill("bad");
    await proceed.click();
    await page.getByText("Enter a valid mobile number.").waitFor();
    await page.getByLabel("Mobile number").fill("2025550129");
    await page.getByLabel(/I agree that the team/).check();
    await proceed.click();
    const submit = page.getByRole("button", { name: "Submit booking request" });
    fixture.failure.booking = true;
    try {
      await submit.click();
      await page.getByText(/The request could not be saved/).waitFor();
    } finally { fixture.failure.booking = false; }
    assert.deepEqual((await fixture.db.query("select status from bookings where customer_name='QA Booking Browser'")).rows, []);
    await submit.click();
    await page.getByRole("heading", { name: "Booking request received" }).waitFor();
    const { rows } = await fixture.db.query("select status,booking_reference from bookings where customer_name='QA Booking Browser'");
    assert.equal(rows.length, 1);
    assert.equal(rows[0].status, "pending");
    assert.ok(rows[0].booking_reference);
  });
});

test("course empty and error states, syllabus keyboard interaction, and batch selection", async () => {
  await withBrowser(chromium, async (page, go) => {
    await go("/courses?q=no-test-matches");
    await page.getByRole("heading", { name: "No matching courses" }).waitFor();
    fixture.failure.courses = true;
    try {
      await go("/courses?q=QA");
      await page.getByRole("heading", { name: "Courses unavailable" }).waitFor();
    } finally { fixture.failure.courses = false; }
    await go("/courses/qa-studio-course");
    await page.locator("summary").filter({ hasText: "QA Lesson" }).press("Enter");
    await page.getByText("QA Topic", { exact: true }).waitFor();
    const batch = (await fixture.db.query("select id from course_batches where title='QA Cohort'")).rows[0].id;
    await go("/contact?type=course&course=qa-studio-course&batch=" + batch);
    assert.equal(await page.getByLabel("Preferred batch (optional)").inputValue(), batch);
  });
});

test("contact submission persists consent and creates an administrator inbox item", async () => {
  await withBrowser(chromium, async (page, go) => {
    await go("/contact?service=qa-studio-makeup");
    await page.getByLabel("Full name", { exact: true }).fill("QA Contact Browser");
    await page.getByLabel("Mobile number", { exact: true }).fill("2025550117");
    await page.getByLabel("Email address (optional)", { exact: true }).fill("qa-contact@example.invalid");
    await page.getByLabel("Message", { exact: true }).fill("Synthetic private enquiry");
    await page.getByLabel(/I agree that the team/).check();
    await page.getByLabel("Email me about this enquiry.", { exact: true }).check();
    await page.getByRole("button", { name: "Send enquiry", exact: true }).click();
    await page.getByRole("heading", { name: "Enquiry received", exact: true }).waitFor();
    const enquiry = (await fixture.db.query("select id, reference, service_id from enquiries where customer_name='QA Contact Browser'")).rows[0];
    assert.ok(enquiry?.reference && enquiry.service_id);
    assert.ok((await fixture.db.query("select email_allowed from notification_consents where enquiry_id=$1", [enquiry.id])).rows[0].email_allowed);
    assert.ok((await fixture.db.query("select count(*)::int n from notifications where recipient_id=$1", [fixture.adminId])).rows[0].n > 0);
  });
});

test("portfolio filtering and outage handling preserve draft media privacy", async () => {
  const draft = fixture.adminId + "/00000000-0000-4000-8000-000000011012.webp";
  await fixture.db.query("insert into media_assets(path,title,mime_type,size_bytes) values ($1,'QA draft image','image/webp',64)", [draft]);
  await fixture.db.query("insert into gallery(title,media_path,alt_text) values ('QA Hidden Photo',$1,'Synthetic draft image')", [draft]);
  const search = await fetch(fixture.app + "/api/portfolio?category=bridal&q=approved");
  assert.equal(search.status, 200);
  const published = await search.json();
  assert.deepEqual(published.items.map(item => item.title), ["QA Approved Photo"]);
  const missing = await fetch(fixture.app + "/api/portfolio?q=hidden");
  assert.deepEqual((await missing.json()).items, []);
  assert.equal((await fetch(fixture.app + "/api/media/" + draft)).status, 404);
  fixture.failure.portfolio = true;
  const failure = await fetch(fixture.app + "/api/portfolio");
  assert.equal(failure.status, 503);
  assert.equal((await failure.json()).failed, true);
  assert.equal((await fetch(fixture.app + "/api/portfolio")).status, 200);
});

test("axe WCAG 2.2 AA checks on public routes", async () => {
  await withBrowser(chromium, async (page, go) => {
    const results = [];
    for (const route of routes) {
      await go(route);
      await page.addScriptTag({ content: axe.source });
      const result = await page.evaluate(() => window.axe.run({ runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] } }));
      results.push({ route, violations: result.violations.map(({ id, impact, nodes }) => ({ id, impact, targets: nodes.map(node => node.target) })), incomplete: result.incomplete.map(item => item.id) });
    }
    await writeFile(directory + "/axe.json", JSON.stringify(results, null, 2));
    assert.deepEqual(results.filter(item => item.violations.length), []);
  });
});
