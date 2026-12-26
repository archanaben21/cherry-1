
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

const missingConfiguration = new Proxy({}, {
  get() {
    throw new Error(
      'This CHERRY cloud feature needs Supabase configuration. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY before using it.'
    );
  }
});

export const supabase = supabaseUrl && supabaseKey
  ? createClient(supabaseUrl, supabaseKey)
  : missingConfiguration;
