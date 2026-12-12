# Sivva

> **Learn smarter. Study better.**

Sivva turns lecture documents into a focused study workspace. Upload notes, review an AI-generated guide, explore related learning resources, ask questions grounded in your material, and practise with quizzes or flashcards.

Sivva is a personal study app for the developer and coursemates. It is not intended as a general-purpose learning platform.

## What you can do

- Upload PDF and DOCX documents to private Cloudinary storage.
- Extract document text and headings, then generate an overview, ordered topics, key concepts, and a glossary with Gemini.
- Navigate between the overview, topics, study guide, source document, related resources, and tutor in a material workspace.
- Ask follow-up questions in a streaming tutor chat. Answers use retrieved document passages and include source references; conversation history is saved.
- Find topic-related YouTube videos and OpenAlex papers. Article and open textbook search through Brave is implemented but not currently exposed in the workspace.
- Generate topic and whole-document quizzes, review saved attempts, and create, edit, and study flashcards.
- Browse and search a personal library, dashboard, and practice history.

Uploads are limited to PDF and DOCX and validated on the server. Originals are private, and access is scoped to the signed-in owner. AI-generated analysis and practice depend on a working Gemini API key.

## Stack

- Next.js 16 App Router, React, and TypeScript
- Tailwind CSS v4, shadcn/ui, Radix UI, and Phosphor Icons
- tRPC and TanStack React Query for typed application queries and mutations
- Better Auth for email/password and Google sign-in
- PostgreSQL and Drizzle ORM
- Cloudinary for private document storage
- Gemini for document analysis, tutoring, quizzes, and flashcards
- `unpdf` and `mammoth` for PDF and DOCX extraction; Zod for boundary validation
- Bun for package management and scripts

## Run locally

### Prerequisites

- Bun (the repository uses Bun 1.4.4)
- Docker with Docker Compose, or an accessible PostgreSQL database
- Google OAuth credentials, a Gemini API key, and Cloudinary credentials

### 1. Install dependencies

```bash
bun install
```

### 2. Configure environment

```bash
cp .env.example .env
```

Set the required values in `.env`:

| Variable                                                               | Purpose                                                                    |
| ---------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `DATABASE_URL`                                                         | PostgreSQL connection string                                               |
| `BETTER_AUTH_SECRET`                                                   | Auth signing secret; at least 16 characters                                |
| `BETTER_AUTH_URL`                                                      | App origin, usually `http://localhost:3000`                                |
| `NEXT_PUBLIC_APP_URL`                                                  | Public app origin used by the auth client; usually `http://localhost:3000` |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`                            | Google sign-in OAuth credentials                                           |
| `GEMINI_API_KEY`                                                       | Server-side Gemini access                                                  |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Private document storage                                                   |

`GEMINI_MODEL` is optional and defaults to `gemini-3.5-flash-lite`. The app validates required settings at startup, so replace the placeholders in `.env.example` with real credentials before using the corresponding services.

Optional resource-provider keys:

| Variable               | Purpose                                                           |
| ---------------------- | ----------------------------------------------------------------- |
| `YOUTUBE_API_KEY`      | Enables YouTube lesson search                                     |
| `OPENALEX_API_KEY`     | Raises the OpenAlex API quota; paper search also works without it |
| `BRAVE_SEARCH_API_KEY` | Server-side Brave search integration; its UI is currently hidden  |

Keep all provider secrets server-side. Do not prefix them with `NEXT_PUBLIC_`.

### 3. Start PostgreSQL

For the included local database:

```bash
docker compose up -d
```

The default connection is `postgresql://sivva:sivva_dev_password@localhost:5432/sivva`, matching `.env.example`. To use a different local database, update `DATABASE_URL` and the Docker Compose settings together.

Apply the checked-in migrations to a new database:

```bash
bunx drizzle-kit migrate
```

### 4. Start the app

```bash
bun dev
```

Open [http://localhost:3000](http://localhost:3000). Create an account, upload a PDF or DOCX from the library, and open the processed material to study it.

## Routes

| Path                    | Description                           |
| ----------------------- | ------------------------------------- |
| `/`                     | Landing page and signed-in redirect   |
| `/login`, `/register`   | Authentication                        |
| `/dashboard`            | Study dashboard                       |
| `/library`              | Personal material library and uploads |
| `/library/[materialId]` | Material study workspace              |
| `/practice`             | Quizzes and flashcards                |
| `/practice/attempts`    | Saved practice attempts               |
| `/settings`             | Account settings                      |

## Useful scripts

| Command                     | Description                                                        |
| --------------------------- | ------------------------------------------------------------------ |
| `bun dev`                   | Run the development server                                         |
| `bun run build`             | Build for production                                               |
| `bun start`                 | Serve the production build                                         |
| `bun run lint`              | Run ESLint                                                         |
| `bun run test`              | Run the Vitest unit suite                                          |
| `bun run test:integration`  | Run integration tests (requires PostgreSQL and test configuration) |
| `bunx drizzle-kit generate` | Generate a migration from schema changes                           |
| `bunx drizzle-kit migrate`  | Apply committed migrations                                         |

## Project layout

```text
src/
├── app/                 # App Router pages, layouts, and Route Handlers
├── components/          # Shared layout and UI components
├── features/            # Feature UI, schemas, and business services
│   ├── analysis/
│   ├── dashboard/
│   ├── documents/
│   ├── materials/
│   ├── practice/
│   ├── resources/
│   └── tutor/
├── lib/                 # Auth, database, AI, storage, and shared utilities
└── server/trpc/         # tRPC context, procedures, and routers
drizzle/                 # PostgreSQL migrations
```

Route Handlers and tRPC routers handle transport and validation; feature services own business logic. Gemini calls run on the server. Uploaded files are stored privately, while extracted text, document sections, topics, study guides, conversations, and practice data are persisted in PostgreSQL.

## Design

Sivva uses a quiet academic visual style: forest green (`#0F5132`), sage (`#A7C957`), mint (`#E8F5E9`), warm off-white (`#FAFAF8`), and Plus Jakarta Sans. The interface is designed to keep the current study task clear and focused.
