# Yealink Contacts Sync

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Administrators setting up their first remote phonebook and returning to check sync status, update a directory or investigate a failure. The first run should guide setup. Once configured, everyday tasks take priority.

## Product Purpose

Import, normalize, inspect and filter contacts for Yealink desk phones. Success means an administrator can verify which contacts and numbers will appear, and give a phone a reachable phonebook URL.

## Operating Context

This is the local-first admin app, not the separately built German offline CSV converter. A local account, initial password change, passkeys and network allowlists govern access. The server may be on a different host from the phones.

## Capabilities and Constraints

Google Contacts uses OAuth. CardDAV and Nextcloud can discover address books. Testing a connection does not import contacts. A sync updates local records and can mirror deletions. Export profiles control inclusion, names and numbers. Phones fetch XML from an endpoint; the app cannot confirm that a phone has fetched it.

## Product Principles

- Make the next setup task clear from saved state.
- Give returning users direct access to real counts, failures and actions.
- Keep advanced options available without making them prerequisites.
- Separate previews and tests from operations that change stored data.
