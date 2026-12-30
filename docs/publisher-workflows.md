# Publishing and account workflows

**Publish:** sign in with Publisher access, then choose **Publish a notice** from the publisher portal or **Publish** in the campus header (`/noticeboard/publish`; the previous `/post-notice` link still works). Choose the category and intended audience. An announcement needs a title and either notice text or an attachment. Guests can read **Everyone** notices; the other audiences require a corresponding campus role. Administrators see all notices.

**Edit:** use the pencil beside a notice (`/noticeboard/notices/:id/edit`; the previous `/noticeboard/edit/:id` remains valid). Return or cancel restores the list used to open the editor. The existing category, audience and attached files are retained. The update API changes only title, text, category and audience; it does not replace files. The trash action on the bulletin asks for confirmation and removes the notice from the board. This is not a scheduled or moderated publishing system.

**Failures:** an upload error leaves the editor and selection open. Only a confirmed response shows the publication receipt. After an ambiguous network failure, check the bulletin before manually submitting again. Drafts are held only in the current page; leaving or refreshing discards them.

**Account recovery:** from campus sign-in choose **Forgot password?**, identify a student by roll number or professor by institute email, enter the emailed verification code, then choose a new password. Publisher accounts use the separate **Change password** option. Recovery context, codes and reset tickets are not persisted by the form.

## Why the screens look this way

- [Stanford Event Calendar: policies and procedures](https://events.stanford.edu/about/) separates publishing privileges from public browsing and makes the effect of publishing explicit. This desk shows readers and category beside the draft; it does not suggest approval stages the API lacks.
- [Yale: accessible forms](https://usability.yale.edu/digital-accessibility/accessibility-resources/accessibility-articles/forms) and [dynamic forms](https://usability.yale.edu/dynamic-forms) informed permanent field labels, native controls, explicit constraints and actionable feedback. The recovery flow moves focus to each new step.

## Verification

The standard frontend tests include attachment boundaries and payload mapping. Playwright's fixture-backed suite covers an attachment-only edit, interrupted upload, selected-file retention, account recovery, small screens and accessibility. The integrated suite uses the same browser-to-Express-to-disposable-PostgreSQL harness as the public bulletin: real publisher, student and professor logins, protected URL return, creation, audience changes, and confirmed or cancelled deletion. External file storage and email delivery are not contacted by these tests.

On same-site HTTP localhost, the app issues HttpOnly, SameSite=Lax cookies without Secure. Production keeps HttpOnly, SameSite=None and Secure for its HTTPS frontend/API origins. The integrated publisher check removes only the synthetic session’s access cookie, verifies that the real refresh succeeds, and observes publication using the renewed session.
