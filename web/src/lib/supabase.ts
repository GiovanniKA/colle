import { createClient } from '@supabase/supabase-js'

// `--mode demo` swaps the real database for an invented one inside the browser (see src/demo).
export const supabase = import.meta.env.MODE === 'demo'
  ? (await import('../demo/client.ts')).demoClient()
  : createClient(
      import.meta.env.VITE_SUPABASE_URL,
      import.meta.env.VITE_SUPABASE_ANON_KEY,
    )
