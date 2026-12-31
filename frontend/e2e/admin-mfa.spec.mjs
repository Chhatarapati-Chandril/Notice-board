import {test,expect} from "@playwright/test";
import {fixture} from "./fixtures.mjs";

test("publisher authenticator step does not create a client session until verification succeeds",async({page})=>{
  await fixture(page);
  let attempts=0;
  await page.route("**/api/v1/auth/admin/login",route=>route.fulfill({status:200,json:{data:{mfaRequired:true,challenge:"synthetic-challenge"}}}));
  await page.route("**/api/v1/auth/admin/mfa/verify",route=>{
    attempts++;
    expect(route.request().postDataJSON()).toMatchObject({challenge:"synthetic-challenge",code:"000000"});
    return attempts===1
      ?route.fulfill({status:401,json:{message:"Verification was unsuccessful."}})
      :route.fulfill({status:200,json:{data:{role:"ADMIN",userId:5,accessToken:"synthetic-session"}}});
  });
  await page.goto("/admin/login");
  await page.getByLabel("Institute email").fill("publisher@example.invalid");
  await page.getByLabel("Password",{exact:true}).fill("synthetic-password");
  await page.getByRole("button",{name:"Sign in",exact:true}).click();
  await expect(page.getByRole("heading",{name:"Authenticator code"})).toBeVisible();
  expect(await page.evaluate(()=>localStorage.getItem("auth"))).toBeNull();
  await page.getByLabel("Six-digit code").fill("000000");
  await page.getByRole("button",{name:"Verify",exact:true}).click();
  await expect(page.getByRole("alert")).toContainText("Verification was unsuccessful");
  expect(await page.evaluate(()=>localStorage.getItem("auth"))).toBeNull();
  await page.getByLabel("Six-digit code").fill("000000");
  await page.getByRole("button",{name:"Verify",exact:true}).click();
  await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem("auth"))?.role)).toBe("ADMIN");
  expect(attempts).toBe(2);
});

test("publisher setup requires confirmation and displays one-time recovery codes before sign-in",async({page})=>{
  await fixture(page);
  await page.addInitScript(()=>localStorage.setItem("auth",JSON.stringify({role:"ADMIN",token:"synthetic-session",userIdentifier:"publisher@example.invalid"})));
  await page.route("**/api/v1/auth/admin/mfa/status",route=>route.fulfill({status:200,json:{data:{enrolled:false,enrollmentEnabled:true}}}));
  await page.route("**/api/v1/auth/admin/mfa/enroll",route=>route.fulfill({status:200,json:{data:{enrollmentToken:"synthetic-enrollment",manualKey:"SYNTHETIC",qr:"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAAXNSR0IArs4c6QAAAA1JREFUGFdj+P///38ACfsD/QXfcDgAAAAASUVORK5CYII="}}}));
  await page.route("**/api/v1/auth/admin/mfa/enroll/confirm",route=>{
    expect(route.request().postDataJSON()).toMatchObject({enrollmentToken:"synthetic-enrollment",code:"000000"});
    return route.fulfill({status:200,json:{data:{recoveryCodes:["synthetic-code"],signInRequired:true}}});
  });
  await page.goto("/admin/security");
  await page.getByLabel("Confirm your current password").fill("synthetic-password");
  await page.getByRole("button",{name:"Set up authenticator"}).click();
  await expect(page.getByLabel("Manual setup key")).toHaveValue("SYNTHETIC");
  await page.getByLabel("Authenticator code").fill("000000");
  await page.getByRole("button",{name:"Confirm authenticator"}).click();
  await expect(page.getByRole("heading",{name:"Save your recovery codes"})).toBeVisible();
  await expect(page.getByText("synthetic-code",{exact:true})).toBeVisible();
  expect(await page.evaluate(()=>localStorage.getItem("auth"))).toBeNull();
  expect(await page.evaluate(()=>JSON.stringify(localStorage))).not.toContain("synthetic-code");
  await page.getByRole("button",{name:"I saved my codes — sign in"}).click();
  await expect(page).toHaveURL(/\/admin\/login\?returnTo=/);
  expect(new URL(page.url()).searchParams.get("returnTo")).toBe("/admin/security");
});

