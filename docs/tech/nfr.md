# Non-functional requirements

> Part of the PRD ([`../business/prd.md`](../business/prd.md)): roles, permission matrix, legend and index.

| ID | Requirement | Source | Implementation |
|---|---|---|---|
| NFR-01 | Usable from North America and from mainland China through a VPN (users in China use one). The app serves its own fonts and icons so the PWA works offline. | Stated | Partial |
| NFR-02 | Running cost target: $0/month; no extra services are bought. Self-hosted on the owner's idle machine; a Cloudflare Worker on `workers.dev` forwards to a Cloudflare Tunnel, so the address is fixed without a domain (ADR-0001). A domain name is optional. | Stated | Partial |
| NFR-03 | Supports up to ~50 users. | Stated | Partial |
| NFR-04 | Timestamps stored in UTC and shown in the user's timezone. | Proposed | Implemented |
| NFR-05 | HTTPS everywhere; partners have least-privilege access. | Proposed | Partial |
