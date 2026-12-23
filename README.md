# Olevy Website

Public marketing website for Olevy — hiring decision intelligence focused on quality of hire, business alignment and human-led decisions.

**Domain:** https://www.olevy.ai

## Repository scope

This repository contains the marketing website, separate from the recruitment application. The approved design uses Poppins, petroleum green, citron and warm ivory.

## Website structure

The site now contains 16 independent static HTML routes: homepage, about, audience, how it works, insights, article, newsletter, edition, events, registration, research survey, design partners, contact, FAQ, privacy and terms. Each route has its own `index.html`, canonical URL and page metadata. Embedded images and the interactive dashboard are retained; shared interactions live in `site.js`.

## Local preview

Serve the repository root using `python3 -m http.server 8000`, then open http://localhost:8000. No build or package installation is required for the static website.

## Analytics and SEO

- GTM container: `GTM-KXWSNZLJ`.
- GA4 measurement ID: `G-GP9TZ4B1DM` (configure and verify in GTM).
- `robots.txt` and `sitemap.xml` provide crawler configuration for 14 public content routes. Draft privacy and terms pages are marked noindex and excluded from the sitemap.
- Never send personal information or survey answers to analytics.

## Launch checklist

- Test independent page URLs, metadata, mobile layouts and links on the hosting environment.
- Connect secure form submission, newsletter delivery and research storage.
- Configure consent, GA4 and Search Console; verify tracking on the live domain.
- Finalize privacy policy and terms before publication.
- Confirm event dates and registration workflow.
- Configure Hostinger to serve the marketing repository, not the recruitment application.

The dashboard is an illustrative prototype. Forms currently do not transmit information. Product capabilities, legal drafts and event details require review before public launch.