for(const [path,heading] of [["/admin/security","Authenticator enabled"],["/admin/change-password","Change password"]]){
  test(`security status failure can be retried on ${path}`,async({page})=>{
    await fixture(page);
    await page.addInitScript(()=>localStorage.setItem("auth",JSON.stringify({role:"ADMIN",token:"synthetic-session"})));
    let calls=0;
    await page.route("**/api/v1/auth/admin/mfa/status",route=>++calls===1
      ?route.fulfill({status:503,json:{message:"Temporarily unavailable"}})
      :route.fulfill({status:200,json:{data:{enrolled:true,enrollmentEnabled:true}}}));
    await page.goto(path);
    await expect(page.getByRole("alert")).toContainText("could not be loaded");
    await expect(page.getByLabel("Current password",{exact:true})).toHaveCount(0);
    await page.getByRole("button",{name:"Retry settings"}).click();
    await expect(page.getByRole("heading",{name:heading,exact:true})).toBeVisible();
    await expect(page.getByRole("button",{name:"Retry settings"})).toHaveCount(0);
    expect(calls).toBe(2);
  });
}
test("expired security mutation signs in again without replaying or refreshing it",async({page})=>{
  await fixture(page);
  await page.addInitScript(()=>{if(!sessionStorage.getItem("seeded")){localStorage.setItem("auth",JSON.stringify({role:"ADMIN",token:"synthetic-session"}));sessionStorage.setItem("seeded","yes");}});
  await page.route("**/api/v1/auth/admin/mfa/status",route=>route.fulfill({status:200,json:{data:{enrolled:true,enrollmentEnabled:true}}}));
  let mutations=0,refreshes=0;
  await page.route("**/api/v1/auth/refresh",route=>{refreshes++;return route.fulfill({status:401,json:{}});});
  await page.route("**/api/v1/auth/admin/mfa/recovery-codes",route=>{mutations++;return route.fulfill({status:401,json:{code:"SESSION_EXPIRED",message:"Session ended."}});});
  await page.goto("/admin/security");
  await page.getByRole("button",{name:"Replace recovery codes"}).click();
  await page.getByLabel("Current password").fill("synthetic-password");
  await page.getByLabel("Authenticator code").fill("000000");
  await page.getByRole("button",{name:"Replace recovery codes"}).click();
  await expect(page).toHaveURL(url => url.pathname === "/admin/login"
    && url.searchParams.get("returnTo") === "/admin/security"
    && url.searchParams.get("expired") === "1");
  await expect(page.getByRole("status").filter({hasText:"Your session ended. Sign in again to continue where you left off."})).toBeVisible();
  expect(mutations).toBe(1);expect(refreshes).toBe(0);
  expect(await page.evaluate(()=>localStorage.getItem("auth"))).toBeNull();
});
test("expired pre-authentication challenge returns to credentials without a session",async({page})=>{
  await fixture(page);
  await page.route("**/api/v1/auth/admin/login",route=>route.fulfill({status:200,json:{data:{mfaRequired:true,challenge:"synthetic-challenge",challengeExpiresAt:"2026-12-31T00:00:00Z"}}}));
  await page.route("**/api/v1/auth/admin/mfa/verify",route=>route.fulfill({status:401,json:{code:"MFA_CHALLENGE_EXPIRED",message:"Verification ended. Restart sign-in."}}));
  await page.goto("/admin/login?returnTo=%2Fadmin%2Fsecurity");
  await page.getByLabel("Institute email").fill("publisher@example.invalid");
  await page.getByLabel("Password",{exact:true}).fill("synthetic-password");
  await page.getByRole("button",{name:"Sign in",exact:true}).click();
  await page.getByLabel("Six-digit code").fill("000000");
  await page.getByRole("button",{name:"Verify",exact:true}).click();
  await expect(page.getByRole("heading",{name:"Verification ended"})).toBeVisible();
  expect(await page.evaluate(()=>localStorage.getItem("auth"))).toBeNull();
  await page.getByRole("button",{name:"Restart sign-in"}).click();
  await expect(page.getByLabel("Password",{exact:true})).toHaveValue("");
  expect(new URL(page.url()).searchParams.get("returnTo")).toBe("/admin/security");
});

