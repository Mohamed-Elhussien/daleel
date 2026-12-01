# دليل مشروع Daleel (لمطوّر MERN)

> مبني على قراءة هيكل المشروع وأجزائه الحساسة. لو لقيت معلومة مش مظبوطة، صحّحها هنا.

## الفكرة
الطالب بيحط لينك مسألة (Codeforces/AtCoder) وكوده، والنظام بيشخّص ليه الكود غلط أو بطيء (بنموذج LLM)، وممكن يجرّب مثال يكسر الكود فعلًا، وبعدين بيدّي الطالب **تلميحات على مراحل** بدل الحل كله.

## الـ Stack بلغة MERN
| في MERN | هنا |
|---|---|
| React + React Router | **Next.js 15 (App Router)** + React 19. كل فولدر جوه `app/` = صفحة (route) |
| Express routes | `app/api/**/route.ts` (كل ملف = endpoint) |
| Controllers / Services | `src/services/` |
| Mongoose + MongoDB | **Drizzle ORM + SQLite** (`src/db/`) |
| Joi / express-validator | **Zod** (التحقق من الـ input) |
| JWT / express-session | كوكي موقّعة بـ HMAC (`src/services/session.ts`) |
| `.env` + dotenv | `.env.local` + تحقق بـ Zod في `src/env.ts` |
| Jest | **Vitest** (فولدر `tests/`) |

الباك والفرونت **في نفس المشروع وعلى نفس السيرفر**، مفيش Express منفصل.

## خريطة الفولدرات
```
app/                  الصفحات والـ API (الـ routing بيتحدد من الفولدرات)
  page.tsx            الصفحة الرئيسية
  problem/            إدخال المسألة
  attempt/[id]/       صفحة محاولة (التشخيص والتلميحات)
  me/                 تاريخ محاولات الطالب
  coach/              لوحة المدرّب
  api/                الـ endpoints (القائمة تحت)
src/
  components/         مكونات React (فيه ui/ جواه)
  services/           منطق الأعمال (الأهم)
  db/                 schema + migrations + seed
  llm/                التعامل مع النموذج (prompts, schemas, meta-client, replay)
  judges/             قراءة مسائل Codeforces/AtCoder من الإنترنت
  runner/             تشغيل كود الطالب في sandbox (اختياري)
  domain/             دوال نقية (تحقق، حسابات) من غير DB
  demo/               أمثلة الـ demo
  stickers/           رسومات/ستيكرز
  i18n.ts + messages/ الترجمة (عربي/إنجليزي)
tests/                الاختبارات (بنفس شكل src/)
scripts/              سكربتات (smoke tests, seed, record-demo, entrypoint)
docs/                 توثيق + أمثلة الـ demo
recordings/           ردود نموذج مسجّلة (الـ demo من غير مفتاح)
```

## الـ API
| المسار | الغرض |
|---|---|
| `POST /api/session` | تسجيل الدخول بـ handle (مفيش باسورد) |
| `POST /api/session/demo` | بدء الـ demo (3 أمثلة) |
| `POST /api/problems/resolve` | تحويل اللينك/النص لمسألة |
| `GET /api/problems/[id]` | تفاصيل مسألة |
| `POST /api/attempts` | إنشاء محاولة (كود الطالب) |
| `GET /api/attempts/[id]` | تفاصيل محاولة |
| `.../[id]/diagnose` | التشخيص (بيبعت النتيجة تدريجيًا SSE) |
| `.../[id]/hints/next` | كشف التلميح التالي |
| `.../[id]/explain` | الشرح بعد فتحه |
| `.../[id]/solved` و `/stuck` | تعليم المحاولة |
| `GET /api/me/attempts` | تاريخ الطالب |
| `/api/teams`, `/teams/join`, `/teams/[id]/stats` | الفرق والمدرّب |
| `GET /api/health` | الـ server حي (خفيف) |
| `GET /api/ready` | الـ DB شغّالة |
| `GET /api/admin/stats` | إحصائيات (بتوكن) |

## الجداول (في `src/db/schema.ts`)
`users`, `teams`, `teamMembers`, `problems`, `attempts`, `diagnoses`, `stressRuns`, `diagnosisTranslations`, `hintLadders`, `hintReveals`, `walkthroughs`, `weeklyReports`, `llmCalls` (تسجيل تكلفة كل نداء للنموذج).

## رحلة طلب واحد (محاولة)
1. الطالب يدخل لينك → `problems/resolve` → `src/judges/*` يقرا المسألة → تتخزن.
2. يبعت كوده → `POST /api/attempts` → `handlers.ts` يتحقق بـ Zod → `attempt-service.ts` يحفظها.
3. `diagnose` → `diagnose-service.ts` يبني prompt (`src/llm/prompts`) ويكلم النموذج (`meta-client.ts`) ويتحقق من الرد (`src/domain/diagnosis-validate.ts`).
4. لو متاح الـ runner: `stress.ts` يجرّب مثال يكسر الكود فعلًا (`src/runner`).
5. `ladder-service.ts` يجهّز التلميحات، والطالب يكشفها واحد واحد.

## الأجزاء الحساسة (اقراها سطر سطر)
| الملف | ليه مهم |
|---|---|
| `src/services/session.ts` | إنشاء/التحقق من الكوكي |
| `src/services/current-user.ts` | بيحدد "مين اليوزر" (فيه مشكلة `guest_local`) |
| `src/services/handlers.ts` | كل الـ endpoints + `run()` (الـ origin check و الأخطاء) |
| `src/services/attempt-service.ts` | هل المحاولة بتاعة اليوزر ده؟ (ownership) |
| `src/services/abuse-limits.ts` | الـ rate limit والميزانية |
| `src/judges/fetch-page.ts` | بيجيب صفحات من الإنترنت بناءً على لينك المستخدم |
| `src/runner/local.ts` | بيشغّل كود غريب، أخطر جزء |
| `src/components/safe-md.tsx` | بيعرض نص من النموذج كـ HTML |
| `next.config.ts` | security headers |

## معلومة مهمة: وضع الـ demo
`DEMO_REPLAY=1` معناه إن الردود بتيجي من `recordings/` بدل النموذج الحقيقي، فالموقع بيشتغل من غير مفتاح ومن غير تكلفة.

## أوامر شائعة
```
pnpm dev          تشغيل محلي
pnpm lint         فحص الكود
pnpm typecheck    فحص الأنواع
pnpm test         الاختبارات
docker compose up --build    تشغيل بـ Docker
```