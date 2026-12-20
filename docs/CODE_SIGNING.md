# Code signing policy

Free code signing provided by [SignPath.io](https://about.signpath.io/), certificate by [SignPath Foundation](https://signpath.org/).

Nunu release builds for Windows are signed through SignPath Foundation. The signed publisher is `SignPath Foundation`. Local builds with `npm run package:win` are unsigned.

## Team roles

- **Author / committer:** [Birendra-Nath-Nandi](https://github.com/Birendra-Nath-Nandi) owns the repository and can merge changes.
- **Reviewer:** [Birendra-Nath-Nandi](https://github.com/Birendra-Nath-Nandi) reviews pull requests from people who are not committers before merge.
- **Approver:** [Birendra-Nath-Nandi](https://github.com/Birendra-Nath-Nandi) approves every signing request in SignPath before a release is signed.

## Privacy

This program will not transfer any information to other networked systems unless specifically requested by the user or the person installing or operating it. Messages, and audio when the user records push-to-talk with transcription enabled, go only to the AI provider the user configures. Nunu has no telemetry, accounts, or cloud backend. See [`SECURITY.md`](SECURITY.md) for details. Third-party providers the user chooses have their own privacy policies.

## Signed artifacts

Each release contains:

- `Nunu Setup <version>.exe` — NSIS installer
- `Nunu-<version>-portable.exe` — portable executable

Each build signs the app executable first. The installer and portable executable are then built around that signed executable and signed in a second request. Both final files must show a valid signature before the workflow publishes them.

Check a downloaded file in PowerShell:

```powershell
Get-AuthenticodeSignature '.\Nunu Setup 0.1.0.exe' | Format-List Status, SignerCertificate
```

`Status` must be `Valid` and the signer must be `SignPath Foundation`.

## Release process

1. Update `version` in `package.json` and commit the change on `main`.
2. Push a tag that matches the version, for example `v0.1.1`.
3. The [Release Windows workflow](../.github/workflows/release.yml) builds the app on `windows-latest`, runs `npm run verify`, and submits two signing requests to SignPath.
4. The approver signs in to SignPath and approves each request.
5. The workflow checks both signatures, uploads the signed files, and creates or updates the GitHub release. A new release is created as a draft for final review.

A release workflow run fails if a signature is missing or not valid. It does not publish unsigned files.

## One-time setup after SignPath approval

1. Apply at <https://signpath.org/apply> with the repository URL, the MIT license, the releases URL, and a short project description. Mention that you want to sign the Windows installer and portable executable.
2. After approval, accept the SignPath invitation. Enable multi-factor authentication on SignPath and GitHub.
3. In SignPath, add the **GitHub.com** trusted build system and link it to the project. Install the SignPath GitHub App on the repository if SignPath asks for audit log checks.
4. Create the project and signing policy. Use these slugs, or change the GitHub variables below to match your slugs:
   - Project: `nunu-desktop-assistant`
   - Signing policy: `release-signing`
   - Artifact configuration for the app: `windows-app` — paste [`.signpath/windows-app.xml`](../.signpath/windows-app.xml)
   - Artifact configuration for the installers: `windows-installers` — paste [`.signpath/windows-installers.xml`](../.signpath/windows-installers.xml)
5. Add repository variables under **Settings → Secrets and variables → Actions → Variables**:

   | Variable | Value |
   | --- | --- |
   | `SIGNPATH_ORGANIZATION_ID` | Organization ID from SignPath |
   | `SIGNPATH_PROJECT_SLUG` | `nunu-desktop-assistant` |
   | `SIGNPATH_SIGNING_POLICY_SLUG` | `release-signing` |
   | `SIGNPATH_APP_ARTIFACT_CONFIGURATION_SLUG` | `windows-app` |
   | `SIGNPATH_INSTALLER_ARTIFACT_CONFIGURATION_SLUG` | `windows-installers` |

6. Add the repository secret `SIGNPATH_API_TOKEN` with a SignPath API token for a user who can submit signing requests.
7. Push a version tag and approve both signing requests.

SignPath does not guarantee acceptance. Its OSS program is for projects with an OSI-approved license, a public repository, no proprietary components, and a released version. SignPath Foundation is the certificate holder and publisher.