test("interrupted replacement confirmation clears transient setup and advises sign-in without replay",async({page})=>{
  await fixture(page);
  const ok=(route,data)=>route.fulfill({status:200,json:{data}});
  await page.route("**/api/v1/auth/admin/login",route=>ok(route,{mfaRequired:true,challenge:"synthetic-challenge"}));
  await page.route("**/api/v1/auth/admin/mfa/verify",route=>ok(route,{replacementRequired:true,recoveryTicket:"synthetic-ticket",recoveryExpiresAt:"2027-01-01T00:00:00Z"}));
  await page.route("**/api/v1/auth/admin/mfa/recover",route=>ok(route,{enrollmentToken:"synthetic-enrollment",manualKey:"SYNTHETIC",qr:"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAAXNSR0IArs4c6QAAAA1JREFUGFdj+P///38ACfsD/QXfcDgAAAAASUVORK5CYII="}));
  let confirms=0;
  await page.route("**/api/v1/auth/admin/mfa/recover/confirm",route=>{
    confirms++;return route.fulfill({status:503,json:{message:"Response interrupted"}});
  });
  await page.goto("/admin/login?returnTo=%2Fadmin%2Fsecurity");
  await page.getByLabel("Institute email").fill("publisher@example.invalid");
  await page.getByLabel("Password",{exact:true}).fill("synthetic-password");
  await page.getByRole("button",{name:"Sign in",exact:true}).click();
  await page.getByRole("button",{name:"Use a recovery code"}).click();
  await page.getByLabel("Recovery code").fill("synthetic-recovery-code");
  await page.getByRole("button",{name:"Verify",exact:true}).click();
  await page.getByRole("button",{name:"Set up replacement"}).click();
  await page.getByLabel("Authenticator code").fill("000000");
  await page.getByRole("button",{name:"Confirm authenticator"}).click();
  await expect(page.getByRole("heading",{name:"Result could not be confirmed"})).toBeFocused();
  await expect(page.getByText(/try the authenticator you just scanned/)).toBeVisible();
  await expect(page.getByText(/another unused saved recovery code/)).toBeVisible();
  await expect(page.getByLabel("Manual setup key")).toHaveCount(0);
  await expect(page.getByRole("button",{name:"Confirm authenticator"})).toHaveCount(0);
  expect(await page.evaluate(()=>localStorage.getItem("auth"))).toBeNull();
  await page.getByRole("button",{name:"Return to sign-in"}).click();
  await expect(page.getByLabel("Password",{exact:true})).toHaveValue("");
  expect(new URL(page.url()).searchParams.get("returnTo")).toBe("/admin/security");
  expect(confirms).toBe(1);
});

test("interrupted enrollment confirmation clears setup and returns to sign-in safely",async({page})=>{
  await fixture(page);
  await page.addInitScript(()=>localStorage.setItem("auth",JSON.stringify({role:"ADMIN",token:"synthetic-session"})));
  await page.route("**/api/v1/auth/admin/mfa/status",route=>route.fulfill({status:200,json:{data:{enrolled:false,enrollmentEnabled:true}}}));
  await page.route("**/api/v1/auth/admin/mfa/enroll",route=>route.fulfill({status:200,json:{data:{enrollmentToken:"synthetic-enrollment",manualKey:"SYNTHETIC",qr:"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAAXNSR0IArs4c6QAAAA1JREFUGFdj+P///38ACfsD/QXfcDgAAAAASUVORK5CYII="}}}));
  let confirms=0;
  await page.route("**/api/v1/auth/admin/mfa/enroll/confirm",route=>{confirms++;return route.abort();});
  await page.goto("/admin/security");
  await page.getByLabel("Confirm your current password").fill("synthetic-password");
  await page.getByRole("button",{name:"Set up authenticator"}).click();
  await page.getByLabel("Authenticator code").fill("000000");
  await page.getByRole("button",{name:"Confirm authenticator"}).click();
  await expect(page.getByRole("heading",{name:"Result could not be confirmed"})).toBeVisible();
  await expect(page.getByLabel("Manual setup key")).toHaveCount(0);
  expect(await page.evaluate(()=>localStorage.getItem("auth"))).toBeNull();
  await page.getByRole("button",{name:"Return to sign-in"}).click();
  await expect(page).toHaveURL(/\/admin\/login\?/);
  expect(confirms).toBe(1);
});

