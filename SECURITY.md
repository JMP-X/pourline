# Security

## Supported versions

Only the latest release gets security fixes.

## Reporting a problem

Please do not open a public issue. Use [Report a vulnerability](https://github.com/JMP-X/pourline/security/advisories/new) in the Security tab, and include the version, the steps to reproduce it and what an attacker could do. You can expect a first answer within two weeks.

## What to know

- The editing page for other devices is off by default. It uses plain HTTP on the local network, and each request needs a 6-digit code that changes after ten wrong attempts. Someone who can read the traffic on that network can read the code, so use it only on a network you trust.
- Release APKs are signed with one key. The SHA-256 sum of each APK is in its release notes.
