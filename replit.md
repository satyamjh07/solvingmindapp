# Solving Minds

A JEE/NEET study platform mobile app built with Expo + React Native, featuring a rich analytics dashboard, community, and profile management.

## Run & Operate

- `pnpm --filter @workspace/mobile run dev` — start Expo app
- `pnpm --filter @workspace/api-server run dev` — start API server (port 5000)
- `pnpm run typecheck` — full typecheck across all packages
- Required env: `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, `EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME`, `EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET`

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Mobile: Expo ~54, expo-router ~6, React Native 0.81.5
- Auth + DB: Supabase (`@supabase/supabase-js`)
- Media: Cloudinary (image uploads via unsigned preset)
- Icons: `@expo/vector-icons` Feather (all platforms)
- Charts: `react-native-svg` (circular progress, line charts)
- Images: `expo-image`
- Fonts: Inter via `@expo-google-fonts/inter`

## Where things live

- `artifacts/mobile/` — Expo app
- `artifacts/mobile/app/(tabs)/` — 5 tab screens: Dashboard, Solve, Community, Level Up, Profile
- `artifacts/mobile/app/auth/` — Login, Signup, Forgot password
- `artifacts/mobile/components/dashboard/` — CircularProgress, MiniLineChart, StreakCalendar, StatCard
- `artifacts/mobile/components/community/PostCard.tsx` — Post card with Cloudinary image grid + lightbox
- `artifacts/mobile/hooks/useDashboardData.ts` — Full analytics hook (mirrors web app)
- `artifacts/mobile/contexts/AuthContext.tsx` — Auth + profile state + `updateProfile()`
- `artifacts/mobile/constants/colors.ts` — Dark sci-fi theme tokens
- `artifacts/mobile/lib/supabase.ts` — Lazy Proxy Supabase client

## Supabase Tables (inferred from web app)

- `profiles` — `user_id`, `name`, `avatar_url`, `bio`, `aura_score`, `exam_type`, `stream`, `target_year`, `streak`
- `user_attempts` — `user_id`, `is_correct`, `created_at`, `question_id`
- `questions` — `subject`, `chapter`, `topic`
- `study_sessions` — `user_id`, `subject`, `duration_seconds`, `status`, `start_time`
- `posts` — `user_id`, `title`, `content`, `image_urls`, `tags`, `created_at`

## Architecture decisions

- **Lazy Supabase Proxy**: Client is wrapped in a Proxy to defer initialization until env vars are available, preventing the "supabaseUrl is required" crash on app boot.
- **Feather icons only**: Removed `expo-symbols` (SF Symbols) and `expo-router/unstable-native-tabs` (NativeTabs) to ensure nav bar icons render correctly on Android.
- **Dashboard matches web**: `useDashboardData` hook mirrors the web's `useDashboardAnalytics` — computes streak, accuracy, questions solved (today/week/month), chapter map, weak topics, resource allocation, and performance trend from raw `user_attempts` rows.
- **Cloudinary images in community**: `PostCard` parses `image_urls` (array or JSON string), renders a responsive grid (1/2/3/4 image layouts), and shows a full-screen lightbox on tap.
- **Inline profile editing**: Settings screen has editable bio and target year fields with inline save/cancel, and avatar upload via `expo-image-picker` → Cloudinary → Supabase.

## User preferences

- Dark sci-fi theme: bg `#0A0A0F`, primary `#7C3AED`, accent `#06B6D4`
- Logo: `assets/images/icon.png` (SM blue network logo)
- Splash background: `#0A0A0F` with logo centered

## Gotchas

- Supabase client must be accessed via the Proxy wrapper — never import the raw client directly.
- The mobile schema uses `user_id` as the FK in `profiles`, while the web uses `id`. Keep using `.eq("user_id", userId)` in mobile queries.
- `expo-image-picker` v17 uses `mediaTypes: "images"` (string literal), not `MediaTypeOptions.Images`.
- Pre-existing TS errors in `levelup.tsx` and `useColors.ts` are known and non-blocking.
