# TorqueX Moto

![Java](https://img.shields.io/badge/Java-21-ED8B00?style=flat-square&logo=openjdk&logoColor=white)
![Spring Boot](https://img.shields.io/badge/Spring_Boot-3.2.3-6DB33F?style=flat-square&logo=springboot&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-7.2-646CFF?style=flat-square&logo=vite&logoColor=white)
![MUI](https://img.shields.io/badge/MUI-7.3-007FFF?style=flat-square&logo=mui&logoColor=white)
![SQL Server](https://img.shields.io/badge/SQL_Server-Azure_SQL_Edge-CC2927?style=flat-square&logo=microsoftsqlserver&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=flat-square&logo=docker&logoColor=white)
![Nginx](https://img.shields.io/badge/Nginx-OpenResty-009639?style=flat-square&logo=nginx&logoColor=white)
![GitHub Actions](https://img.shields.io/badge/GitHub_Actions-CI%2FCD-2088FF?style=flat-square&logo=githubactions&logoColor=white)

## 1. About

**TorqueX Moto** is a full-stack motorcycle e-commerce and live racing broadcast platform built around a KTM mono-brand flagship showroom. Beyond catalog browsing and VietQR checkout, it integrates low-latency HLS race streaming, synchronized live chat, and a real-time 1-on-1 customer support desk across dedicated Customer, Staff, and Admin portals.

Live demo: https://torquex.stup.id.vn

---

## 2. Screenshots

> Replace the placeholders below with screenshots captured from the live app (store images in `assets/screenshots/` rather than `docs/`, as `/docs` is gitignored).

| Showroom Hero | Live Racing & Chat |
|---|---|
| `![Showroom Hero](assets/screenshots/hero.png)`<br>*Recommended: Landing hero + KTM Factory Fleet section (`/`)* | `![Customer Livestream](assets/screenshots/livestream.png)`<br>*Recommended: Customer watch page (`/live/:id`) with active video stream and live chat* |

---

## 3. Features

### Customer
- **Flagship Showroom:** Explore KTM models by category (`Naked`, `Supersport`, `Adventure`, `Supermoto`) with color variants, galleries, structured technical specs, and buyer reviews.
- **Cart, Buy Now & PayOS VietQR:** Manage cart items and delivery addresses, generate VietQR payment links, and track order status in real time.
- **Live Racing & Support Chat:** Watch live streams (`/live`) with adaptive playback and live chat, or message store staff directly via the persistent 1-on-1 chat widget.
- **Authentication:** Email/password login and Google OAuth2 backed by `HttpOnly` JWT cookies.

### Staff (`/staff`)
- **Catalog & Operations:** Manage products, variants, specifications, brands, categories, and Cloudinary media assets, plus showroom delivery status on orders.
- **Livestream Studio & Control Room:** Configure `DIRECT_HLS` or MediaMTX `RELAY_HLS` broadcasts with backup streams, monitor signal readiness, go live, and moderate live chat (`Pin` / `Delete`).
- **Support Desk (`/staff/chat`):** Handle incoming customer conversations in a live queue with customer context.

### Admin (`/admin`)
- **Account Governance:** View platform user metrics, create and manage internal Staff accounts, reset Staff passwords, and lock/unlock customer accounts.

---

## 4. Tech Stack

| Layer | Stack |
|---|---|
| **Frontend** | React 19, TypeScript, Vite, Material UI v7, React Router v7, Axios, React Hook Form, Zod, `hls.js`, `@stomp/stompjs`, `qrcode.react`, GSAP, Lenis |
| **Backend** | Java 21, Spring Boot 3.2.3, Spring Security, JWT (`jjwt`), Google OAuth2 Client, Spring Data JPA, STOMP WebSocket, Springdoc OpenAPI |
| **Database** | Microsoft SQL Server / Azure SQL Edge, Flyway (`V1`–`V6`) |
| **Streaming & Integrations** | MediaMTX + FFmpeg (`bluenviron/mediamtx:latest-ffmpeg`), PayOS SDK (`payos-java`), Cloudinary SDK |
| **DevOps** | Docker Compose, Nginx Alpine, OpenResty (1Panel), GitHub Actions (Oracle Cloud ARM64) |

---

## 5. Architecture

```mermaid
flowchart LR
    Client["Browser / Mobile"] -->|"HTTPS :443"| Proxy["OpenResty TLS Proxy"]
    PayOS["PayOS"] -->|"Payment Webhook"| Proxy

    Proxy -->|"/"| FE["React SPA (Nginx)"]
    Proxy -->|"/api/, /oauth2/, /ws"| BE["Spring Boot API & STOMP"]
    Proxy -->|"/hls/"| MTX["MediaMTX (LL-HLS)"]

    BE -->|"JDBC + Flyway"| DB["SQL Server / Azure SQL Edge"]
    BE -->|"Control API"| MTX
```

---

## 6. Technical Highlights

- **HLS Media Relay & Stream Failover:** Supports direct CORS-enabled streams (`DIRECT_HLS`) and server-side `RELAY_HLS` via MediaMTX and FFmpeg (with custom `Referer` / `User-Agent` headers) to solve browser CORS and mixed-content playback issues, with backup stream switching.
- **Batched Live Chat Persistence:** Broadcasts STOMP messages immediately while buffering database writes in an in-memory `BlockingQueue` (`LiveChatBatchWriter`, flushed every 2s via `JdbcTemplate`), paired with sliding-window rate limiting and live viewer tracking.
- **Real-Time Messaging with STOMP:** Supports both public livestream chat (`/live/:id`) and 1-on-1 customer-to-staff support threads over a shared STOMP client authenticated via `HttpOnly` cookie handshake.
- **PayOS VietQR & Automated Order Hold Expiry:** Converts USD catalog pricing to VND, creates PayOS payment links with webhook signature verification, and cancels timed-out unpaid holds via a scheduled expiration job.
- **Same-Origin Cookie + OAuth2 Security:** Unifies email login and Google OAuth2 behind `HttpOnly`, `SameSite=Lax`, `Secure` cookies and three-tier RBAC (`CUSTOMER`, `STAFF`, `ADMIN`).
- **ARM64 Deployment & CI/CD:** Runs the Docker Compose stack on Oracle Cloud `aarch64` behind OpenResty TLS with automated Maven/ESLint/Vitest/Vite checks on pull requests and SSH deployments on merge to `main`.
