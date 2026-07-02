import { createClient } from "@supabase/supabase-js";

// NOTE: we deliberately do NOT pass our hand-written `Database` type as the
// createClient<Database> generic. supabase-js's generated-types machinery
// (select-query-parser, relationship inference, etc.) is designed around
// output from the Supabase CLI codegen and is brittle against hand-written
// schemas, especially for `.select()` strings with `!fkey` join hints used
// throughout this app. Instead, each page imports the row types from
// `src/types/database.ts` and casts query results to them explicitly, which
// keeps the ergonomics of typed data without fighting the generic inference.
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  // eslint-disable-next-line no-console
  console.error(
    "Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY. Copy .env.example to .env and fill in your project values."
  );
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  },
});