test("interrupted regeneration advises explicit fresh replacement rather than retrying automatically",async({page})=>{
  await fixture(page);
  await page.addInitScript(()=>localStorage.setItem("auth",JSON.stringify({role:"ADMIN",token:"synthetic-session"})));
  await page.route("**/api/v1/auth/admin/mfa/status",route=>route.fulfill({status:200,json:{data:{enrolled:true,enrollmentEnabled:true}}}));
  let requests=0;
  await page.route("**/api/v1/auth/admin/mfa/recovery-codes",route=>{requests++;return route.fulfill({status:503,json:{}});});
  await page.goto("/admin/security");
  await page.getByRole("button",{name:"Replace recovery codes"}).click();
  await page.getByLabel("Current password").fill("synthetic-password");
  await page.getByLabel("Authenticator code").fill("000000");
  await page.getByRole("button",{name:"Replace recovery codes"}).click();
  await expect(page.getByText(/Do not rely on your previous codes/)).toBeVisible();
  await expect(page.getByLabel("Authenticator code")).toHaveCount(0);
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem("auth"))?.role)).toBe("ADMIN");
  await page.getByRole("button",{name:"Return to authenticator security"}).click();
  await expect(page.getByRole("heading",{name:"Authenticator enabled"})).toBeVisible();
  expect(requests).toBe(1);
});


test("expired publisher password mutation keeps its canonical sign-in return without replay",async({page})=>{
  await fixture(page);
  await page.addInitScript(()=>{if(!sessionStorage.getItem("seeded")){localStorage.setItem("auth",JSON.stringify({role:"ADMIN",token:"synthetic-session"}));sessionStorage.setItem("seeded","yes");}});
  await page.route("**/api/v1/auth/admin/mfa/status",route=>route.fulfill({status:200,json:{data:{enrolled:true,enrollmentEnabled:true}}}));
  let mutations=0,refreshes=0;
  await page.route("**/api/v1/auth/refresh",route=>{refreshes++;return route.fulfill({status:401,json:{}});});
  await page.route("**/api/v1/auth/admin/change-password",route=>{mutations++;return route.fulfill({status:401,json:{code:"SESSION_EXPIRED",message:"Session ended."}});});
  await page.goto("/admin/change-password");
  await page.getByLabel("Current password",{exact:true}).fill("synthetic-password");
  await page.getByLabel("Authenticator code").fill("000000");
  await page.getByLabel("New password",{exact:true}).fill("synthetic-new-password");
  await page.getByLabel("Confirm new password",{exact:true}).fill("synthetic-new-password");
  await page.getByRole("button",{name:"Change password",exact:true}).click();
  await expect(page).toHaveURL(url=>url.pathname==="/admin/login"&&url.searchParams.get("returnTo")==="/admin/change-password"&&url.searchParams.get("expired")==="1");
  await expect(page.getByRole("status").filter({hasText:"Your session ended. Sign in again to continue where you left off."})).toBeVisible();
  expect(mutations).toBe(1);expect(refreshes).toBe(0);
  expect(await page.evaluate(()=>localStorage.getItem("auth"))).toBeNull();
});

test("failed ordinary status refresh preserves publisher re-entry and ends the local session",async({page})=>{
  await fixture(page);
  await page.addInitScript(()=>{if(!sessionStorage.getItem("seeded")){localStorage.setItem("auth",JSON.stringify({role:"ADMIN",token:"synthetic-session"}));sessionStorage.setItem("seeded","yes");}});
  let reads=0,refreshes=0;
  await page.route("**/api/v1/auth/admin/mfa/status",route=>{reads++;return route.fulfill({status:401,json:{code:"SESSION_EXPIRED"}});});
  await page.route("**/api/v1/auth/refresh",route=>{refreshes++;return route.fulfill({status:401,json:{code:"SESSION_EXPIRED"}});});
  await page.goto("/admin/security");
  await expect(page).toHaveURL(url=>url.pathname==="/admin/login"&&url.searchParams.get("returnTo")==="/admin/security"&&url.searchParams.get("expired")==="1");
  await expect(page.getByRole("status").filter({hasText:"Your session ended. Sign in again to continue where you left off."})).toBeVisible();
  expect(reads).toBe(1);expect(refreshes).toBe(1);
  expect(await page.evaluate(()=>localStorage.getItem("auth"))).toBeNull();
});
